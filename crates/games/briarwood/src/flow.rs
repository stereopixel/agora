//! Setup (R5), the turn (R1.4), the cards anyone may play (R3.3, R4.1, R10) and drawing (R2.1).

use crate::cards::{self, Cost, Effect, GLADE_SUITS, Item, Kind, Suit};
use crate::map::BoardId;
use crate::rules::*;
use crate::woods::{GladeState, Token};
use crate::{
    Action, Briarwood, Building, Config, Event, Eyrie, Faces, Faction, Marquise, Move, Pending,
    Phase, Played, Player, Prompt, Setup, Stage, Turn, TurnPhase, Zone, err,
};
use agora_core::{
    CardId, CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, Zones,
};

/// Range for setup draws (turn order, frost suits): each is reduced `value % n`.
const BOUND: u32 = 1 << 30;

/// Card slots: the shared deck, then the quests, then the four ruin items.
pub fn deck(seats: u8) -> Vec<CardId> {
    let mut d = cards::shared_deck(seats);
    d.extend(cards::QUESTS.iter().map(|q| CardId(q.id)));
    d.extend((0..cards::RUIN_ITEMS.len() as u16).map(|i| CardId(cards::RUIN_BASE + i)));
    d
}

pub fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Briarwood> {
    if !(2..=crate::PLAYABLE.len() as u8).contains(&seats) {
        return Err(err("seats", "one player per faction that can be picked"));
    }
    let shared = cards::shared_deck(seats).len() as u16;
    let quests = cards::QUESTS.len() as u16;
    let ruins = cards::RUIN_ITEMS.len() as u16;
    let mut zones = Zones::new(Zone::Deck, shared + quests + ruins);
    zones.deal(Zone::Deck, Zone::Quests, 0)?;
    let all: Vec<CardRef> = zones.cards(Zone::Deck).to_vec();
    for &c in &all[shared as usize..(shared + quests) as usize] {
        zones.move_card(c, Zone::Deck, Zone::Quests)?;
    }
    for &c in &all[(shared + quests) as usize..] {
        zones.move_card(c, Zone::Deck, Zone::RuinItems)?;
    }
    let board = crate::map::board(cfg.board);
    let glades = board
        .glades
        .iter()
        .map(|g| GladeState {
            suit: g.suit.unwrap_or(Suit::Fox),
            warriors: [0; 3],
            buildings: if g.ruin { vec![Building::Ruin] } else { vec![] },
            tokens: vec![],
        })
        .collect();
    let mut items = [0u8; 8];
    for (item, n) in cards::ITEM_SUPPLY {
        items[item_idx(item)] = n;
    }
    let g = Briarwood {
        cfg: cfg.clone(),
        seats,
        phase: Phase::Setup { step: Setup::Pick { left: vec![] } },
        order: (0..seats).collect(),
        glades,
        players: (0..seats)
            .map(|_| Player { faction: None, score: 0, dominance: None, crafted: vec![] })
            .collect(),
        marquise: None,
        eyrie: None,
        alliance: None,
        vagabond: None,
        claims: vec![],
        revoked: None,
        items,
        turn: None,
        battle: None,
        prompts: vec![],
        pending: Some(Pending::Setup),
        zones,
        faces: Default::default(),
        events: vec![],
        logged: 0,
        seq: 0,
        outcome: None,
        winner: None,
    };
    // R5.1.1 turn order; R5.3.1 the frost suits.
    ctx.random(BOUND, u32::from(seats) + 12);
    ctx.shuffle(g.zones.cards(Zone::Deck).to_vec());
    ctx.shuffle(g.zones.cards(Zone::Quests).to_vec());
    ctx.shuffle(g.zones.cards(Zone::RuinItems).to_vec());
    Ok(g)
}

pub fn item_idx(item: Item) -> usize {
    cards::ITEMS.iter().position(|&i| i == item).unwrap_or(0)
}

/// A uniform shuffle of `list` from table draws.
fn permute<T>(list: &mut [T], values: &[u32]) {
    for i in (1..list.len()).rev() {
        let v = values.get(i).copied().unwrap_or(0) as usize;
        list.swap(i, v % (i + 1));
    }
}

pub fn resolve(
    g: &mut Briarwood,
    results: &[Resolved],
    pk: &PublicKnowledge,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    // A win while the table was still dealing ends the game; the deal's results don't matter.
    if g.phase == Phase::Over && g.pending != Some(Pending::Audit) {
        g.close(ctx);
        return Ok(());
    }
    let Some(p) = g.pending.take() else {
        return Err(err("resolve", "nothing was pending"));
    };
    match p {
        Pending::Setup => {
            let Some(Resolved::Random { values }) = results.first() else {
                return Err(err("resolve", "expected the setup draws"));
            };
            let seats = g.seats as usize;
            let mut order: Vec<Seat> = (0..g.seats).collect();
            permute(&mut order, &values[..seats]);
            g.order = order;
            if g.cfg.board == BoardId::Frost {
                let mut suits: Vec<Suit> = GLADE_SUITS.iter().flat_map(|&s| [s; 4]).collect();
                permute(&mut suits, &values[seats..]);
                for (gl, s) in g.glades.iter_mut().zip(suits) {
                    gl.suit = s;
                }
            }
            // R5.1.1: picks run from the last player in turn order backwards.
            let left: Vec<Seat> = g.order.iter().rev().copied().collect();
            g.phase = Phase::Setup { step: Setup::Pick { left } };
        }
        Pending::Dealt => {}
        Pending::Dice => {
            let Some(Resolved::Random { values }) = results.first() else {
                return Err(err("resolve", "expected the dice"));
            };
            g.rolled(values)?;
        }
        Pending::Rob { thief, victim } => {
            g.event(Event::Robbed { thief, victim });
        }
        Pending::Quests => {
            for c in g.zones.cards(Zone::QuestsOpen).to_vec() {
                if let Some(f) = pk.get(c) {
                    g.learn(c, f.0);
                }
            }
        }
        Pending::Explore { seat, glade, card } => {
            g.explored(seat, glade, card, pk.get(card))?;
        }
        Pending::Spill { card } => {
            crate::alliance::spilled(g, card, pk.get(card).map(|f| f.0))?;
        }
        // R12.1: every claimed card is face up now.
        Pending::Audit => {
            let hidden: Vec<CardRef> =
                g.claims.iter().flat_map(|c| c.cards.iter().copied()).collect();
            for c in hidden {
                if let Some(f) = pk.get(c) {
                    g.learn(c, f.0);
                }
            }
            g.rank();
            return Ok(());
        }
    }
    g.check_win();
    if g.phase != Phase::Over {
        advance(g, ctx);
        g.check_win();
    }
    g.close(ctx);
    Ok(())
}

/// Cards an action shows to everyone as it is taken.
pub fn shown(action: &Action) -> Vec<CardRef> {
    match action {
        Action::Craft { card, .. } | Action::Activate { card, .. } => vec![*card],
        Action::TakeDominance { pay, .. } => vec![pay.card],
        Action::Discard { cards } => cards.iter().map(|p| p.card).collect(),
        Action::Ambush { card } | Action::Mend { card } | Action::Hawk { card } => vec![card.card],
        Action::Overtime { card, .. } => vec![card.card],
        Action::Edict { cards } => cards.iter().map(|a| a.card).collect(),
        Action::Drill { card } => vec![card.card],
        Action::Coalition { card, .. } => vec![*card],
        Action::Rally { card, face: Some(_) } | Action::Outcry { card, face: Some(_) } => {
            vec![*card]
        }
        Action::Uprising { supporters, .. } | Action::Stir { supporters, .. } => {
            supporters.iter().map(|p| p.card).collect()
        }
        Action::Purge { cards } | Action::Trim { cards } => cards.iter().map(|p| p.card).collect(),
        _ => vec![],
    }
}

/// Refuses what public knowledge already rules out before a hidden card is shown: a supporter
/// is shown only when it won't fit, and only the Alliance spends or discards supporters.
pub fn may_show(g: &Briarwood, seat: Seat, action: &Action) -> RuleResult<()> {
    let front = g.prompts.first();
    let own = |list: &[Played]| list.iter().all(|p| g.supporters().contains(&p.card));
    let alliance = g.faction_of(seat) == Some(Faction::Alliance);
    let ok = match action {
        Action::Rally { card, face } => {
            alliance
                && front.is_none()
                && stage(g) == Some(Stage::Day)
                && g.hand(seat).contains(card)
                && face.is_some() == g.supporters_full()
        }
        Action::Outcry { card, face } => {
            matches!(front, Some(Prompt::Outcry { .. }))
                && g.hand(seat).contains(card)
                && face.is_some() == g.supporters_full()
        }
        Action::Uprising { supporters, .. } => {
            alliance && stage(g) == Some(Stage::Dawn { step: 0 }) && own(supporters)
        }
        Action::Stir { supporters, .. } => {
            alliance && stage(g) == Some(Stage::Dawn { step: 1 }) && own(supporters)
        }
        Action::Coalition { .. } => {
            g.faction_of(seat) == Some(Faction::Vagabond)
                && front.is_none()
                && stage(g) == Some(Stage::Day)
                && !g.coalition_partners(seat).is_empty()
                && g.players[seat as usize].score >= DOMINANCE_POINTS
        }
        Action::Purge { cards } => matches!(front, Some(Prompt::Purge { .. })) && own(cards),
        Action::Trim { cards } => matches!(front, Some(Prompt::Trim { .. })) && own(cards),
        _ => true,
    };
    if ok { Ok(()) } else { Err(err("not_now", "you can't show that card now")) }
}

/// Draws `n` cards for `seat`.
pub fn draw(g: &mut Briarwood, seat: Seat, n: u8, ctx: &mut Ctx) {
    let mut got = vec![];
    for _ in 0..n {
        refill(g, ctx);
        if let Ok(c) = g.zones.deal(Zone::Deck, Zone::Hand(seat), 1) {
            got.extend(c);
        }
    }
    refill(g, ctx);
    if got.is_empty() {
        return;
    }
    g.event(Event::Drew { seat, count: got.len() as u8 });
    ctx.reveal_to(seat, got);
    g.pending = Some(Pending::Dealt);
}

/// R2.1: an empty deck is the discard pile, shuffled, at once.
pub(crate) fn refill(g: &mut Briarwood, ctx: &mut Ctx) {
    if !g.zones.is_empty(Zone::Deck) {
        return;
    }
    let pile: Vec<CardRef> = g.zones.cards(Zone::Discard).to_vec();
    if pile.is_empty() {
        return;
    }
    for c in &pile {
        g.faces.remove(&c.0);
    }
    g.zones.move_all(Zone::Discard, Zone::Deck);
    ctx.shuffle(pile);
    g.pending = Some(Pending::Dealt);
}

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// Every action, after the turn checks in `Briarwood::act`.
pub fn act(
    g: &mut Briarwood,
    seat: Seat,
    action: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match g.phase.clone() {
        Phase::Over => Err(wrong()),
        Phase::Setup { step } => setup_act(g, seat, step, action, faces, ctx),
        Phase::Playing => {
            if let Some(p) = g.prompts.first().cloned() {
                if p.seat() != seat {
                    return Err(err("not_your_turn", "it isn't your turn"));
                }
                return prompt_act(g, seat, &p, action, faces, ctx);
            }
            if g.battle.is_some() || g.current() != Some(seat) {
                return Err(err("not_your_turn", "it isn't your turn"));
            }
            turn_act(g, seat, action, faces, ctx)
        }
    }
}

fn setup_act(
    g: &mut Briarwood,
    seat: Seat,
    step: Setup,
    action: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (step, action) {
        (Setup::Pick { mut left }, Action::Pick { faction }) => {
            if left.first() != Some(&seat) {
                return Err(err("not_your_turn", "it isn't your turn to pick"));
            }
            if !crate::pickable(g.seats).contains(faction) || g.seat_of(*faction).is_some() {
                return Err(err("faction_taken", "that faction can't be picked"));
            }
            g.players[seat as usize].faction = Some(*faction);
            g.event(Event::Picked { seat, faction: *faction });
            left.remove(0);
            if left.is_empty() {
                // R5.1.3 / R5.3.2: everyone draws.
                let n = if g.cfg.advanced { 5 } else { 3 };
                for s in 0..g.seats {
                    draw(g, s, n, ctx);
                }
                crate::alliance::setup(g, ctx); // R8.3
                g.phase = Phase::Setup { step: Setup::Faction { faction: Faction::Marquise } };
                enter_faction(g, Faction::Marquise);
            } else {
                g.phase = Phase::Setup { step: Setup::Pick { left } };
            }
            Ok(())
        }
        (Setup::Faction { faction }, a) => {
            if let Some(p) = g.prompts.first().cloned() {
                return prompt_act(g, seat, &p, a, faces, ctx);
            }
            if g.seat_of(faction) != Some(seat) {
                return Err(err("not_your_turn", "it isn't your turn"));
            }
            match faction {
                Faction::Marquise => crate::marquise::setup_act(g, seat, a),
                Faction::Eyrie => crate::eyrie::setup_act(g, seat, a),
                Faction::Vagabond => crate::vagabond::setup_act(g, a, ctx),
                Faction::Alliance => Err(wrong()),
            }
        }
        (Setup::Keep { mut left }, Action::KeepThree { back }) => {
            let Some(i) = left.iter().position(|&s| s == seat) else { return Err(wrong()) };
            if back.len() != 2
                || back[0] == back[1]
                || back.iter().any(|&c| !g.zones.contains(Zone::Hand(seat), c))
            {
                return Err(err("keep", "put back two cards from your hand"));
            }
            for &c in back {
                g.zones.move_card(c, Zone::Hand(seat), Zone::Deck)?;
            }
            left.remove(i);
            if left.is_empty() {
                for c in g.zones.cards(Zone::Deck).to_vec() {
                    g.faces.remove(&c.0);
                }
                ctx.shuffle(g.zones.cards(Zone::Deck).to_vec());
                g.pending = Some(Pending::Dealt);
                start_play(g);
            } else {
                g.phase = Phase::Setup { step: Setup::Keep { left } };
            }
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// Starts a faction's setup (R5.1.7): the next faction in play from `f` on.
fn enter_faction(g: &mut Briarwood, from: Faction) {
    let next =
        crate::FACTIONS.iter().copied().filter(|&f| f >= from).find(|&f| g.seat_of(f).is_some());
    match next {
        Some(Faction::Marquise) => {
            g.marquise = Some(Marquise {
                warriors: 25,
                timber: 8,
                built: [0; 3],
                dam: None,
                to_place: crate::WORKS.to_vec(),
            });
            g.phase = Phase::Setup { step: Setup::Faction { faction: Faction::Marquise } };
        }
        Some(Faction::Eyrie) => {
            g.eyrie = Some(Eyrie {
                warriors: 20,
                eyries: 0,
                lord: None,
                spent: vec![],
                stewards: vec![],
                start: None,
            });
            g.phase = Phase::Setup { step: Setup::Faction { faction: Faction::Eyrie } };
            crate::eyrie::auto_corner(g);
        }
        // R8.3: nothing to choose (its supporters were dealt with the hands).
        Some(Faction::Alliance) => faction_done(g, Faction::Alliance),
        Some(f @ Faction::Vagabond) => {
            crate::vagabond::enter(g);
            g.phase = Phase::Setup { step: Setup::Faction { faction: f } };
        }
        None => {
            if g.cfg.advanced {
                g.phase = Phase::Setup { step: Setup::Keep { left: g.order.clone() } };
            } else {
                start_play(g);
            }
        }
    }
}

/// A faction has finished setting up: on to the next.
pub(crate) fn faction_done(g: &mut Briarwood, f: Faction) {
    match crate::FACTIONS.iter().position(|&x| x == f).and_then(|i| crate::FACTIONS.get(i + 1)) {
        Some(&next) => enter_faction(g, next),
        None => enter_faction_none(g),
    }
}

fn enter_faction_none(g: &mut Briarwood) {
    if g.cfg.advanced {
        g.phase = Phase::Setup { step: Setup::Keep { left: g.order.clone() } };
    } else {
        start_play(g);
    }
}

fn start_play(g: &mut Briarwood) {
    g.phase = Phase::Playing;
    let first = g.order[0];
    start_turn(g, first);
}

fn start_turn(g: &mut Briarwood, seat: Seat) {
    g.turn = Some(Turn {
        seat,
        stage: Stage::DawnStart,
        used: vec![],
        activated: vec![0; g.glades.len()],
        actions: 0,
        crafting: false,
        recruited: false,
        column: 0,
        todo: vec![],
    });
    if g.faction_of(seat) == Some(Faction::Vagabond)
        && let Some(w) = g.vagabond.as_mut()
    {
        w.aided = [0; 3]; // R9.2.9.I.a: within one turn
    }
    g.event(Event::Turn { seat });
    // R3.3.1: a dominance card wins at the start of Dawn.
    if let Some(face) = g.players[seat as usize].dominance
        && g.faction_of(seat) != Some(Faction::Vagabond)
        && dominates(g, seat, face)
    {
        g.finish(Some(seat));
    }
}

/// R3.3.1.I–II.
pub fn dominates(g: &Briarwood, seat: Seat, face: u16) -> bool {
    let Some(def) = cards::card(CardId(face)) else { return false };
    let ruled: Vec<u8> = (0..g.glades.len() as u8).filter(|&x| g.rules(seat, x)).collect();
    if def.suit == Suit::Bird {
        let b = g.board();
        [(b.corners[0], b.corners[3]), (b.corners[1], b.corners[2])]
            .iter()
            .any(|(a, c)| ruled.contains(a) && ruled.contains(c))
    } else {
        ruled.iter().filter(|&&x| g.glades[x as usize].suit == def.suit).count() >= 3
    }
}

fn set_stage(g: &mut Briarwood, s: Stage) {
    if let Some(t) = g.turn.as_mut() {
        t.stage = s;
    }
}

fn stage(g: &Briarwood) -> Option<Stage> {
    g.turn.as_ref().map(|t| t.stage)
}

/// What an effect's "once" use or start-of window allows now.
fn unused(g: &Briarwood, e: Effect) -> bool {
    g.turn.as_ref().is_some_and(|t| !t.used.contains(&e))
}

fn mark_used(g: &mut Briarwood, e: Effect) {
    if let Some(t) = g.turn.as_mut() {
        t.used.push(e);
    }
}

/// Start-of-phase effects the current player could use now (R1.4).
fn start_effects(g: &Briarwood, seat: Seat, s: Stage) -> bool {
    let e = match s {
        Stage::DawnStart => Effect::RabbitExchange,
        Stage::DayStart => Effect::WarBurrow,
        Stage::DuskStart => Effect::Bootmaker,
        _ => return false,
    };
    g.has_effect(seat, e).is_some() && unused(g, e)
}

/// Optional Dawn effects (Grand Claim, Highway Robbery) usable now.
fn dawn_effects(g: &Briarwood, seat: Seat) -> bool {
    g.has_effect(seat, Effect::GrandClaim).is_some()
        || (g.has_effect(seat, Effect::HighwayRobbery).is_some()
            && unused(g, Effect::HighwayRobbery)
            && g.enemies(seat).any(|e| !g.hand(e).is_empty()))
}

/// Leaves a start window once something else is done (R1.4).
fn close_start(g: &mut Briarwood) {
    match stage(g) {
        Some(Stage::DawnStart) => set_stage(g, Stage::Dawn { step: 0 }),
        Some(Stage::DayStart) => enter_day(g),
        Some(Stage::DuskStart) => enter_dusk(g),
        _ => {}
    }
}

/// Dusk begins; the Alliance counts its night raids in `actions`.
fn enter_dusk(g: &mut Briarwood) {
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::Dusk { step: 0 };
        t.actions = 0;
    }
}

fn enter_day(g: &mut Briarwood) {
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::Day;
        t.actions = 3;
        t.crafting = true;
        t.column = 0;
        t.todo.clear();
    }
    if let Some(seat) = g.current()
        && g.faction_of(seat) == Some(Faction::Eyrie)
    {
        crate::eyrie::load_column(g);
    }
}

/// Runs the table on until a player must decide or the table must work.
pub fn advance(g: &mut Briarwood, ctx: &mut Ctx) {
    for _ in 0..1000 {
        if g.pending.is_some() || g.phase == Phase::Over {
            return;
        }
        if !g.prompts.is_empty() {
            if g.auto_prompt(ctx) {
                g.check_win();
                continue;
            }
            return;
        }
        match g.phase {
            Phase::Playing => {}
            _ => return,
        }
        if g.battle.is_some() {
            let before = g.battle.clone();
            g.advance_battle(ctx);
            if g.battle == before && g.pending.is_none() && g.prompts.is_empty() {
                return;
            }
            continue;
        }
        if !turn_step(g, ctx) {
            return;
        }
    }
}

/// One automatic step of the turn; false when the player must act.
fn turn_step(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    let Some(t) = g.turn.clone() else { return false };
    let seat = t.seat;
    let Some(f) = g.faction_of(seat) else { return false };
    match t.stage {
        Stage::DawnStart => {
            if start_effects(g, seat, t.stage) {
                return false;
            }
            set_stage(g, Stage::Dawn { step: 0 });
            true
        }
        Stage::Dawn { step } => match f {
            Faction::Marquise => crate::marquise::dawn(g, step),
            Faction::Eyrie => crate::eyrie::dawn(g, step, ctx),
            Faction::Alliance => crate::alliance::dawn(g, step),
            Faction::Vagabond => crate::vagabond::dawn(g, step),
        },
        Stage::DawnFree => {
            if dawn_effects(g, seat) {
                return false;
            }
            set_stage(g, Stage::DayStart);
            true
        }
        Stage::DayStart => {
            if start_effects(g, seat, t.stage) {
                return false;
            }
            enter_day(g);
            true
        }
        Stage::Day => false,
        Stage::DuskStart => {
            if start_effects(g, seat, t.stage) {
                return false;
            }
            enter_dusk(g);
            true
        }
        Stage::Dusk { step } => {
            match step {
                0 => {
                    if f == Faction::Eyrie {
                        crate::eyrie::dusk_score(g);
                    }
                    // R8.6.1: night raids wait on the Alliance.
                    if f == Faction::Alliance && crate::alliance::raids_left(g) > 0 {
                        return false;
                    }
                    if f == Faction::Vagabond {
                        crate::vagabond::rest(g); // R9.6.1
                    }
                    set_stage(g, Stage::Dusk { step: 1 });
                }
                1 => {
                    let n = 1 + match f {
                        Faction::Marquise => {
                            draw_bonus(g.marquise.as_ref().map_or(0, |s| s.built[2]), &LODGE_DRAWS)
                        }
                        Faction::Eyrie => {
                            draw_bonus(g.eyrie.as_ref().map_or(0, |c| c.eyries), &EYRIE_DRAWS)
                        }
                        Faction::Alliance => g.dens(), // R8.3.2: each den out adds one
                        Faction::Vagabond => {
                            g.vagabond.as_ref().map_or(0, |w| w.track(Item::Coins) as u8)
                        }
                    };
                    set_stage(g, Stage::Dusk { step: 2 });
                    draw(g, seat, n, ctx);
                }
                2 => {
                    if g.hand(seat).len() > HAND_LIMIT {
                        g.prompts.push(Prompt::Discard { seat });
                        return false;
                    }
                    set_stage(g, Stage::Dusk { step: 3 });
                }
                _ => {
                    // R9.6.4.
                    if f == Faction::Vagabond
                        && let Some(w) = g.vagabond.as_ref()
                        && w.packed() > w.limit()
                    {
                        let count = (w.packed() - w.limit()) as u8;
                        g.prompts.push(Prompt::Capacity { seat, count });
                        return false;
                    }
                    let i = g.order.iter().position(|&s| s == seat).unwrap_or(0);
                    let next = g.order[(i + 1) % g.order.len()];
                    start_turn(g, next);
                }
            }
            true
        }
    }
}

fn prompt_act(
    g: &mut Briarwood,
    seat: Seat,
    p: &Prompt,
    action: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (p, action) {
        (Prompt::Ambush { .. } | Prompt::Foil { .. }, Action::Ambush { card }) => {
            g.play_ambush(seat, card, faces)
        }
        (Prompt::Ambush { .. } | Prompt::Foil { .. }, Action::Decline) => g.decline_ambush(),
        (Prompt::Effects { .. }, Action::Effects { cards }) => g.use_effects(seat, cards),
        (Prompt::Losses { .. }, Action::Losses { buildings, tokens }) => {
            g.choose_losses(seat, buildings, tokens)
        }
        (Prompt::Mend { glade, count, .. }, Action::Mend { card }) => {
            let def = g.check_played(seat, card, faces)?;
            if !def.suit.serves(g.glades[*glade as usize].suit) {
                return Err(err("mend_suit", "the card must match the glade"));
            }
            let Some(dam) = g.dam() else { return Err(wrong()) };
            g.discard_card(Zone::Hand(seat), card.card, card.face)?;
            g.prompts.remove(0);
            let n = g.place_warriors(Faction::Marquise, dam, *count);
            g.event(Event::Mended { glade: dam, count: n });
            Ok(())
        }
        (Prompt::Mend { .. }, Action::Decline) => {
            g.prompts.remove(0);
            Ok(())
        }
        (Prompt::Lord { .. }, Action::Lord { lord }) => crate::eyrie::choose_lord(g, seat, *lord),
        (Prompt::Eyrie { .. }, Action::NewEyrie { glade }) => crate::eyrie::new_eyrie(g, *glade),
        (Prompt::Discard { .. }, Action::Discard { cards }) => {
            let hand = g.hand(seat).len();
            if hand.saturating_sub(cards.len()) != HAND_LIMIT {
                return Err(err("discard", format!("discard down to {HAND_LIMIT}")));
            }
            discard_played(g, seat, cards, faces)?;
            g.prompts.remove(0);
            Ok(())
        }
        (Prompt::Outcry { .. } | Prompt::Purge { .. } | Prompt::Trim { .. }, a) => {
            crate::alliance::prompt_act(g, seat, p, a, faces, ctx)
        }
        (Prompt::Allies { .. }, Action::Allies { faction }) => g.choose_allies(*faction),
        (Prompt::Damage { .. } | Prompt::Capacity { .. }, a) => {
            crate::vagabond::prompt_act(g, p, a)
        }
        _ => Err(wrong()),
    }
}

fn discard_played(g: &mut Briarwood, seat: Seat, list: &[Played], faces: Faces) -> RuleResult<()> {
    if !agora_core::distinct(&list.iter().map(|p| p.card.0).collect::<Vec<_>>()) {
        return Err(err("discard", "a card twice"));
    }
    for p in list {
        g.check_played(seat, p, faces)?;
    }
    for p in list {
        g.discard_card(Zone::Hand(seat), p.card, p.face)?;
    }
    g.event(Event::Discarded { seat, faces: list.iter().map(|p| p.face).collect() });
    Ok(())
}

fn turn_act(
    g: &mut Briarwood,
    seat: Seat,
    action: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let Some(st) = stage(g) else { return Err(wrong()) };
    let f = g.faction_of(seat).ok_or_else(wrong)?;
    match action {
        Action::Next => next(g, seat, st),
        Action::Exchange { card, target } => {
            if st != Stage::DawnStart {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::RabbitExchange)?;
            if !g.enemies(seat).any(|e| e == *target) {
                return Err(err("not_enemy", "choose an enemy"));
            }
            mark_used(g, Effect::RabbitExchange);
            close_start(g);
            draw(g, seat, 1, ctx);
            draw(g, *target, 1, ctx);
            Ok(())
        }
        Action::GrandClaim { card } => {
            if st.phase() != TurnPhase::Dawn {
                return Err(wrong());
            }
            let face = use_area(g, seat, *card, Effect::GrandClaim)?;
            close_start(g);
            let n = (0..g.glades.len() as u8).filter(|&x| g.rules(seat, x)).count() as i32;
            g.discard_card(Zone::Area(seat), *card, face)?;
            g.score(seat, n);
            Ok(())
        }
        Action::Rob { card, target } => {
            if st.phase() != TurnPhase::Dawn || !unused(g, Effect::HighwayRobbery) {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::HighwayRobbery)?;
            if !g.enemies(seat).any(|e| e == *target) || g.hand(*target).is_empty() {
                return Err(err("rob", "choose an enemy holding cards"));
            }
            mark_used(g, Effect::HighwayRobbery);
            close_start(g);
            rob(g, seat, *target, ctx)?;
            g.score(*target, 1);
            Ok(())
        }
        Action::WarBurrow { card, glade, defender } => {
            if st != Stage::DayStart {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::WarBurrow)?;
            mark_used(g, Effect::WarBurrow);
            g.start_battle(seat, *glade, *defender)?;
            close_start(g);
            Ok(())
        }
        Action::Bootmaker { card, step } => {
            if st != Stage::DuskStart {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::Bootmaker)?;
            mark_used(g, Effect::Bootmaker);
            move_warriors(g, seat, f, step)?;
            close_start(g);
            Ok(())
        }
        Action::Bootwalk { card, to, allies } => {
            if st != Stage::DuskStart || f != Faction::Vagabond {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::Bootmaker)?;
            crate::vagabond::boot_move(g, seat, *to, *allies)?;
            mark_used(g, Effect::Bootmaker);
            close_start(g);
            Ok(())
        }
        Action::Tithe { card, glade } => {
            if st.phase() != TurnPhase::Day || !unused(g, Effect::TitheReeve) {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::TitheReeve)?;
            if g.glades.get(*glade as usize).is_none_or(|x| x.warriors_of(f) == 0) {
                return Err(err("tithe", "you have no warrior there"));
            }
            mark_used(g, Effect::TitheReeve);
            close_start(g);
            g.remove(*glade, f, 1, &[], &[], Some(seat));
            draw(g, seat, 1, ctx);
            Ok(())
        }
        Action::Eavesdrop { card, target } => {
            if st.phase() != TurnPhase::Day || !unused(g, Effect::Eavesdroppers) {
                return Err(wrong());
            }
            use_area(g, seat, *card, Effect::Eavesdroppers)?;
            if *target == seat || *target >= g.seats {
                return Err(err("eavesdrop", "choose another player"));
            }
            mark_used(g, Effect::Eavesdroppers);
            close_start(g);
            g.event(Event::Looked { seat, target: *target });
            let hand = g.hand(*target).to_vec();
            if !hand.is_empty() {
                show_hand(ctx, seat, *target, hand);
                g.pending = Some(Pending::Dealt);
            }
            Ok(())
        }
        Action::Activate { card, face } => {
            if st.phase() != TurnPhase::Day {
                return Err(wrong());
            }
            if f == Faction::Vagabond {
                return Err(err("vagabond_dominance", "you join a player instead"));
            }
            let def = g.check_played(seat, &Played { card: *card, face: *face }, faces)?;
            if def.kind != Kind::Dominance {
                return Err(err("not_dominance", "that isn't a dominance card"));
            }
            if g.players[seat as usize].dominance.is_some()
                || g.players[seat as usize].score < DOMINANCE_POINTS
            {
                return Err(err("dominance", "you need 10 points to play a dominance card"));
            }
            close_start(g);
            g.learn(*card, *face);
            g.zones.move_card(*card, Zone::Hand(seat), Zone::Area(seat))?;
            g.players[seat as usize].dominance = Some(*face);
            g.event(Event::Dominance { seat, face: *face });
            Ok(())
        }
        Action::TakeDominance { card, pay } => {
            if st.phase() != TurnPhase::Day || !g.zones.contains(Zone::Available, *card) {
                return Err(wrong());
            }
            let want = g.face(*card).and_then(cards::card).ok_or_else(wrong)?.suit;
            let def = g.check_played(seat, pay, faces)?;
            if !def.suit.serves(want) {
                return Err(err("pay_suit", "pay with a card of its suit"));
            }
            close_start(g);
            g.discard_card(Zone::Hand(seat), pay.card, pay.face)?;
            g.zones.move_card(*card, Zone::Available, Zone::Hand(seat))?;
            Ok(())
        }
        Action::Craft { card, face, glades } => {
            if st.phase() != TurnPhase::Day || !g.turn.as_ref().is_some_and(|t| t.crafting) {
                return Err(err("craft_window", "you can't craft now"));
            }
            close_start(g);
            craft(g, seat, f, &Played { card: *card, face: *face }, glades, faces)
        }
        a => match f {
            Faction::Marquise => crate::marquise::day_act(g, seat, st, a, faces, ctx),
            Faction::Eyrie => crate::eyrie::turn_act(g, seat, st, a, faces, ctx),
            Faction::Alliance => crate::alliance::turn_act(g, seat, st, a, faces),
            Faction::Vagabond => {
                // The Day opens with the first thing done in it.
                if st == Stage::DayStart {
                    close_start(g);
                }
                let st = stage(g).ok_or_else(wrong)?;
                crate::vagabond::turn_act(g, seat, st, a, faces, ctx)
            }
        },
    }
}

/// `Next`: leave a start window, or end the phase.
fn next(g: &mut Briarwood, seat: Seat, st: Stage) -> RuleResult<()> {
    match st {
        Stage::DawnStart | Stage::DayStart | Stage::DuskStart => close_start(g),
        Stage::DawnFree => set_stage(g, Stage::DayStart),
        Stage::Dawn { step } if g.faction_of(seat) == Some(Faction::Alliance) => {
            // R8.4: uprisings first, then stirring; both as often as you like, or not at all.
            set_stage(g, if step == 0 { Stage::Dawn { step: 1 } } else { Stage::DawnFree });
        }
        Stage::Dawn { step } if g.faction_of(seat) == Some(Faction::Vagabond) => {
            if step == 0 {
                return Err(err("refresh", "turn up your items first"));
            }
            set_stage(g, Stage::DawnFree); // R9.4.2: Slink may be passed up
        }
        Stage::Dawn { .. } if g.faction_of(seat) == Some(Faction::Marquise) => {
            return Err(err("timber", "place your timber first"));
        }
        Stage::Dawn { .. } => {
            // Otherwise only the Eyrie waits in Dawn, to add to its Edict, which isn't optional.
            if g.hand(seat).is_empty() {
                set_stage(g, Stage::DawnFree);
            } else {
                return Err(err("edict", "add one or two cards to the Edict"));
            }
        }
        Stage::Day => {
            if g.faction_of(seat) == Some(Faction::Eyrie) && !crate::eyrie::edict_done(g) {
                return Err(err("edict", "the Edict isn't carried out yet"));
            }
            set_stage(g, Stage::DuskStart);
        }
        Stage::Dusk { step: 0 } if g.faction_of(seat) == Some(Faction::Alliance) => {
            set_stage(g, Stage::Dusk { step: 1 });
        }
        Stage::Dusk { .. } => return Err(wrong()),
    }
    Ok(())
}

/// A persistent card in `seat`'s play area with effect `e`; returns its face.
fn use_area(g: &Briarwood, seat: Seat, card: CardRef, e: Effect) -> RuleResult<u16> {
    if !g.zones.contains(Zone::Area(seat), card) {
        return Err(err("not_in_play", "that card isn't in your play area"));
    }
    let face = g.face(card).ok_or_else(wrong)?;
    match cards::card(face).map(|d| d.kind) {
        Some(Kind::Persistent { effect }) if effect == e => Ok(face.0),
        _ => Err(err("not_effect", "that card doesn't do that")),
    }
}

/// Shows cards `owner` goes on holding to `viewer`. Each showing re-randomizes a card for its
/// new reader, and only the latest reader can play it, so they are dealt back to the owner.
pub(crate) fn show_hand(ctx: &mut Ctx, viewer: Seat, owner: Seat, cards: Vec<CardRef>) {
    ctx.reveal_to(viewer, cards.clone());
    ctx.reveal_to(owner, cards);
}

/// Highway Robbery and the like: `thief` takes a random card from `victim`.
pub fn rob(g: &mut Briarwood, thief: Seat, victim: Seat, ctx: &mut Ctx) -> RuleResult<()> {
    let hand = g.hand(victim).to_vec();
    let Some(&first) = hand.first() else { return Ok(()) };
    // A shuffle makes every slot's face unknown again, and loosens what was claimed of them.
    for c in &hand {
        g.faces.remove(&c.0);
    }
    for c in &mut g.claims {
        c.shuffled(&hand);
    }
    g.claims.retain(|c| !c.settled());
    ctx.shuffle(hand.clone());
    g.zones.move_card(first, Zone::Hand(victim), Zone::Hand(thief))?;
    ctx.reveal_to(thief, vec![first]);
    let rest: Vec<CardRef> = hand[1..].to_vec();
    if !rest.is_empty() {
        ctx.reveal_to(victim, rest);
    }
    g.pending = Some(Pending::Rob { thief, victim });
    Ok(())
}

/// R4.2: one move of a faction's warriors.
pub fn move_warriors(g: &mut Briarwood, seat: Seat, f: Faction, m: &Move) -> RuleResult<()> {
    let n = g.glades.len() as u8;
    if m.from >= n || m.to >= n || m.count == 0 {
        return Err(err("move", "no such move"));
    }
    if g.glades[m.from as usize].warriors_of(f) < m.count {
        return Err(err("move_count", "not that many warriors there"));
    }
    if !g.may_move(seat, m.from, m.to) {
        return Err(err("move_rule", "you must rule where you leave or where you go"));
    }
    g.shift(f, m.from, m.to, m.count);
    g.event(Event::Moved { seat, from: m.from, to: m.to, count: m.count });
    if g.restless(m.to) {
        g.queue_outcry(seat, m.to); // R8.2.6
    }
    Ok(())
}

/// The crafting pieces of `seat`'s faction in glade `x` (R6.2.1, R7.2.1).
pub fn crafting_pieces(g: &Briarwood, f: Faction, x: u8) -> u8 {
    let gs = &g.glades[x as usize];
    match f {
        Faction::Marquise => gs.count(Building::Workshop),
        Faction::Eyrie => gs.count(Building::Eyrie),
        Faction::Alliance => gs.tokens.iter().filter(|&&t| t == Token::Unrest).count() as u8,
        Faction::Vagabond => 0, // R9.2.1: hammers, not pieces
    }
}

/// R4.1.
fn craft(
    g: &mut Briarwood,
    seat: Seat,
    f: Faction,
    p: &Played,
    glades: &[u8],
    faces: Faces,
) -> RuleResult<()> {
    let def = g.check_played(seat, p, faces)?;
    if !def.craftable() {
        return Err(err("not_craftable", "that card can't be crafted"));
    }
    if glades.len() != def.cost.len() {
        return Err(err("craft_cost", "one crafting piece per cost icon"));
    }
    if let Kind::Persistent { effect } = def.kind
        && g.has_effect(seat, effect).is_some()
    {
        return Err(err("craft_duplicate", "you already have that card in play")); // R4.1.4
    }
    if let Kind::Item { item, .. } = def.kind
        && g.items[item_idx(item)] == 0
    {
        return Err(err("craft_item", "that item isn't in the supply")); // R4.1.2
    }
    if f == Faction::Vagabond {
        crate::vagabond::pay_craft(g, def.cost, glades)?;
    } else {
        pay_pieces(g, f, def.cost, glades)?;
    }
    finish_craft(g, seat, f, p, def)
}

/// R4.1.1: each icon needs a crafting piece in a matching glade, each used once a turn.
fn pay_pieces(g: &mut Briarwood, f: Faction, cost: &[Cost], glades: &[u8]) -> RuleResult<()> {
    let mut used = g.turn.as_ref().map(|t| t.activated.clone()).unwrap_or_default();
    // Fit the specific suits first so `?` icons don't take a glade a suit needs.
    let mut icons: Vec<(usize, Cost)> = cost.iter().copied().enumerate().collect();
    icons.sort_by_key(|(_, c)| matches!(c, Cost::Any));
    for (i, icon) in icons {
        let x = *glades.get(i).ok_or_else(|| err("craft_cost", "missing glade"))?;
        if x as usize >= g.glades.len() {
            return Err(err("craft_cost", "no such glade"));
        }
        if let Cost::Suit(s) = icon
            && g.glades[x as usize].suit != s
        {
            return Err(err("craft_suit", "that glade's suit doesn't match"));
        }
        if used[x as usize] >= crafting_pieces(g, f, x) {
            return Err(err("craft_pieces", "no unused crafting piece there"));
        }
        used[x as usize] += 1;
    }
    if let Some(t) = g.turn.as_mut() {
        t.activated = used;
    }
    Ok(())
}

fn finish_craft(
    g: &mut Briarwood,
    seat: Seat,
    f: Faction,
    p: &Played,
    def: &'static cards::CardDef,
) -> RuleResult<()> {
    g.learn(p.card, p.face);
    g.event(Event::Crafted { seat, face: p.face });
    match def.kind {
        Kind::Item { item, points } => {
            g.items[item_idx(item)] -= 1;
            match g.vagabond.as_mut() {
                // R9.2.1: straight into its pack.
                Some(w) if f == Faction::Vagabond => w.items.push(crate::WItem::new(item)),
                _ => g.players[seat as usize].crafted.push(item),
            }
            let architect = g.eyrie.as_ref().and_then(|c| c.lord) == Some(crate::Lord::Architect);
            // R7.2.3: Scorn for coin.
            let pts = if f == Faction::Eyrie && !architect { 1 } else { i32::from(points) };
            g.discard_card(Zone::Hand(seat), p.card, p.face)?;
            g.score(seat, pts);
        }
        Kind::Persistent { .. } => {
            g.zones.move_card(p.card, Zone::Hand(seat), Zone::Area(seat))?;
        }
        Kind::Wrath => {
            g.discard_card(Zone::Hand(seat), p.card, p.face)?;
            for x in 0..g.glades.len() as u8 {
                if g.glades[x as usize].suit != def.suit {
                    continue;
                }
                for e in g.enemies(seat).collect::<Vec<_>>() {
                    g.full_removal(x, e, seat);
                }
            }
        }
        Kind::Ambush | Kind::Dominance => {
            return Err(err("not_craftable", "that card can't be crafted"));
        }
    }
    Ok(())
}

/// Milestones of a finished game, from where its pieces stand at the end. A seat that forfeited
/// (R12.1) earns none.
pub fn achievements(g: &Briarwood, seat: Seat) -> Vec<&'static str> {
    let Some(o) = &g.outcome else { return vec![] };
    if g.revoked == Some(seat) {
        return vec![];
    }
    let mut v = vec![];
    if o.winners().any(|w| w == seat) {
        v.push("briarwood.win");
    }
    if g.winner == Some(seat) && g.players[seat as usize].dominance.is_some() {
        v.push("briarwood.dominion");
    }
    let earned = match g.faction_of(seat) {
        Some(Faction::Marquise) => g
            .marquise
            .as_ref()
            .is_some_and(|s| s.built.contains(&INDUSTRY))
            .then_some("briarwood.industry"),
        Some(Faction::Eyrie) => {
            g.eyrie.as_ref().is_some_and(|c| c.eyries >= ROOSTED).then_some("briarwood.rookery")
        }
        Some(Faction::Alliance) => g
            .alliance
            .as_ref()
            .is_some_and(|r| crate::alliance::UNREST - r.unrest >= GROUNDSWELL)
            .then_some("briarwood.groundswell"),
        Some(Faction::Vagabond) => {
            (g.zones.len(Zone::QuestsDone) >= WAYFARER).then_some("briarwood.wayfarer")
        }
        None => None,
    };
    v.extend(earned);
    v
}

/// All six of one Marquise building.
const INDUSTRY: u8 = 6;
/// Eyries standing at the end.
const ROOSTED: u8 = 5;
/// Unrest on the board at the end.
const GROUNDSWELL: u8 = 7;
/// Quests the Vagabond completed.
const WAYFARER: usize = 4;
