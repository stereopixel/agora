//! Setup (D2), the turn (D3–D5, D8–D11) and the table's bookkeeping: drawing, refills, the
//! Board and the Armory. Execution (D6–D7) is `run.rs`.

use crate::cards::{self, CREW_BASE, Kind, Mod, OBJECTIVE_BASE};
use crate::rules::{self, BIG};
use crate::{
    Action, Bonus, Driftwake, Event, Faces, Feats, Mode, Outcome, Pending, Phase, Player, Pool,
    Proposal, Share, Shown, Zone, err, mode, run,
};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, SeatSet, Standings,
    Zones, distinct,
};
use std::collections::BTreeMap;

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

pub fn setup(cfg: &crate::Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Driftwake> {
    if !(1..=5).contains(&seats) {
        return Err(err("seats", "Driftwake is for 1 to 5 players"));
    }
    let deck = cards::deck();
    let mut zones = Zones::new(Zone::Box, deck.len() as u16);
    let mut faces = BTreeMap::new();
    for (i, f) in deck.iter().enumerate() {
        let card = CardRef(i as u16);
        faces.insert(card.0, f.0);
        let to = if f.0 >= OBJECTIVE_BASE {
            Zone::AmbDeck
        } else if f.0 >= CREW_BASE {
            Zone::CrewDeck
        } else {
            Zone::Supply(Kind::from_face(f.0).ok_or_else(|| err("deck", "bad face"))?)
        };
        zones.move_card(card, Zone::Box, to)?;
    }
    let mut g = Driftwake {
        cfg: cfg.clone(),
        seats,
        zones,
        faces,
        players: (0..seats)
            .map(|_| Player {
                prestige: 0,
                credits: rules::START_CREDITS,
                ship_parts: vec![],
                kinds: [0; 7],
                crew: vec![],
                claimed: vec![],
            })
            .collect(),
        contracts: Pool::default(),
        contract_discard: vec![],
        board: vec![None; rules::BOARD],
        ship_parts: Pool { pool: (0..cards::SHIP_PARTS.len() as u8).collect(), bottom: vec![] },
        armory: vec![None; rules::ARMORY_SHIP_PARTS],
        mission_leader: 0,
        turn: 0,
        phase: Phase::Setup,
        pending: Some(Pending::Setup),
        merc_round: 0,
        merc_turns: 0,
        feats: vec![Feats::default(); seats as usize],
        claims: vec![],
        revoked: None,
        events: vec![],
        logged: 0,
        seq: 0,
        outcome: None,
        tally: crate::tally::Tally::new(seats),
    };
    // D13.4: solo may leave the 4-dice contracts out.
    let big =
        |j: &cards::ContractDef| mode(seats) == Mode::Solo && cfg.no_big_contracts && j.dice == 4;
    g.contracts.pool = cards::CONTRACTS.iter().filter(|j| !big(j)).map(|j| j.id).collect();
    // D2.1: starting decks.
    for s in 0..seats {
        for &(k, n) in &cards::START_DECK {
            g.zones.deal(Zone::Supply(k), Zone::Draw(s), n as usize)?;
            g.players[s as usize].kinds[k.idx()] += n;
        }
    }
    if g.mode() != Mode::Crew {
        for &(k, n) in &cards::MERC_DECK {
            g.zones.deal(Zone::Supply(k), Zone::MercDeck, n as usize)?;
        }
    }
    for s in 0..seats {
        g.shuffle(Zone::Draw(s), ctx);
    }
    g.shuffle(Zone::CrewDeck, ctx);
    g.shuffle(Zone::AmbDeck, ctx);
    let mut shown = vec![];
    // D12.1: three random crew join the hired-hand deck.
    if g.mode() != Mode::Crew {
        g.zones.deal(Zone::CrewDeck, Zone::MercDeck, cards::MERC_CREW)?;
        g.shuffle(Zone::MercDeck, ctx);
        shown.extend(g.zones.deal(Zone::MercDeck, Zone::MercRow, rules::MERC_ROW)?);
    }
    shown.extend(g.zones.deal(Zone::CrewDeck, Zone::CrewRow, rules::ARMORY_CREW)?);
    ctx.reveal_public(shown);
    for s in 0..seats {
        let hand = g.zones.deal(Zone::Draw(s), Zone::Hand(s), rules::HAND)?;
        ctx.reveal_to(s, hand);
        let amb = g.zones.deal(Zone::AmbDeck, Zone::Objectives(s), 3)?;
        ctx.reveal_to(s, amb);
    }
    // Board draws (with room for D2.3's redraws), the Armory, then the first-Mission Leader dice.
    ctx.random(BIG, 3 * rules::BOARD as u32);
    ctx.random(BIG, rules::ARMORY_SHIP_PARTS as u32);
    if seats > 1 {
        ctx.random(6, u32::from(rules::DICE) * u32::from(seats));
    }
    Ok(g)
}

fn randoms(results: &[Resolved]) -> Vec<&[u32]> {
    results
        .iter()
        .filter_map(|r| match r {
            Resolved::Random { values } => Some(values.as_slice()),
            _ => None,
        })
        .collect()
}

pub fn resolve(
    g: &mut Driftwake,
    results: &[Resolved],
    pk: &PublicKnowledge,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let Some(p) = g.pending.take() else {
        return Err(err("resolve", "nothing was pending"));
    };
    let rnd = randoms(results);
    let first = || rnd.first().copied().unwrap_or(&[]);
    match p {
        Pending::Setup => {
            for c in g.zones.cards(Zone::CrewRow).to_vec() {
                learn_pk(g, c, pk);
            }
            for c in g.zones.cards(Zone::MercRow).to_vec() {
                learn_pk(g, c, pk);
            }
            let (contracts, armory) = (first(), rnd.get(1).copied().unwrap_or(&[]));
            for (i, &v) in armory.iter().enumerate() {
                g.armory[i] = g.ship_parts.draw(v);
            }
            let tied: Vec<Seat> = if g.seats > 1 {
                first_mission_leader(g, (0..g.seats).collect(), rnd.get(2).copied().unwrap_or(&[]))
            } else {
                vec![0]
            };
            setup_contracts(g, contracts, tied, ctx);
        }
        Pending::SetupContracts { tied } => setup_contracts(g, first(), tied, ctx),
        Pending::FirstRoll { tied } => {
            let tied = first_mission_leader(g, tied, first());
            after_setup(g, tied, ctx);
        }
        Pending::Dealt => {}
        Pending::Learn { cards } => {
            for c in cards {
                learn_pk(g, c, pk);
            }
        }
        Pending::Contracts { slots } => {
            for (&slot, &v) in slots.iter().zip(first()) {
                g.board[slot as usize] = draw_contract(g, v);
            }
        }
        Pending::ShipParts { slots } => {
            for (&slot, &v) in slots.iter().zip(first()) {
                g.armory[slot as usize] = g.ship_parts.draw(v);
            }
        }
        Pending::BonusShipPart => {
            let m = first().first().and_then(|&v| g.ship_parts.draw(v));
            if let Phase::Rewards { bonus, .. } = &mut g.phase
                && let Some(b) = bonus.first_mut()
            {
                match m {
                    Some(m) => b.ship_part = Some(m),
                    None => b.left = b.left.saturating_sub(1),
                }
            }
        }
        Pending::BonusCrew { card } => {
            learn_pk(g, card, pk);
            if let Phase::Rewards { bonus, .. } = &mut g.phase
                && let Some(b) = bonus.first_mut()
            {
                b.crew = Some(card);
            }
        }
        Pending::Roll => run::rolled(g, first(), ctx),
        Pending::Reroll { seat, dice } => run::rerolled(g, seat, &dice, first()),
        Pending::Peeked { seat } => {
            for c in g.zones.cards(Zone::Peek(seat)).to_vec() {
                learn_pk(g, c, pk);
            }
        }
        Pending::Trashed { seat, card } => {
            if let Some(f) = pk.get(card) {
                g.learn(card, f.0);
                trash_from(g, seat, card, Zone::Draw(seat))?;
            }
        }
        Pending::CleanUp => {
            if let Some(run) = g.run() {
                let seats: Vec<Seat> = run.seats().collect();
                for s in seats {
                    for c in g.hand(s).to_vec() {
                        learn_pk(g, c, pk);
                    }
                }
            }
            clean_up(g, ctx)?;
        }
        Pending::EndTurn => {
            let s = g.mission_leader;
            for c in g.hand(s).to_vec() {
                learn_pk(g, c, pk);
            }
            end_turn(g, ctx)?;
        }
        Pending::Audit => {
            let hidden: Vec<CardRef> =
                g.claims.iter().flat_map(|c| c.cards.iter().copied()).collect();
            for c in hidden {
                learn_pk(g, c, pk);
            }
            g.claims.clear();
            rank(g);
            return Ok(());
        }
    }
    g.settle(ctx);
    Ok(())
}

fn learn_pk(g: &mut Driftwake, card: CardRef, pk: &PublicKnowledge) {
    if let Some(f) = pk.get(card) {
        g.learn(card, f.0);
    }
}

/// D2.5: the lowest total of four dice goes first; returns the seats still tied.
fn first_mission_leader(g: &mut Driftwake, seats: Vec<Seat>, values: &[u32]) -> Vec<Seat> {
    let dice: Vec<Vec<u8>> = seats
        .iter()
        .enumerate()
        .map(|(i, _)| {
            (0..rules::DICE as usize)
                .map(|d| {
                    let v = values.get(i * rules::DICE as usize + d).copied().unwrap_or(0);
                    cards::DIE_FACES[v as usize % 6]
                })
                .collect()
        })
        .collect();
    let totals: Vec<u8> = dice.iter().map(|d| d.iter().sum()).collect();
    let low = totals.iter().copied().min().unwrap_or(0);
    let tied: Vec<Seat> =
        seats.iter().zip(&totals).filter(|&(_, &t)| t == low).map(|(&s, _)| s).collect();
    if tied.len() == 1 {
        g.event(Event::FirstMissionLeader { seat: tied[0], dice });
    }
    tied
}

/// D2.3: fills the Dispatch, putting back any contract with more than two dice.
fn setup_contracts(g: &mut Driftwake, values: &[u32], tied: Vec<Seat>, ctx: &mut Ctx) {
    let mut vals = values.iter();
    for slot in 0..rules::BOARD {
        while g.board[slot].is_none() {
            let Some(&v) = vals.next() else {
                ctx.random(BIG, 3 * rules::BOARD as u32);
                g.pending = Some(Pending::SetupContracts { tied });
                return;
            };
            let Some(j) = g.contracts.draw(v) else { break };
            if cards::contract_def(j).dice > rules::SETUP_DICE {
                g.contracts.pool.push(j);
                g.contracts.pool.sort_unstable();
            } else {
                g.board[slot] = Some(j);
            }
        }
    }
    after_setup(g, tied, ctx);
}

fn after_setup(g: &mut Driftwake, tied: Vec<Seat>, ctx: &mut Ctx) {
    if tied.len() > 1 {
        ctx.random(6, u32::from(rules::DICE) * tied.len() as u32);
        g.pending = Some(Pending::FirstRoll { tied });
        return;
    }
    g.mission_leader = tied.first().copied().unwrap_or(0);
    g.phase = Phase::Keep { left: SeatSet::all(g.seats) };
}

fn draw_contract(g: &mut Driftwake, v: u32) -> Option<u8> {
    reform_contracts(g);
    let j = g.contracts.draw(v);
    reform_contracts(g);
    j
}

/// D8.6: the moment the contract deck runs out, the discard pile is shuffled to form it again.
fn reform_contracts(g: &mut Driftwake) {
    if g.contracts.is_empty() {
        g.contracts.pool = std::mem::take(&mut g.contract_discard);
        g.contracts.pool.sort_unstable();
    }
}

/// Asks for the table to wait on `p`, unless it already waits on something that matters more:
/// dealt cards need no continuation, and faces to learn add up.
pub(crate) fn want(g: &mut Driftwake, p: Pending) {
    match (&mut g.pending, p) {
        (None | Some(Pending::Dealt), p) => g.pending = Some(p),
        (Some(_), Pending::Dealt) => {}
        (Some(Pending::Learn { cards }), Pending::Learn { cards: more }) => cards.extend(more),
        (Some(Pending::Learn { .. }), p) => g.pending = Some(p),
        (Some(_), _) => {}
    }
}

impl Driftwake {
    /// Shuffles a zone; its faces are unknown again.
    pub(crate) fn shuffle(&mut self, zone: Zone, ctx: &mut Ctx) {
        let cards = self.zones.cards(zone).to_vec();
        if cards.is_empty() {
            return;
        }
        self.forget(&cards);
        ctx.shuffle(cards);
        want(self, Pending::Dealt);
    }

    /// D3.4: an empty draw pile is the discard pile, shuffled.
    pub(crate) fn refill(&mut self, seat: Seat, ctx: &mut Ctx) {
        if !self.zones.is_empty(Zone::Draw(seat)) || self.zones.is_empty(Zone::Discard(seat)) {
            return;
        }
        self.zones.move_all(Zone::Discard(seat), Zone::Draw(seat));
        self.shuffle(Zone::Draw(seat), ctx);
    }

    /// Draws `n` cards (D3.4); returns those drawn.
    pub(crate) fn draw(&mut self, seat: Seat, n: u8, ctx: &mut Ctx) -> Vec<CardRef> {
        let mut got = vec![];
        for _ in 0..n {
            self.refill(seat, ctx);
            match self.zones.deal(Zone::Draw(seat), Zone::Hand(seat), 1) {
                Ok(c) => got.extend(c),
                Err(_) => break,
            }
        }
        if !got.is_empty() {
            self.event(Event::Drew { seat, count: got.len() as u8 });
            ctx.reveal_to(seat, got.clone());
            want(self, Pending::Dealt);
        }
        got
    }

    pub fn hand_limit(&self, seat: Seat) -> u8 {
        let p = &self.players[seat as usize];
        (if p.has(Mod::WideRack) { rules::WIDE_HAND } else { rules::HAND }) as u8
    }

    /// Adds a card of `kind` from the supply to `seat`'s discard pile, if any is left (D1.1).
    pub(crate) fn gain(&mut self, seat: Seat, kind: Kind) {
        if let Some(&c) = self.zones.cards(Zone::Supply(kind)).first()
            && self.zones.move_card(c, Zone::Supply(kind), Zone::Discard(seat)).is_ok()
        {
            self.players[seat as usize].kinds[kind.idx()] += 1;
        }
    }
}

/// D3.6: trashes a card whose face is public from `from`.
pub(crate) fn trash_from(
    g: &mut Driftwake,
    seat: Seat,
    card: CardRef,
    from: Zone,
) -> RuleResult<()> {
    let face = g.face(card).ok_or_else(|| err("hidden_card", "that card hasn't been shown"))?;
    if let Some(k) = Kind::from_face(face) {
        g.zones.move_card(card, from, Zone::Supply(k))?;
        let n = &mut g.players[seat as usize].kinds[k.idx()];
        *n = n.saturating_sub(1);
    } else {
        g.zones.move_card(card, from, Zone::Gone)?;
        let crew = &mut g.players[seat as usize].crew;
        if let Some(i) = crew.iter().position(|&c| u16::from(c) + CREW_BASE == face) {
            crew.remove(i);
        }
    }
    g.event(Event::Trashed { seat, face });
    Ok(())
}

/// Checks `s` is in `zone` and shows what its owner says.
pub(crate) fn check(g: &Driftwake, zone: Zone, s: Shown, faces: Faces) -> RuleResult<u16> {
    if !g.zones.contains(zone, s.card) {
        return Err(err("not_there", "that card isn't there"));
    }
    match faces(s.card) {
        Some(f) if f.0 == s.face => Ok(s.face),
        Some(_) => Err(err("wrong_face", "that card isn't what you said")),
        None => Err(err("hidden_card", "that card hasn't been shown")),
    }
}

/// Cards an action shows to everyone as it is taken.
pub fn shown(action: &Action) -> Vec<Shown> {
    match action {
        Action::Play { card, how } => {
            let mut v = vec![*card];
            v.extend(crate::how_shown(how));
            v
        }
        Action::Use { ability } => ability.shown(),
        Action::Hire { how, .. } => crate::how_shown(how),
        Action::Pick { card, how } => {
            let mut v: Vec<Shown> = card.iter().copied().collect();
            v.extend(crate::how_shown(how));
            v
        }
        Action::Trash { card } => card.iter().copied().collect(),
        Action::Claim { cards } => cards.clone(),
        _ => vec![],
    }
}

pub fn act(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match g.phase.clone() {
        Phase::Setup | Phase::Over => Err(wrong()),
        Phase::Keep { mut left } => {
            let Action::KeepObjectives { drop } = a else { return Err(wrong()) };
            if !left.contains(seat) || !g.zones.contains(Zone::Objectives(seat), *drop) {
                return Err(err("not_yours", "that isn't one of your objectives"));
            }
            g.zones.move_card(*drop, Zone::Objectives(seat), Zone::AmbDeck)?;
            left.remove(seat);
            g.phase = Phase::Keep { left };
            Ok(())
        }
        Phase::Planning { negotiated, swapped } => planning(g, seat, a, negotiated, swapped, ctx),
        Phase::Negotiate { .. } => negotiate(g, seat, a, ctx),
        Phase::StayAtBase { keep, replaced } => stay_at_base(g, seat, a, keep, replaced, ctx),
        Phase::Execute { .. } => run::act(g, seat, a, faces, ctx),
        Phase::Rewards { .. } => bonus_act(g, seat, a, ctx),
        Phase::Refit { seat: s, back } => {
            let Action::Remove { ship_part } = a else { return Err(wrong()) };
            if s != seat || usize::from(*ship_part) >= rules::SOCKETS {
                return Err(err("socket", "pick one of your four installed ship parts"));
            }
            let m = g.players[seat as usize].ship_parts.remove(*ship_part as usize);
            g.event(Event::Removed { seat, ship_part: m });
            g.feats[seat as usize].refit = true;
            g.phase = *back;
            Ok(())
        }
        Phase::Buying { swapped } => buying(g, seat, a, swapped, faces, ctx),
        Phase::Objectives { mut left } => {
            let Action::Claim { cards } = a else { return Err(wrong()) };
            let ids: Vec<CardRef> = cards.iter().map(|s| s.card).collect();
            if !distinct(&ids) {
                return Err(err("twice", "each objective once"));
            }
            for &s in cards {
                let face = check(g, Zone::Objectives(seat), s, faces)?;
                let amb = cards::objective_of_face(face)
                    .ok_or_else(|| err("not_objective", "not an objective"))?;
                if !g.met(seat, amb.goal) {
                    return Err(err("not_met", "that objective isn't met this turn"));
                }
            }
            for &s in cards {
                g.learn(s.card, s.face);
                g.zones.move_card(s.card, Zone::Objectives(seat), Zone::Claimed(seat))?;
                let id = (s.face - OBJECTIVE_BASE) as u8;
                let p = &mut g.players[seat as usize];
                p.claimed.push(id);
                p.prestige = p.prestige.saturating_add(1);
                g.tally.of(seat).objectives += 1;
                g.event(Event::Claimed { seat, objective: id });
            }
            left.remove(seat);
            g.phase = Phase::Objectives { left };
            Ok(())
        }
    }
}

fn contract_at(g: &Driftwake, slot: u8) -> RuleResult<u8> {
    g.board
        .get(slot as usize)
        .copied()
        .flatten()
        .ok_or_else(|| err("no_contract", "no contract there"))
}

/// D4.1, D4.4.4: a face-up contract goes under the deck and is replaced.
fn swap_contract(
    g: &mut Driftwake,
    seat: Seat,
    slot: u8,
    paid: bool,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let contract = contract_at(g, slot)?;
    if paid {
        let p = &mut g.players[seat as usize];
        if p.credits < 1 {
            return Err(err("credits", "swapping a contract costs 1 Credits"));
        }
        p.credits -= 1;
    }
    g.contracts.bottom.push(contract);
    g.board[slot as usize] = None;
    g.event(Event::SwappedContract { seat, contract, paid });
    ctx.random(BIG, 1);
    want(g, Pending::Contracts { slots: vec![slot] });
    Ok(())
}

fn planning(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    negotiated: u8,
    swapped: bool,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match *a {
        Action::SwapContract { slot } => {
            if swapped {
                return Err(err("swapped", "you have swapped a contract this turn"));
            }
            swap_contract(g, seat, slot, true, ctx)?;
            g.phase = Phase::Planning { negotiated, swapped: true };
            Ok(())
        }
        Action::StayAtBase => {
            g.event(Event::StayedAtBase { seat });
            let n = g.zones.len(Zone::AmbDeck).min(2);
            let got = g.zones.deal(Zone::AmbDeck, Zone::Objectives(seat), n)?;
            if !got.is_empty() {
                ctx.reveal_to(seat, got);
                want(g, Pending::Dealt);
            }
            g.players[seat as usize].credits += 1;
            g.phase = Phase::StayAtBase { keep: n == 2, replaced: false };
            Ok(())
        }
        Action::Solo { slot } => {
            let contract = contract_at(g, slot)?;
            run::launch(g, slot, contract, vec![solo_share(seat, contract)], vec![seat]);
            Ok(())
        }
        Action::Negotiate { slot } => {
            contract_at(g, slot)?;
            if g.seats < 2 {
                return Err(err("alone", "there is no one to negotiate with"));
            }
            if negotiated >= rules::NEGOTIATIONS {
                return Err(err(
                    "negotiated",
                    "two negotiations this turn: go alone or stay at base",
                ));
            }
            let contract = contract_at(g, slot)?;
            g.event(Event::Negotiating { seat, contract });
            g.phase = Phase::Negotiate {
                slot,
                negotiated: negotiated + 1,
                swapped,
                proposals: vec![],
                next: 1,
                authored: vec![0; g.seats as usize],
            };
            Ok(())
        }
        _ => Err(wrong()),
    }
}

fn solo_share(seat: Seat, contract: u8) -> Share {
    let j = cards::contract_def(contract);
    Share { seat, prestige: j.prestige, credits: j.credits, bonus: j.bonus, dice: j.dice }
}

fn negotiate(g: &mut Driftwake, seat: Seat, a: &Action, ctx: &mut Ctx) -> RuleResult<()> {
    let _ = ctx;
    let Phase::Negotiate { slot, negotiated, swapped, mut proposals, mut next, mut authored } =
        g.phase.clone()
    else {
        return Err(wrong());
    };
    let contract = contract_at(g, slot)?;
    let mission_leader = g.mission_leader;
    match a {
        Action::Propose { shares } => {
            let j = cards::contract_def(contract);
            let seats: Vec<Seat> = shares.iter().map(|s| s.seat).collect();
            let sum = |f: fn(&Share) -> u8| shares.iter().map(|s| u16::from(f(s))).sum::<u16>();
            if !distinct(&seats) || seats.iter().any(|&s| s >= g.seats) {
                return Err(err("terms", "name each player once"));
            }
            if !seats.contains(&mission_leader) || seats.len() < 2 || !seats.contains(&seat) {
                return Err(err(
                    "terms",
                    "terms name the Mission Leader, you and at least one ally",
                ));
            }
            // D5.1: every reward and every die goes to someone.
            if sum(|s| s.prestige) != u16::from(j.prestige)
                || sum(|s| s.credits) != u16::from(j.credits)
                || sum(|s| s.bonus) != u16::from(j.bonus)
                || sum(|s| s.dice) != u16::from(j.dice)
            {
                return Err(err("terms", "share out exactly what the contract gives"));
            }
            if authored[seat as usize] >= rules::PROPOSALS {
                return Err(err("proposals", "you have proposed enough for this contract"));
            }
            authored[seat as usize] += 1;
            proposals.retain(|p| p.from != seat);
            let id = next;
            next += 1;
            proposals.push(Proposal {
                id,
                from: seat,
                shares: shares.clone(),
                accepted: SeatSet::one(seat),
            });
            g.event(Event::Proposed { seat, id });
        }
        Action::Accept { id } | Action::Decline { id } => {
            let i = proposals
                .iter()
                .position(|p| p.id == *id && p.shares.iter().any(|s| s.seat == seat))
                .ok_or_else(|| err("no_proposal", "no such proposal to you"))?;
            if proposals[i].accepted.contains(seat) {
                return Err(err("answered", "you have accepted it"));
            }
            if matches!(a, Action::Accept { .. }) {
                proposals[i].accepted.insert(seat);
                g.event(Event::Accepted { seat, id: *id });
            } else {
                proposals.remove(i);
                g.event(Event::Declined { seat, id: *id });
            }
        }
        Action::Launch { id, order } => {
            if seat != mission_leader {
                return Err(err("mission_leader", "only the Mission Leader launches"));
            }
            let p = proposals
                .iter()
                .find(|p| p.id == *id)
                .ok_or_else(|| err("no_proposal", "no such proposal"))?;
            if p.shares.iter().any(|s| !p.accepted.contains(s.seat)) {
                return Err(err("not_agreed", "everyone named must accept first"));
            }
            let mut a: Vec<Seat> = order.clone();
            let mut b: Vec<Seat> = p.shares.iter().map(|s| s.seat).collect();
            a.sort_unstable();
            b.sort_unstable();
            if a != b || !distinct(order) {
                return Err(err("order", "order every participant once"));
            }
            let shares = p.shares.clone();
            g.event(Event::Launched { contract, shares: shares.clone() });
            run::launch(g, slot, contract, shares, order.clone());
            return Ok(());
        }
        Action::GoSolo => {
            if seat != mission_leader {
                return Err(err("mission_leader", "only the Mission Leader decides"));
            }
            run::launch(g, slot, contract, vec![solo_share(seat, contract)], vec![seat]);
            return Ok(());
        }
        Action::GiveUp => {
            if seat != mission_leader {
                return Err(err("mission_leader", "only the Mission Leader decides"));
            }
            g.event(Event::GaveUp { seat, contract });
            g.phase = Phase::Planning { negotiated, swapped };
            return Ok(());
        }
        _ => return Err(wrong()),
    }
    g.phase = Phase::Negotiate { slot, negotiated, swapped, proposals, next, authored };
    Ok(())
}

fn stay_at_base(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    keep: bool,
    replaced: bool,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match *a {
        Action::KeepObjectives { drop } if keep => {
            // D4.4.1: one of the two drawn; the newest two are the last in the zone.
            let held = g.zones.cards(Zone::Objectives(seat));
            let drawn = &held[held.len().saturating_sub(2)..];
            if !drawn.contains(&drop) {
                return Err(err("not_drawn", "put back one of the two you drew"));
            }
            g.zones.move_card(drop, Zone::Objectives(seat), Zone::AmbDeck)?;
            g.phase = Phase::StayAtBase { keep: false, replaced };
            Ok(())
        }
        Action::SwapContract { slot } if !keep && !replaced => {
            swap_contract(g, seat, slot, false, ctx)?;
            g.phase = Phase::Buying { swapped: false };
            Ok(())
        }
        Action::Done if !keep => {
            g.phase = Phase::Buying { swapped: false };
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// D9.2, D9.3: installs a ship part, with its cards; a fifth asks which to remove.
pub(crate) fn install(g: &mut Driftwake, seat: Seat, m: u8) {
    for &k in cards::ship_part_def(m).adds {
        g.gain(seat, k);
    }
    g.players[seat as usize].ship_parts.push(m);
    g.feats[seat as usize].installed = true;
    g.event(Event::Installed { seat, ship_part: m });
    if g.players[seat as usize].ship_parts.len() > rules::SOCKETS {
        let back = Box::new(std::mem::replace(&mut g.phase, Phase::Over));
        g.phase = Phase::Refit { seat, back };
    }
}

fn crew_card(g: &Driftwake, card: CardRef, zone: Zone) -> RuleResult<u8> {
    if !g.zones.contains(zone, card) {
        return Err(err("not_there", "that crew card isn't there"));
    }
    let f = g.face(card).ok_or_else(|| err("hidden_card", "that card hasn't been shown"))?;
    cards::crew_of_face(f).map(|c| c.id).ok_or_else(|| err("not_crew", "not a crew card"))
}

/// Turns up a crew card into the Armory (D9.1).
fn restock_crew(g: &mut Driftwake, ctx: &mut Ctx) {
    if let Ok(c) = g.zones.deal(Zone::CrewDeck, Zone::CrewRow, 1)
        && !c.is_empty()
    {
        let known: Vec<CardRef> = c.iter().copied().filter(|x| g.face(*x).is_none()).collect();
        if !known.is_empty() {
            ctx.reveal_public(known.clone());
            want(g, Pending::Learn { cards: known });
        }
    }
}

fn restock_ship_part(g: &mut Driftwake, slot: u8, ctx: &mut Ctx) {
    g.armory[slot as usize] = None;
    if !g.ship_parts.is_empty() {
        ctx.random(BIG, 1);
        want(g, Pending::ShipParts { slots: vec![slot] });
    }
}

fn buying(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    swapped: bool,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let _ = faces;
    let ship_part_at = |g: &Driftwake, slot: u8| {
        g.armory
            .get(slot as usize)
            .copied()
            .flatten()
            .ok_or_else(|| err("no_ship_part", "no ship part there"))
    };
    match *a {
        Action::BuyShipPart { slot } => {
            let m = ship_part_at(g, slot)?;
            let cost = u16::from(cards::ship_part_def(m).cost);
            let p = &mut g.players[seat as usize];
            if p.credits < cost {
                return Err(err("credits", "not enough Credits"));
            }
            p.credits -= cost;
            g.event(Event::Bought { seat, ship_part: Some(m), crew: None });
            restock_ship_part(g, slot, ctx);
            install(g, seat, m);
        }
        Action::BuyCrew { card } => {
            let c = crew_card(g, card, Zone::CrewRow)?;
            let cost = u16::from(cards::crew_def(c).cost);
            let p = &mut g.players[seat as usize];
            if p.credits < cost {
                return Err(err("credits", "not enough Credits"));
            }
            p.credits -= cost;
            p.crew.push(c);
            g.zones.move_card(card, Zone::CrewRow, Zone::Discard(seat))?;
            g.event(Event::Bought { seat, ship_part: None, crew: Some(c) });
            restock_crew(g, ctx);
        }
        Action::SwapShipPart { slot } | Action::Clear { slot } => {
            let m = ship_part_at(g, slot)?;
            let clear = matches!(a, Action::Clear { .. });
            if clear {
                if g.mode() != Mode::Solo || !cards::ship_part_def(m).ability.mentions_allies() {
                    return Err(err("clear", "only an ally ship part, playing solo"));
                }
            } else {
                if swapped {
                    return Err(err("swapped", "you have swapped in the Armory this turn"));
                }
                let p = &mut g.players[seat as usize];
                if p.credits < 1 {
                    return Err(err("credits", "swapping costs 1 Credits"));
                }
                p.credits -= 1;
            }
            g.ship_parts.bottom.push(m);
            restock_ship_part(g, slot, ctx);
            if !clear {
                g.phase = Phase::Buying { swapped: true };
            }
        }
        Action::SwapCrew { card } => {
            crew_card(g, card, Zone::CrewRow)?;
            if swapped {
                return Err(err("swapped", "you have swapped in the Armory this turn"));
            }
            let p = &mut g.players[seat as usize];
            if p.credits < 1 {
                return Err(err("credits", "swapping costs 1 Credits"));
            }
            p.credits -= 1;
            restock_crew(g, ctx);
            g.zones.move_card(card, Zone::CrewRow, Zone::CrewDeck)?;
            g.phase = Phase::Buying { swapped: true };
        }
        Action::Done => {
            // D3.2.1: the Mission Leader's hand is shown as it is discarded.
            let hidden: Vec<CardRef> =
                g.hand(seat).iter().copied().filter(|&c| g.face(c).is_none()).collect();
            if hidden.is_empty() {
                end_turn(g, ctx)?;
            } else {
                ctx.reveal_public(hidden);
                want(g, Pending::EndTurn);
            }
        }
        _ => return Err(wrong()),
    }
    Ok(())
}

fn bonus_act(g: &mut Driftwake, seat: Seat, a: &Action, ctx: &mut Ctx) -> RuleResult<()> {
    let Phase::Rewards { bonus, .. } = &g.phase else { return Err(wrong()) };
    let Some(b) = bonus.first().cloned() else { return Err(wrong()) };
    if b.seat != seat {
        return Err(err("not_your_turn", "it isn't your bonus"));
    }
    let waiting = b.ship_part.is_some() || b.crew.is_some();
    match *a {
        Action::BonusDeck { crew } if !waiting => {
            if crew {
                let c = g
                    .zones
                    .deal(Zone::CrewDeck, Zone::Bonus, 1)
                    .map_err(|_| err("empty", "the crew deck is empty"))?;
                let card = c[0];
                if g.face(card).is_some() {
                    set_bonus(g, |b| b.crew = Some(card));
                } else {
                    ctx.reveal_public(vec![card]);
                    want(g, Pending::BonusCrew { card });
                }
            } else {
                if g.ship_parts.is_empty() {
                    return Err(err("empty", "the ship part deck is empty"));
                }
                ctx.random(BIG, 1);
                want(g, Pending::BonusShipPart);
            }
        }
        Action::BonusKeep { keep } if waiting => {
            if let Some(card) = b.crew {
                let to = if keep { Zone::Discard(seat) } else { Zone::CrewDeck };
                g.zones.move_card(card, Zone::Bonus, to)?;
                if keep && let Some(f) = g.face(card).and_then(cards::crew_of_face) {
                    g.players[seat as usize].crew.push(f.id);
                    g.event(Event::Bought { seat, ship_part: None, crew: Some(f.id) });
                }
            }
            let ship_part = b.ship_part;
            set_bonus(g, |b| {
                b.crew = None;
                b.ship_part = None;
                b.left = b.left.saturating_sub(1);
            });
            if let Some(m) = ship_part {
                if keep {
                    install(g, seat, m);
                } else {
                    g.ship_parts.bottom.push(m);
                }
            }
        }
        _ => return Err(wrong()),
    }
    Ok(())
}

fn set_bonus(g: &mut Driftwake, f: impl FnOnce(&mut Bonus)) {
    let phase = match &mut g.phase {
        Phase::Refit { back, .. } => back.as_mut(),
        p => p,
    };
    if let Phase::Rewards { bonus, .. } = phase
        && let Some(b) = bonus.first_mut()
    {
        f(b);
        if b.left == 0 && b.crew.is_none() && b.ship_part.is_none() {
            bonus.remove(0);
        }
    }
}

/// D8.4: shows the participants' hands, then discards them.
pub(crate) fn start_clean_up(g: &mut Driftwake, ctx: &mut Ctx) -> RuleResult<()> {
    let Some(run) = g.run() else { return Err(wrong()) };
    let mut hidden: Vec<CardRef> = vec![];
    for s in run.seats() {
        hidden.extend(g.hand(s).iter().copied().filter(|&c| g.face(c).is_none()));
    }
    if hidden.is_empty() {
        return clean_up(g, ctx);
    }
    ctx.reveal_public(hidden);
    want(g, Pending::CleanUp);
    Ok(())
}

fn clean_up(g: &mut Driftwake, ctx: &mut Ctx) -> RuleResult<()> {
    let Phase::Rewards { run, .. } = g.phase.clone() else { return Err(wrong()) };
    for s in run.seats() {
        for z in [Zone::Play(s), Zone::Hand(s), Zone::Peek(s)] {
            g.zones.move_all(z, Zone::Discard(s));
        }
    }
    g.contract_discard.push(run.contract);
    g.board[run.slot as usize] = None;
    for s in run.seats().filter(|&s| s != g.mission_leader).collect::<Vec<_>>() {
        let n = g.hand_limit(s);
        g.draw(s, n, ctx);
    }
    g.phase = Phase::Buying { swapped: false };
    ctx.random(BIG, 1);
    want(g, Pending::Contracts { slots: vec![run.slot] });
    Ok(())
}

/// D3.2.1–D3.2.2: the Mission Leader draws a fresh hand; then objectives.
fn end_turn(g: &mut Driftwake, ctx: &mut Ctx) -> RuleResult<()> {
    let s = g.mission_leader;
    g.zones.move_all(Zone::Hand(s), Zone::Discard(s));
    let n = g.hand_limit(s);
    g.draw(s, n, ctx);
    let left: SeatSet = (0..g.seats).filter(|&x| g.may_claim(x)).collect();
    g.phase = Phase::Objectives { left };
    Ok(())
}

/// D12.4, D13.1: the hired hands are dealt again once every player has had a turn.
fn merc_turn(g: &mut Driftwake, ctx: &mut Ctx) {
    if g.mode() == Mode::Crew {
        return;
    }
    g.merc_turns += 1;
    if g.merc_turns < g.seats {
        return;
    }
    g.merc_turns = 0;
    g.merc_round = 0;
    let mut shown = vec![];
    let out: Vec<CardRef> =
        g.zones.cards(Zone::MercRow).iter().chain(g.zones.cards(Zone::MercUsed)).copied().collect();
    for c in out {
        let from = if g.zones.contains(Zone::MercRow, c) { Zone::MercRow } else { Zone::MercUsed };
        let crew = g.face(c).is_some_and(|f| f >= CREW_BASE);
        if crew {
            // A crew card goes under the crew deck; the top crew card takes its place.
            let _ = g.zones.move_card(c, from, Zone::CrewDeck);
            if let Ok(top) = g.zones.deal(Zone::CrewDeck, Zone::MercDiscard, 1) {
                shown.extend(top.iter().copied().filter(|&x| g.face(x).is_none()));
            }
        } else {
            let _ = g.zones.move_card(c, from, Zone::MercDiscard);
        }
    }
    if !shown.is_empty() {
        ctx.reveal_public(shown.clone());
    }
    let mut dealt = vec![];
    for _ in 0..rules::MERC_ROW {
        if g.zones.is_empty(Zone::MercDeck) {
            g.zones.move_all(Zone::MercDiscard, Zone::MercDeck);
            g.shuffle(Zone::MercDeck, ctx);
        }
        match g.zones.deal(Zone::MercDeck, Zone::MercRow, 1) {
            Ok(c) => dealt.extend(c),
            Err(_) => break,
        }
    }
    let hidden: Vec<CardRef> = dealt.into_iter().filter(|&c| g.face(c).is_none()).collect();
    if !hidden.is_empty() {
        ctx.reveal_public(hidden.clone());
    }
    shown.extend(hidden);
    if !shown.is_empty() {
        want(g, Pending::Learn { cards: shown });
    }
}

/// D3.2.3–D3.2.4.
fn finish_turn(g: &mut Driftwake, ctx: &mut Ctx) {
    merc_turn(g, ctx);
    g.tally.turns.push(g.players.iter().map(|p| p.prestige).collect());
    let win = g.cfg.win_prestige.unwrap_or(rules::WIN_PRESTIGE);
    let over = match g.mode() {
        Mode::Solo => g.turn >= rules::SOLO_ROUNDS,
        _ => g.players.iter().any(|p| p.prestige >= win),
    };
    if over {
        g.phase = Phase::Over;
        return;
    }
    start_turn(g, (g.mission_leader + 1) % g.seats);
}

fn start_turn(g: &mut Driftwake, seat: Seat) {
    g.mission_leader = seat;
    g.turn += 1;
    g.feats = vec![Feats::default(); g.seats as usize];
    g.event(Event::Turn { seat, turn: g.turn });
    g.phase = Phase::Planning { negotiated: 0, swapped: false };
}

/// Runs the table on until a player must decide or the table must work.
pub fn advance(g: &mut Driftwake, ctx: &mut Ctx) {
    for _ in 0..1000 {
        if g.pending.is_some() || g.phase == Phase::Over || g.revoked.is_some() {
            return;
        }
        match &g.phase {
            Phase::Keep { left } if left.is_empty() => start_turn(g, g.mission_leader),
            Phase::Objectives { left } if left.is_empty() => finish_turn(g, ctx),
            Phase::Rewards { bonus, .. } if bonus.is_empty() => {
                if start_clean_up(g, ctx).is_err() {
                    return;
                }
            }
            Phase::Rewards { bonus, .. } if bonus.first().is_some_and(|b| b.left == 0) => {
                set_bonus(g, |_| {});
            }
            // D8.6: with both decks empty there is no bonus card to draw.
            Phase::Rewards { bonus, .. }
                if bonus.first().is_some_and(|b| b.ship_part.is_none() && b.crew.is_none())
                    && g.zones.is_empty(Zone::CrewDeck)
                    && g.ship_parts.is_empty() =>
            {
                set_bonus(g, |b| b.left = 0);
            }
            Phase::Execute { .. } => {
                if !run::step(g, ctx) {
                    return;
                }
            }
            _ => return,
        }
    }
}

/// D14.4, D11: once the game is over, shows any card still claimed about, then ranks.
pub fn close(g: &mut Driftwake, ctx: &mut Ctx) {
    if g.phase != Phase::Over || g.outcome.is_some() || g.pending.is_some() {
        return;
    }
    if g.revoked.is_none() {
        let mut hidden: Vec<CardRef> =
            g.claims.iter().flat_map(|c| c.cards.iter().copied()).collect();
        hidden.sort_by_key(|c| c.0);
        hidden.dedup();
        if !hidden.is_empty() {
            ctx.reveal_public(hidden);
            g.pending = Some(Pending::Audit);
            return;
        }
    }
    rank(g);
}

fn rank(g: &mut Driftwake) {
    let cheat = g.revoked;
    if let Some(s) = cheat {
        g.event(Event::Forfeit { seat: s });
    }
    if g.mode() == Mode::Solo {
        let score = g.solo_score();
        let standings = Standings::ranked_by([(0, u8::from(cheat.is_none()), score)]);
        let winners = if cheat.is_none() { vec![0] } else { vec![] };
        g.outcome = Some(Outcome { standings, winners, score: Some(score) });
        return;
    }
    // D11.1–D11.2: 10 Prestige, then net worth; a broken claim ranks last (D14.4).
    // Players at 10 rank by net worth, the rest by Prestige then net worth.
    let key = |s: Seat| {
        let (r, nw) = (i64::from(g.players[s as usize].prestige), g.net_worth(s));
        let won = r >= i64::from(rules::WIN_PRESTIGE);
        let (a, b) = if won { (nw, r) } else { (r, nw) };
        (u8::from(Some(s) != cheat), u8::from(won), a, b)
    };
    let standings = Standings::ranked_by(
        (0..g.seats).map(|s| (s, key(s), i64::from(g.players[s as usize].prestige))),
    );
    let winners: Vec<Seat> = standings.winners().filter(|&s| Some(s) != cheat).collect();
    g.outcome = Some(Outcome { standings, winners, score: None });
}
