//! The Lizard Cult (RV10, Riverfolk Expansion).

use crate::cards::{GLADE_SUITS, Suit};
use crate::flow::{faction_done, move_warriors};
use crate::rules::{GARDEN_DRAWS, GARDEN_POINTS, GARDENS_PER_SUIT, draw_bonus};
use crate::{
    Action, Briarwood, Building, Event, Faces, Faction, Move, Played, Ritual, Stage, Zone, err,
};
use agora_core::{CardRef, Ctx, RuleError, RuleResult, Seat};
use serde::{Deserialize, Serialize};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// RV10.3: acolytes a conspiracy costs.
pub const CRUSADE: u8 = 2;
pub const CONVERT: u8 = 2;
pub const SANCTIFY: u8 = 3;

/// The Cult's supplies and markers. Gardens on the tracks and the Lost Souls are read from the
/// board and the zones.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cult {
    pub warriors: u8,
    /// The Acolytes box (RV10.3).
    pub acolytes: u8,
    /// The Outcast suit, once chosen (RV10.3.3).
    pub outcast: Option<Suit>,
    /// The marker's Hated side (RV10.4.1).
    pub hated: bool,
    /// Setup: its starting glade.
    pub start: Option<u8>,
    /// Revealed cards already used for a ritual this Day (RV10.5).
    pub used: Vec<CardRef>,
    /// Suits scored this turn (RV10.5.3).
    pub scored: Vec<Suit>,
    /// Gardens removed whose random discard is still to be made (RV10.2.5).
    pub fear: u8,
}

impl Cult {
    pub fn new() -> Self {
        Self {
            warriors: 25,
            acolytes: 0,
            outcast: None,
            hated: false,
            start: None,
            used: vec![],
            scored: vec![],
            fear: 0,
        }
    }
}

impl Default for Cult {
    fn default() -> Self {
        Self::new()
    }
}

impl Briarwood {
    /// Gardens of `suit` on the map.
    pub fn gardens_on_map(&self, suit: Suit) -> u8 {
        self.glades.iter().map(|gl| gl.count(Building::Garden(suit))).sum()
    }

    /// Gardens of `suit` still on the Gardens track.
    pub fn gardens_left(&self, suit: Suit) -> u8 {
        GARDENS_PER_SUIT.saturating_sub(self.gardens_on_map(suit))
    }

    /// RV10.5.3: points the next Score of `suit` gives, if any garden of it is on the map.
    pub fn garden_points(&self, suit: Suit) -> Option<u8> {
        let n = self.gardens_on_map(suit);
        (n > 0).then(|| GARDEN_POINTS[usize::from(n) - 1])
    }

    /// RV10.6.3: uncovered draw bonuses.
    pub fn garden_draws(&self) -> u8 {
        GLADE_SUITS.iter().map(|&s| draw_bonus(self.gardens_on_map(s), &GARDEN_DRAWS)).sum()
    }

    /// RV10.4.3: what a conspiracy costs now.
    pub fn conspiracy_cost(&self, base: u8) -> u8 {
        if self.cult.as_ref().is_some_and(|c| c.hated) { base - 1 } else { base }
    }

    /// RV10.4.3: whether `x` is an Outcast glade.
    pub fn is_outcast(&self, x: u8) -> bool {
        let out = self.cult.as_ref().and_then(|c| c.outcast);
        out.is_some() && self.glades.get(x as usize).map(|g| g.suit) == out
    }
}

// ---- setup (RV10.3) ---------------------------------------------------------------------------

/// RV10.3.2: corners that are no other player's start and, if any is, diagonally opposite one.
pub fn start_corners(g: &Briarwood) -> Vec<u8> {
    let b = g.board();
    let taken = g.starts();
    let free: Vec<u8> = b.corners.iter().copied().filter(|c| !taken.contains(c)).collect();
    let opposite: Vec<u8> =
        free.iter().copied().filter(|&c| taken.iter().any(|&t| b.opposite(t) == Some(c))).collect();
    if opposite.is_empty() { free } else { opposite }
}

pub(crate) fn auto_corner(g: &mut Briarwood) {
    if let [only] = start_corners(g).as_slice() {
        place_start(g, *only);
    }
}

fn place_start(g: &mut Briarwood, corner: u8) {
    let seat = g.seat_of(Faction::Cult).unwrap_or(0);
    let suit = g.glades[corner as usize].suit;
    g.glades[corner as usize].buildings.push(Building::Garden(suit));
    let n = g.place_warriors(Faction::Cult, corner, 4);
    g.event(Event::Placed {
        seat,
        glade: corner,
        building: Some(Building::Garden(suit)),
        token: None,
        warriors: n,
    });
    for x in g.neighbours(corner) {
        let n = g.place_warriors(Faction::Cult, x, 1);
        g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
    }
    if let Some(c) = g.cult.as_mut() {
        c.start = Some(corner);
    }
}

pub(crate) fn setup_act(g: &mut Briarwood, _seat: Seat, a: &Action) -> RuleResult<()> {
    let started = g.cult.as_ref().and_then(|c| c.start).is_some();
    match (a, started) {
        (Action::PlaceCult { glade }, false) => {
            if !start_corners(g).contains(glade) {
                return Err(err(
                    "cult_corner",
                    "choose a corner that is no one's start, opposite another if you can",
                ));
            }
            place_start(g, *glade);
            Ok(())
        }
        // RV10.3.3.
        (Action::SetOutcast { suit }, true) => {
            if !GLADE_SUITS.contains(suit) {
                return Err(err("outcast", "choose mouse, rabbit or fox"));
            }
            if let Some(c) = g.cult.as_mut() {
                c.outcast = Some(*suit);
                c.hated = false;
            }
            g.event(Event::Outcast { suit: *suit, hated: false });
            faction_done(g, Faction::Cult);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

// ---- Dawn (RV10.4) -------------------------------------------------------------------------------

/// The suits of the Lost Souls, birds left out (RV10.4.1).
fn lost_counts(g: &Briarwood) -> [u8; 3] {
    let mut n = [0u8; 3];
    for &c in g.zones.cards(Zone::LostSouls) {
        let suit = g.face(c).and_then(crate::cards::card).map(|d| d.suit);
        if let Some(i) = suit.and_then(|s| GLADE_SUITS.iter().position(|&x| x == s)) {
            n[i] += 1;
        }
    }
    n
}

/// RV10.4.1: the suit with the most Lost Souls becomes the Outcast.
fn adjust_outcast(g: &mut Briarwood) {
    let n = lost_counts(g);
    let best = *n.iter().max().unwrap_or(&0);
    let tops: Vec<usize> = (0..3).filter(|&i| n[i] == best).collect();
    let Some(c) = g.cult.as_mut() else { return };
    match tops.as_slice() {
        [i] if best > 0 => {
            let suit = GLADE_SUITS[*i];
            if c.outcast == Some(suit) {
                c.hated = true;
            } else {
                c.outcast = Some(suit);
                c.hated = false;
            }
        }
        // No suit has the most: the marker stays, and flips to Hated.
        _ => c.hated = true,
    }
    let (suit, hated) = (c.outcast, c.hated);
    if let Some(suit) = suit {
        g.event(Event::Outcast { suit, hated });
    }
}

/// Steps: 0 adjust the Outcast and empty Lost Souls, 1 conspiracies (waits).
pub(crate) fn dawn(g: &mut Briarwood, step: u8) -> bool {
    let set = |g: &mut Briarwood, s: Stage| {
        if let Some(t) = g.turn.as_mut() {
            t.stage = s;
        }
    };
    match step {
        0 => {
            if let Some(c) = g.cult.as_mut() {
                c.used.clear();
                c.scored.clear();
            }
            adjust_outcast(g);
            // RV10.4.2: dominance cards become available again.
            for card in g.zones.cards(Zone::LostSouls).to_vec() {
                let dominance = g
                    .face(card)
                    .and_then(crate::cards::card)
                    .is_some_and(|d| d.kind == crate::cards::Kind::Dominance);
                let to = if dominance { Zone::Available } else { Zone::Discard };
                let _ = g.zones.move_card(card, Zone::LostSouls, to);
            }
            set(g, Stage::Dawn { step: 1 });
            true
        }
        _ => {
            // Nothing to spend on: move on.
            let cheapest = g.conspiracy_cost(CONVERT.min(CRUSADE));
            if g.cult.as_ref().is_some_and(|c| c.acolytes >= cheapest) {
                return false;
            }
            set(g, Stage::DawnFree);
            true
        }
    }
}

/// RV10.4.3: spends `base` acolytes (less one when Hated).
fn spend(g: &mut Briarwood, base: u8) -> RuleResult<()> {
    let cost = g.conspiracy_cost(base);
    let c = g.cult.as_mut().ok_or_else(wrong)?;
    if c.acolytes < cost {
        return Err(err("acolytes", "you don't have enough acolytes"));
    }
    c.acolytes -= cost;
    if let Some(s) = g.cult.as_mut() {
        s.warriors += cost;
    }
    Ok(())
}

fn outcast_glade(g: &Briarwood, x: u8) -> RuleResult<()> {
    if x as usize >= g.glades.len() || !g.is_outcast(x) {
        return Err(err("outcast_glade", "choose a glade of the Outcast suit"));
    }
    Ok(())
}

pub(crate) fn dawn_act(g: &mut Briarwood, seat: Seat, a: &Action) -> RuleResult<()> {
    match a {
        // RV10.4.3.I.
        Action::Crusade { glade, step, defender } => {
            outcast_glade(g, *glade)?;
            let at = match step {
                Some(m) => {
                    if m.from != *glade {
                        return Err(err("crusade", "move from the Outcast glade you chose"));
                    }
                    m.to
                }
                None => *glade,
            };
            if step.is_none() && defender.is_none() {
                return Err(err("crusade", "battle or move"));
            }
            // Check the battle first, so a refusal costs nothing.
            if let Some(d) = defender {
                let probe = g.clone();
                let mut probe = probe;
                if let Some(m) = step {
                    move_warriors(&mut probe, seat, Faction::Cult, m)?;
                }
                spend(&mut probe, CRUSADE)?;
                probe.start_battle(seat, at, *d)?;
            }
            spend(g, CRUSADE)?;
            if let Some(m) = step {
                move_warriors(g, seat, Faction::Cult, m)?;
            }
            if let Some(d) = defender {
                g.start_battle(seat, at, *d)?;
            }
            Ok(())
        }
        // RV10.4.3.II.
        Action::Convert { glade, victim } => {
            outcast_glade(g, *glade)?;
            let vf = g.enemy_faction(seat, *victim)?;
            if g.glades[*glade as usize].warriors_of(vf) == 0 {
                return Err(err("convert", "no warrior of theirs there"));
            }
            if g.supply(Faction::Cult) == 0 && g.cult.as_ref().is_none_or(|c| c.acolytes < 1) {
                return Err(err("convert", "you have no warrior to place"));
            }
            spend(g, CONVERT)?;
            g.remove(*glade, vf, 1, &[], &[], Some(seat));
            g.place_warriors(Faction::Cult, *glade, 1);
            Ok(())
        }
        // RV10.4.3.III.
        Action::Sanctify { glade, building } => {
            outcast_glade(g, *glade)?;
            let owner = building.owner().ok_or_else(|| err("sanctify", "choose a building"))?;
            if owner == Faction::Cult || !g.glades[*glade as usize].buildings.contains(building) {
                return Err(err("sanctify", "choose an enemy building there"));
            }
            let suit = g.glades[*glade as usize].suit;
            if g.gardens_left(suit) == 0 {
                return Err(err("sanctify", "no garden of that suit is left"));
            }
            g.check_place(Faction::Cult, *glade)?;
            spend(g, SANCTIFY)?;
            g.remove(*glade, owner, 0, &[*building], &[], Some(seat));
            // A removal can queue answers before the garden goes down; the slot is free anyway.
            g.glades[*glade as usize].buildings.push(Building::Garden(suit));
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: Some(Building::Garden(suit)),
                token: None,
                warriors: 0,
            });
            Ok(())
        }
        _ => Err(wrong()),
    }
}

// ---- Day (RV10.5) --------------------------------------------------------------------------------

pub(crate) fn day_act(g: &mut Briarwood, seat: Seat, a: &Action, faces: Faces) -> RuleResult<()> {
    match a {
        Action::Reveal { cards } => {
            if cards.is_empty() {
                return Err(err("reveal", "reveal at least one card"));
            }
            let mut seen: Vec<CardRef> = vec![];
            for p in cards {
                if seen.contains(&p.card) {
                    return Err(err("reveal", "each card once"));
                }
                seen.push(p.card);
                g.check_played(seat, p, faces)?;
            }
            for p in cards {
                g.learn(p.card, p.face);
                g.zones.move_card(p.card, Zone::Hand(seat), Zone::Revealed)?;
            }
            g.event(Event::Revealed { seat, faces: cards.iter().map(|p| p.face).collect() });
            Ok(())
        }
        Action::Ritual { card, ritual } => ritual_act(g, seat, *card, ritual),
        _ => Err(wrong()),
    }
}

fn ritual_act(g: &mut Briarwood, seat: Seat, card: CardRef, ritual: &Ritual) -> RuleResult<()> {
    if !g.zones.contains(Zone::Revealed, card) {
        return Err(err("ritual_card", "reveal the card first"));
    }
    if g.cult.as_ref().is_none_or(|c| c.used.contains(&card)) {
        return Err(err("ritual_used", "that card has done its ritual"));
    }
    let def = g.face(card).and_then(crate::cards::card).ok_or_else(wrong)?;
    // RV10.2.2: birds are wild for no ritual but Sacrifice.
    let suit = def.suit;
    match ritual {
        Ritual::Build { glade } => {
            let gl =
                g.glades.get(*glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
            if suit == Suit::Bird || gl.suit != suit {
                return Err(err("ritual_suit", "the card must match the glade"));
            }
            if !g.rules(seat, *glade) {
                return Err(err("ritual_rule", "you must rule the glade"));
            }
            g.check_place(Faction::Cult, *glade)?;
            if g.open_slots(*glade) == 0 || g.gardens_left(suit) == 0 {
                return Err(err("ritual_build", "no slot or no garden left"));
            }
            g.glades[*glade as usize].buildings.push(Building::Garden(suit));
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: Some(Building::Garden(suit)),
                token: None,
                warriors: 0,
            });
        }
        Ritual::Recruit { glade } => {
            let gl =
                g.glades.get(*glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
            if suit == Suit::Bird || gl.suit != suit {
                return Err(err("ritual_suit", "the card must match the glade"));
            }
            if g.supply(Faction::Cult) == 0 {
                return Err(err("ritual_recruit", "no warrior left to place"));
            }
            g.check_place(Faction::Cult, *glade)?;
            let n = g.place_warriors(Faction::Cult, *glade, 1);
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: None,
                token: None,
                warriors: n,
            });
        }
        Ritual::Score => {
            let Some(i) = GLADE_SUITS.iter().position(|&s| s == suit) else {
                return Err(err("ritual_suit", "birds can't score"));
            };
            let pts = g
                .garden_points(suit)
                .ok_or_else(|| err("ritual_score", "no garden of that suit is on the map"))?;
            let done = g.cult.as_ref().is_some_and(|c| c.scored.contains(&GLADE_SUITS[i]));
            if done {
                return Err(err("ritual_score", "you score a suit once a turn"));
            }
            if let Some(c) = g.cult.as_mut() {
                c.scored.push(suit);
            }
            g.zones.move_card(card, Zone::Revealed, Zone::LostSouls)?;
            g.score(seat, i32::from(pts));
            return Ok(());
        }
        Ritual::Sacrifice => {
            if suit != Suit::Bird {
                return Err(err("ritual_suit", "reveal a bird card"));
            }
            let c = g.cult.as_mut().ok_or_else(wrong)?;
            if c.warriors == 0 {
                return Err(err("ritual_recruit", "no warrior left to place"));
            }
            c.warriors -= 1;
            c.acolytes += 1;
        }
    }
    if let Some(c) = g.cult.as_mut() {
        c.used.push(card);
    }
    Ok(())
}

// ---- Dusk (RV10.6) -------------------------------------------------------------------------------

/// Step 0: revealed cards return, then the Cult may craft; step 1 draws; the rest is shared.
pub(crate) fn dusk(g: &mut Briarwood) -> bool {
    let Some(seat) = g.current() else { return false };
    for card in g.zones.cards(Zone::Revealed).to_vec() {
        let _ = g.zones.move_card(card, Zone::Revealed, Zone::Hand(seat));
    }
    if let Some(c) = g.cult.as_mut() {
        c.used.clear();
    }
    if can_craft(g, seat) {
        if let Some(t) = g.turn.as_mut() {
            t.crafting = true;
        }
        return false;
    }
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::Dusk { step: 1 };
    }
    true
}

fn can_craft(g: &Briarwood, seat: Seat) -> bool {
    let out = g.cult.as_ref().and_then(|c| c.outcast);
    !g.hand(seat).is_empty()
        && out.is_some_and(|s| g.glades.iter().any(|gl| gl.count(Building::Garden(s)) > 0))
}

/// RV10.6.3: cards drawn at Dusk.
pub fn dusk_draw(g: &Briarwood) -> u8 {
    1 + g.garden_draws()
}

/// RV10.2.1: the crafting pieces in glade `x`: gardens printed with the Outcast suit.
pub fn crafting_gardens(g: &Briarwood, x: u8) -> u8 {
    match g.cult.as_ref().and_then(|c| c.outcast) {
        Some(s) => g.glades[x as usize].count(Building::Garden(s)),
        None => 0,
    }
}

// ---- Fear of the Faithful (RV10.2.5) -------------------------------------------------------------

/// Pays one owed discard: a random card of the Cult's hand goes to the Lost Souls, shown. Returns
/// whether the table has to work now.
pub(crate) fn pay_fear(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    let Some(seat) = g.seat_of(Faction::Cult) else { return false };
    if g.cult.as_ref().is_none_or(|c| c.fear == 0) {
        return false;
    }
    let hand = g.hand(seat).to_vec();
    if let Some(c) = g.cult.as_mut() {
        c.fear -= 1;
    }
    let Some(&first) = hand.first() else { return false };
    for c in &hand {
        g.faces.remove(&c.0);
    }
    for c in &mut g.claims {
        c.shuffled(&hand);
    }
    g.claims.retain(|c| !c.settled());
    ctx.shuffle(hand.clone());
    if g.zones.move_card(first, Zone::Hand(seat), Zone::LostSouls).is_err() {
        return false;
    }
    ctx.reveal_public(vec![first]);
    let rest: Vec<CardRef> = hand[1..].to_vec();
    if !rest.is_empty() {
        ctx.reveal_to(seat, rest);
    }
    g.pending = Some(crate::Pending::Fear { card: first });
    true
}

impl Briarwood {
    /// An enemy seat's faction, or why it isn't one.
    pub(crate) fn enemy_faction(&self, seat: Seat, victim: Seat) -> RuleResult<Faction> {
        if !self.enemies(seat).any(|s| s == victim) {
            return Err(err("not_enemy", "choose an enemy"));
        }
        self.faction_of(victim).ok_or_else(|| err("not_enemy", "choose an enemy"))
    }
}

#[allow(dead_code)]
fn _unused(_: Move, _: Played) {}
