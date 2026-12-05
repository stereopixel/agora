//! Legal actions (tried on a copy of the table, reading faces as the seat knows them) and the
//! bot that practice tables and handed-over seats use. The bot is greedy and never loops: every
//! play spends a card or a once-per-contract ability, and it proposes at most once per contract.

use crate::cards::{self, Crew, Kind, Mod, REQS, Req};
use crate::{Ability, Action, Driftwake, How, Mode, Phase, Prompt, Share, Shown, Stage, Zone, run};
use agora_core::{CardRef, Ctx, Seat, SeatKnowledge};

pub fn legal(g: &Driftwake, sk: &SeatKnowledge) -> Vec<Action> {
    if !g.deciding().contains(sk.seat) {
        return vec![];
    }
    let mut out: Vec<Action> = vec![];
    for a in candidates(g, sk) {
        if !out.contains(&a) && try_act(g, sk, &a).is_some() {
            out.push(a);
        }
    }
    out
}

/// Tries `a` on a copy, reading faces as this seat knows them.
fn try_act(g: &Driftwake, sk: &SeatKnowledge, a: &Action) -> Option<Driftwake> {
    let mut c = g.clone();
    let faces = |x: CardRef| sk.get(x);
    c.act(sk.seat, a, &faces, &mut Ctx::new()).ok().map(|_| c)
}

fn mine(sk: &SeatKnowledge, cards: &[CardRef]) -> Vec<Shown> {
    cards.iter().filter_map(|&c| sk.get(c).map(|f| Shown { card: c, face: f.0 })).collect()
}

fn hand(g: &Driftwake, sk: &SeatKnowledge) -> Vec<Shown> {
    mine(sk, g.hand(sk.seat))
}

/// Shares a contract's rewards and dice out evenly, the Mission Leader first (D5.1).
pub fn split(contract: u8, seats: &[Seat]) -> Vec<Share> {
    let j = cards::contract_def(contract);
    let mut out: Vec<Share> = seats
        .iter()
        .map(|&seat| Share { seat, prestige: 0, credits: 0, bonus: 0, dice: 0 })
        .collect();
    let n = out.len();
    // Rewards go round from the first ally, dice from the Mission Leader: an ally is paid for the risk.
    for i in 0..j.prestige as usize {
        out[(i + 1) % n].prestige += 1;
    }
    for i in 0..j.credits as usize {
        out[(i + 1) % n].credits += 1;
    }
    for i in 0..j.bonus as usize {
        out[(i + 1) % n].bonus += 1;
    }
    for i in 0..j.dice as usize {
        out[i % n].dice += 1;
    }
    out
}

/// The bot Mission Leader's terms: each ally is paid a Credits (a Prestige if the contract pays none) for its
/// help and carries no dice; the Mission Leader keeps the rest, and the risk.
pub fn offer(contract: u8, team: &[Seat]) -> Vec<Share> {
    let j = cards::contract_def(contract);
    let mut out: Vec<Share> = team
        .iter()
        .map(|&seat| Share { seat, prestige: 0, credits: 0, bonus: 0, dice: 0 })
        .collect();
    let (mut prestige, mut credits) = (j.prestige, j.credits);
    for sh in out.iter_mut().skip(1) {
        if credits > 0 {
            sh.credits = 1;
            credits -= 1;
        } else if prestige > 0 {
            sh.prestige = 1;
            prestige -= 1;
        }
    }
    out[0].prestige = prestige;
    out[0].credits = credits;
    out[0].bonus = j.bonus;
    out[0].dice = j.dice;
    out
}

/// Ways to play a card worth trying (D7.9's choices).
fn hows(g: &Driftwake, sk: &SeatKnowledge, card: Shown) -> Vec<How> {
    let base = How::default();
    let Some(c) = cards::crew_of_face(card.face) else {
        let mut v = vec![base.clone()];
        if card.face == Kind::Damage1.id().0 {
            v.push(How { ram: true, ..base });
        }
        return v;
    };
    let seat = sk.seat;
    let others: Vec<Shown> = hand(g, sk).into_iter().filter(|h| h.card != card.card).collect();
    let dice = g.run().and_then(|r| r.work(seat)).map(|w| w.dice.clone()).unwrap_or_default();
    let reqs = || REQS.iter().map(|&r| How { req: Some(r), ..How::default() });
    match c.ability {
        Crew::DaceFerrow | Crew::MiraSelk => reqs().collect(),
        Crew::BrisaKolt => {
            let mut v = vec![];
            for r in REQS {
                if others.is_empty() {
                    v.push(How { req: Some(r), ..How::default() });
                }
                for t in &others {
                    v.push(How { req: Some(r), trash: Some(*t), ..How::default() });
                }
            }
            v
        }
        Crew::NimHalvard => {
            let mut v: Vec<How> =
                others.iter().map(|t| How { trash: Some(*t), ..How::default() }).collect();
            v.push(base);
            v
        }
        Crew::HobDarrow | Crew::TessHallam | Crew::RuckDunmore => {
            vec![base.clone(), How { alt: true, ..base }]
        }
        Crew::Bastion7 => {
            let mut v: Vec<How> =
                (0..dice.len() as u8).map(|d| How { die: Some(d), ..How::default() }).collect();
            v.push(base);
            v
        }
        Crew::Cipher => {
            let high: Vec<u8> = (0..dice.len() as u8)
                .filter(|&d| dice[d as usize].face == 2 && !dice[d as usize].negated)
                .collect();
            let mut v = vec![base.clone()];
            if !high.is_empty() {
                v.push(How { dice: high, ..base });
            }
            v
        }
        Crew::WrenAshby => {
            let misses: Vec<Shown> =
                others.iter().copied().filter(|h| h.face == Kind::Miss.id().0).collect();
            let mut v = vec![base.clone()];
            if !misses.is_empty() {
                v.push(How { cards: misses, ..base.clone() });
            }
            v.extend(others.iter().map(|o| How { cards: vec![*o], ..base.clone() }));
            v
        }
        Crew::Relay4 => {
            let mut v = vec![base.clone()];
            for z in [Zone::Play(seat), Zone::Discard(seat)] {
                for &x in g.zones.cards(z) {
                    if x != card.card && g.face(x).is_some_and(|f| cards::crew_of_face(f).is_some())
                    {
                        v.push(How { crew: Some(x), ..base.clone() });
                    }
                }
            }
            v
        }
        _ => vec![base],
    }
}

fn abilities(g: &Driftwake, sk: &SeatKnowledge) -> Vec<Ability> {
    let p = &g.players[sk.seat as usize];
    let h = hand(g, sk);
    let of = |k: Kind| -> Vec<Shown> { h.iter().copied().filter(|s| s.face == k.id().0).collect() };
    let d1 = of(Kind::Damage1);
    let d2 = of(Kind::Damage2);
    let mut v = vec![];
    for &m in &p.ship_parts {
        match cards::ship_part_def(m).ability {
            Mod::ShadeBattery => {
                if let (Some(a), Some(b)) = (d1.first(), d2.first()) {
                    v.push(Ability::ShadeBattery { cards: vec![*a, *b] });
                }
            }
            Mod::TwinTurrets if d1.len() >= 2 => {
                v.push(Ability::TwinTurrets { cards: d1[..2].to_vec() });
            }
            Mod::PatchWall if h.len() >= 2 => {
                let mut sorted = h.clone();
                sorted.sort_by_key(|s| u8::from(s.face != Kind::Miss.id().0));
                v.push(Ability::PatchWall { cards: sorted[..2].to_vec() });
            }
            Mod::TwinPress => {
                for k in cards::KINDS {
                    let same = of(k);
                    if same.len() >= 2 {
                        for to in [Kind::Shield, Kind::Thruster, Kind::Reactor, Kind::Damage1] {
                            v.push(Ability::TwinPress {
                                cards: same[..2].to_vec(),
                                kind: to,
                                how: How::default(),
                            });
                        }
                    }
                }
            }
            Mod::OverchargeCell => v.extend(d1.first().map(|&c| Ability::Overcharge { card: c })),
            Mod::SlugDriver => v.extend(d1.first().map(|&c| Ability::SlugDriver { card: c })),
            Mod::HiveRack => v.extend(d1.first().map(|&c| Ability::HiveRack { card: c })),
            Mod::GraftHull => {
                let misses = of(Kind::Miss);
                v.extend(misses.first().or(h.first()).map(|&c| Ability::GraftHull { card: c }));
            }
            Mod::RelayStack | Mod::Chaser => {
                let misses = of(Kind::Miss);
                let pick: Vec<Shown> =
                    if misses.is_empty() { h.iter().take(1).copied().collect() } else { misses };
                if !pick.is_empty() {
                    let cards = pick.into_iter().take(3).collect();
                    v.push(if cards::ship_part_def(m).ability == Mod::Chaser {
                        Ability::Chaser { cards }
                    } else {
                        Ability::RelayStack { cards }
                    });
                }
            }
            Mod::MirrorBay => {
                for &c in g.zones.cards(Zone::Play(sk.seat)) {
                    if let Some(f) = g.face(c)
                        && cards::crew_of_face(f).is_some()
                    {
                        for how in hows(g, sk, Shown { card: c, face: f }) {
                            v.push(Ability::MirrorBay { card: c, how });
                        }
                    }
                }
            }
            _ => {}
        }
    }
    v
}

fn candidates(g: &Driftwake, sk: &SeatKnowledge) -> Vec<Action> {
    let seat = sk.seat;
    let slots = || (0..g.board.len() as u8).filter(|&s| g.board[s as usize].is_some());
    let mut v = vec![];
    match &g.phase {
        Phase::Keep { .. } => {
            for &c in g.zones.cards(Zone::Objectives(seat)) {
                v.push(Action::KeepObjectives { drop: c });
            }
        }
        Phase::Planning { .. } => {
            v.push(Action::StayAtBase);
            for s in slots() {
                v.push(Action::Solo { slot: s });
                v.push(Action::Negotiate { slot: s });
                v.push(Action::SwapContract { slot: s });
            }
        }
        Phase::Negotiate { slot, proposals, .. } => {
            v.push(Action::GoSolo);
            v.push(Action::GiveUp);
            for p in proposals {
                v.push(Action::Accept { id: p.id });
                v.push(Action::Decline { id: p.id });
                let mut order: Vec<Seat> = vec![g.mission_leader];
                order.extend(p.shares.iter().map(|s| s.seat).filter(|&s| s != g.mission_leader));
                v.push(Action::Launch { id: p.id, order });
            }
            if let Some(contract) = g.board[*slot as usize] {
                if seat == g.mission_leader {
                    for team in teams(g).into_iter().filter(|t| t.len() > 1) {
                        v.push(Action::Propose { shares: offer(contract, &team) });
                    }
                }
                for o in (0..g.seats).filter(|&o| o != g.mission_leader) {
                    let mut seats = vec![g.mission_leader, o];
                    if seat != g.mission_leader && seat != o {
                        seats.push(seat);
                    }
                    v.push(Action::Propose { shares: split(contract, &seats) });
                }
                let all: Vec<Seat> = std::iter::once(g.mission_leader)
                    .chain((0..g.seats).filter(|&o| o != g.mission_leader))
                    .collect();
                v.push(Action::Propose { shares: split(contract, &all) });
            }
        }
        Phase::StayAtBase { .. } => {
            for &c in g.zones.cards(Zone::Objectives(seat)) {
                v.push(Action::KeepObjectives { drop: c });
            }
            v.push(Action::Done);
            for s in slots() {
                v.push(Action::SwapContract { slot: s });
            }
        }
        Phase::Execute { run } => {
            if let Some(p) = run.prompts.first() {
                match p {
                    Prompt::Peek { .. } => {
                        for c in mine(sk, g.zones.cards(Zone::Peek(seat))) {
                            for how in hows(g, sk, c) {
                                v.push(Action::Pick { card: Some(c), how });
                            }
                        }
                    }
                    Prompt::Search { .. } => {
                        for c in mine(sk, g.zones.cards(Zone::Draw(seat))) {
                            for how in hows(g, sk, c) {
                                v.push(Action::Pick { card: Some(c), how });
                            }
                        }
                    }
                    Prompt::Cobb { cards, .. } => {
                        let held: Vec<Shown> = mine(sk, cards)
                            .into_iter()
                            .filter(|c| g.zones.contains(Zone::Hand(seat), c.card))
                            .collect();
                        let damage: Vec<Shown> = held
                            .into_iter()
                            .filter(|c| Kind::from_face(c.face).is_some_and(Kind::is_damage))
                            .collect();
                        // Honest only (D14.4): "none" when neither is a Damage card.
                        if damage.is_empty() {
                            v.push(Action::Pick { card: None, how: How::default() });
                        }
                        for c in damage {
                            v.push(Action::Pick { card: Some(c), how: How::default() });
                        }
                    }
                    Prompt::Pell { .. } => {
                        v.push(Action::Trash { card: None });
                        for c in hand(g, sk) {
                            v.push(Action::Trash { card: Some(c) });
                        }
                    }
                }
                return v;
            }
            match run.stage {
                Stage::Ready => {
                    let p = &g.players[seat as usize];
                    let h = hand(g, sk);
                    // Honest claims only (D14.4).
                    let claims: Vec<Mod> = p
                        .ship_parts
                        .iter()
                        .filter_map(|&m| {
                            let a = cards::ship_part_def(m).ability;
                            let (kinds, _) = a.none_in_hand()?;
                            let none = h.iter().all(|c| {
                                !Kind::from_face(c.face).is_some_and(|k| kinds.contains(&k))
                            });
                            none.then_some(a)
                        })
                        .collect();
                    for fewer in [false, true] {
                        v.push(Action::Ready { fewer, claims: claims.clone() });
                        v.push(Action::Ready { fewer, claims: vec![] });
                    }
                }
                Stage::Play => {
                    for c in hand(g, sk) {
                        for how in hows(g, sk, c) {
                            v.push(Action::Play { card: c, how });
                        }
                    }
                    for ability in abilities(g, sk) {
                        v.push(Action::Use { ability });
                    }
                    if g.mode() != Mode::Crew {
                        for c in mine(sk, g.zones.cards(Zone::MercRow)) {
                            for how in hows(g, sk, c) {
                                v.push(Action::Hire { card: c.card, how });
                            }
                        }
                    }
                    v.push(Action::Pass { to: None });
                    if seat == g.mission_leader {
                        for s in run.seats().filter(|&s| s != seat) {
                            v.push(Action::Pass { to: Some(s) });
                        }
                    }
                }
            }
        }
        Phase::Rewards { .. } => {
            v.push(Action::BonusDeck { crew: true });
            v.push(Action::BonusDeck { crew: false });
            v.push(Action::BonusKeep { keep: true });
            v.push(Action::BonusKeep { keep: false });
        }
        Phase::Refit { .. } => {
            for i in 0..crate::rules::SOCKETS as u8 {
                v.push(Action::Remove { ship_part: i });
            }
        }
        Phase::Buying { .. } => {
            v.push(Action::Done);
            for s in 0..g.armory.len() as u8 {
                v.push(Action::BuyShipPart { slot: s });
                v.push(Action::SwapShipPart { slot: s });
                v.push(Action::Clear { slot: s });
            }
            for &c in g.zones.cards(Zone::CrewRow) {
                v.push(Action::BuyCrew { card: c });
                v.push(Action::SwapCrew { card: c });
            }
        }
        Phase::Objectives { .. } => {
            let met: Vec<Shown> = mine(sk, g.zones.cards(Zone::Objectives(seat)))
                .into_iter()
                .filter(|a| cards::objective_of_face(a.face).is_some_and(|d| g.met(seat, d.goal)))
                .collect();
            v.push(Action::Claim { cards: met.clone() });
            v.push(Action::Claim { cards: vec![] });
            for a in met {
                v.push(Action::Claim { cards: vec![a] });
            }
        }
        Phase::Setup | Phase::Over => {}
    }
    v
}

// ---- The bot -------------------------------------------------------------------------------

/// How good the running contract looks to `seat` after a play: what is left of the contract once the cards
/// it could still play are counted (Actions permitting) matters most, then its own hazard, then
/// spare Actions and cards.
fn value(g: &Driftwake, sk: &SeatKnowledge) -> i64 {
    let seat = sk.seat;
    let Some(run) = g.run() else { return 0 };
    let mut left = run::left(g, run).map(i64::from);
    let done: i64 = left.iter().sum();
    let w = run.work(seat);
    let actions = w.map_or(0, |w| i64::from(w.actions));
    let h = hand(g, sk);
    let n = |k: Kind| h.iter().filter(|c| c.face == k.id().0).count() as i64;
    // Each Reactor pays for itself and one more card.
    let mut plays = if actions == 0 { 0 } else { actions + n(Kind::Reactor) };
    let mut take = |req: Req, have: i64, each: i64, plays: &mut i64| {
        let i = req.idx();
        let use_ = have.min(*plays).min((left[i] + each - 1) / each.max(1));
        left[i] = (left[i] - use_ * each).max(0);
        if req != Req::Reactor {
            *plays -= use_;
        }
    };
    take(Req::Reactor, n(Kind::Reactor), 1, &mut plays);
    take(Req::Thruster, n(Kind::Thruster), 1, &mut plays);
    take(Req::Shield, n(Kind::Shield), 1, &mut plays);
    for (k, d) in [(Kind::Damage3, 3), (Kind::Damage2, 2), (Kind::Damage1, 1)] {
        take(Req::Damage, n(k), d, &mut plays);
    }
    let crew = h.iter().filter(|c| cards::crew_of_face(c.face).is_some()).count() as i64;
    take(Req::Crew, crew, 1, &mut plays);
    let left: i64 = left.iter().sum();
    let hazard = w.map_or(0, |w| i64::from(w.hazard())) - n(Kind::Shield).min(plays.max(0));
    let owed = i64::from(run.owe_credits) + 3 * i64::from(run.owe_prestige);
    // The deck's worth: trashing a Miss is good, trashing anything else costs.
    let p = &g.players[seat as usize];
    let deck: i64 = p.kinds.iter().map(|&n| i64::from(n)).sum::<i64>()
        - 2 * i64::from(p.kinds[Kind::Miss.idx()])
        + 2 * p.crew.len() as i64;
    // What is really done counts a little more than what could still be.
    -20 * left - 3 * done - 6 * hazard.max(0) + actions.min(3) + g.hand(seat).len() as i64
        - 4 * owed
        + 12 * deck
}

/// A hand by kind, crew last.
type Held = [i64; 8];

fn held(cards: &[Shown]) -> Held {
    let mut h = [0; 8];
    for c in cards {
        match Kind::from_face(c.face) {
            Some(k) => h[k.idx()] += 1,
            None => h[7] += 1,
        }
    }
    h
}

/// What a seat is likely holding: its own hand, or another's hand size spread over its deck.
fn likely(g: &Driftwake, sk: &SeatKnowledge, seat: Seat) -> Held {
    if seat == sk.seat {
        return held(&hand(g, sk));
    }
    let p = &g.players[seat as usize];
    let n = g.hand(seat).len() as i64;
    let deck = (p.kinds.iter().map(|&k| i64::from(k)).sum::<i64>() + p.crew.len() as i64).max(1);
    let mut h = [0; 8];
    for (i, &k) in p.kinds.iter().enumerate() {
        h[i] = (n * i64::from(k) + deck / 2) / deck;
    }
    h[7] = (n * p.crew.len() as i64 + deck / 2) / deck;
    h
}

/// Plays what `h` allows against `need` (Actions permitting: one to start, a Reactor pays for
/// itself and one more) and returns how many Shields it plays: each blocks a hazard (D7.3), so
/// spare ones go down too.
fn field(h: &Held, need: &mut [i64; 5]) -> i64 {
    let r = h[Kind::Reactor.idx()];
    let mut actions = 1 + r;
    need[Req::Reactor.idx()] -= r;
    let spend = |have: i64, i: usize, each: i64, need: &mut [i64; 5], actions: &mut i64| {
        let n = have.min(*actions).min(((need[i] + each - 1) / each).max(0));
        need[i] -= n * each;
        *actions -= n;
        n
    };
    spend(h[Kind::Thruster.idx()], Req::Thruster.idx(), 1, need, &mut actions);
    let shields = spend(h[Kind::Shield.idx()], Req::Shield.idx(), 1, need, &mut actions);
    for (k, d) in [(Kind::Damage3, 3), (Kind::Damage2, 2), (Kind::Damage1, 1)] {
        spend(h[k.idx()], Req::Damage.idx(), d, need, &mut actions);
    }
    spend(h[7], Req::Crew.idx(), 1, need, &mut actions);
    shields + (h[Kind::Shield.idx()] - shields).min(actions).max(0)
}

/// How a team would do on `contract`: what it would still lack, and the hazard the dice holders could
/// not block (a die averages one).
fn reckon(g: &Driftwake, sk: &SeatKnowledge, contract: u8, shares: &[Share]) -> (i64, i64) {
    let j = cards::contract_def(contract);
    let mut need = j.need.map(i64::from);
    for sh in shares {
        let p = &g.players[sh.seat as usize];
        for (m, r) in [
            (Mod::BlueValve, Req::Reactor),
            (Mod::Bulwark, Req::Shield),
            (Mod::PairVanes, Req::Thruster),
            (Mod::SpinnerGun, Req::Damage),
        ] {
            if p.has(m) {
                need[r.idx()] -= 1;
            }
        }
        if p.has(Mod::LongRail) && j.need[Req::Shield.idx()] == 0 {
            need[Req::Damage.idx()] -= 2;
        }
    }
    let mut hazard = 0;
    for sh in shares {
        let spare = field(&likely(g, sk, sh.seat), &mut need);
        hazard += (i64::from(sh.dice) - spare).max(0);
    }
    // Hired hands (D12.2): the Mission Leader pays from its share, 1 Credits more for each one used.
    if g.mode() != Mode::Crew
        && let Some(mine) = shares.iter().find(|s| s.seat == g.mission_leader)
    {
        let mut budget = i64::from(mine.credits);
        let mut cost = 1 + i64::from(g.merc_round);
        for c in mine_row(g) {
            let Some(k) = Kind::from_face(c) else { continue };
            let Some(r) = k.req() else { continue };
            let i = r.idx();
            if need[i] > 0 && budget >= cost {
                need[i] -= k.damage().max(1) as i64;
                budget -= cost;
                cost += 1;
            }
        }
    }
    (need.iter().map(|&n| n.max(0)).sum(), hazard)
}

fn mine_row(g: &Driftwake) -> Vec<u16> {
    g.zones.cards(Zone::MercRow).iter().filter_map(|&c| g.face(c)).collect()
}

/// A share's worth to its holder if the contract succeeds, less the hazard it carries either way
/// (Credits buys the ship parts and crew that win later contracts).
fn worth(sh: &Share, hazard: i64) -> i64 {
    3 * i64::from(sh.prestige) + i64::from(sh.credits) + 2 * i64::from(sh.bonus) - 3 * hazard
}

/// The teams the Mission Leader might ask: alone, or with any set of the others.
fn teams(g: &Driftwake) -> Vec<Vec<Seat>> {
    let others: Vec<Seat> = (0..g.seats).filter(|&s| s != g.mission_leader).collect();
    (0..1u32 << others.len())
        .map(|mask| {
            std::iter::once(g.mission_leader)
                .chain(
                    others.iter().enumerate().filter(|(i, _)| mask >> i & 1 == 1).map(|(_, &s)| s),
                )
                .collect()
        })
        .collect()
}

/// The Mission Leader's best contract and team: the most it gains from one the team can do in full.
fn plan(g: &Driftwake, sk: &SeatKnowledge, solo_only: bool) -> Option<(u8, Vec<Seat>, i64)> {
    let mut best: Option<(i64, u8, Vec<Seat>)> = None;
    for (slot, contract) in g.board.iter().enumerate().filter_map(|(i, j)| j.map(|j| (i as u8, j)))
    {
        for team in teams(g) {
            if solo_only && team.len() > 1 {
                continue;
            }
            let shares = offer(contract, &team);
            if shares.iter().skip(1).any(|s| worth(s, 0) <= 0) {
                continue;
            }
            let (lack, hazard) = reckon(g, sk, contract, &shares);
            if lack > 0 {
                continue;
            }
            // Each ally's dice are its own risk; the Mission Leader counts the hazard of the dice it holds.
            let mine = shares[0];
            let own_hazard = hazard.min(i64::from(mine.dice));
            let v = worth(&mine, own_hazard);
            // The smaller team on a tie: fewer people to ask.
            if best.as_ref().is_none_or(|(b, _, t)| v > *b || (v == *b && team.len() < t.len())) {
                best = Some((v, slot, team));
            }
        }
    }
    best.filter(|(v, _, _)| *v > 0).map(|(v, s, t)| (s, t, v))
}

/// The Mission Leader's contract and team this turn: the best sure one, or, when every contract on the Dispatch is out
/// of reach (a Board of big contracts only clears when someone tries them), the nearest one with
/// everyone.
fn choice(g: &Driftwake, sk: &SeatKnowledge, solo_only: bool) -> Option<(u8, Vec<Seat>)> {
    if let Some((slot, team, _)) = plan(g, sk, solo_only) {
        return Some((slot, team));
    }
    if solo_only {
        return None;
    }
    let all = teams(g).pop()?;
    g.board
        .iter()
        .enumerate()
        .filter_map(|(i, j)| j.map(|j| (i as u8, j)))
        .map(|(slot, j)| (reckon(g, sk, j, &offer(j, &all)).0, slot))
        .filter(|&(lack, _)| lack <= 2)
        .min()
        .map(|(_, slot)| (slot, all))
}

/// The Dispatch slot this seat is least able to do anything with.
fn worst(g: &Driftwake, sk: &SeatKnowledge) -> Option<u8> {
    g.board
        .iter()
        .enumerate()
        .filter_map(|(i, j)| j.map(|j| (i as u8, j)))
        .max_by_key(|&(s, j)| {
            let all = teams(g).pop().unwrap_or_default();
            let (lack, _) = reckon(g, sk, j, &split(j, &all));
            (lack, cards::contract_def(j).dice, std::cmp::Reverse(s))
        })
        .map(|(s, _)| s)
}

pub fn choose(g: &Driftwake, sk: &SeatKnowledge) -> Option<Action> {
    let legal = legal(g, sk);
    if legal.is_empty() {
        return None;
    }
    let seat = sk.seat;
    let pick = |want: &dyn Fn(&Action) -> bool| legal.iter().find(|a| want(a)).cloned();
    let chosen = match &g.phase {
        Phase::Keep { .. } => legal.last().cloned(),
        Phase::Planning { negotiated, swapped } => match choice(g, sk, *negotiated > 0) {
            Some((slot, team)) if team.len() == 1 => Some(Action::Solo { slot }),
            Some((slot, _)) => Some(Action::Negotiate { slot }),
            None if !*swapped && g.players[seat as usize].credits >= 4 => {
                worst(g, sk).map(|slot| Action::SwapContract { slot })
            }
            None => Some(Action::StayAtBase),
        },
        Phase::Negotiate { proposals, authored, .. } => {
            if seat == g.mission_leader {
                let mine = proposals.iter().find(|p| p.from == seat);
                match mine {
                    Some(p) if p.shares.iter().all(|s| p.accepted.contains(s.seat)) => {
                        pick(&|a| matches!(a, Action::Launch { id, .. } if *id == p.id))
                    }
                    Some(_) => None,
                    None if authored[seat as usize] == 0 => {
                        let contract = match &g.phase {
                            Phase::Negotiate { slot, .. } => g.board[*slot as usize],
                            _ => None,
                        };
                        let team = choice(g, sk, false).map(|(_, t)| t);
                        match (contract, team) {
                            (Some(j), Some(t)) if t.len() > 1 => {
                                let want = offer(j, &t);
                                pick(
                                    &|a| matches!(a, Action::Propose { shares } if *shares == want),
                                )
                            }
                            // Alone, only if this very contract can be done alone.
                            (Some(j), _) => {
                                let mine = offer(j, &[g.mission_leader]);
                                let (lack, hazard) = reckon(g, sk, j, &mine);
                                (lack == 0 && worth(&mine[0], hazard) > 0).then_some(Action::GoSolo)
                            }
                            _ => None,
                        }
                        .or(Some(Action::GiveUp))
                    }
                    None => Some(Action::GiveUp),
                }
            } else {
                proposals
                    .iter()
                    .find(|p| p.shares.iter().any(|s| s.seat == seat) && !p.accepted.contains(seat))
                    .map(|p| {
                        let sh = p.shares.iter().find(|s| s.seat == seat).copied();
                        let contract = match &g.phase {
                            Phase::Negotiate { slot, .. } => g.board[*slot as usize],
                            _ => None,
                        };
                        let (lack, _) = contract.map_or((1, 0), |j| reckon(g, sk, j, &p.shares));
                        // Free help costs nothing; dice are worth carrying only on a contract that
                        // can succeed.
                        let good = sh.is_some_and(|s| {
                            (s.dice == 0 && worth(&s, 0) > 0)
                                || (lack == 0 && worth(&s, i64::from(s.dice)) >= 0)
                        });
                        if good {
                            Action::Accept { id: p.id }
                        } else {
                            Action::Decline { id: p.id }
                        }
                    })
            }
        }
        Phase::StayAtBase { keep, replaced } => {
            if *keep {
                pick(&|a| matches!(a, Action::KeepObjectives { .. }))
            } else if !*replaced {
                // D4.4.4: the free replacement goes on the contract furthest out of reach.
                worst(g, sk).map(|slot| Action::SwapContract { slot }).or(Some(Action::Done))
            } else {
                Some(Action::Done)
            }
        }
        Phase::Execute { run } => match (run.prompts.first(), run.stage) {
            (Some(Prompt::Cobb { .. }), _) => {
                pick(&|a| matches!(a, Action::Pick { card: Some(_), .. }))
                    .or_else(|| pick(&|a| matches!(a, Action::Pick { card: None, .. })))
            }
            (Some(Prompt::Pell { .. }), _) => pick(
                &|a| matches!(a, Action::Trash { card: Some(s) } if s.face == Kind::Miss.id().0),
            )
            .or(Some(Action::Trash { card: None })),
            (Some(_), _) => best(g, sk, &legal),
            (None, Stage::Ready) => {
                let fewer = g.players[seat as usize].has(Mod::ShroudField);
                pick(&|a| matches!(a, Action::Ready { fewer: f, claims } if *f == fewer && !claims.is_empty()))
                    .or_else(|| pick(&|a| matches!(a, Action::Ready { fewer: f, .. } if *f == fewer)))
                    .or_else(|| pick(&|a| matches!(a, Action::Ready { .. })))
            }
            (None, Stage::Play) => best(g, sk, &legal),
        },
        Phase::Rewards { bonus, .. } => match bonus.first() {
            Some(b) if b.ship_part.is_none() && b.crew.is_none() => {
                let crew = g.ship_parts.is_empty();
                pick(&|a| matches!(a, Action::BonusDeck { crew: c } if *c == crew))
                    .or_else(|| pick(&|a| matches!(a, Action::BonusDeck { .. })))
            }
            _ => pick(&|a| matches!(a, Action::BonusKeep { keep: true })),
        },
        Phase::Refit { seat: s, .. } => {
            let mods = &g.players[*s as usize].ship_parts;
            let cheapest = (0..crate::rules::SOCKETS.min(mods.len()))
                .min_by_key(|&i| cards::ship_part_def(mods[i]).cost)
                .unwrap_or(0) as u8;
            Some(Action::Remove { ship_part: cheapest })
        }
        Phase::Buying { .. } => buy(g, seat, &legal),
        Phase::Objectives { .. } => legal.first().cloned(),
        Phase::Setup | Phase::Over => None,
    };
    // Nothing to do (an onlooker during a negotiation): no move.
    chosen.filter(|a| legal.contains(a))
}

/// The play that leaves the contract in the best shape, if better than passing.
fn best(g: &Driftwake, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
    let now = value(g, sk);
    let mut top: Option<(i64, &Action)> = None;
    for a in legal {
        if matches!(a, Action::Pass { .. }) {
            continue;
        }
        let Some(after) = try_act(g, sk, a) else { continue };
        // A card played that changes nothing is still worth playing over a ability that spends
        // the hand: every play uses a card up, so this never loops.
        let v = 2 * value(&after, sk) + i64::from(matches!(a, Action::Play { .. }));
        if top.is_none_or(|(b, _)| v > b) {
            top = Some((v, a));
        }
    }
    match top {
        Some((v, a)) if v > 2 * now || g.run().is_some_and(|r| !r.prompts.is_empty()) => {
            Some(a.clone())
        }
        _ => legal.iter().find(|a| matches!(a, Action::Pass { to: None })).cloned(),
    }
}

fn buy(g: &Driftwake, seat: Seat, legal: &[Action]) -> Option<Action> {
    let p = &g.players[seat as usize];
    let cheapest = p.ship_parts.iter().map(|&m| cards::ship_part_def(m).cost).min().unwrap_or(0);
    let full = p.ship_parts.len() >= crate::rules::SOCKETS;
    let ship_part = legal
        .iter()
        .filter_map(|a| match a {
            Action::BuyShipPart { slot } => {
                let m = g.armory[*slot as usize]?;
                let cost = cards::ship_part_def(m).cost;
                (!full || cost > cheapest + 1).then_some((cost, a))
            }
            _ => None,
        })
        .max_by_key(|&(c, _)| c);
    if let Some((_, a)) = ship_part {
        return Some(a.clone());
    }
    let crew = legal
        .iter()
        .filter_map(|a| match a {
            Action::BuyCrew { card } => {
                let c = g.face(*card).and_then(cards::crew_of_face)?;
                Some((c.cost, a))
            }
            _ => None,
        })
        .max_by_key(|&(c, _)| c);
    if let Some((_, a)) = crew {
        return Some(a.clone());
    }
    Some(Action::Done)
}
