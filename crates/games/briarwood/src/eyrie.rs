//! The Eyrie Dynasties (R7).

use crate::cards::{self, Suit};
use crate::flow::{draw, faction_done, move_warriors};
use crate::rules::*;
use crate::{
    Action, Briarwood, Building, COLUMNS, Column, EdictSlot, Event, Faces, Faction, LORDS, Lord,
    Prompt, Stage, Zone, err,
};
use agora_core::{CardId, Ctx, RuleError, RuleResult, Seat};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

pub const EYRIES: u8 = 7;

/// R7.3.2: corners the Eyrie may start in.
pub fn start_corners(g: &Briarwood) -> Vec<u8> {
    let b = g.board();
    let taken: Vec<u8> = g.dam().into_iter().collect();
    let free: Vec<u8> = b.corners.iter().copied().filter(|c| !taken.contains(c)).collect();
    let opposite: Vec<u8> =
        free.iter().copied().filter(|&c| taken.iter().any(|&t| b.opposite(t) == Some(c))).collect();
    if opposite.is_empty() { free } else { opposite }
}

/// Places the Eyrie at once when only one corner will do.
pub(crate) fn auto_corner(g: &mut Briarwood) {
    if let [only] = start_corners(g).as_slice() {
        place_start(g, *only);
    }
}

fn place_start(g: &mut Briarwood, corner: u8) {
    g.glades[corner as usize].buildings.push(Building::Eyrie);
    let n = g.place_warriors(Faction::Eyrie, corner, 6);
    if let Some(c) = g.eyrie.as_mut() {
        c.eyries = 1;
        c.start = Some(corner);
    }
    let seat = g.seat_of(Faction::Eyrie).unwrap_or(0);
    g.event(Event::Placed {
        seat,
        glade: corner,
        building: Some(Building::Eyrie),
        token: None,
        warriors: n,
    });
}

pub(crate) fn setup_act(g: &mut Briarwood, seat: Seat, a: &Action) -> RuleResult<()> {
    let started = g.eyrie.as_ref().and_then(|c| c.start).is_some();
    match (a, started) {
        (Action::PlaceEyrie { glade }, false) => {
            if !start_corners(g).contains(glade) {
                return Err(err(
                    "eyrie_corner",
                    "choose a corner opposite another start, if one is free",
                ));
            }
            place_start(g, *glade);
            Ok(())
        }
        (Action::Lord { lord }, true) => {
            choose_lord_inner(g, seat, *lord)?;
            faction_done(g, Faction::Eyrie);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

fn choose_lord_inner(g: &mut Briarwood, seat: Seat, lord: Lord) -> RuleResult<()> {
    let c = g.eyrie.as_mut().ok_or_else(wrong)?;
    if c.lord.is_some() || c.spent.contains(&lord) {
        return Err(err("lord", "that lord isn't face up"));
    }
    c.lord = Some(lord);
    c.stewards = lord.stewards().to_vec();
    g.event(Event::Lord { seat, lord });
    Ok(())
}

/// R7.7.3: a new lord after disgrace; Day ends (R7.7.4).
pub(crate) fn choose_lord(g: &mut Briarwood, seat: Seat, lord: Lord) -> RuleResult<()> {
    choose_lord_inner(g, seat, lord)?;
    g.prompts.remove(0);
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::DuskStart;
    }
    Ok(())
}

/// Dawn steps: 0 hasty orders, 1 add to the Edict (waits), 2 new eyrie.
pub(crate) fn dawn(g: &mut Briarwood, step: u8, ctx: &mut Ctx) -> bool {
    let Some(seat) = g.current() else { return false };
    let set = |g: &mut Briarwood, s: Stage| {
        if let Some(t) = g.turn.as_mut() {
            t.stage = s;
        }
    };
    match step {
        0 => {
            set(g, Stage::Dawn { step: 1 });
            if g.hand(seat).is_empty() {
                draw(g, seat, 1, ctx); // R7.4.1
            }
            true
        }
        // R7.4.2: waits for `Edict`, unless there is nothing to add.
        1 => {
            if g.hand(seat).is_empty() {
                set(g, Stage::Dawn { step: 2 });
                return true;
            }
            false
        }
        _ => {
            set(g, Stage::DawnFree);
            if g.eyrie.as_ref().is_some_and(|c| c.eyries == 0) {
                let spots = new_eyrie_spots(g);
                match spots.as_slice() {
                    [] => {}
                    [only] => place_new_eyrie(g, *only),
                    _ => g.prompts.push(Prompt::Eyrie { seat }),
                }
            }
            true
        }
    }
}

/// R7.4.3: glades with the fewest warriors where an eyrie and three warriors may go.
pub fn new_eyrie_spots(g: &Briarwood) -> Vec<u8> {
    let ok: Vec<u8> = (0..g.glades.len() as u8)
        .filter(|&x| g.open_slots(x) > 0 && g.may_place(Faction::Eyrie, x))
        .collect();
    let warriors = |x: u8| g.glades[x as usize].warriors.iter().map(|&w| u16::from(w)).sum::<u16>();
    let Some(min) = ok.iter().map(|&x| warriors(x)).min() else { return vec![] };
    ok.into_iter().filter(|&x| warriors(x) == min).collect()
}

fn place_new_eyrie(g: &mut Briarwood, x: u8) {
    g.glades[x as usize].buildings.push(Building::Eyrie);
    if let Some(c) = g.eyrie.as_mut() {
        c.eyries += 1;
    }
    let n = g.place_warriors(Faction::Eyrie, x, 3);
    let seat = g.seat_of(Faction::Eyrie).unwrap_or(0);
    g.event(Event::Placed {
        seat,
        glade: x,
        building: Some(Building::Eyrie),
        token: None,
        warriors: n,
    });
}

pub(crate) fn new_eyrie(g: &mut Briarwood, x: u8) -> RuleResult<()> {
    if !new_eyrie_spots(g).contains(&x) {
        return Err(err("eyrie", "choose a glade with the fewest warriors"));
    }
    g.prompts.remove(0);
    place_new_eyrie(g, x);
    Ok(())
}

/// R7.6.1.
pub(crate) fn dusk_score(g: &mut Briarwood) {
    let Some(seat) = g.seat_of(Faction::Eyrie) else { return };
    let n = g.eyrie.as_ref().map_or(0, |c| c.eyries);
    if n > 0 {
        g.score(seat, i32::from(EYRIE_POINTS[(n - 1) as usize]));
    }
}

/// The Edict's cards in a column: the Stewards first, then the cards in the order added.
pub fn column_slots(g: &Briarwood, col: Column) -> Vec<EdictSlot> {
    let stewards = g.eyrie.as_ref().map_or(0, |c| c.stewards.iter().filter(|&&s| s == col).count());
    let mut v: Vec<EdictSlot> =
        (0..stewards).map(|_| EdictSlot { column: col, card: None }).collect();
    v.extend(
        g.zones.cards(Zone::Edict(col)).iter().map(|&c| EdictSlot { column: col, card: Some(c) }),
    );
    v
}

/// Loads the next non-empty column's cards to resolve (R7.5.2).
pub(crate) fn load_column(g: &mut Briarwood) {
    loop {
        let Some(t) = g.turn.as_ref() else { return };
        if !t.todo.is_empty() || t.column as usize >= COLUMNS.len() {
            return;
        }
        let col = COLUMNS[t.column as usize];
        let slots = column_slots(g, col);
        let t = g.turn.as_mut().expect("turn");
        if slots.is_empty() {
            t.column += 1;
        } else {
            t.todo = slots;
            return;
        }
    }
}

pub fn edict_done(g: &Briarwood) -> bool {
    g.turn.as_ref().is_some_and(|t| t.todo.is_empty() && t.column as usize >= COLUMNS.len())
}

/// The suit an Edict card acts for: Bird (the Stewards, Bird cards) means any glade.
pub fn slot_suit(g: &Briarwood, s: &EdictSlot) -> Suit {
    s.card.and_then(|c| g.face(c)).and_then(cards::card).map_or(Suit::Bird, |d| d.suit)
}

fn suit_ok(g: &Briarwood, s: Suit, x: u8) -> bool {
    s == Suit::Bird || g.glades[x as usize].suit == s
}

/// Whether an Edict card can be carried out fully now (R7.5.2, R7.7).
pub fn slot_possible(g: &Briarwood, s: &EdictSlot) -> bool {
    let Some(seat) = g.seat_of(Faction::Eyrie) else { return false };
    let suit = slot_suit(g, s);
    let n = g.glades.len() as u8;
    match s.column {
        Column::Recruit => {
            // R1.5: with fewer warriors than the lord recruits, place what there is (then fall).
            g.supply(Faction::Eyrie) >= 1
                && (0..n).any(|x| {
                    suit_ok(g, suit, x)
                        && g.glades[x as usize].count(Building::Eyrie) > 0
                        && g.may_place(Faction::Eyrie, x)
                })
        }
        Column::Move => (0..n).any(|x| {
            suit_ok(g, suit, x)
                && g.glades[x as usize].warriors_of(Faction::Eyrie) > 0
                && g.board().glades[x as usize].neighbours.iter().any(|&y| g.may_move(seat, x, y))
        }),
        Column::Battle => (0..n).any(|x| {
            suit_ok(g, suit, x)
                && g.glades[x as usize].warriors_of(Faction::Eyrie) > 0
                && g.enemies(seat).any(|e| g.faction_of(e).is_some_and(|f| g.has_pieces(x, f)))
        }),
        Column::Build => {
            g.eyrie.as_ref().is_some_and(|c| c.eyries < EYRIES)
                && (0..n).any(|x| {
                    suit_ok(g, suit, x)
                        && g.rules(seat, x)
                        && g.glades[x as usize].count(Building::Eyrie) == 0
                        && g.open_slots(x) > 0
                        && g.may_place(Faction::Eyrie, x)
                })
        }
    }
}

/// Takes an Edict card off this turn's to-do list (it must be in the current column).
fn take_slot(g: &mut Briarwood, s: &EdictSlot, col: Column) -> RuleResult<Suit> {
    if s.column != col {
        return Err(err("edict_column", "that card is in another column"));
    }
    let t = g.turn.as_ref().ok_or_else(wrong)?;
    if t.crafting {
        // Crafting comes first (R7.2.1); resolving starts the Edict.
    }
    let i = t
        .todo
        .iter()
        .position(|x| x == s)
        .ok_or_else(|| err("edict_slot", "resolve the current column's cards"))?;
    let suit = slot_suit(g, s);
    let t = g.turn.as_mut().ok_or_else(wrong)?;
    t.todo.remove(i);
    t.crafting = false;
    Ok(suit)
}

fn after_slot(g: &mut Briarwood) {
    if let Some(t) = g.turn.as_mut()
        && t.todo.is_empty()
    {
        t.column += 1;
    }
    load_column(g);
}

pub(crate) fn turn_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
    _: &mut Ctx,
) -> RuleResult<()> {
    match (st, a) {
        // R7.4.2.
        (Stage::Dawn { step: 1 }, Action::Edict { cards: adds }) => {
            if adds.is_empty() || adds.len() > 2 {
                return Err(err("edict_add", "add one or two cards"));
            }
            if adds.len() == 2 && adds[0].card == adds[1].card {
                return Err(err("edict_add", "two different cards"));
            }
            let mut birds = 0;
            for a in adds {
                let def =
                    g.check_played(seat, &crate::Played { card: a.card, face: a.face }, faces)?;
                if def.suit == Suit::Bird {
                    birds += 1;
                }
            }
            if birds > 1 {
                return Err(err("edict_bird", "at most one Bird card"));
            }
            for a in adds {
                g.learn(a.card, a.face);
                g.zones.move_card(a.card, Zone::Hand(seat), Zone::Edict(a.column))?;
            }
            g.event(Event::Edict { seat, faces: adds.iter().map(|a| a.face).collect() });
            if let Some(t) = g.turn.as_mut() {
                t.stage = Stage::Dawn { step: 2 };
            }
            Ok(())
        }
        (Stage::Day, Action::EdictRecruit { slot, glade }) => {
            let suit = take_slot(g, slot, Column::Recruit)?;
            let x = *glade;
            if x as usize >= g.glades.len()
                || !suit_ok(g, suit, x)
                || g.glades[x as usize].count(Building::Eyrie) == 0
                || !g.may_place(Faction::Eyrie, x)
            {
                return Err(err("edict_recruit", "recruit at an eyrie of the card's suit"));
            }
            let need =
                if g.eyrie.as_ref().and_then(|c| c.lord) == Some(Lord::Orator) { 2 } else { 1 };
            let n = g.place_warriors(Faction::Eyrie, x, need);
            if n == 0 {
                return Err(err("edict_recruit", "no warriors left"));
            }
            g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
            if n < need {
                disgrace(g, seat); // placed as many as it could (R1.5)
            } else {
                after_slot(g);
            }
            Ok(())
        }
        (Stage::Day, Action::EdictMove { slot, step }) => {
            let suit = take_slot(g, slot, Column::Move)?;
            if (step.from as usize) >= g.glades.len() || !suit_ok(g, suit, step.from) {
                return Err(err("edict_move", "move from a glade of the card's suit"));
            }
            move_warriors(g, seat, Faction::Eyrie, step)?;
            after_slot(g);
            Ok(())
        }
        (Stage::Day, Action::EdictBattle { slot, glade, defender }) => {
            let suit = take_slot(g, slot, Column::Battle)?;
            if (*glade as usize) >= g.glades.len() || !suit_ok(g, suit, *glade) {
                return Err(err("edict_battle", "battle in a glade of the card's suit"));
            }
            g.start_battle(seat, *glade, *defender)?;
            after_slot(g);
            Ok(())
        }
        (Stage::Day, Action::EdictBuild { slot, glade }) => {
            let suit = take_slot(g, slot, Column::Build)?;
            let x = *glade;
            let ok = (x as usize) < g.glades.len()
                && suit_ok(g, suit, x)
                && g.rules(seat, x)
                && g.glades[x as usize].count(Building::Eyrie) == 0
                && g.open_slots(x) > 0
                && g.may_place(Faction::Eyrie, x)
                && g.eyrie.as_ref().is_some_and(|c| c.eyries < EYRIES);
            if !ok {
                return Err(err(
                    "edict_build",
                    "build in a glade of the card's suit you rule, with no eyrie",
                ));
            }
            g.glades[x as usize].buildings.push(Building::Eyrie);
            if let Some(c) = g.eyrie.as_mut() {
                c.eyries += 1;
            }
            g.event(Event::Placed {
                seat,
                glade: x,
                building: Some(Building::Eyrie),
                token: None,
                warriors: 0,
            });
            after_slot(g);
            Ok(())
        }
        // R7.7: the card can't be carried out.
        (Stage::Day, Action::Disgrace { slot }) => {
            let t = g.turn.as_ref().ok_or_else(wrong)?;
            if !t.todo.contains(slot) {
                return Err(err("edict_slot", "resolve the current column's cards"));
            }
            if slot_possible(g, slot) {
                return Err(err("disgrace", "that card can still be carried out"));
            }
            disgrace(g, seat);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// R7.7: humiliate, purge, depose; then a new lord, and Day ends.
pub(crate) fn disgrace(g: &mut Briarwood, seat: Seat) {
    let mut birds: u8 = g.eyrie.as_ref().map_or(0, |c| c.stewards.len() as u8);
    for col in COLUMNS {
        for c in g.zones.cards(Zone::Edict(col)).to_vec() {
            if g.face(c).and_then(cards::card).is_some_and(|d| d.suit == Suit::Bird) {
                birds += 1;
            }
            let face = g.face(c).map_or(0, |f| f.0);
            let _ = g.discard_card(Zone::Edict(col), c, face);
        }
    }
    g.event(Event::Disgraced { seat, lost: birds });
    g.score(seat, -i32::from(birds));
    if let Some(c) = g.eyrie.as_mut() {
        if let Some(l) = c.lord.take() {
            c.spent.push(l);
        }
        c.stewards.clear();
        // R7.7.3.I: none face up: turn them all face up.
        if LORDS.iter().all(|l| c.spent.contains(l)) {
            c.spent.clear();
        }
    }
    if let Some(t) = g.turn.as_mut() {
        t.todo.clear();
        t.column = COLUMNS.len() as u8;
    }
    g.prompts.push(Prompt::Lord { seat });
}

#[allow(dead_code)]
fn face_suit(id: CardId) -> Option<Suit> {
    cards::card(id).map(|d| d.suit)
}
