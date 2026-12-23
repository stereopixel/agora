//! A contract, from launch to its end (D6–D8.1): the roll, the start of the contract, the floor, every
//! card and ship part ability (D7), and hired hands (D12).

use crate::cards::{self, Crew, Kind, Mod, REQS, Req};
use crate::claims::Claim;
use crate::flow::{check, trash_from, want};
use crate::objectives::ContractFeat;
use crate::{
    Ability, Action, Bonus, Die, Driftwake, Event, Faces, How, Mode, Pending, Phase, Prompt, Run,
    Share, Shown, Stage, Work, Zone, err,
};
use agora_core::{CardRef, Ctx, RuleError, RuleResult, Seat, distinct};

const DAMAGE: [Kind; 3] = [Kind::Damage1, Kind::Damage2, Kind::Damage3];

/// Ship Parts whose start draw needs "no X in hand" (D7.10.1).
const CLAIMED: [Mod; 4] = [Mod::SpongeCoil, Mod::WardShell, Mod::BoltVanes, Mod::QuadBeam];

fn wk(run: &mut Run, seat: Seat) -> RuleResult<&mut Work> {
    run.work_mut(seat).ok_or_else(|| err("not_in_contract", "you aren't on this contract"))
}

/// D5.4, D4.3: the contract begins; participants with a choice before the roll make it.
pub fn launch(g: &mut Driftwake, slot: u8, contract: u8, shares: Vec<Share>, order: Vec<Seat>) {
    let work = order
        .iter()
        .map(|&s| {
            let assigned = shares.iter().find(|sh| sh.seat == s).map_or(0, |sh| sh.dice);
            let p = &g.players[s as usize];
            let choice =
                (p.has(Mod::ShroudField) && assigned > 0) || CLAIMED.iter().any(|&m| p.has(m));
            Work { seat: s, actions: 1, assigned, ready: !choice, ..Work::default() }
        })
        .collect();
    let run = Run {
        contract,
        slot,
        shares,
        stage: Stage::Ready,
        floor: order[0],
        work,
        count: [0; 5],
        reduce: [0; 5],
        vos: 0,
        merc_damage: 0,
        owe_prestige: 0,
        owe_credits: 0,
        hired: 0,
        prompts: vec![],
    };
    g.phase = Phase::Execute { run: Box::new(run) };
}

/// Takes the running contract out of the phase while `f` works on it with the table.
fn with_run<T>(
    g: &mut Driftwake,
    f: impl FnOnce(&mut Driftwake, &mut Run) -> RuleResult<T>,
) -> RuleResult<T> {
    let Phase::Execute { run } = std::mem::replace(&mut g.phase, Phase::Setup) else {
        return Err(RuleError::wrong_phase());
    };
    let mut run = *run;
    let r = f(g, &mut run);
    g.phase = Phase::Execute { run: Box::new(run) };
    r
}

/// One automatic step of the contract; false when a player must act.
pub fn step(g: &mut Driftwake, ctx: &mut Ctx) -> bool {
    let Some(run) = g.run() else { return false };
    match run.stage {
        Stage::Ready => {
            if run.work.iter().any(|w| !w.ready) {
                return false;
            }
            let total: u32 = run.work.iter().map(|w| u32::from(rolled_dice(w))).sum();
            if total > 0 {
                ctx.random(6, total);
                want(g, Pending::Roll);
            } else {
                let _ = with_run(g, |g, run| {
                    start(g, run, ctx);
                    Ok(())
                });
            }
            true
        }
        Stage::Play => {
            if !run.prompts.is_empty() {
                return false;
            }
            if run.work.iter().all(|w| w.passed) {
                end_contract(g);
                return true;
            }
            let floor = run.floor;
            let passed = run.work(floor).is_none_or(|w| w.passed);
            if passed || !can_act(g, run, floor) {
                let _ = with_run(g, |g, run| {
                    if let Ok(w) = wk(run, floor) {
                        w.passed = true;
                    }
                    pass_floor(g, run, floor, None);
                    Ok(())
                });
                return true;
            }
            false
        }
    }
}

fn rolled_dice(w: &Work) -> u8 {
    w.assigned.saturating_sub(u8::from(w.fewer))
}

/// D6.2: the dice land; then the start of the contract (D6.3).
pub fn rolled(g: &mut Driftwake, values: &[u32], ctx: &mut Ctx) {
    let _ = with_run(g, |g, run| {
        let mut i = 0;
        let mut rolls = vec![];
        for w in &mut run.work {
            let n = rolled_dice(w) as usize;
            w.dice = values[i.min(values.len())..(i + n).min(values.len())]
                .iter()
                .map(|&v| Die { face: cards::DIE_FACES[v as usize % 6], negated: false })
                .collect();
            i += n;
            if n > 0 {
                rolls.push((w.seat, w.dice.iter().map(|d| d.face).collect()));
            }
        }
        for (seat, dice) in rolls {
            g.event(Event::Rolled { seat, dice });
        }
        start(g, run, ctx);
        Ok(())
    });
}

/// Cipher: the chosen dice rolled again.
pub fn rerolled(g: &mut Driftwake, seat: Seat, dice: &[u8], values: &[u32]) {
    let _ = with_run(g, |g, run| {
        let w = wk(run, seat)?;
        for (&d, &v) in dice.iter().zip(values) {
            if let Some(die) = w.dice.get_mut(d as usize) {
                die.face = cards::DIE_FACES[v as usize % 6];
            }
        }
        let faces = w.dice.iter().map(|d| d.face).collect();
        g.event(Event::Rolled { seat, dice: faces });
        Ok(())
    });
}

fn owns(g: &Driftwake, seat: Seat, m: Mod) -> bool {
    g.players[seat as usize].has(m)
}

/// D6.3, D7.10: start-of-contract abilities, every participant's at once.
fn start(g: &mut Driftwake, run: &mut Run, ctx: &mut Ctx) {
    let seats: Vec<Seat> = run.seats().collect();
    let allies = seats.len().saturating_sub(1) as u8;
    let mut draws = vec![];
    for w in &mut run.work {
        let s = w.seat;
        let others = seats.iter().filter(|&&o| o != s);
        let mut cards = 0u8;
        for &m in &w.claims {
            cards += m.none_in_hand().map_or(0, |(_, n)| n);
        }
        if owns(g, s, Mod::SpareBridge) {
            w.actions += 1;
        }
        if owns(g, s, Mod::DrainCoil) {
            w.actions += allies;
        }
        if owns(g, s, Mod::LeadVanes) && s == g.mission_leader {
            cards += 1;
        }
        if owns(g, s, Mod::StormLens) {
            cards += w.dice.len() as u8;
        }
        for &o in others {
            if owns(g, o, Mod::PulseFeed) {
                w.actions += 1;
            }
            if owns(g, o, Mod::TowFins) {
                cards += 1;
            }
        }
        draws.push((s, cards));
    }
    for (s, n) in draws {
        if n > 0 {
            g.draw(s, n, ctx);
        }
    }
    run.stage = Stage::Play;
    run.floor = seats[0];
    g.event(Event::Floor { seat: run.floor });
}

/// Can `seat` do anything with the floor? (A pass is automatic when nothing is left.)
fn can_act(g: &Driftwake, run: &Run, seat: Seat) -> bool {
    if !g.hand(seat).is_empty() {
        return true;
    }
    let mirror = run.work(seat).is_some_and(|w| {
        owns(g, seat, Mod::MirrorBay)
            && !w.once.contains(&Mod::MirrorBay)
            && w.actions > 0
            && g.zones
                .cards(Zone::Play(seat))
                .iter()
                .any(|&c| g.face(c).is_some_and(|f| f >= cards::CREW_BASE))
    });
    let hire =
        seat == g.mission_leader && g.mode() != Mode::Crew && !g.zones.is_empty(Zone::MercRow);
    mirror || hire
}

/// D14.3: the floor passes along the order to the next participant still playing; the
/// Mission Leader may hand it to anyone still playing.
fn pass_floor(g: &mut Driftwake, run: &mut Run, from: Seat, to: Option<Seat>) {
    let live = |s: Seat| run.work(s).is_some_and(|w| !w.passed);
    let next = match to {
        Some(t) if from == g.mission_leader && live(t) => Some(t),
        _ => {
            let n = run.work.len();
            let i = run.work.iter().position(|w| w.seat == from).unwrap_or(0);
            (1..=n).map(|k| run.work[(i + k) % n].seat).find(|&s| live(s))
        }
    };
    if let Some(s) = next
        && s != run.floor
    {
        run.floor = s;
        g.event(Event::Floor { seat: s });
    }
}

/// Another player's effect gave `seat` cards or Actions: they play again (D14.3).
fn wake(run: &mut Run, seat: Seat) {
    if let Some(w) = run.work_mut(seat) {
        w.passed = false;
    }
}

/// What a played card counts as (D7.6.1).
#[derive(Clone, Copy, PartialEq, Eq)]
enum Cat {
    Reactor,
    Thruster,
    Shield,
    Damage,
    Other,
}

fn cat_of(face: u16, how: &How) -> Cat {
    if let Some(k) = Kind::from_face(face) {
        return match k {
            Kind::Reactor => Cat::Reactor,
            Kind::Thruster => Cat::Thruster,
            Kind::Shield => Cat::Shield,
            Kind::Miss => Cat::Other,
            _ => Cat::Damage,
        };
    }
    match cards::crew_of_face(face).map(|c| c.ability) {
        Some(Crew::Cipher) => Cat::Shield,
        Some(Crew::RuckDunmore) if how.alt => Cat::Shield,
        Some(Crew::RuckDunmore | Crew::JaxTallow | Crew::SableQuint) => Cat::Damage,
        _ => Cat::Other,
    }
}

/// Marks a card of `cat` played; true if it is the first of its kind this contract (D7.7.3).
fn first(w: &mut Work, cat: Cat) -> bool {
    let seen = match cat {
        Cat::Reactor => &mut w.seen_reactor,
        Cat::Shield => &mut w.seen_shield,
        Cat::Damage => &mut w.seen_damage,
        _ => return false,
    };
    !std::mem::replace(seen, true)
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Cost {
    Action,
    Free,
}

/// D6.4: playing a card costs an Action unless something makes it free (D7.10.2: one free
/// effect per card).
fn pay(
    g: &Driftwake,
    run: &mut Run,
    seat: Seat,
    face: u16,
    how: &How,
    cost: Cost,
) -> RuleResult<()> {
    let cat = cat_of(face, how);
    let talon_on = run.seats().any(|s| owns(g, s, Mod::TalonMount));
    let w = wk(run, seat)?;
    if cost == Cost::Free {
        return Ok(());
    }
    if cat == Cat::Shield && !w.seen_shield && owns(g, seat, Mod::EchoPlate) {
        return Ok(());
    }
    if cat == Cat::Damage && !w.seen_damage && owns(g, seat, Mod::LoaderCell) {
        return Ok(());
    }
    if face == Kind::Damage1.id().0 && talon_on && !w.talon {
        w.talon = true;
        return Ok(());
    }
    if w.actions == 0 {
        return Err(err("no_actions", "you have no Actions left"));
    }
    w.actions -= 1;
    Ok(())
}

/// D7.3: a Shield (or a card played as one) blocks and counts; hired hands only count (D12.3).
fn shield(g: &Driftwake, run: &mut Run, seat: Seat, is_first: bool, merc: bool) {
    if merc {
        run.count[Req::Shield.idx()] += 1;
        return;
    }
    let units = if is_first && owns(g, seat, Mod::DoubleWard) { 2 } else { 1 };
    run.count[Req::Shield.idx()] += units;
    if owns(g, seat, Mod::IronProw) {
        run.reduce[Req::Damage.idx()] += units;
    }
    if let Some(w) = run.work_mut(seat) {
        w.blocks += units;
        w.shields += 1;
    }
}

fn reactor(g: &Driftwake, run: &mut Run, seat: Seat, is_first: bool) {
    run.count[Req::Reactor.idx()] += 1;
    let kick = is_first && owns(g, seat, Mod::KickCore);
    if let Some(w) = run.work_mut(seat) {
        w.actions += 2 + u8::from(kick);
        w.reactors += 1;
    }
}

fn thruster(g: &mut Driftwake, run: &mut Run, seat: Seat, ctx: &mut Ctx) {
    run.count[Req::Thruster.idx()] += 1;
    if let Some(w) = run.work_mut(seat) {
        w.thrusters += 1;
    }
    g.draw(seat, 2, ctx);
}

/// Damage from a card played as Damage (no Admiral Vos bonus, D7.9.2).
fn played_as_damage(run: &mut Run, seat: Seat, n: u8, merc: bool) {
    if merc {
        run.merc_damage += n;
    } else if let Some(w) = run.work_mut(seat) {
        w.fixed += n;
        w.damage_cards += 1;
    }
}

/// A real Damage card: Admiral Vos adds to it; the first triggers Jump Cell.
fn real_damage(g: &mut Driftwake, run: &mut Run, seat: Seat, value: u8, ctx: &mut Ctx) {
    let mut jump = false;
    if let Some(w) = run.work_mut(seat) {
        w.real_damage += 1;
        w.printed += value;
        w.damage_cards += 1;
        jump = !std::mem::replace(&mut w.seen_real, true);
    }
    if jump && owns(g, seat, Mod::JumpCell) {
        g.draw(seat, 2, ctx);
    }
}

/// Plays a card already moved to `seat`'s play area.
#[allow(clippy::too_many_arguments)]
fn play(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    card: CardRef,
    face: u16,
    how: &How,
    cost: Cost,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    if how.ram {
        let w = wk(run, seat)?;
        if face != Kind::Damage1.id().0 {
            return Err(err("ram", "Quantum Ram plays a Damage 1"));
        }
        if !owns(g, seat, Mod::QuantumRam) || w.once.contains(&Mod::QuantumRam) {
            return Err(err("ram", "Quantum Ram works once per contract"));
        }
    }
    pay(g, run, seat, face, how, cost)?;
    let cat = cat_of(face, how);
    let is_first = first(wk(run, seat)?, cat);
    g.event(Event::Played { seat, face, kind: Kind::from_face(face) });
    match Kind::from_face(face) {
        Some(Kind::Reactor) => reactor(g, run, seat, is_first),
        Some(Kind::Thruster) => thruster(g, run, seat, ctx),
        Some(Kind::Shield) => shield(g, run, seat, is_first, false),
        Some(Kind::Miss) => {}
        Some(k) => {
            let mut value = k.damage();
            if how.ram {
                wk(run, seat)?.once.push(Mod::QuantumRam);
                value = 3;
            }
            real_damage(g, run, seat, value, ctx);
        }
        None => {
            let c = cards::crew_of_face(face).ok_or_else(|| err("no_card", "no such card"))?;
            crew(g, run, seat, Some(card), c.ability, how, is_first, false, faces, ctx)?;
        }
    }
    Ok(())
}

fn need_req(how: &How) -> RuleResult<Req> {
    how.req.ok_or_else(|| err("req", "choose a requirement"))
}

/// Trashes the chosen hand card; `must` when the hand has a card (D7.6.2).
fn trash_choice(g: &mut Driftwake, seat: Seat, how: &How, faces: Faces) -> RuleResult<bool> {
    match how.trash {
        Some(s) => {
            check(g, Zone::Hand(seat), s, faces)?;
            g.learn(s.card, s.face);
            trash_from(g, seat, s.card, Zone::Hand(seat))?;
            Ok(true)
        }
        None if g.hand(seat).is_empty() => Ok(false),
        None => Err(err("trash", "choose a card to trash")),
    }
}

/// D7.9: a crew card's ability. `merc`: a hired hand's, as if the Mission Leader played it (D12.3).
#[allow(clippy::too_many_arguments)]
fn crew(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    card: Option<CardRef>,
    c: Crew,
    how: &How,
    is_first: bool,
    merc: bool,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    run.count[Req::Crew.idx()] += 1;
    if !merc {
        wk(run, seat)?.crew += 1;
    }
    let add = |run: &mut Run, n: u8| -> RuleResult<()> {
        wk(run, seat)?.actions += n;
        Ok(())
    };
    match c {
        Crew::Cipher => {
            shield(g, run, seat, is_first, merc);
            if !how.dice.is_empty() {
                let w = wk(run, seat)?;
                let ok = distinct(&how.dice)
                    && how.dice.iter().all(|&d| w.dice.get(d as usize).is_some_and(|x| !x.negated));
                if !ok {
                    return Err(err("dice", "re-roll your own dice, each once"));
                }
                ctx.random(6, how.dice.len() as u32);
                want(g, Pending::Reroll { seat, dice: how.dice.clone() });
            }
        }
        Crew::OrlaFenn => {
            add(run, 3)?;
            run.reduce[Req::Reactor.idx()] += 1;
        }
        Crew::Bastion7 => {
            let w = wk(run, seat)?;
            let any = w.dice.iter().any(|d| !d.negated);
            let n = match how.die {
                Some(d) => match w.dice.get_mut(d as usize) {
                    Some(die) if !die.negated => {
                        die.negated = true;
                        die.face
                    }
                    _ => return Err(err("die", "pick one of your dice")),
                },
                None if !any => 0,
                None => return Err(err("die", "pick one of your dice")),
            };
            if merc {
                run.merc_damage += n;
            } else {
                wk(run, seat)?.fixed += n;
            }
        }
        Crew::Relay4 => {
            let crew_in = |z: Zone| -> Vec<CardRef> {
                g.zones
                    .cards(z)
                    .iter()
                    .copied()
                    .filter(|&x| {
                        Some(x) != card
                            && g.face(x).is_some_and(|f| {
                                (cards::CREW_BASE..cards::OBJECTIVE_BASE).contains(&f)
                            })
                    })
                    .collect()
            };
            let mut pool = crew_in(Zone::Play(seat));
            pool.extend(crew_in(Zone::Discard(seat)));
            match how.crew {
                Some(x) if pool.contains(&x) => {
                    let from = if g.zones.contains(Zone::Play(seat), x) {
                        Zone::Play(seat)
                    } else {
                        Zone::Discard(seat)
                    };
                    g.zones.move_card(x, from, Zone::Hand(seat))?;
                }
                None if pool.is_empty() => {}
                _ => return Err(err("retrieve", "retrieve one of your other crew cards")),
            }
            add(run, 1)?;
        }
        Crew::HobDarrow => {
            wk(run, seat)?.blocks += 1;
            run.reduce[Req::Shield.idx()] += 1;
            if how.alt {
                add(run, 1)?;
            } else {
                g.draw(seat, 1, ctx);
            }
        }
        Crew::JaxTallow => {
            played_as_damage(run, seat, 4, merc);
            g.refill(seat, ctx);
            if let Some(&top) = g.zones.cards(Zone::Draw(seat)).first() {
                ctx.reveal_public(vec![top]);
                want(g, Pending::Trashed { seat, card: top });
            }
        }
        Crew::SableQuint => {
            played_as_damage(run, seat, 3, merc);
            add(run, 1)?;
        }
        Crew::PellOstrin => {
            g.draw(seat, 2, ctx);
            run.prompts.push(Prompt::Pell { seat });
        }
        Crew::AdmiralVos => {
            run.vos += 1;
            add(run, 1)?;
        }
        Crew::TamsinRook => {
            add(run, 1)?;
            let mut got = vec![];
            for _ in 0..3 {
                g.refill(seat, ctx);
                match g.zones.deal(Zone::Draw(seat), Zone::Peek(seat), 1) {
                    Ok(c) => got.extend(c),
                    Err(_) => break,
                }
            }
            if !got.is_empty() {
                ctx.reveal_public(got);
                want(g, Pending::Peeked { seat });
                run.prompts.push(Prompt::Peek { seat });
            }
        }
        Crew::NimHalvard => {
            if trash_choice(g, seat, how, faces)? {
                g.gain(seat, Kind::Reactor);
            }
            add(run, 1)?;
        }
        Crew::BrisaKolt => {
            let r = need_req(how)?;
            trash_choice(g, seat, how, faces)?;
            run.reduce[r.idx()] += 2;
            add(run, 1)?;
        }
        Crew::DaceFerrow => {
            run.reduce[need_req(how)?.idx()] += 2;
        }
        Crew::WrenAshby => {
            let n = discard(g, seat, &how.cards, faces)?;
            g.draw(seat, n, ctx);
            add(run, 1)?;
        }
        Crew::InesMarlow => {
            g.draw(seat, 3, ctx);
            run.reduce[Req::Thruster.idx()] += 1;
        }
        Crew::CobbVarga => {
            let got = g.draw(seat, 2, ctx);
            if !got.is_empty() {
                run.prompts.push(Prompt::Cobb { seat, cards: got });
            }
        }
        Crew::TessHallam => {
            if how.alt {
                run.reduce[Req::Shield.idx()] += 2;
            } else {
                wk(run, seat)?.blocks += 2;
            }
        }
        Crew::MiraSelk => {
            run.reduce[need_req(how)?.idx()] += 1;
            g.draw(seat, 1, ctx);
            add(run, 1)?;
        }
        Crew::RuckDunmore => {
            if how.alt {
                shield(g, run, seat, is_first, merc);
            } else {
                played_as_damage(run, seat, 2, merc);
            }
        }
        Crew::LioBrand => {
            g.refill(seat, ctx);
            let pile = g.zones.cards(Zone::Draw(seat)).to_vec();
            if !pile.is_empty() {
                ctx.reveal_to(seat, pile);
                want(g, Pending::Dealt);
                run.prompts.push(Prompt::Search { seat });
            }
        }
    }
    Ok(())
}

/// Discards hand cards (shown, D3.5); returns how many.
fn discard(g: &mut Driftwake, seat: Seat, list: &[Shown], faces: Faces) -> RuleResult<u8> {
    let ids: Vec<CardRef> = list.iter().map(|s| s.card).collect();
    if !distinct(&ids) {
        return Err(err("twice", "each card once"));
    }
    for &s in list {
        check(g, Zone::Hand(seat), s, faces)?;
    }
    for &s in list {
        g.learn(s.card, s.face);
        g.zones.move_card(s.card, Zone::Hand(seat), Zone::Discard(seat))?;
    }
    Ok(list.len() as u8)
}

pub fn act(
    g: &mut Driftwake,
    seat: Seat,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    with_run(g, |g, run| act_in(g, run, seat, a, faces, ctx))
}

fn act_in(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    if let Some(p) = run.prompts.first().cloned() {
        if p.seat() != seat {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        return prompt_act(g, run, seat, p, a, faces, ctx);
    }
    match (run.stage, a) {
        (Stage::Ready, Action::Ready { fewer, claims }) => {
            let hand = g.hand(seat).to_vec();
            let p = g.players[seat as usize].clone();
            let w = wk(run, seat)?;
            if w.ready {
                return Err(err("ready", "you are ready"));
            }
            if *fewer && !(p.has(Mod::ShroudField) && w.assigned > 0) {
                return Err(err("fewer", "only Shroud Field rolls fewer dice"));
            }
            if !distinct(claims) || claims.iter().any(|m| !CLAIMED.contains(m) || !p.has(*m)) {
                return Err(err("claims", "claim your own start draws, each once"));
            }
            w.ready = true;
            w.fewer = *fewer;
            w.claims = claims.clone();
            // D14.4: "no X in hand" is a promise about these cards.
            for m in claims {
                if let Some((kinds, _)) = m.none_in_hand() {
                    g.claim(Claim::none(seat, hand.clone(), kinds));
                }
            }
            Ok(())
        }
        (Stage::Play, _) if run.floor != seat => {
            Err(err("not_your_turn", "you don't hold the floor"))
        }
        (Stage::Play, Action::Play { card, how }) => {
            check(g, Zone::Hand(seat), *card, faces)?;
            g.learn(card.card, card.face);
            g.zones.move_card(card.card, Zone::Hand(seat), Zone::Play(seat))?;
            play(g, run, seat, card.card, card.face, how, Cost::Action, faces, ctx)
        }
        (Stage::Play, Action::Use { ability }) => use_ability(g, run, seat, ability, faces, ctx),
        (Stage::Play, Action::Hire { card, how }) => hire(g, run, seat, *card, how, faces, ctx),
        (Stage::Play, Action::Pass { to }) => {
            wk(run, seat)?.passed = true;
            pass_floor(g, run, seat, *to);
            Ok(())
        }
        _ => Err(RuleError::wrong_phase()),
    }
}

#[allow(clippy::too_many_arguments)]
fn prompt_act(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    p: Prompt,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (p, a) {
        (Prompt::Peek { .. }, Action::Pick { card: Some(s), how }) => {
            check(g, Zone::Peek(seat), *s, faces)?;
            run.prompts.remove(0);
            g.learn(s.card, s.face);
            g.zones.move_card(s.card, Zone::Peek(seat), Zone::Play(seat))?;
            g.zones.move_all(Zone::Peek(seat), Zone::Discard(seat));
            play(g, run, seat, s.card, s.face, how, Cost::Free, faces, ctx)
        }
        (Prompt::Search { .. }, Action::Pick { card: Some(s), how }) => {
            check(g, Zone::Draw(seat), *s, faces)?;
            run.prompts.remove(0);
            g.learn(s.card, s.face);
            g.zones.move_card(s.card, Zone::Draw(seat), Zone::Play(seat))?;
            play(g, run, seat, s.card, s.face, how, Cost::Free, faces, ctx)?;
            g.shuffle(Zone::Draw(seat), ctx);
            Ok(())
        }
        (Prompt::Cobb { cards: drawn, .. }, Action::Pick { card, .. }) => {
            run.prompts.remove(0);
            let held: Vec<CardRef> =
                drawn.iter().copied().filter(|&c| g.zones.contains(Zone::Hand(seat), c)).collect();
            match card {
                Some(s) => {
                    if !held.contains(&s.card) {
                        return Err(err("cobb", "play one of the two cards Cobb Varga drew"));
                    }
                    check(g, Zone::Hand(seat), *s, faces)?;
                    if !Kind::from_face(s.face).is_some_and(Kind::is_damage) {
                        return Err(err("cobb", "Cobb Varga plays a Damage card"));
                    }
                    g.learn(s.card, s.face);
                    g.zones.move_card(s.card, Zone::Hand(seat), Zone::Play(seat))?;
                    first(wk(run, seat)?, Cat::Damage);
                    g.event(Event::Played { seat, face: s.face, kind: Kind::from_face(s.face) });
                    played_as_damage(run, seat, 5, false);
                }
                // D14.4: "neither is a Damage card".
                None => g.claim(Claim::none(seat, held, &DAMAGE)),
            }
            Ok(())
        }
        (Prompt::Pell { .. }, Action::Trash { card }) => {
            run.prompts.remove(0);
            if let Some(s) = card {
                check(g, Zone::Hand(seat), *s, faces)?;
                g.learn(s.card, s.face);
                trash_from(g, seat, s.card, Zone::Hand(seat))?;
            }
            Ok(())
        }
        _ => Err(RuleError::wrong_phase()),
    }
}

fn spend(run: &mut Run, seat: Seat) -> RuleResult<()> {
    let w = wk(run, seat)?;
    if w.actions == 0 {
        return Err(err("no_actions", "that takes an Action"));
    }
    w.actions -= 1;
    Ok(())
}

fn once(run: &mut Run, seat: Seat, m: Mod) -> RuleResult<()> {
    let w = wk(run, seat)?;
    if w.once.contains(&m) {
        return Err(err("once", "once per contract"));
    }
    w.once.push(m);
    Ok(())
}

fn faces_of(list: &[Shown]) -> Vec<Option<Kind>> {
    list.iter().map(|s| Kind::from_face(s.face)).collect()
}

/// D7.10: a ship part's ability.
fn use_ability(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    ab: &Ability,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let m = ab.ship_part();
    if !owns(g, seat, m) {
        return Err(err("no_ship_part", "you don't have that ship part"));
    }
    g.event(Event::Used { seat, ship_part: m });
    let d1 = Some(Kind::Damage1);
    match ab {
        Ability::ShadeBattery { cards } => {
            let mut k = faces_of(cards);
            k.sort();
            if k != [d1, Some(Kind::Damage2)] {
                return Err(err("cards", "discard a Damage 1 and a Damage 2"));
            }
            spend(run, seat)?;
            discard(g, seat, cards, faces)?;
            wk(run, seat)?.fixed += 5;
        }
        Ability::TwinTurrets { cards } => {
            if faces_of(cards) != [d1, d1] {
                return Err(err("cards", "discard two Damage 1"));
            }
            spend(run, seat)?;
            discard(g, seat, cards, faces)?;
            wk(run, seat)?.fixed += 4;
        }
        Ability::PatchWall { cards } => {
            if cards.len() != 2 {
                return Err(err("cards", "discard two cards"));
            }
            spend(run, seat)?;
            discard(g, seat, cards, faces)?;
            let f = first(wk(run, seat)?, Cat::Shield);
            shield(g, run, seat, f, false);
        }
        Ability::TwinPress { cards, kind, how } => {
            let ok = cards.len() == 2
                && cards[0].face == cards[1].face
                && Kind::from_face(cards[0].face).is_some();
            if !ok {
                return Err(err("cards", "discard two of the same action card"));
            }
            spend(run, seat)?;
            discard(g, seat, cards, faces)?;
            let _ = how;
            match kind {
                Kind::Reactor => {
                    let f = first(wk(run, seat)?, Cat::Reactor);
                    reactor(g, run, seat, f);
                }
                Kind::Thruster => thruster(g, run, seat, ctx),
                Kind::Shield => {
                    let f = first(wk(run, seat)?, Cat::Shield);
                    shield(g, run, seat, f, false);
                }
                Kind::Damage1 => {
                    first(wk(run, seat)?, Cat::Damage);
                    played_as_damage(run, seat, 1, false);
                }
                _ => return Err(err("kind", "a Shield, Thruster, Reactor or Damage 1")),
            }
        }
        Ability::Overcharge { card } => {
            if Kind::from_face(card.face) != d1 {
                return Err(err("cards", "play a Damage 1"));
            }
            spend(run, seat)?;
            check(g, Zone::Hand(seat), *card, faces)?;
            g.learn(card.card, card.face);
            g.zones.move_card(card.card, Zone::Hand(seat), Zone::Play(seat))?;
            first(wk(run, seat)?, Cat::Damage);
            real_damage(g, run, seat, 3, ctx);
            g.gain(seat, Kind::Miss);
        }
        Ability::SlugDriver { card } => {
            if Kind::from_face(card.face) != d1 {
                return Err(err("cards", "trash a Damage 1"));
            }
            check(g, Zone::Hand(seat), *card, faces)?;
            g.learn(card.card, card.face);
            trash_from(g, seat, card.card, Zone::Hand(seat))?;
            run.reduce[Req::Damage.idx()] += 3;
        }
        Ability::HiveRack { card } => {
            if Kind::from_face(card.face) != d1 {
                return Err(err("cards", "discard a Damage 1"));
            }
            discard(g, seat, &[*card], faces)?;
            wk(run, seat)?.actions += 2;
        }
        Ability::GraftHull { card } => {
            if wk(run, seat)?.hazard() == 0 {
                return Err(err("hazard", "you have no hazard to block"));
            }
            once(run, seat, m)?;
            check(g, Zone::Hand(seat), *card, faces)?;
            g.learn(card.card, card.face);
            trash_from(g, seat, card.card, Zone::Hand(seat))?;
            wk(run, seat)?.blocks += 1;
        }
        Ability::RelayStack { cards } | Ability::Chaser { cards } => {
            if cards.is_empty() || cards.len() > 3 {
                return Err(err("cards", "discard one to three cards"));
            }
            once(run, seat, m)?;
            let n = discard(g, seat, cards, faces)?;
            if m == Mod::Chaser {
                g.draw(seat, n, ctx);
            } else {
                let others: Vec<Seat> = run.seats().filter(|&s| s != seat).collect();
                for o in others {
                    g.draw(o, n, ctx);
                    wake(run, o);
                }
            }
        }
        Ability::MirrorBay { card, how } => {
            let face = g.face(*card).ok_or_else(|| err("hidden_card", "not shown"))?;
            let c = cards::crew_of_face(face)
                .filter(|_| g.zones.contains(Zone::Play(seat), *card))
                .ok_or_else(|| err("crew", "replay a crew card from your play area"))?;
            once(run, seat, m)?;
            spend(run, seat)?;
            let cat = cat_of(face, how);
            let f = first(wk(run, seat)?, cat);
            crew(g, run, seat, Some(*card), c.ability, how, f, false, faces, ctx)?;
        }
    }
    Ok(())
}

/// D12.2–D12.3: the Mission Leader hires a hired hand, paid from their share of this contract.
#[allow(clippy::too_many_arguments)]
fn hire(
    g: &mut Driftwake,
    run: &mut Run,
    seat: Seat,
    card: CardRef,
    how: &How,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    if g.mode() == Mode::Crew || seat != g.mission_leader {
        return Err(err("hire", "only the Mission Leader hires, with two players or solo"));
    }
    if !g.zones.contains(Zone::MercRow, card) {
        return Err(err("hire", "that hand isn't for hire"));
    }
    let face = g.face(card).ok_or_else(|| err("hidden_card", "not shown"))?;
    let share = run.share(seat).copied().ok_or_else(|| err("share", "no share"))?;
    let crew_card = cards::crew_of_face(face);
    if crew_card.is_some() {
        if run.owe_prestige + 1 > share.prestige {
            return Err(err("pay", "a hired crew costs 1 Prestige of your share"));
        }
        run.owe_prestige += 1;
    } else {
        let cost = 1 + g.merc_round;
        if run.owe_credits + cost > share.credits {
            return Err(err("pay", "your share of Credits can't pay that hand"));
        }
        run.owe_credits += cost;
    }
    g.zones.move_card(card, Zone::MercRow, Zone::MercUsed)?;
    g.merc_round += 1;
    run.hired += 1;
    g.event(Event::Hired { seat, face });
    match (crew_card, Kind::from_face(face)) {
        (Some(c), _) => crew(g, run, seat, None, c.ability, how, false, true, faces, ctx)?,
        (None, Some(Kind::Reactor)) => run.count[Req::Reactor.idx()] += 1,
        (None, Some(Kind::Thruster)) => run.count[Req::Thruster.idx()] += 1,
        (None, Some(Kind::Shield)) => run.count[Req::Shield.idx()] += 1,
        (None, Some(k)) => run.merc_damage += k.damage(),
        (None, None) => {}
    }
    Ok(())
}

/// Reductions that hold for the whole contract (D7.7.2), from the participants' ship parts.
pub fn passive(g: &Driftwake, run: &Run) -> [u8; 5] {
    let mut r = [0u8; 5];
    for w in &run.work {
        let p = &g.players[w.seat as usize];
        for &(m, req, n) in &[
            (Mod::BlueValve, Req::Reactor, 1),
            (Mod::Bulwark, Req::Shield, 1),
            (Mod::PairVanes, Req::Thruster, 1),
            (Mod::SpinnerGun, Req::Damage, 1),
        ] {
            if p.has(m) {
                r[req.idx()] += n;
            }
        }
        if p.has(Mod::PhaseCell) && w.reactors >= 2 {
            r[Req::Damage.idx()] += 1;
        }
        if p.has(Mod::LongRail) && w.shields == 0 {
            r[Req::Damage.idx()] += 2;
        }
    }
    r
}

/// What is still needed of each requirement.
pub fn left(g: &Driftwake, run: &Run) -> [u16; 5] {
    let need = cards::contract_def(run.contract).need;
    let pass = passive(g, run);
    let mut out = [0u16; 5];
    for r in REQS {
        let i = r.idx();
        let have = if r == Req::Damage { run.damage() } else { u16::from(run.count[i]) };
        let cut = u16::from(run.reduce[i]) + u16::from(pass[i]);
        out[i] = u16::from(need[i]).saturating_sub(have + cut);
    }
    out
}

/// D8.1–D8.3: the contract ends; rewards and hazard; then bonus cards and clean-up.
fn end_contract(g: &mut Driftwake) {
    let Phase::Execute { run } = g.phase.clone() else { return };
    let success = left(g, &run).iter().all(|&n| n == 0);
    let def = cards::contract_def(run.contract);
    g.event(Event::Done { contract: run.contract, success });
    let mut bonus = vec![];
    if success {
        for sh in &run.shares {
            let (mut prestige, mut credits) = (sh.prestige, u16::from(sh.credits));
            if sh.seat == g.mission_leader {
                prestige = prestige.saturating_sub(run.owe_prestige);
                credits = credits.saturating_sub(u16::from(run.owe_credits));
            }
            let p = &mut g.players[sh.seat as usize];
            p.prestige = p.prestige.saturating_add(prestige);
            p.credits += credits;
            g.tally.of(sh.seat).contracts += u16::from(prestige);
            g.event(Event::Paid { seat: sh.seat, prestige, credits: credits as u8 });
            if sh.bonus > 0 {
                bonus.push(Bonus { seat: sh.seat, left: sh.bonus, ship_part: None, crew: None });
            }
        }
    }
    let everyone = run.work.len() == g.seats as usize;
    for w in &run.work {
        let lost = w.hazard().min(g.players[w.seat as usize].prestige);
        if w.hazard() > 0 {
            let p = &mut g.players[w.seat as usize];
            p.prestige -= lost;
            g.tally.of(w.seat).hazard += u16::from(lost);
            g.event(Event::Hazard { seat: w.seat, lost });
        }
        g.feats[w.seat as usize].contract = Some(ContractFeat {
            kind: Some(def.kind),
            success,
            ally: w.seat != g.mission_leader,
            alone: run.work.len() == 1 && run.hired == 0,
            everyone,
            hired: run.hired > 0,
            dice: w.dice.len() as u8,
            damage: run.damage_by(w.seat),
            reactors: w.reactors,
            thrusters: w.thrusters,
            shields: w.shields,
            crew: w.crew,
            damage_cards: w.damage_cards,
        });
    }
    g.phase = Phase::Rewards { run, success, bonus };
}
