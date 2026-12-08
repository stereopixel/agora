//! The Mechanical Marquise (MM): an automaton that plays the Marquise's pieces from a hidden
//! Schedule of Orders. It never decides anything: every choice is fixed by the rules' priorities,
//! and its only hidden information is the face-down Schedule, turned up one card at a time.

use crate::cards::{self, Cost, Kind, Suit};
use crate::flow;
use crate::{Briarwood, Event, Faction, MechMode, Move, Pending, Stage, Zone};
use agora_core::{CardId, CardRef, Ctx, Seat};
use serde::{Deserialize, Serialize};

/// MM: the Schedule of Orders holds five cards.
pub const SCHEDULE: usize = 5;
/// MM: victory points per ruled clearing with this many warriors, in Birdsong.
const RULE_WARRIORS: u8 = 3;
/// MM: warriors that stay behind when it moves.
const STAY: u8 = 3;
/// MM: it moves from clearings with at least this many warriors.
const MOVE_FROM: u8 = 4;

/// Where the automaton is in its Daylight.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Step {
    /// Turn up the leftmost order.
    Reveal,
    /// Battle in each matching clearing, one after another.
    Battle,
    /// Move from the crowded matching clearings.
    Move,
    /// Recruit by the order's crafting cost, then discard it.
    Recruit,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mech {
    pub seat: Seat,
    pub step: Step,
    /// The order being carried out, once face up.
    pub order: Option<CardRef>,
    pub face: Option<u16>,
    /// Clearings already fought in for this order.
    pub fought: Vec<u8>,
}

impl Mech {
    pub fn new(seat: Seat) -> Self {
        Mech { seat, step: Step::Reveal, order: None, face: None, fought: vec![] }
    }
}

impl Briarwood {
    pub fn is_mech(&self, seat: Seat) -> bool {
        self.mech.as_ref().is_some_and(|m| m.seat == seat)
    }

    /// The seat of the automaton, when it plays.
    pub fn mech_seat(&self) -> Option<Seat> {
        self.mech.as_ref().map(|m| m.seat)
    }

    /// Whether players win together against it (MM Cooperative Play).
    pub fn coop(&self) -> bool {
        self.cfg.mech == MechMode::Coop
    }

    /// Human seats at a table with the automaton.
    pub fn humans(&self) -> u8 {
        self.seats - u8::from(self.mech.is_some())
    }
}

/// MM setup: the last seat is the automaton's, set up as the Marquise but for the buildings.
pub(crate) fn seat_it(g: &mut Briarwood) {
    if g.cfg.mech == MechMode::Off {
        return;
    }
    let seat = g.seats - 1;
    g.mech = Some(Mech::new(seat));
    g.players[seat as usize].faction = Some(Faction::Marquise);
    g.event(Event::Picked { seat, faction: Faction::Marquise });
}

/// MM 3rd: five orders, face down and seen by no one.
pub(crate) fn deal_orders(g: &mut Briarwood) {
    for _ in 0..SCHEDULE {
        let _ = g.zones.deal(Zone::Deck, Zone::Orders, 1);
    }
}

/// MM 4th and 7th: the four items for sale leave the supply; the keep goes in the first corner
/// (lowest clearing number), with warriors as the Marquise's setup places them.
pub(crate) fn setup(g: &mut Briarwood) {
    use cards::Item::{Bag, Boots, Kettle, Sword};
    for item in [Sword, Boots, Bag, Kettle] {
        let i = flow::item_idx(item);
        g.items[i] = g.items[i].saturating_sub(1);
    }
    let corner = (0..g.glades.len() as u8).find(|&x| g.board().is_corner(x));
    if let Some(glade) = corner {
        let seat = g.seats - 1;
        let _ = crate::marquise::setup_act(g, seat, &crate::Action::PlaceDam { glade });
    }
    flow::faction_done(g, Faction::Marquise);
}

/// MM Birdsong: two points per clearing it rules with three or more warriors; in a cooperative
/// game, one more per human player.
pub(crate) fn dawn(g: &mut Briarwood) -> bool {
    let Some(seat) = g.mech_seat() else { return false };
    let ruled = (0..g.glades.len() as u8)
        .filter(|&x| g.glades[x as usize].warriors_of(Faction::Marquise) >= RULE_WARRIORS)
        .filter(|&x| g.ruler(x) == Some(Faction::Marquise))
        .count() as i32;
    let extra = if g.coop() { i32::from(g.humans()) } else { 0 };
    g.score(seat, 2 * ruled + extra);
    g.check_win();
    flow::set_stage(g, Stage::DawnFree);
    true
}

/// MM Evening: orders are drawn onto the right of the Schedule until it has five.
/// False while the table is shuffling the discard pile back in.
pub(crate) fn evening(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    while g.zones.len(Zone::Orders) < SCHEDULE {
        flow::refill(g, ctx);
        if g.pending.is_some() {
            return false;
        }
        if g.zones.deal(Zone::Deck, Zone::Orders, 1).is_err() {
            break;
        }
    }
    true
}

/// How an order's crafting cost recruits (MM Daylight step 3).
enum Recruit {
    /// No crafting cost: restart Daylight with the next order.
    None,
    /// Four icons: four warriors in the keep's clearing.
    Keep,
    /// This many warriors in each ruled clearing of the suit (`None`: any suit).
    Suits(Vec<(Option<Suit>, u8)>),
}

fn recruit_of(card: &cards::CardDef) -> Recruit {
    if card.cost.is_empty() || card.kind == Kind::Dominance {
        return Recruit::None;
    }
    if card.cost.len() >= 4 {
        return Recruit::Keep;
    }
    let mut by: Vec<(Option<Suit>, u8)> = vec![];
    for c in card.cost {
        let key = match c {
            Cost::Suit(s) => Some(*s),
            // An any-suit icon serves the order's own suit.
            Cost::Any => (card.suit != Suit::Bird).then_some(card.suit),
        };
        match by.iter_mut().find(|(s, _)| *s == key) {
            Some((_, n)) => *n += 1,
            None => by.push((key, 1)),
        }
    }
    Recruit::Suits(by)
}

/// One automatic step of the automaton's Daylight; false when something else must happen first.
pub(crate) fn day(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    let Some(m) = g.mech.clone() else { return false };
    let seat = m.seat;
    match m.step {
        Step::Reveal => {
            let Some(&card) = g.zones.cards(Zone::Orders).first() else {
                end_day(g);
                return true;
            };
            ctx.reveal_public(vec![card]);
            g.pending = Some(Pending::Order { card });
            if let Some(mm) = g.mech.as_mut() {
                mm.order = Some(card);
                mm.fought.clear();
            }
            true
        }
        Step::Battle => {
            let Some(face) = m.face else { return false };
            let Some(def) = cards::card(CardId(face)) else { return false };
            // Each clearing of the order's suit where it has warriors beside enemy pieces.
            let next = (0..g.glades.len() as u8).find(|&x| {
                !m.fought.contains(&x)
                    && def.suit.serves(g.glades[x as usize].suit)
                    && g.glades[x as usize].warriors_of(Faction::Marquise) > 0
                    && defender_in(g, seat, x).is_some()
            });
            match next {
                Some(x) => {
                    let Some(defender) = defender_in(g, seat, x) else { return false };
                    if let Some(mm) = g.mech.as_mut() {
                        mm.fought.push(x);
                    }
                    let _ = g.start_battle(seat, x, defender);
                    true
                }
                None => {
                    set_step(g, Step::Move);
                    true
                }
            }
        }
        Step::Move => {
            let Some(face) = m.face else { return false };
            let Some(def) = cards::card(CardId(face)) else { return false };
            for x in 0..g.glades.len() as u8 {
                let w = g.glades[x as usize].warriors_of(Faction::Marquise);
                if w < MOVE_FROM
                    || !def.suit.serves(g.glades[x as usize].suit)
                    || g.ruler(x) != Some(Faction::Marquise)
                {
                    continue;
                }
                let Some(to) = destination(g, seat, x) else { continue };
                let step = Move { from: x, to, count: w - STAY };
                let _ = flow::move_warriors(g, seat, Faction::Marquise, &step);
            }
            set_step(g, Step::Recruit);
            true
        }
        Step::Recruit => {
            let Some(face) = m.face else { return false };
            let Some(order) = m.order else { return false };
            let Some(def) = cards::card(CardId(face)) else { return false };
            let how = recruit_of(def);
            match &how {
                Recruit::None => {}
                Recruit::Keep => {
                    if let Some(dam) = g.dam() {
                        let n = 4;
                        g.place_warriors(Faction::Marquise, dam, n);
                    }
                }
                Recruit::Suits(list) => {
                    // MM Cooperative Play: it recruits regardless of rule.
                    for x in 0..g.glades.len() as u8 {
                        if !g.coop() && g.ruler(x) != Some(Faction::Marquise) {
                            continue;
                        }
                        let suit = g.glades[x as usize].suit;
                        let n: u8 = list
                            .iter()
                            .filter(|(s, _)| s.is_none_or(|s| s == suit))
                            .map(|&(_, n)| n)
                            .sum::<u8>();
                        // An any-suit icon on a bird order serves every clearing.
                        let n = if list.iter().any(|(s, _)| s.is_none()) && def.suit == Suit::Bird {
                            list.iter().map(|&(_, n)| n).sum::<u8>()
                        } else {
                            n
                        };
                        if n > 0 {
                            g.place_warriors(Faction::Marquise, x, n);
                        }
                    }
                }
            }
            g.event(Event::Order { face });
            let _ = g.discard_card(Zone::Orders, order, face);
            if let Some(mm) = g.mech.as_mut() {
                mm.order = None;
                mm.face = None;
                mm.step = Step::Reveal;
            }
            if matches!(how, Recruit::None) && !g.zones.is_empty(Zone::Orders) {
                // MM: no crafting cost, restart Daylight with the next order.
                return true;
            }
            end_day(g);
            true
        }
    }
}

/// The turned-up order is known: on to its battles.
pub(crate) fn ordered(g: &mut Briarwood, face: u16) {
    if let Some(m) = g.mech.as_mut() {
        m.face = Some(face);
        m.step = Step::Battle;
    }
}

fn set_step(g: &mut Briarwood, step: Step) {
    if let Some(m) = g.mech.as_mut() {
        m.step = step;
    }
}

fn end_day(g: &mut Briarwood) {
    if let Some(m) = g.mech.as_mut() {
        m.step = Step::Reveal;
        m.order = None;
        m.face = None;
    }
    flow::set_stage(g, Stage::DuskStart);
}

/// The defender in clearing `x` (MM step 1): most pieces there, then most victory points, then
/// the earliest in setup order.
fn defender_in(g: &Briarwood, seat: Seat, x: u8) -> Option<Seat> {
    let mut best: Option<(u8, i32, std::cmp::Reverse<usize>, Seat)> = None;
    for s in g.enemies(seat) {
        let Some(f) = g.faction_of(s) else { continue };
        if !g.has_pieces(x, f) {
            continue;
        }
        let gs = &g.glades[x as usize];
        let pieces = if f.is_vagabond() {
            1
        } else {
            gs.warriors_of(f) + gs.buildings_of(f) + gs.tokens_of(f)
        };
        let order = crate::FACTIONS.iter().position(|&o| o == f).unwrap_or(usize::MAX);
        let key = (pieces, g.players[s as usize].score, std::cmp::Reverse(order), s);
        if best.as_ref().is_none_or(|b| (key.0, key.1, key.2) > (b.0, b.1, b.2)) {
            best = Some(key);
        }
    }
    best.map(|b| b.3)
}

/// Where the warriors of `x` go (MM step 2): the adjacent clearing with the most enemy pieces,
/// then the lowest number.
fn destination(g: &Briarwood, seat: Seat, x: u8) -> Option<u8> {
    let enemy_pieces = |y: u8| -> u32 {
        g.enemies(seat)
            .filter_map(|s| g.faction_of(s))
            .map(|f| {
                if f.is_vagabond() {
                    u32::from(g.has_pieces(y, f))
                } else {
                    let gs = &g.glades[y as usize];
                    u32::from(gs.warriors_of(f) + gs.buildings_of(f) + gs.tokens_of(f))
                }
            })
            .sum()
    };
    let mut around: Vec<u8> = g.neighbours(x);
    around.retain(|&y| g.may_move(seat, x, y));
    around.sort_unstable();
    around.into_iter().max_by_key(|&y| (enemy_pieces(y), std::cmp::Reverse(y)))
}
