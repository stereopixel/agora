//! Setup (D2), the turn (D3–D5, D8–D11) and the table's bookkeeping: drawing, refills, the
//! Board and the Yard. Execution (D6–D7) is `run.rs`.

use crate::cards::{self, AMBITION_BASE, CREW_BASE, Kind, Mod};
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
        let to = if f.0 >= AMBITION_BASE {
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
                renown: 0,
                scrip: rules::START_SCRIP,
                modules: vec![],
                kinds: [0; 7],
                crew: vec![],
                claimed: vec![],
            })
            .collect(),
        jobs: Pool::default(),
        job_discard: vec![],
        board: vec![None; rules::BOARD],
        modules: Pool { pool: (0..cards::MODULES.len() as u8).collect(), bottom: vec![] },
        yard: vec![None; rules::YARD_MODULES],
        captain: 0,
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
    };
    // D13.4: solo may leave the 4-dice jobs out.
    let big = |j: &cards::JobDef| mode(seats) == Mode::Solo && cfg.no_big_jobs && j.dice == 4;
    g.jobs.pool = cards::JOBS.iter().filter(|j| !big(j)).map(|j| j.id).collect();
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
    shown.extend(g.zones.deal(Zone::CrewDeck, Zone::CrewRow, rules::YARD_CREW)?);
    ctx.reveal_public(shown);
    for s in 0..seats {
        let hand = g.zones.deal(Zone::Draw(s), Zone::Hand(s), rules::HAND)?;
        ctx.reveal_to(s, hand);
        let amb = g.zones.deal(Zone::AmbDeck, Zone::Ambitions(s), 3)?;
        ctx.reveal_to(s, amb);
    }
    // Board draws (with room for D2.3's redraws), the Yard, then the first-Captain dice.
    ctx.random(BIG, 3 * rules::BOARD as u32);
    ctx.random(BIG, rules::YARD_MODULES as u32);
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
            let (jobs, yard) = (first(), rnd.get(1).copied().unwrap_or(&[]));
            for (i, &v) in yard.iter().enumerate() {
                g.yard[i] = g.modules.draw(v);
            }
            let tied: Vec<Seat> = if g.seats > 1 {
                first_captain(g, (0..g.seats).collect(), rnd.get(2).copied().unwrap_or(&[]))
            } else {
                vec![0]
            };
            setup_jobs(g, jobs, tied, ctx);
        }
        Pending::SetupJobs { tied } => setup_jobs(g, first(), tied, ctx),
        Pending::FirstRoll { tied } => {
            let tied = first_captain(g, tied, first());
            after_setup(g, tied, ctx);
        }
        Pending::Dealt => {}
        Pending::Learn { cards } => {
            for c in cards {
                learn_pk(g, c, pk);
            }
        }
        Pending::Jobs { slots } => {
            for (&slot, &v) in slots.iter().zip(first()) {
                g.board[slot as usize] = draw_job(g, v);
            }
        }
        Pending::Modules { slots } => {
            for (&slot, &v) in slots.iter().zip(first()) {
                g.yard[slot as usize] = g.modules.draw(v);
            }
        }
        Pending::BonusModule => {
            let m = first().first().and_then(|&v| g.modules.draw(v));
            if let Phase::Rewards { bonus, .. } = &mut g.phase
                && let Some(b) = bonus.first_mut()
            {
                match m {
                    Some(m) => b.module = Some(m),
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
            let s = g.captain;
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
fn first_captain(g: &mut Driftwake, seats: Vec<Seat>, values: &[u32]) -> Vec<Seat> {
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
        g.event(Event::FirstCaptain { seat: tied[0], dice });
    }
    tied
}

/// D2.3: fills the Board, putting back any job with more than two dice.
fn setup_jobs(g: &mut Driftwake, values: &[u32], tied: Vec<Seat>, ctx: &mut Ctx) {
    let mut vals = values.iter();
    for slot in 0..rules::BOARD {
        while g.board[slot].is_none() {
            let Some(&v) = vals.next() else {
                ctx.random(BIG, 3 * rules::BOARD as u32);
                g.pending = Some(Pending::SetupJobs { tied });
                return;
            };
            let Some(j) = g.jobs.draw(v) else { break };
            if cards::job_def(j).dice > rules::SETUP_DICE {
                g.jobs.pool.push(j);
                g.jobs.pool.sort_unstable();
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
    g.captain = tied.first().copied().unwrap_or(0);
    g.phase = Phase::Keep { left: SeatSet::all(g.seats) };
}

fn draw_job(g: &mut Driftwake, v: u32) -> Option<u8> {
    reform_jobs(g);
    let j = g.jobs.draw(v);
    reform_jobs(g);
    j
}

/// D8.6: the moment the job deck runs out, the discard pile is shuffled to form it again.
fn reform_jobs(g: &mut Driftwake) {
    if g.jobs.is_empty() {
        g.jobs.pool = std::mem::take(&mut g.job_discard);
        g.jobs.pool.sort_unstable();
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
            let Action::KeepAmbitions { drop } = a else { return Err(wrong()) };
            if !left.contains(seat) || !g.zones.contains(Zone::Ambitions(seat), *drop) {
                return Err(err("not_yours", "that isn't one of your ambitions"));
            }
            g.zones.move_card(*drop, Zone::Ambitions(seat), Zone::AmbDeck)?;
            left.remove(seat);
            g.phase = Phase::Keep { left };
            Ok(())
        }
        Phase::Planning { negotiated, swapped } => planning(g, seat, a, negotiated, swapped, ctx),
        Phase::Negotiate { .. } => negotiate(g, seat, a, ctx),
        Phase::HoldDock { keep, replaced } => hold_dock(g, seat, a, keep, replaced, ctx),
        Phase::Execute { .. } => run::act(g, seat, a, faces, ctx),
        Phase::Rewards { .. } => bonus_act(g, seat, a, ctx),
        Phase::Refit { seat: s, back } => {
            let Action::Remove { module } = a else { return Err(wrong()) };
            if s != seat || usize::from(*module) >= rules::SOCKETS {
                return Err(err("socket", "pick one of your four installed modules"));
            }
            let m = g.players[seat as usize].modules.remove(*module as usize);
            g.event(Event::Removed { seat, module: m });
            g.feats[seat as usize].refit = true;
            g.phase = *back;
            Ok(())
        }
        Phase::Buying { swapped } => buying(g, seat, a, swapped, faces, ctx),
        Phase::Ambitions { mut left } => {
            let Action::Claim { cards } = a else { return Err(wrong()) };
            let ids: Vec<CardRef> = cards.iter().map(|s| s.card).collect();
            if !distinct(&ids) {
                return Err(err("twice", "each ambition once"));
            }
            for &s in cards {
                let face = check(g, Zone::Ambitions(seat), s, faces)?;
                let amb = cards::ambition_of_face(face)
                    .ok_or_else(|| err("not_ambition", "not an ambition"))?;
                if !g.met(seat, amb.goal) {
                    return Err(err("not_met", "that ambition isn't met this turn"));
                }
            }
            for &s in cards {
                g.learn(s.card, s.face);
                g.zones.move_card(s.card, Zone::Ambitions(seat), Zone::Claimed(seat))?;
                let id = (s.face - AMBITION_BASE) as u8;
                let p = &mut g.players[seat as usize];
                p.claimed.push(id);
                p.renown = p.renown.saturating_add(1);
                g.event(Event::Claimed { seat, ambition: id });
            }
            left.remove(seat);
            g.phase = Phase::Ambitions { left };
            Ok(())
        }
    }
}

fn job_at(g: &Driftwake, slot: u8) -> RuleResult<u8> {
    g.board.get(slot as usize).copied().flatten().ok_or_else(|| err("no_job", "no job there"))
}

/// D4.1, D4.4.4: a face-up job goes under the deck and is replaced.
fn swap_job(g: &mut Driftwake, seat: Seat, slot: u8, paid: bool, ctx: &mut Ctx) -> RuleResult<()> {
    let job = job_at(g, slot)?;
    if paid {
        let p = &mut g.players[seat as usize];
        if p.scrip < 1 {
            return Err(err("scrip", "swapping a job costs 1 Scrip"));
        }
        p.scrip -= 1;
    }
    g.jobs.bottom.push(job);
    g.board[slot as usize] = None;
    g.event(Event::SwappedJob { seat, job, paid });
    ctx.random(BIG, 1);
    want(g, Pending::Jobs { slots: vec![slot] });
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
        Action::SwapJob { slot } => {
            if swapped {
                return Err(err("swapped", "you have swapped a job this turn"));
            }
            swap_job(g, seat, slot, true, ctx)?;
            g.phase = Phase::Planning { negotiated, swapped: true };
            Ok(())
        }
        Action::HoldDock => {
            g.event(Event::HeldDock { seat });
            let n = g.zones.len(Zone::AmbDeck).min(2);
            let got = g.zones.deal(Zone::AmbDeck, Zone::Ambitions(seat), n)?;
            if !got.is_empty() {
                ctx.reveal_to(seat, got);
                want(g, Pending::Dealt);
            }
            g.players[seat as usize].scrip += 1;
            g.phase = Phase::HoldDock { keep: n == 2, replaced: false };
            Ok(())
        }
        Action::Solo { slot } => {
            let job = job_at(g, slot)?;
            run::launch(g, slot, job, vec![solo_share(seat, job)], vec![seat]);
            Ok(())
        }
        Action::Negotiate { slot } => {
            job_at(g, slot)?;
            if g.seats < 2 {
                return Err(err("alone", "there is no one to negotiate with"));
            }
            if negotiated >= rules::NEGOTIATIONS {
                return Err(err("negotiated", "two negotiations this turn: go alone or hold dock"));
            }
            let job = job_at(g, slot)?;
            g.event(Event::Negotiating { seat, job });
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

fn solo_share(seat: Seat, job: u8) -> Share {
    let j = cards::job_def(job);
    Share { seat, renown: j.renown, scrip: j.scrip, bonus: j.bonus, dice: j.dice }
}

fn negotiate(g: &mut Driftwake, seat: Seat, a: &Action, ctx: &mut Ctx) -> RuleResult<()> {
    let _ = ctx;
    let Phase::Negotiate { slot, negotiated, swapped, mut proposals, mut next, mut authored } =
        g.phase.clone()
    else {
        return Err(wrong());
    };
    let job = job_at(g, slot)?;
    let captain = g.captain;
    match a {
        Action::Propose { shares } => {
            let j = cards::job_def(job);
            let seats: Vec<Seat> = shares.iter().map(|s| s.seat).collect();
            let sum = |f: fn(&Share) -> u8| shares.iter().map(|s| u16::from(f(s))).sum::<u16>();
            if !distinct(&seats) || seats.iter().any(|&s| s >= g.seats) {
                return Err(err("terms", "name each player once"));
            }
            if !seats.contains(&captain) || seats.len() < 2 || !seats.contains(&seat) {
                return Err(err("terms", "terms name the Captain, you and at least one ally"));
            }
            // D5.1: every reward and every die goes to someone.
            if sum(|s| s.renown) != u16::from(j.renown)
                || sum(|s| s.scrip) != u16::from(j.scrip)
                || sum(|s| s.bonus) != u16::from(j.bonus)
                || sum(|s| s.dice) != u16::from(j.dice)
            {
                return Err(err("terms", "share out exactly what the job gives"));
            }
            if authored[seat as usize] >= rules::PROPOSALS {
                return Err(err("proposals", "you have proposed enough for this job"));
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
            if seat != captain {
                return Err(err("captain", "only the Captain launches"));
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
            g.event(Event::Launched { job, shares: shares.clone() });
            run::launch(g, slot, job, shares, order.clone());
            return Ok(());
        }
        Action::GoSolo => {
            if seat != captain {
                return Err(err("captain", "only the Captain decides"));
            }
            run::launch(g, slot, job, vec![solo_share(seat, job)], vec![seat]);
            return Ok(());
        }
        Action::GiveUp => {
            if seat != captain {
                return Err(err("captain", "only the Captain decides"));
            }
            g.event(Event::GaveUp { seat, job });
            g.phase = Phase::Planning { negotiated, swapped };
            return Ok(());
        }
        _ => return Err(wrong()),
    }
    g.phase = Phase::Negotiate { slot, negotiated, swapped, proposals, next, authored };
    Ok(())
}

fn hold_dock(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    keep: bool,
    replaced: bool,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match *a {
        Action::KeepAmbitions { drop } if keep => {
            // D4.4.1: one of the two drawn; the newest two are the last in the zone.
            let held = g.zones.cards(Zone::Ambitions(seat));
            let drawn = &held[held.len().saturating_sub(2)..];
            if !drawn.contains(&drop) {
                return Err(err("not_drawn", "put back one of the two you drew"));
            }
            g.zones.move_card(drop, Zone::Ambitions(seat), Zone::AmbDeck)?;
            g.phase = Phase::HoldDock { keep: false, replaced };
            Ok(())
        }
        Action::SwapJob { slot } if !keep && !replaced => {
            swap_job(g, seat, slot, false, ctx)?;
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

/// D9.2, D9.3: installs a module, with its cards; a fifth asks which to remove.
pub(crate) fn install(g: &mut Driftwake, seat: Seat, m: u8) {
    for &k in cards::module_def(m).adds {
        g.gain(seat, k);
    }
    g.players[seat as usize].modules.push(m);
    g.feats[seat as usize].installed = true;
    g.event(Event::Installed { seat, module: m });
    if g.players[seat as usize].modules.len() > rules::SOCKETS {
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

/// Turns up a crew card into the Yard (D9.1).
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

fn restock_module(g: &mut Driftwake, slot: u8, ctx: &mut Ctx) {
    g.yard[slot as usize] = None;
    if !g.modules.is_empty() {
        ctx.random(BIG, 1);
        want(g, Pending::Modules { slots: vec![slot] });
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
    let module_at = |g: &Driftwake, slot: u8| {
        g.yard
            .get(slot as usize)
            .copied()
            .flatten()
            .ok_or_else(|| err("no_module", "no module there"))
    };
    match *a {
        Action::BuyModule { slot } => {
            let m = module_at(g, slot)?;
            let cost = u16::from(cards::module_def(m).cost);
            let p = &mut g.players[seat as usize];
            if p.scrip < cost {
                return Err(err("scrip", "not enough Scrip"));
            }
            p.scrip -= cost;
            g.event(Event::Bought { seat, module: Some(m), crew: None });
            restock_module(g, slot, ctx);
            install(g, seat, m);
        }
        Action::BuyCrew { card } => {
            let c = crew_card(g, card, Zone::CrewRow)?;
            let cost = u16::from(cards::crew_def(c).cost);
            let p = &mut g.players[seat as usize];
            if p.scrip < cost {
                return Err(err("scrip", "not enough Scrip"));
            }
            p.scrip -= cost;
            p.crew.push(c);
            g.zones.move_card(card, Zone::CrewRow, Zone::Discard(seat))?;
            g.event(Event::Bought { seat, module: None, crew: Some(c) });
            restock_crew(g, ctx);
        }
        Action::SwapModule { slot } | Action::Clear { slot } => {
            let m = module_at(g, slot)?;
            let clear = matches!(a, Action::Clear { .. });
            if clear {
                if g.mode() != Mode::Solo || !cards::module_def(m).ability.mentions_allies() {
                    return Err(err("clear", "only an ally module, playing solo"));
                }
            } else {
                if swapped {
                    return Err(err("swapped", "you have swapped in the Yard this turn"));
                }
                let p = &mut g.players[seat as usize];
                if p.scrip < 1 {
                    return Err(err("scrip", "swapping costs 1 Scrip"));
                }
                p.scrip -= 1;
            }
            g.modules.bottom.push(m);
            restock_module(g, slot, ctx);
            if !clear {
                g.phase = Phase::Buying { swapped: true };
            }
        }
        Action::SwapCrew { card } => {
            crew_card(g, card, Zone::CrewRow)?;
            if swapped {
                return Err(err("swapped", "you have swapped in the Yard this turn"));
            }
            let p = &mut g.players[seat as usize];
            if p.scrip < 1 {
                return Err(err("scrip", "swapping costs 1 Scrip"));
            }
            p.scrip -= 1;
            restock_crew(g, ctx);
            g.zones.move_card(card, Zone::CrewRow, Zone::CrewDeck)?;
            g.phase = Phase::Buying { swapped: true };
        }
        Action::Done => {
            // D3.2.1: the Captain's hand is shown as it is discarded.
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
    let waiting = b.module.is_some() || b.crew.is_some();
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
                if g.modules.is_empty() {
                    return Err(err("empty", "the module deck is empty"));
                }
                ctx.random(BIG, 1);
                want(g, Pending::BonusModule);
            }
        }
        Action::BonusKeep { keep } if waiting => {
            if let Some(card) = b.crew {
                let to = if keep { Zone::Discard(seat) } else { Zone::CrewDeck };
                g.zones.move_card(card, Zone::Bonus, to)?;
                if keep && let Some(f) = g.face(card).and_then(cards::crew_of_face) {
                    g.players[seat as usize].crew.push(f.id);
                    g.event(Event::Bought { seat, module: None, crew: Some(f.id) });
                }
            }
            let module = b.module;
            set_bonus(g, |b| {
                b.crew = None;
                b.module = None;
                b.left = b.left.saturating_sub(1);
            });
            if let Some(m) = module {
                if keep {
                    install(g, seat, m);
                } else {
                    g.modules.bottom.push(m);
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
        if b.left == 0 && b.crew.is_none() && b.module.is_none() {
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
    g.job_discard.push(run.job);
    g.board[run.slot as usize] = None;
    for s in run.seats().filter(|&s| s != g.captain).collect::<Vec<_>>() {
        let n = g.hand_limit(s);
        g.draw(s, n, ctx);
    }
    g.phase = Phase::Buying { swapped: false };
    ctx.random(BIG, 1);
    want(g, Pending::Jobs { slots: vec![run.slot] });
    Ok(())
}

/// D3.2.1–D3.2.2: the Captain draws a fresh hand; then ambitions.
fn end_turn(g: &mut Driftwake, ctx: &mut Ctx) -> RuleResult<()> {
    let s = g.captain;
    g.zones.move_all(Zone::Hand(s), Zone::Discard(s));
    let n = g.hand_limit(s);
    g.draw(s, n, ctx);
    let left: SeatSet = (0..g.seats).filter(|&x| g.may_claim(x)).collect();
    g.phase = Phase::Ambitions { left };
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
    let over = match g.mode() {
        Mode::Solo => g.turn >= rules::SOLO_ROUNDS,
        _ => g.players.iter().any(|p| p.renown >= rules::WIN_RENOWN),
    };
    if over {
        g.phase = Phase::Over;
        return;
    }
    start_turn(g, (g.captain + 1) % g.seats);
}

fn start_turn(g: &mut Driftwake, seat: Seat) {
    g.captain = seat;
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
            Phase::Keep { left } if left.is_empty() => start_turn(g, g.captain),
            Phase::Ambitions { left } if left.is_empty() => finish_turn(g, ctx),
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
                if bonus.first().is_some_and(|b| b.module.is_none() && b.crew.is_none())
                    && g.zones.is_empty(Zone::CrewDeck)
                    && g.modules.is_empty() =>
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
    // D11.1–D11.2: 10 Renown, then net worth; a broken claim ranks last (D14.4).
    // Players at 10 rank by net worth, the rest by Renown then net worth.
    let key = |s: Seat| {
        let (r, nw) = (i64::from(g.players[s as usize].renown), g.net_worth(s));
        let won = r >= i64::from(rules::WIN_RENOWN);
        let (a, b) = if won { (nw, r) } else { (r, nw) };
        (u8::from(Some(s) != cheat), u8::from(won), a, b)
    };
    let standings = Standings::ranked_by(
        (0..g.seats).map(|s| (s, key(s), i64::from(g.players[s as usize].renown))),
    );
    let winners: Vec<Seat> = standings.winners().filter(|&s| Some(s) != cheat).collect();
    g.outcome = Some(Outcome { standings, winners, score: None });
}
