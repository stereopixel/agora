//! Emberholm: an original settling game on a volcanic archipelago. Rules: `RULES.md`; tests cite
//! them as `R<n>`.
//!
//! Hidden information (R10): every resource and development card is a slot. Bank cards are face
//! up; hands are hidden. Cards the public already knows (they came face up from the bank) move
//! without any cryptography; anything else a seat pays, discards or trades is shown by the
//! action itself. The robber's theft shuffles the victim's hand and deals one card to the thief
//! alone; corner the market asks each hidden card whether it is the named resource
//! (`Ctx::matching`).

pub mod ashfleet;
pub mod bot;
pub mod map;
pub mod modules;
pub mod rules;
pub mod tidewild;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, distinct, rule_error as err,
    trade::{self, Offers},
};
use ashfleet::{AshAction, AshEvent, AshPending, AshPhase, AshPrivate, AshView, Ashfleet};
use map::Map;
pub use modules::{Config, Module, Modules, Rules};
use rules::{
    Building, CITIES, CITY_COST, Counts, DEV_COST, Dev, Edition, GOODS, LAYOUT_BOUND, RESOURCES,
    ROAD_COST, ROADS, SETTLEMENT_COST, SETTLEMENTS, Terrain, Turns, dev_of, edition, layout,
    longest_route, resource_of,
};
use serde::{Deserialize, Serialize};
use tidewild::{TideAction, TideEvent, TidePending, TidePhase, TidePrivate, TideView, Tidewild};

/// R5.5
pub const MAX_OPEN_OFFERS: usize = 4;
pub const MAX_OFFERS_PER_TURN: u8 = 12;
/// Events kept for the table's log panel.
const EVENTS_KEPT: usize = 80;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    /// Face-up resource cards of one kind.
    Bank(u8),
    DevDeck,
    /// A seat's resource cards.
    Hand(Seat),
    /// A seat's unplayed development cards.
    Dev(Seat),
    /// Development cards a seat has played or shown (face up).
    Played(Seat),
    /// Ashfleet: a track's face-down progress deck (A8.1), by [`ashfleet::rules::Track`].
    Progress(u8),
    /// Ashfleet: a seat's progress cards.
    Held(Seat),
    /// Ashfleet: point cards a seat has shown (A8.3).
    Shown(Seat),
}

/// Where play goes back to after the robber or free roads.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Resume {
    /// Before the roll (a card played first, R3.1).
    Roll,
    Main,
}

impl Resume {
    fn phase(self) -> Phase {
        match self {
            Resume::Roll => Phase::Roll,
            Resume::Main => Phase::Main,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    /// Waiting for the layout and the development shuffle.
    Laying,
    /// R2.5: placement `step` of `2 × seats`.
    Opening {
        step: u8,
    },
    /// R3.1
    Roll,
    /// R4.3: cards each seat still has to discard.
    Discard {
        owed: Vec<u8>,
    },
    /// R4.4
    Robber {
        resume: Resume,
    },
    /// R8.4
    Roads {
        left: u8,
        resume: Resume,
    },
    /// R3.2
    Main,
    Over,
    /// The expansions' own phases.
    Ash(AshPhase),
    Tide(TidePhase),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
enum Pending {
    Layout,
    Dice,
    Steal {
        resume: Resume,
    },
    Buy,
    /// R10.3: `took` already known, `cards` being matched.
    Corner {
        to: Seat,
        took: u8,
        cards: Vec<CardRef>,
    },
    Final,
    Ash(AshPending),
    Tide(TidePending),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// R2.5
    Settle {
        corner: u8,
        side: u8,
    },
    /// R3.1
    Roll,
    /// R4.3
    Discard {
        cards: Vec<CardRef>,
    },
    /// R4.4
    Robber {
        hex: u8,
        victim: Option<Seat>,
    },
    /// R6.2 (free during trailblazers: `pay` empty).
    Road {
        side: u8,
        pay: Vec<CardRef>,
    },
    /// R6.3
    Settlement {
        corner: u8,
        pay: Vec<CardRef>,
    },
    /// R6.4
    City {
        corner: u8,
        pay: Vec<CardRef>,
    },
    /// R8.1
    Buy {
        pay: Vec<CardRef>,
    },
    /// R8.2: `dev` is the card's kind, declared so it can be checked before the card is shown;
    /// `resources` names good harvest's two picks or corner the market's one.
    Play {
        card: CardRef,
        dev: Dev,
        resources: Vec<u8>,
    },
    /// R5.4: `give` is `ratio` cards of `good` (declared, so the count is checked before any
    /// card is shown).
    Bank {
        good: u8,
        give: Vec<CardRef>,
        take: u8,
    },
    /// R5.2: `to` is one player, or anyone (`None`, only from the player on turn).
    Offer {
        to: Option<Seat>,
        give: Vec<CardRef>,
        want: Counts,
    },
    /// R5.3: trade, or for an offer to anyone, put your name down as a taker.
    Accept {
        id: u32,
        give: Vec<CardRef>,
    },
    /// R5.3: turn it down (a taker of an offer to anyone backs out).
    Decline {
        id: u32,
    },
    /// R5.3: the sender of an offer to anyone trades with one of its takers.
    Choose {
        id: u32,
        seat: Seat,
    },
    Withdraw {
        id: u32,
    },
    /// R9.1
    Claim {
        relics: Vec<CardRef>,
    },
    /// R8.4: stop placing free roads (only when none can be placed).
    StopRoads,
    /// R3.2
    End,
    /// Ashfleet's actions (`ASHFLEET.md`).
    Ash {
        act: AshAction,
    },
    /// Tidewild's actions (`TIDEWILD.md`).
    Tide {
        act: TideAction,
    },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    pub id: u32,
    pub from: Seat,
    /// `None`: anyone may take it, and `from` chooses among the takers.
    pub to: Option<Seat>,
    pub give: Vec<CardRef>,
    /// What `give` is (shown when the offer was made).
    pub gives: Counts,
    pub want: Counts,
    /// For an offer to anyone: who would take it, with the cards they'd give (shown).
    pub takers: Vec<Taker>,
    /// For an offer to anyone: who refused it.
    pub declined: Vec<Seat>,
}

/// Someone who'd take an offer to anyone, with the cards they'd give (shown).
pub type Taker = trade::Taker<Vec<CardRef>>;

impl trade::Offer for Offer {
    type Give = Vec<CardRef>;
    fn id(&self) -> u32 {
        self.id
    }
    fn from(&self) -> Seat {
        self.from
    }
    fn to(&self) -> Option<Seat> {
        self.to
    }
    fn takers(&self) -> &[Taker] {
        &self.takers
    }
    fn takers_mut(&mut self) -> &mut Vec<Taker> {
        &mut self.takers
    }
    fn declined(&self) -> &[Seat] {
        &self.declined
    }
    fn declined_mut(&mut self) -> &mut Vec<Seat> {
        &mut self.declined
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Piece {
    Road,
    Settlement,
    City,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Bonus {
    Road,
    Watch,
}

/// R4.1: what one hex paid one seat on a roll.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Share {
    pub hex: u8,
    pub seat: Seat,
    pub counts: Counts,
}

/// What happened, for the table's log.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Event {
    Rolled {
        seat: Seat,
        dice: [u8; 2],
    },
    /// R4.1: what each seat took (only seats that took something), and which hex paid it
    /// (`from`: per hex and seat, adding up to `gains`), so the table can show it on the board.
    Produced {
        gains: Vec<(Seat, Counts)>,
        from: Vec<Share>,
    },
    /// R4.2
    Shortage {
        resource: u8,
    },
    Discarded {
        seat: Seat,
        cards: Counts,
    },
    Robber {
        seat: Seat,
        hex: u8,
    },
    /// R4.4: whether a card changed hands (which one only the two of them know).
    Took {
        seat: Seat,
        from: Seat,
        got: bool,
    },
    Built {
        seat: Seat,
        piece: Piece,
        at: u8,
    },
    Bought {
        seat: Seat,
    },
    Played {
        seat: Seat,
        dev: Dev,
    },
    Harvest {
        seat: Seat,
        took: Counts,
    },
    Cornered {
        seat: Seat,
        resource: u8,
        took: u8,
    },
    Banked {
        seat: Seat,
        gave: Counts,
        got: u8,
    },
    Traded {
        from: Seat,
        to: Seat,
        gave: Counts,
        got: Counts,
    },
    Bonus {
        bonus: Bonus,
        seat: Option<Seat>,
    },
    Won {
        seat: Seat,
        relics: u8,
    },
    /// Ashfleet's events.
    Ash {
        event: AshEvent,
    },
    /// Tidewild's events.
    Tide {
        event: TideEvent,
    },
}

/// R9.3: how the game went, turn by turn.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tally {
    pub turns: Vec<TurnTally>,
    /// How often 2 to 12 were rolled.
    pub rolls: [u16; 11],
}

/// Where everyone stood as a turn ended (a second turn is a turn too).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TurnTally {
    /// Points everyone could see.
    pub points: Vec<u8>,
    /// Cards their hexes had paid so far.
    pub got: Vec<u16>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Emberholm {
    /// What the host chose: which expansions this game plays.
    config: Config,
    seats: u8,
    zones: Zones<Zone>,
    phase: Phase,
    pending: Option<Pending>,
    terrain: Vec<Terrain>,
    tokens: Vec<Option<u8>>,
    landings: Vec<Option<u8>>,
    robber: u8,
    first: Seat,
    current: Seat,
    /// R3.3: on a second turn (5–6 players), the seat whose turn it follows.
    lead: Option<Seat>,
    /// Turns started (0 during the opening), second turns included.
    turn: u32,
    buildings: Vec<Option<Building>>,
    roads: Vec<Option<Seat>>,
    dice: Option<[u8; 2]>,
    /// R8.2
    dev_played: bool,
    bought: Vec<CardRef>,
    knights: Vec<u8>,
    road_len: Vec<u8>,
    longest: Option<Seat>,
    largest: Option<Seat>,
    offers: Offers<Offer>,
    next_offer: u32,
    offers_made: Vec<u8>,
    events: Vec<Event>,
    /// How many events were ever logged (`events` keeps the last `EVENTS_KEPT`): the table tells
    /// new ones from old by it.
    logged: u32,
    /// R9.3: how the game went. Kept outside the state both sides sign: it follows from the log.
    #[serde(skip)]
    tally: Tally,
    /// Most cards each seat took with one corner the market (for achievements).
    cornered: Vec<u8>,
    winner: Option<Seat>,
    outcome: Option<Standings>,
    /// Each expansion's state, absent when it is off.
    ash: Option<Box<Ashfleet>>,
    tide: Option<Box<Tidewild>>,
}

/// The card slots of a game with these modules on this edition: resources, then development
/// cards (if the rules have them), then each module's own.
pub fn deck_of(cfg: &Config, ed: &Edition) -> Vec<CardId> {
    let mut deck =
        if cfg.rules().dev_deck { ed.deck() } else { ed.deck()[..ed.resource_cards()].to_vec() };
    for m in Modules::chosen(cfg) {
        m.deck(ed, &mut deck);
    }
    deck
}

/// What known resource cards add up to; `None` if any isn't a shown resource.
pub fn counts_of(cards: &[CardRef], know: impl Fn(CardRef) -> Option<CardId>) -> Option<Counts> {
    let mut c = Counts::ZERO;
    for &card in cards {
        c[resource_of(know(card)?)? as usize] += 1;
    }
    Some(c)
}

pub fn total(c: &Counts) -> usize {
    c.iter().map(|&n| n as usize).sum()
}

impl Emberholm {
    pub fn seats(&self) -> u8 {
        self.seats
    }

    /// R3.3: on a second turn, the seat whose turn it follows.
    pub fn lead(&self) -> Option<Seat> {
        self.lead
    }

    /// The components and turn rule for this table size (R1.1).
    pub fn ed(&self) -> &'static Edition {
        edition(self.seats)
    }

    /// Card slots in this game.
    pub fn cards(&self) -> usize {
        deck_of(&self.config, self.ed()).len()
    }

    /// The board: the edition's island (R1.2), or an expansion's map.
    pub fn map(&self) -> &'static Map {
        self.config.map(self.ed())
    }

    pub fn phase(&self) -> &Phase {
        &self.phase
    }

    /// The production dice last rolled.
    pub fn dice(&self) -> Option<[u8; 2]> {
        self.dice
    }

    /// Nothing is waiting on the table's requests.
    pub fn pending_free(&self) -> bool {
        self.pending.is_none()
    }

    pub fn zones(&self) -> &Zones<Zone> {
        &self.zones
    }

    pub fn current(&self) -> Seat {
        self.current
    }

    pub fn turn(&self) -> u32 {
        self.turn
    }

    pub fn robber(&self) -> u8 {
        self.robber
    }

    pub fn terrain(&self) -> &[Terrain] {
        &self.terrain
    }

    pub fn tokens(&self) -> &[Option<u8>] {
        &self.tokens
    }

    pub fn landings(&self) -> &[Option<u8>] {
        &self.landings
    }

    pub fn buildings(&self) -> &[Option<Building>] {
        &self.buildings
    }

    pub fn roads(&self) -> &[Option<Seat>] {
        &self.roads
    }

    pub fn offers(&self) -> &[Offer] {
        &self.offers
    }

    pub fn events(&self) -> &[Event] {
        &self.events
    }

    pub fn longest(&self) -> Option<Seat> {
        self.longest
    }

    pub fn largest(&self) -> Option<Seat> {
        self.largest
    }

    pub fn knights(&self, seat: Seat) -> u8 {
        self.knights[seat as usize]
    }

    pub fn road_len(&self, seat: Seat) -> u8 {
        self.road_len[seat as usize]
    }

    pub fn dev_played(&self) -> bool {
        self.dev_played
    }

    /// Offers `seat` made this turn (R5.5).
    pub fn offers_made(&self, seat: Seat) -> u8 {
        self.offers_made.get(seat as usize).copied().unwrap_or(0)
    }

    pub fn bought(&self) -> &[CardRef] {
        &self.bought
    }

    pub fn hand(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Hand(seat))
    }

    pub fn devs(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Dev(seat))
    }

    pub fn played(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Played(seat))
    }

    pub fn winner(&self) -> Option<Seat> {
        self.winner
    }

    fn all(&self) -> SeatSet {
        SeatSet::all(self.seats)
    }

    fn next_seat(&self, s: Seat) -> Seat {
        (s + 1) % self.seats
    }

    /// R2.5: who places at opening step `step`.
    pub fn opening_seat(&self, step: u8) -> Seat {
        let n = self.seats;
        let i = if step < n { step } else { 2 * n - 1 - step };
        (self.first + i) % n
    }

    fn pieces(&self, seat: Seat, city: bool) -> u8 {
        self.buildings.iter().flatten().filter(|b| b.owner == seat && b.city == city).count() as u8
    }

    pub fn settlements(&self, seat: Seat) -> u8 {
        self.pieces(seat, false)
    }

    pub fn cities(&self, seat: Seat) -> u8 {
        self.pieces(seat, true)
    }

    pub fn road_count(&self, seat: Seat) -> u8 {
        self.roads.iter().filter(|t| **t == Some(seat)).count() as u8
    }

    /// Relics shown (R9.1, R9.2).
    fn relics_shown(&self, seat: Seat, pk: &PublicKnowledge) -> u8 {
        self.played(seat)
            .iter()
            .filter(|&&c| pk.get(c).and_then(dev_of) == Some(Dev::Relic))
            .count() as u8
    }

    /// R7, A10: points everyone can see.
    pub fn points(&self, seat: Seat, pk: &PublicKnowledge) -> u8 {
        self.settlements(seat)
            + 2 * self.cities(seat)
            + if self.longest == Some(seat) { 2 } else { 0 }
            + if self.largest == Some(seat) { 2 } else { 0 }
            + self.relics_shown(seat, pk)
            + self.modules().map(|m| m.points(self, seat)).sum::<u8>()
    }

    /// Kinds of card in play: the resources, and in Ashfleet the commodities too.
    pub fn goods(&self) -> usize {
        self.modules().goods()
    }

    /// Bank cards of one resource.
    pub fn bank(&self, r: u8) -> usize {
        self.zones.len(Zone::Bank(r))
    }

    /// R5.4 (and what the modules change): how many of good `r` buy one card from the bank.
    pub fn ratio(&self, seat: Seat, r: u8) -> u8 {
        let base = self.base_ratio(seat, r);
        self.modules().fold(base, |rate, m| m.ratio(self, seat, r, rate))
    }

    fn base_ratio(&self, seat: Seat, r: u8) -> u8 {
        let m = self.map();
        let mut best = 4;
        for (l, kind) in m.landings.iter().zip(&self.landings) {
            let side = &m.sides[l.side as usize];
            let mine = [side.a, side.b]
                .iter()
                .any(|&c| self.buildings[c as usize].is_some_and(|b| b.owner == seat));
            if !mine {
                continue;
            }
            match kind {
                None => best = best.min(3),
                Some(k) if *k == r => best = best.min(2),
                Some(_) => {}
            }
        }
        best
    }

    /// Opponents with a building on `hex` (R4.4).
    pub fn victims(&self, seat: Seat, hex: u8) -> Vec<Seat> {
        let mut v: Vec<Seat> = self.map().hexes[hex as usize]
            .corners
            .iter()
            .filter_map(|&c| self.buildings[c as usize].map(|b| b.owner))
            .filter(|&o| o != seat)
            .collect();
        v.sort_unstable();
        v.dedup();
        v
    }

    /// R6.3: the distance rule.
    fn spaced(&self, corner: u8) -> bool {
        let m = self.map();
        self.buildings[corner as usize].is_none()
            && m.corners[corner as usize]
                .neighbours
                .iter()
                .all(|&n| self.buildings[n as usize].is_none())
    }

    /// R2.5, R6.3, R6.5
    pub fn can_settlement(&self, seat: Seat, corner: u8) -> bool {
        let m = self.map();
        if corner as usize >= self.map().corners.len()
            || !self.spaced(corner)
            || self.occupied(corner)
            || self.settlements(seat) >= SETTLEMENTS
        {
            return false;
        }
        if matches!(self.phase, Phase::Opening { .. }) {
            return !self.modules().any(|m| m.no_opening(self, corner));
        }
        m.corners[corner as usize].sides.iter().any(|&s| self.roads[s as usize] == Some(seat))
            || self.modules().any(|m| m.reaches(self, corner, seat))
    }

    /// R6.4, R6.5
    pub fn can_city(&self, seat: Seat, corner: u8) -> bool {
        self.buildings.get(corner as usize).copied().flatten()
            == Some(Building { owner: seat, city: false })
            && self.cities(seat) < CITIES
    }

    /// R6.2, R6.5
    pub fn can_road(&self, seat: Seat, side: u8) -> bool {
        let m = self.map();
        if side as usize >= self.map().sides.len()
            || self.roads[side as usize].is_some()
            || self.road_count(seat) >= ROADS
            || self.no_road(side)
        {
            return false;
        }
        let s = &m.sides[side as usize];
        [s.a, s.b].iter().any(|&c| match self.buildings[c as usize] {
            Some(b) => b.owner == seat,
            // A5.1: a rival's guard blocks the way like a building.
            None if self.blocks(c, seat) => false,
            None => m.corners[c as usize]
                .sides
                .iter()
                .any(|&o| o != side && self.roads[o as usize] == Some(seat)),
        })
    }

    pub fn legal_sides(&self, seat: Seat) -> Vec<u8> {
        (0..self.map().sides.len() as u8).filter(|&s| self.can_road(seat, s)).collect()
    }

    pub fn legal_settlements(&self, seat: Seat) -> Vec<u8> {
        (0..self.map().corners.len() as u8).filter(|&c| self.can_settlement(seat, c)).collect()
    }

    pub fn legal_cities(&self, seat: Seat) -> Vec<u8> {
        (0..self.map().corners.len() as u8).filter(|&c| self.can_city(seat, c)).collect()
    }

    /// R2.5: the sides an opening road may take from `corner`.
    pub fn opening_sides(&self, corner: u8) -> Vec<u8> {
        self.map().corners[corner as usize]
            .sides
            .iter()
            .copied()
            .filter(|&s| self.roads[s as usize].is_none() && !self.no_road(s))
            .collect()
    }

    /// No road may go on `side` (an expansion says so).
    fn no_road(&self, side: u8) -> bool {
        self.modules().any(|m| m.no_road(self, side))
    }

    /// R8.4: `seat` could still place a free route.
    pub fn free_route(&self, seat: Seat) -> bool {
        !self.legal_sides(seat).is_empty() || self.modules().any(|m| m.free_route(self, seat))
    }

    fn log(&mut self, e: Event) {
        if let Event::Rolled { dice: [a, b], .. } = e {
            self.tally.rolls[(a + b - 2) as usize] += 1;
        }
        self.events.push(e);
        self.logged += 1;
        if self.events.len() > EVENTS_KEPT {
            let extra = self.events.len() - EVENTS_KEPT;
            self.events.drain(..extra);
        }
    }

    /// Moves `n` bank cards of `r` to `seat` (face up), as many as there are.
    fn draw_bank(&mut self, seat: Seat, r: u8, n: usize) -> RuleResult<usize> {
        let n = n.min(self.bank(r));
        self.zones.deal(Zone::Bank(r), Zone::Hand(seat), n)?;
        Ok(n)
    }

    /// Returns shown cards to the bank by face.
    fn return_to_bank(
        &mut self,
        seat: Seat,
        cards: &[CardRef],
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        for &c in cards {
            let r = pk.get(c).and_then(resource_of).ok_or_else(|| err("hidden", "not shown"))?;
            self.zones.move_card(c, Zone::Hand(seat), Zone::Bank(r))?;
        }
        Ok(())
    }

    /// Cards are in `zone`, each once.
    fn own(&self, zone: Zone, cards: &[CardRef]) -> RuleResult<()> {
        if !distinct(cards) {
            return Err(err("duplicate", "each card once"));
        }
        if !cards.iter().all(|&c| self.zones.contains(zone, c)) {
            return Err(err("not_yours", "those cards aren't in your hand"));
        }
        Ok(())
    }

    /// R9.1: the relics shown bring `seat` to the target.
    fn check_claim(&self, seat: Seat, relics: &[CardRef], pk: &PublicKnowledge) -> RuleResult<()> {
        if self.points(seat, pk) + (relics.len() as u8) < self.rules().win_points {
            return Err(err("not_enough", "that isn't enough points yet"));
        }
        Ok(())
    }

    fn hidden(cards: &[CardRef], pk: &PublicKnowledge) -> Vec<CardRef> {
        cards.iter().copied().filter(|&c| pk.get(c).is_none()).collect()
    }

    /// R6.1: `seat` pays `cost` with `cards` (shown): exactly the cost, back to the bank.
    pub(crate) fn pay(
        &mut self,
        seat: Seat,
        cards: &[CardRef],
        cost: &Counts,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        match counts_of(cards, |c| pk.get(c)) {
            Some(c) if c == *cost => self.return_to_bank(seat, cards, pk),
            Some(_) => Err(err("wrong_payment", "pay exactly the cost")),
            None => Err(err("hidden", "payment must be shown")),
        }
    }

    fn update_longest(&mut self) {
        let lens: Vec<u8> = (0..self.seats)
            .map(|s| {
                let blocked = |c: u8| {
                    self.buildings[c as usize].is_some_and(|b| b.owner != s) || self.blocks(c, s)
                };
                let home = |c: u8| self.buildings[c as usize].is_some_and(|b| b.owner == s);
                longest_route(self.map(), &self.roads, self.ships(), &blocked, &home, s)
            })
            .collect();
        let max = lens.iter().copied().max().unwrap_or(0);
        let leaders: Vec<Seat> = (0..self.seats).filter(|&s| lens[s as usize] == max).collect();
        let keep = self.longest.is_some_and(|h| lens[h as usize] >= 5 && lens[h as usize] == max);
        let next = if keep {
            self.longest
        } else if max >= 5 && leaders.len() == 1 {
            Some(leaders[0])
        } else {
            None
        };
        self.road_len = lens;
        if next != self.longest {
            self.longest = next;
            self.log(Event::Bonus { bonus: Bonus::Road, seat: next });
        }
    }

    /// R7.3
    fn update_largest(&mut self, seat: Seat) {
        let n = self.knights[seat as usize];
        let takes = n >= 3 && self.largest.is_none_or(|h| n > self.knights[h as usize]);
        if takes && self.largest != Some(seat) {
            self.largest = Some(seat);
            self.log(Event::Bonus { bonus: Bonus::Watch, seat: Some(seat) });
        }
    }

    /// R5.3: offers whose cards left the sender's hand are dropped.
    fn prune_offers(&mut self) {
        let held = |seat: Seat, cards: &[CardRef]| {
            cards.iter().all(|&c| self.zones.contains(Zone::Hand(seat), c))
        };
        let mut offers = std::mem::take(&mut self.offers);
        offers.prune(|o| held(o.from, &o.give), |_, t| held(t.seat, &t.give));
        self.offers = offers;
    }

    /// R4.1, R4.2 (A1.3 in Ashfleet). Returns the seats that took something.
    fn produce(&mut self, roll: u8) -> RuleResult<Vec<Seat>> {
        let m = self.map();
        let n = self.seats as usize;
        let mut owed = vec![[0usize; GOODS]; n];
        // what each hex owes each seat, in hex order (for the log's `from`)
        let mut shares: Vec<(u8, Seat, [usize; GOODS])> = Vec::new();
        for h in 0..self.map().hexes.len() {
            if self.tokens[h] != Some(roll) || h == self.robber as usize {
                continue;
            }
            for &c in &m.hexes[h].corners {
                if let Some(b) = self.buildings[c as usize] {
                    let y = self.yields(self.terrain[h], b.city);
                    let share = match shares.iter_mut().find(|s| s.0 == h as u8 && s.1 == b.owner) {
                        Some(s) => s,
                        None => {
                            shares.push((h as u8, b.owner, [0; GOODS]));
                            shares.last_mut().expect("just pushed")
                        }
                    };
                    for g in 0..GOODS {
                        owed[b.owner as usize][g] += y[g] as usize;
                        share.2[g] += y[g] as usize;
                    }
                }
            }
        }
        let mut gains = vec![Counts::ZERO; n];
        for r in 0..GOODS {
            let want: usize = owed.iter().map(|o| o[r]).sum();
            if want == 0 {
                continue;
            }
            let takers: Vec<usize> = (0..n).filter(|&s| owed[s][r] > 0).collect();
            if want > self.bank(r as u8) && takers.len() > 1 {
                self.log(Event::Shortage { resource: r as u8 });
                continue;
            }
            for s in takers {
                gains[s][r] = self.draw_bank(s as Seat, r as u8, owed[s][r])? as u8;
            }
        }
        let gains: Vec<(Seat, Counts)> = gains
            .into_iter()
            .enumerate()
            .filter(|(_, g)| total(g) > 0)
            .map(|(s, g)| (s as Seat, g))
            .collect();
        let got = gains.iter().map(|g| g.0).collect();
        if !gains.is_empty() {
            // each hex's share of what was actually taken (a shortage or a thin bank pays less),
            // so `from` always adds up to `gains`
            let mut left = vec![[0u8; GOODS]; n];
            for (s, g) in &gains {
                left[*s as usize] = g.0;
            }
            let mut from = Vec::new();
            for (hex, seat, want) in shares {
                let mut counts = Counts::ZERO;
                for g in 0..GOODS {
                    let take = (want[g] as u8).min(left[seat as usize][g]);
                    counts.0[g] = take;
                    left[seat as usize][g] -= take;
                }
                if total(&counts) > 0 {
                    from.push(Share { hex, seat, counts });
                }
            }
            if let Some(t) = self.tally.turns.last_mut() {
                for (s, g) in &gains {
                    t.got[*s as usize] += total(g) as u16;
                }
            }
            self.log(Event::Produced { gains, from });
        }
        Ok(got)
    }

    fn after_roll(&mut self, dice: [u8; 2]) -> RuleResult<()> {
        let roll = dice[0] + dice[1];
        self.dice = Some(dice);
        self.log(Event::Rolled { seat: self.current, dice });
        if roll != 7 {
            self.produce(roll)?;
            self.after_production(roll, Phase::Main);
            return Ok(());
        }
        // R4.3
        let owed: Vec<u8> = (0..self.seats)
            .map(|s| {
                let n = self.hand(s).len();
                if n > self.hand_limit(s) { (n / 2) as u8 } else { 0 }
            })
            .collect();
        self.phase = if owed.iter().any(|&o| o > 0) {
            Phase::Discard { owed }
        } else {
            self.after_discard()
        };
        Ok(())
    }

    /// After the sevens' discards: the robber moves (R4.4), unless a module keeps it put.
    fn after_discard(&self) -> Phase {
        if self.thief_locked() { Phase::Main } else { Phase::Robber { resume: Resume::Main } }
    }

    /// R8.4: one free route is down; more to place, or back to where play was.
    pub(crate) fn free_route_placed(&mut self, seat: Seat, left: u8, resume: Resume) {
        let left = left - 1;
        self.phase = if left == 0 || !self.free_route(seat) {
            resume.phase()
        } else {
            Phase::Roads { left, resume }
        };
    }

    fn resume(&mut self, r: Resume) {
        self.phase = r.phase();
    }

    fn start_turn(&mut self, seat: Seat) {
        self.current = seat;
        self.lead = None;
        self.turn += 1;
        let got = self.tally.turns.last().map(|t| t.got.clone());
        self.tally.turns.push(TurnTally {
            points: vec![0; self.seats as usize],
            got: got.unwrap_or_else(|| vec![0; self.seats as usize]),
        });
        self.phase = Phase::Roll;
        self.dice = None;
        self.dev_played = false;
        self.bought.clear();
        self.offers.clear();
        self.offers_made = vec![0; self.seats as usize];
        for m in self.modules() {
            m.start_turn(self);
        }
    }

    /// R9.3: where everyone stands this turn.
    fn note_points(&mut self, pk: &PublicKnowledge) {
        let points = (0..self.seats).map(|s| self.points(s, pk)).collect();
        if let Some(t) = self.tally.turns.last_mut() {
            t.points = points;
        }
    }

    /// R9.1, A10: the player on turn wins at 10 points (13 in Ashfleet).
    fn check_win(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) {
        self.note_points(pk);
        let live = !matches!(self.phase, Phase::Over | Phase::Laying | Phase::Opening { .. });
        let need = self.rules().win_points;
        if live && self.pending.is_none() && self.points(self.current, pk) >= need {
            self.finish(self.current, pk, ctx);
        }
    }

    fn note_corner(&mut self, seat: Seat, took: u8) {
        if let Some(best) = self.cornered.get_mut(seat as usize) {
            *best = (*best).max(took);
        }
    }

    /// R9.2: show every development card, then rank.
    fn finish(&mut self, winner: Seat, pk: &PublicKnowledge, ctx: &mut Ctx) {
        self.winner = Some(winner);
        self.note_points(pk);
        self.offers.clear();
        self.phase = Phase::Over;
        self.log(Event::Won { seat: winner, relics: self.relics_shown(winner, pk) });
        let hidden: Vec<CardRef> = (0..self.seats)
            .flat_map(|s| self.devs(s).to_vec())
            .filter(|&c| pk.get(c).is_none())
            .collect();
        if hidden.is_empty() {
            self.outcome = Some(self.standings(pk));
        } else {
            ctx.reveal_public(hidden);
            self.pending = Some(Pending::Final);
        }
    }

    /// R7, R9.2: points with every relic counted; the winner first.
    pub fn final_points(&self, seat: Seat, pk: &PublicKnowledge) -> u8 {
        self.points(seat, pk)
            + self
                .devs(seat)
                .iter()
                .filter(|&&c| pk.get(c).and_then(dev_of) == Some(Dev::Relic))
                .count() as u8
    }

    fn standings(&self, pk: &PublicKnowledge) -> Standings {
        // The winner first, then everyone else by points.
        let winner = self.winner.unwrap_or(self.current);
        Standings::ranked_by((0..self.seats).map(|s| {
            let points = self.final_points(s, pk) as i64;
            (s, (s == winner, points), points)
        }))
    }

    // ---- checks shared by `reveals` and `apply` -------------------------------------------

    /// Everything about an action that doesn't need hidden faces, and the cards it shows.
    fn check(&self, seat: Seat, action: &Action, pk: &PublicKnowledge) -> RuleResult<Vec<CardRef>> {
        if self.pending.is_some() || !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        let hand = Zone::Hand(seat);
        let on_turn = seat == self.current;
        match (&self.phase, action) {
            (Phase::Opening { step }, Action::Settle { corner, side }) => {
                if seat != self.opening_seat(*step) {
                    return Err(err("not_your_turn", "it isn't your turn"));
                }
                if !self.can_settlement(seat, *corner) {
                    return Err(err("bad_corner", "a settlement can't go there (R6.3)"));
                }
                if !self.opening_sides(*corner).contains(side) {
                    return Err(err("bad_side", "the road must touch the new settlement"));
                }
                Ok(vec![])
            }
            (Phase::Roll, Action::Roll) => Ok(vec![]),
            (Phase::Discard { owed }, Action::Discard { cards }) => {
                if cards.len() != owed[seat as usize] as usize {
                    return Err(err("discard_count", "discard exactly half, rounded down"));
                }
                self.own(hand, cards)?;
                Ok(Self::hidden(cards, pk))
            }
            (Phase::Robber { .. }, Action::Robber { hex, victim }) => {
                self.check_robber_move(seat, *hex, *victim)?;
                Ok(vec![])
            }
            (Phase::Roads { .. }, Action::Road { side, pay }) => {
                if !pay.is_empty() {
                    return Err(err("free", "these roads are free"));
                }
                if !self.can_road(seat, *side) {
                    return Err(err("bad_side", "a road can't go there (R6.2)"));
                }
                Ok(vec![])
            }
            (Phase::Roads { .. }, Action::StopRoads) => {
                if !self.free_route(seat) {
                    Ok(vec![])
                } else {
                    Err(err("place_roads", "place your free roads"))
                }
            }
            (Phase::Main, Action::Road { side, pay }) if on_turn => {
                if !self.can_road(seat, *side) {
                    return Err(err("bad_side", "a road can't go there (R6.2)"));
                }
                self.paying(hand, pay, &ROAD_COST, pk)
            }
            (Phase::Main, Action::Settlement { corner, pay }) if on_turn => {
                if !self.can_settlement(seat, *corner) {
                    return Err(err("bad_corner", "a settlement can't go there (R6.3)"));
                }
                self.paying(hand, pay, &SETTLEMENT_COST, pk)
            }
            (Phase::Main, Action::City { corner, pay }) if on_turn => {
                if !self.can_city(seat, *corner) {
                    return Err(err("bad_corner", "a city replaces one of your settlements"));
                }
                self.paying(hand, pay, &CITY_COST, pk)
            }
            (Phase::Main, Action::Buy { pay }) if on_turn => {
                if self.zones.is_empty(Zone::DevDeck) {
                    return Err(err("deck_empty", "no development cards left"));
                }
                self.paying(hand, pay, &DEV_COST, pk)
            }
            (Phase::Main | Phase::Roll, Action::Play { card, dev, resources }) if on_turn => {
                if self.dev_played {
                    return Err(err("one_card", "one development card per turn (R8.2)"));
                }
                if !self.zones.contains(Zone::Dev(seat), *card) {
                    return Err(err("not_yours", "that card isn't yours"));
                }
                if self.bought.contains(card) {
                    return Err(err("fresh", "not a card bought this turn (R8.2)"));
                }
                if resources.iter().any(|&r| r as usize >= RESOURCES) {
                    return Err(err("bad_resource", "name resources"));
                }
                // Everything the declared kind needs is checked here, before the card is shown,
                // so a rejected play never gives the card away.
                self.check_play(*dev, resources)?;
                if pk.get(*card).is_some_and(|id| dev_of(id) != Some(*dev)) {
                    return Err(err("wrong_card", "that card is a different kind"));
                }
                Ok(Self::hidden(&[*card], pk))
            }
            (Phase::Main | Phase::Roll, Action::Claim { relics }) if on_turn => {
                if relics.is_empty() {
                    return Err(err("no_relics", "show the relics you win with"));
                }
                self.own(Zone::Dev(seat), relics)?;
                // Checked before the relics are shown, so a claim short of the target gives
                // nothing away.
                self.check_claim(seat, relics, pk)?;
                Ok(Self::hidden(relics, pk))
            }
            (Phase::Main, Action::Bank { good, give, take }) if on_turn => {
                if *take as usize >= self.goods() || self.bank(*take) == 0 {
                    return Err(err("bank_empty", "the bank has none of that"));
                }
                if *good as usize >= self.goods() || good == take {
                    return Err(err("bad_trade", "take a different resource"));
                }
                if give.len() != self.ratio(seat, *good) as usize {
                    return Err(err("bad_ratio", "give exactly your rate for that resource"));
                }
                self.own(hand, give)?;
                if give.iter().any(|&c| pk.get(c).is_some_and(|id| resource_of(id) != Some(*good)))
                {
                    return Err(err("wrong_card", "give cards of the resource you name"));
                }
                Ok(Self::hidden(give, pk))
            }
            (Phase::Main, Action::Offer { .. }) if self.lead.is_some() => {
                Err(err("second_turn", "no trading with players on a second turn (R3.3)"))
            }
            (Phase::Main, Action::Offer { to, give, want }) => {
                let ok_to = match to {
                    None => on_turn,
                    Some(to) if on_turn => *to != seat && *to < self.seats,
                    Some(to) => *to == self.current,
                };
                if !ok_to {
                    return Err(err("bad_partner", "trade only with the player on turn (R5.1)"));
                }
                if give.is_empty() || total(want) == 0 {
                    return Err(err("empty_offer", "both sides give something (R5.2)"));
                }
                let goods = self.goods();
                if want.iter().enumerate().any(|(g, &n)| n > 0 && g >= goods) {
                    return Err(err("bad_good", "that isn't in this game"));
                }
                if want.iter().any(|&n| n as usize > self.ed().per_resource) {
                    return Err(err("too_large", "that's more than there are"));
                }
                if self.offers_made[seat as usize] >= MAX_OFFERS_PER_TURN {
                    return Err(err("offer_limit", "that's 12 offers this turn"));
                }
                if self.offers.open_from(seat) >= MAX_OPEN_OFFERS {
                    return Err(err("open_limit", "withdraw an offer first (4 open at most)"));
                }
                self.own(hand, give)?;
                Ok(Self::hidden(give, pk))
            }
            (Phase::Main, Action::Accept { id, give }) => {
                let o = self.offers.check_accept(seat, *id)?;
                if give.len() != total(&o.want) {
                    return Err(err("wrong_cards", "give exactly what was asked"));
                }
                self.own(hand, give)?;
                Ok(Self::hidden(give, pk))
            }
            (Phase::Main, Action::Decline { id }) => {
                self.offers.check_decline(seat, *id).map(|()| vec![])
            }
            (Phase::Main, Action::Choose { id, seat: who }) => {
                self.offers.check_choose(seat, *id, *who).map(|_| vec![])
            }
            (Phase::Main, Action::Withdraw { id }) => {
                self.offers.check_withdraw(seat, *id).map(|()| vec![])
            }
            (Phase::Main, Action::End) if on_turn => {
                for m in self.modules() {
                    m.can_end(self, seat)?;
                }
                Ok(vec![])
            }
            (_, Action::Ash { act }) => self.ash_check(seat, act, pk),
            (_, Action::Tide { act }) => self.tide_check(seat, act, pk),
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn paying(
        &self,
        hand: Zone,
        pay: &[CardRef],
        cost: &Counts,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if pay.len() != total(cost) {
            return Err(err("wrong_payment", "pay exactly the cost"));
        }
        if pay.is_empty() {
            return Ok(vec![]);
        }
        self.own(hand, pay)?;
        Ok(Self::hidden(pay, pk))
    }

    /// R5.3: `o` is carried out with `to`, who gives `give` (cards of exactly `o.want`).
    fn trade(&mut self, o: &Offer, to: Seat, give: &[CardRef]) -> RuleResult<()> {
        for &c in &o.give {
            self.zones.move_card(c, Zone::Hand(o.from), Zone::Hand(to))?;
        }
        for &c in give {
            self.zones.move_card(c, Zone::Hand(to), Zone::Hand(o.from))?;
        }
        self.offers.withdraw(o.id);
        self.log(Event::Traded { from: o.from, to, gave: o.gives, got: o.want });
        Ok(())
    }

    fn place_road(&mut self, seat: Seat, side: u8) {
        self.roads[side as usize] = Some(seat);
        self.log(Event::Built { seat, piece: Piece::Road, at: side });
        self.update_longest();
        self.tell_built(seat, Piece::Road, side);
    }

    pub(crate) fn place_settlement(&mut self, seat: Seat, corner: u8) {
        self.buildings[corner as usize] = Some(Building { owner: seat, city: false });
        self.log(Event::Built { seat, piece: Piece::Settlement, at: corner });
        // A settlement can cut someone else's road (R7.2).
        self.update_longest();
        self.tell_built(seat, Piece::Settlement, corner);
    }

    /// R2.5, A2.4: an opening placement: a settlement, or (Ashfleet's second) a city at once.
    pub(crate) fn place_opening(&mut self, seat: Seat, corner: u8, step: u8) {
        if step < self.seats || !self.rules().opening_city {
            return self.place_settlement(seat, corner);
        }
        self.buildings[corner as usize] = Some(Building { owner: seat, city: true });
        self.log(Event::Built { seat, piece: Piece::City, at: corner });
        self.update_longest();
        // It is a new place on the map, which is what the modules ask about.
        self.tell_built(seat, Piece::Settlement, corner);
    }

    pub(crate) fn tell_built(&mut self, seat: Seat, piece: Piece, at: u8) {
        for m in self.modules() {
            m.built(self, seat, piece, at);
        }
    }

    fn apply_settle(&mut self, seat: Seat, corner: u8, side: u8, step: u8) -> RuleResult<()> {
        self.place_opening(seat, corner, step);
        self.place_road(seat, side);
        self.settled(seat, corner, step)
    }

    /// R2.5, R2.6: an opening settlement and its route are down; the rest of the placement.
    pub(crate) fn settled(&mut self, seat: Seat, corner: u8, step: u8) -> RuleResult<()> {
        if step >= self.seats {
            // R2.6
            let m = self.map();
            for &h in &m.corners[corner as usize].hexes {
                if let Some(r) = self.terrain[h as usize].yields() {
                    self.draw_bank(seat, r, 1)?;
                }
            }
        }
        if step + 1 < 2 * self.seats {
            self.phase = Phase::Opening { step: step + 1 };
        } else {
            self.turn = 0;
            self.start_turn(self.first);
        }
        if step >= self.seats {
            let then = self.phase.clone();
            for m in self.modules() {
                if m.opened(self, seat, corner, &then) {
                    break;
                }
            }
        }
        Ok(())
    }

    /// R4.4: every `(hex, victim)` the robber may move to and rob, for `seat`.
    pub fn robber_moves(&self, seat: Seat) -> impl Iterator<Item = (u8, Option<Seat>)> + '_ {
        (0..self.map().hexes.len() as u8)
            .filter(move |&h| h != self.robber && self.terrain[h as usize].is_land())
            .flat_map(move |hex| {
                let vs = self.victims(seat, hex);
                let none = vs.is_empty().then_some((hex, None));
                none.into_iter().chain(vs.into_iter().map(move |v| (hex, Some(v))))
            })
    }

    /// R4.4: the robber may go to `hex` and rob `victim` (a land hex other than its own; a victim
    /// with a building there, if anyone has one).
    pub(crate) fn check_robber_move(
        &self,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
    ) -> RuleResult<()> {
        if hex as usize >= self.map().hexes.len()
            || hex == self.robber
            || !self.terrain[hex as usize].is_land()
        {
            return Err(err("bad_hex", "the robber must move to another land hex"));
        }
        let can = self.victims(seat, hex);
        match victim {
            Some(v) if can.contains(&v) => Ok(()),
            None if can.is_empty() => Ok(()),
            _ => Err(err("bad_victim", "choose an opponent on that hex")),
        }
    }

    fn apply_robber(
        &mut self,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
        resume: Resume,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.robber = hex;
        self.log(Event::Robber { seat, hex });
        let victims: Vec<Seat> = victim.into_iter().collect();
        self.steal_each(seat, &victims, resume, ctx)
    }

    /// R10.1: one random card from each victim's hand to `seat` (A9.2 Tithe takes from several).
    /// Each hand is shuffled, its first card dealt to the taker alone, and the victim shown what
    /// is left.
    fn steal_each(
        &mut self,
        seat: Seat,
        victims: &[Seat],
        resume: Resume,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        for &v in victims {
            let cards = self.hand(v).to_vec();
            let Some((&card, rest)) = cards.split_first() else {
                self.log(Event::Took { seat, from: v, got: false });
                continue;
            };
            ctx.shuffle(cards.clone());
            ctx.reveal_to(seat, vec![card]);
            if !rest.is_empty() {
                ctx.reveal_to(v, rest.to_vec());
            }
            self.zones.move_card(card, Zone::Hand(v), Zone::Hand(seat))?;
            self.log(Event::Took { seat, from: v, got: true });
        }
        if ctx.is_empty() {
            self.resume(resume);
        } else {
            self.pending = Some(Pending::Steal { resume });
        }
        Ok(())
    }

    /// R8.2–R8.7: what playing a `dev` with these named resources needs (faces not involved).
    fn check_play(&self, dev: Dev, resources: &[u8]) -> RuleResult<()> {
        match dev {
            Dev::Relic => Err(err("relic", "relics are shown to win (R8.7)")),
            Dev::Knight | Dev::Trailblazers if !resources.is_empty() => {
                Err(err("bad_resource", "this card names no resource"))
            }
            Dev::Knight | Dev::Trailblazers => Ok(()),
            Dev::Harvest => {
                let [a, b] = resources[..] else {
                    return Err(err("bad_resource", "name two resources"));
                };
                let enough =
                    if a == b { self.bank(a) >= 2 } else { self.bank(a) >= 1 && self.bank(b) >= 1 };
                if enough { Ok(()) } else { Err(err("bank_empty", "the bank doesn't have those")) }
            }
            Dev::Corner if resources.len() != 1 => Err(err("bad_resource", "name one resource")),
            Dev::Corner => Ok(()),
        }
    }

    fn apply_play(
        &mut self,
        seat: Seat,
        card: CardRef,
        declared: Dev,
        resources: &[u8],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let dev = pk.get(card).and_then(dev_of).ok_or_else(|| err("hidden", "not shown"))?;
        if dev != declared {
            return Err(err("wrong_card", "that card is a different kind"));
        }
        let resume = if self.phase == Phase::Roll { Resume::Roll } else { Resume::Main };
        self.zones.move_card(card, Zone::Dev(seat), Zone::Played(seat))?;
        self.dev_played = true;
        self.log(Event::Played { seat, dev });
        match dev {
            Dev::Knight => {
                self.knights[seat as usize] += 1;
                self.update_largest(seat);
                self.phase = Phase::Robber { resume };
            }
            Dev::Trailblazers => {
                if self.free_route(seat) {
                    self.phase = Phase::Roads { left: 2, resume };
                }
            }
            Dev::Harvest => {
                let mut took = Counts::ZERO;
                for &r in resources {
                    self.draw_bank(seat, r, 1)?;
                    took[r as usize] += 1;
                }
                self.log(Event::Harvest { seat, took });
            }
            Dev::Corner => {
                let r = resources[0];
                let mut took = 0;
                let mut hidden = Vec::new();
                for s in (0..self.seats).filter(|&s| s != seat) {
                    for c in self.hand(s).to_vec() {
                        match pk.get(c) {
                            Some(id) if resource_of(id) == Some(r) => {
                                self.zones.move_card(c, Zone::Hand(s), Zone::Hand(seat))?;
                                took += 1;
                            }
                            Some(_) => {}
                            None => hidden.push(c),
                        }
                    }
                }
                if hidden.is_empty() {
                    self.log(Event::Cornered { seat, resource: r, took });
                    self.note_corner(seat, took);
                } else {
                    // R10.3
                    ctx.matching(hidden.clone(), CardId(r as u16));
                    self.pending = Some(Pending::Corner { to: seat, took, cards: hidden });
                    // The count is completed once the match is in.
                    self.log(Event::Cornered { seat, resource: r, took });
                }
            }
            Dev::Relic => {}
        }
        Ok(())
    }

    fn apply_main(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match action {
            Action::Road { side, pay } => {
                self.pay(seat, pay, &ROAD_COST, pk)?;
                self.place_road(seat, *side);
            }
            Action::Settlement { corner, pay } => {
                self.pay(seat, pay, &SETTLEMENT_COST, pk)?;
                self.place_settlement(seat, *corner);
            }
            Action::City { corner, pay } => {
                self.pay(seat, pay, &CITY_COST, pk)?;
                self.buildings[*corner as usize] = Some(Building { owner: seat, city: true });
                self.log(Event::Built { seat, piece: Piece::City, at: *corner });
                self.tell_built(seat, Piece::City, *corner);
            }
            Action::Buy { pay } => {
                self.pay(seat, pay, &DEV_COST, pk)?;
                let card = self.zones.deal(Zone::DevDeck, Zone::Dev(seat), 1)?[0];
                self.bought.push(card);
                ctx.reveal_to(seat, vec![card]);
                self.pending = Some(Pending::Buy);
                self.log(Event::Bought { seat });
            }
            Action::Bank { good, give, take } => {
                let c = counts_of(give, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                if c[*good as usize] as usize != give.len() {
                    return Err(err("wrong_card", "give cards of the resource you name"));
                }
                self.return_to_bank(seat, give, pk)?;
                self.draw_bank(seat, *take, 1)?;
                self.log(Event::Banked { seat, gave: c, got: *take });
            }
            Action::Offer { to, give, want } => {
                let gives =
                    counts_of(give, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                if (0..GOODS).any(|r| gives[r] > 0 && want[r] > 0) {
                    return Err(err("same_resource", "no resource on both sides (R5.2)"));
                }
                self.offers.push(Offer {
                    id: self.next_offer,
                    from: seat,
                    to: *to,
                    give: give.clone(),
                    gives,
                    want: *want,
                    takers: Vec::new(),
                    declined: Vec::new(),
                });
                self.next_offer += 1;
                self.offers_made[seat as usize] += 1;
            }
            Action::Accept { id, give } => {
                let o = self.offers.find(*id)?.clone();
                let got =
                    counts_of(give, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                if got != o.want {
                    return Err(err("wrong_cards", "give exactly what was asked"));
                }
                if o.to.is_none() {
                    self.offers.take(*id, Taker { seat, give: give.clone() });
                } else {
                    self.trade(&o, seat, give)?;
                }
            }
            Action::Choose { id, seat: who } => {
                let (o, t) = self.offers.check_choose(seat, *id, *who)?;
                let (o, give) = (o.clone(), t.give.clone());
                self.trade(&o, *who, &give)?;
            }
            Action::Decline { id } => self.offers.decline(seat, *id),
            Action::Withdraw { id } => self.offers.withdraw(*id),
            Action::End => match (self.ed().turns, self.lead) {
                // R3.3: the player three seats on takes a second turn, without rolling.
                (Turns::Paired, None) => {
                    let (second, dice) = ((seat + 3) % self.seats, self.dice);
                    self.start_turn(second);
                    self.lead = Some(seat);
                    self.phase = Phase::Main;
                    self.dice = dice;
                }
                (Turns::Paired, Some(lead)) => self.start_turn(self.next_seat(lead)),
                (Turns::Single, _) => self.start_turn(self.next_seat(seat)),
            },
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeatView {
    pub points: u8,
    /// Resource cards held.
    pub cards: u8,
    /// Of those, what everyone knows (cards that came face up and haven't been shuffled since).
    pub known: Counts,
    pub devs: u8,
    pub knights: u8,
    /// Shown development cards, in play order.
    pub played: Vec<Dev>,
    pub settlements: u8,
    pub cities: u8,
    pub roads: u8,
    pub road_len: u8,
    /// R5.4 rate per resource.
    pub ratios: Counts,
    /// R4.3: still to discard.
    pub discard: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: &'static str,
    /// The expansions this game plays, by id (`"ashfleet"`), in module order.
    pub expansions: Vec<&'static str>,
    pub seats: u8,
    pub current: Seat,
    pub first: Seat,
    /// R1.2: `"standard"` (3–4 players) or `"large"` (5–6).
    pub island: &'static str,
    /// R3.3: on a second turn, the seat whose turn it follows (no roll, no trading with players).
    pub lead: Option<Seat>,
    pub turn: u32,
    /// During the opening: which placement this is (0-based) and its seat.
    pub opening_step: Option<u8>,
    pub terrain: Vec<Terrain>,
    pub tokens: Vec<Option<u8>>,
    pub landings: Vec<Option<u8>>,
    pub robber: u8,
    pub buildings: Vec<Option<Building>>,
    pub roads: Vec<Option<Seat>>,
    pub dice: Option<[u8; 2]>,
    pub players: Vec<SeatView>,
    pub longest: Option<Seat>,
    pub largest: Option<Seat>,
    pub bank: Counts,
    pub dev_deck: u8,
    pub dev_played: bool,
    pub free_roads: u8,
    pub offers: Vec<Offer>,
    pub events: Vec<Event>,
    /// How many events were ever logged: the last of `events` is number `seq - 1`.
    pub seq: u32,
    /// R9.3: how the game went, once it is over.
    pub tally: Option<Tally>,
    pub winner: Option<Seat>,
    pub outcome: Option<Standings>,
    /// At the end: everyone's points with every relic shown.
    pub final_points: Option<Vec<u8>>,
    /// Ashfleet's board and standings.
    pub ashfleet: Option<AshView>,
    /// Tidewild's map, ships and corsair.
    pub tidewild: Option<TideView>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandCard {
    pub card: CardRef,
    pub resource: Option<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevCard {
    pub card: CardRef,
    pub dev: Option<Dev>,
    /// Bought this turn (R8.2).
    pub fresh: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<HandCard>,
    pub counts: Counts,
    pub devs: Vec<DevCard>,
    /// Points counting your hidden relics.
    pub points: u8,
    /// Where you may build now, ignoring cost.
    pub road_sides: Vec<u8>,
    pub settlement_corners: Vec<u8>,
    pub city_corners: Vec<u8>,
    pub ashfleet: Option<AshPrivate>,
    pub tidewild: Option<TidePrivate>,
}

impl Game for Emberholm {
    const ID: &'static str = "emberholm";
    const SEATS: (u8, u8) = (3, 6);
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(cfg: &Config, seats: u8) -> Vec<CardId> {
        deck_of(cfg, edition(seats))
    }

    fn random_draws(cfg: &Config, _: u8) -> usize {
        // One layout, then one per roll: far more than any game rolls.
        cfg.rules().random_draws
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        let ed = edition(seats);
        if !(ed.seats.0..=ed.seats.1).contains(&seats) {
            return Err(err("seats", "Emberholm is for 3 to 6 players")); // R1.1
        }
        let modules = Modules::chosen(cfg);
        let map = cfg.map(ed);
        let slots = Self::deck(cfg, seats).len();
        let mut zones = Zones::new(Zone::DevDeck, slots as u16);
        for i in 0..ed.resource_cards() {
            let r = (i / ed.per_resource) as u8;
            zones.move_card(CardRef(i as u16), Zone::DevDeck, Zone::Bank(r))?;
        }
        if cfg.rules().dev_deck {
            ctx.shuffle(zones.cards(Zone::DevDeck)[..ed.dev_cards()].to_vec()); // R2.3
        }
        let n = seats as usize;
        let mut g = Self {
            config: cfg.clone(),
            seats,
            zones,
            phase: Phase::Laying,
            pending: Some(Pending::Layout),
            terrain: Vec::new(),
            tokens: Vec::new(),
            landings: Vec::new(),
            robber: 0,
            first: 0,
            current: 0,
            lead: None,
            turn: 0,
            buildings: vec![None; map.corners.len()],
            roads: vec![None; map.sides.len()],
            dice: None,
            dev_played: false,
            bought: Vec::new(),
            knights: vec![0; n],
            road_len: vec![0; n],
            longest: None,
            largest: None,
            offers: Offers::default(),
            next_offer: 0,
            offers_made: vec![0; n],
            events: Vec::new(),
            logged: 0,
            tally: Tally::default(),
            cornered: vec![0; n],
            winner: None,
            outcome: None,
            ash: None,
            tide: None,
        };
        for m in modules {
            m.setup(&mut g, ctx)?;
        }
        let draws = { modules }.find_map(|m| m.layout_draws(&g)).unwrap_or(ed.layout_draws);
        ctx.random(LAYOUT_BOUND, draws); // R2.1, R2.2, R2.4
        Ok(g)
    }

    fn active_seats(&self) -> SeatSet {
        if self.pending.is_some() {
            return SeatSet::EMPTY;
        }
        match &self.phase {
            Phase::Opening { step } => SeatSet::one(self.opening_seat(*step)),
            Phase::Roll | Phase::Robber { .. } | Phase::Roads { .. } => SeatSet::one(self.current),
            Phase::Discard { owed } => (0..self.seats).filter(|&s| owed[s as usize] > 0).collect(),
            // R3.3: nobody trades with the player on a second turn.
            Phase::Main if self.lead.is_some() => SeatSet::one(self.current),
            // R5.1: the others may offer to (and answer) the player on turn.
            Phase::Main => self.all(),
            Phase::Ash(AshPhase::Answer { owed, .. })
            | Phase::Tide(TidePhase::Pick { owed, .. }) => {
                (0..self.seats).filter(|&s| owed[s as usize] > 0).collect()
            }
            Phase::Laying | Phase::Over => SeatSet::EMPTY,
        }
    }

    /// In the main phase, the player on turn, and whoever its direct offers wait on: a bot
    /// waits for answers before ending its turn, so a player who never answers is the one
    /// holding the table up.
    fn waiting(&self) -> SeatSet {
        match self.phase {
            Phase::Main if self.pending.is_none() => {
                let mut w = SeatSet::one(self.current);
                for o in self.offers.iter().filter(|o| o.from == self.current) {
                    if let Some(to) = o.to {
                        w.insert(to);
                    }
                }
                w
            }
            _ => self.active_seats(),
        }
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        self.check(seat, action, pk)
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.check(seat, action, pk)?;
        match (self.phase.clone(), action) {
            (Phase::Opening { step }, Action::Settle { corner, side }) => {
                self.apply_settle(seat, *corner, *side, step)?;
            }
            (Phase::Roll, Action::Roll) => {
                ctx.random(6, self.rules().dice);
                self.pending = Some(Pending::Dice);
            }
            (Phase::Discard { mut owed }, Action::Discard { cards }) => {
                let c =
                    counts_of(cards, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                self.return_to_bank(seat, cards, pk)?;
                self.log(Event::Discarded { seat, cards: c });
                owed[seat as usize] = 0;
                self.phase = if owed.iter().all(|&o| o == 0) {
                    self.after_discard()
                } else {
                    Phase::Discard { owed }
                };
            }
            (Phase::Robber { resume }, Action::Robber { hex, victim }) => {
                self.apply_robber(seat, *hex, *victim, resume, ctx)?;
            }
            (Phase::Roads { left, resume }, Action::Road { side, .. }) => {
                self.place_road(seat, *side);
                self.free_route_placed(seat, left, resume);
            }
            (Phase::Roads { resume, .. }, Action::StopRoads) => self.resume(resume),
            (_, Action::Play { card, dev, resources }) => {
                self.apply_play(seat, *card, *dev, resources, pk, ctx)?;
            }
            (_, Action::Claim { relics }) => {
                let all_relics =
                    relics.iter().all(|&c| pk.get(c).and_then(dev_of) == Some(Dev::Relic));
                if !all_relics {
                    return Err(err("not_relics", "only relics count (R9.1)"));
                }
                self.check_claim(seat, relics, pk)?;
                for &c in relics {
                    self.zones.move_card(c, Zone::Dev(seat), Zone::Played(seat))?;
                }
                self.finish(seat, pk, ctx);
                return Ok(());
            }
            (_, Action::Ash { act }) => self.ash_apply(seat, act, pk, ctx)?,
            (_, Action::Tide { act }) => self.tide_apply(seat, act, pk, ctx)?,
            (Phase::Main, a) => self.apply_main(seat, a, pk, ctx)?,
            _ => return Err(RuleError::wrong_phase()),
        }
        if self.pending.is_none() {
            for m in self.modules() {
                m.after_apply(self, seat, ctx)?;
            }
        }
        self.prune_offers();
        self.check_win(pk, ctx);
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let pending = self.pending.take().ok_or_else(|| err("unexpected", "nothing pending"))?;
        match pending {
            Pending::Layout => {
                let values = results
                    .iter()
                    .find_map(|r| match r {
                        Resolved::Random { values } => Some(values.clone()),
                        _ => None,
                    })
                    .ok_or_else(|| err("bad_resolution", "expected the layout draw"))?;
                let l = self
                    .modules()
                    .find_map(|m| m.layout(self, &values))
                    .unwrap_or_else(|| layout(&values, self.seats));
                self.robber =
                    l.terrain.iter().position(|t| *t == Terrain::Desert).unwrap_or(0) as u8;
                self.terrain = l.terrain;
                self.tokens = l.tokens;
                self.landings = l.landings;
                self.first = l.first;
                self.current = l.first;
                self.phase = Phase::Opening { step: 0 };
            }
            Pending::Dice => {
                let Some(Resolved::Random { values }) = results.first() else {
                    return Err(err("bad_resolution", "expected dice"));
                };
                let dice = [values[0] as u8 + 1, values[1] as u8 + 1];
                let taken = self.modules().find_map(|m| m.roll(self, dice, &values[2..], pk, ctx));
                match taken {
                    Some(done) => done?,
                    None => self.after_roll(dice)?,
                }
            }
            Pending::Steal { resume } => self.resume(resume),
            Pending::Buy => {}
            Pending::Corner { to, mut took, cards } => {
                let Some(Resolved::Matched { hits, .. }) = results.first() else {
                    return Err(err("bad_resolution", "expected a match"));
                };
                for (&c, &hit) in cards.iter().zip(hits) {
                    if !hit {
                        continue;
                    }
                    let from = (0..self.seats)
                        .find(|&s| self.zones.contains(Zone::Hand(s), c))
                        .ok_or_else(|| err("lost", "a matched card vanished"))?;
                    self.zones.move_card(c, Zone::Hand(from), Zone::Hand(to))?;
                    took += 1;
                }
                let logged = self.events.iter_mut().rev().find_map(|e| match e {
                    Event::Cornered { took: t, .. } => Some(t),
                    _ => None,
                });
                if let Some(t) = logged {
                    *t = took;
                }
                self.note_corner(to, took);
            }
            Pending::Final => {
                self.outcome = Some(self.standings(pk));
                return Ok(());
            }
            Pending::Ash(p) => self.ash_resolve(p, results, pk, ctx)?,
            Pending::Tide(p) => self.tide_resolve(p, results, pk, ctx)?,
        }
        self.prune_offers();
        self.check_win(pk, ctx);
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        let players = (0..self.seats)
            .map(|s| {
                let known = counts_of(
                    &self
                        .hand(s)
                        .iter()
                        .copied()
                        .filter(|&c| pk.get(c).is_some())
                        .collect::<Vec<_>>(),
                    |c| pk.get(c),
                )
                .unwrap_or_default();
                SeatView {
                    points: self.points(s, pk),
                    cards: self.hand(s).len() as u8,
                    known,
                    devs: self.devs(s).len() as u8,
                    knights: self.knights[s as usize],
                    played: self
                        .played(s)
                        .iter()
                        .filter_map(|&c| pk.get(c).and_then(dev_of))
                        .collect(),
                    settlements: self.settlements(s),
                    cities: self.cities(s),
                    roads: self.road_count(s),
                    road_len: self.road_len[s as usize],
                    ratios: Counts(std::array::from_fn(|r| self.ratio(s, r as u8))),
                    discard: match &self.phase {
                        Phase::Discard { owed } => owed[s as usize],
                        _ => 0,
                    },
                }
            })
            .collect();
        PublicView {
            phase: match self.phase {
                Phase::Laying => "laying",
                Phase::Opening { .. } => "opening",
                Phase::Roll => "roll",
                Phase::Discard { .. } => "discard",
                Phase::Robber { .. } => "robber",
                Phase::Roads { .. } => "roads",
                Phase::Main => "main",
                Phase::Over => "over",
                Phase::Ash(AshPhase::Answer { .. }) => "answer",
                Phase::Tide(TidePhase::Pick { .. }) => "pick",
            },
            expansions: self.modules().ids(),
            seats: self.seats,
            current: match self.phase {
                Phase::Opening { step } => self.opening_seat(step),
                _ => self.current,
            },
            first: self.first,
            island: self.ed().name,
            lead: self.lead,
            turn: self.turn,
            opening_step: match self.phase {
                Phase::Opening { step } => Some(step),
                _ => None,
            },
            terrain: self.terrain.clone(),
            tokens: self.tokens.clone(),
            landings: self.landings.clone(),
            robber: self.robber,
            buildings: self.buildings.clone(),
            roads: self.roads.clone(),
            dice: self.dice,
            players,
            longest: self.longest,
            largest: self.largest,
            bank: Counts(std::array::from_fn(|r| self.bank(r as u8) as u8)),
            dev_deck: self.zones.len(Zone::DevDeck) as u8,
            dev_played: self.dev_played,
            free_roads: match self.phase {
                Phase::Roads { left, .. } => left,
                _ => 0,
            },
            offers: self.offers.to_vec(),
            events: self.events.clone(),
            seq: self.logged,
            tally: self.outcome.as_ref().map(|_| self.tally.clone()),
            winner: self.winner,
            outcome: self.outcome.clone(),
            final_points: self
                .outcome
                .as_ref()
                .map(|_| (0..self.seats).map(|s| self.final_points(s, pk)).collect()),
            ashfleet: self.ash_public(pk),
            tidewild: self.tide_public(),
        }
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        let seat = sk.seat;
        let mut hand: Vec<HandCard> = self
            .hand(seat)
            .iter()
            .map(|&c| HandCard { card: c, resource: sk.get(c).and_then(resource_of) })
            .collect();
        hand.sort_by_key(|h| (h.resource, h.card));
        let counts = bot::my_counts(self, sk);
        let devs: Vec<DevCard> = self
            .devs(seat)
            .iter()
            .map(|&c| DevCard {
                card: c,
                dev: sk.get(c).and_then(dev_of),
                fresh: self.bought.contains(&c),
            })
            .collect();
        let relics = devs.iter().filter(|d| d.dev == Some(Dev::Relic)).count() as u8;
        let points = self.points(seat, &PublicKnowledge(sk.known.clone())) + relics;
        let main = self.phase == Phase::Main && self.current == seat && self.pending.is_none();
        PrivateView {
            seat,
            hand,
            counts,
            devs,
            points,
            road_sides: match self.phase {
                Phase::Roads { .. } if self.current == seat => self.legal_sides(seat),
                _ if main => self.legal_sides(seat),
                _ => vec![],
            },
            settlement_corners: match self.phase {
                Phase::Opening { step } if self.opening_seat(step) == seat => {
                    self.legal_settlements(seat)
                }
                _ if main => self.legal_settlements(seat),
                _ => vec![],
            },
            city_corners: if main { self.legal_cities(seat) } else { vec![] },
            ashfleet: self.ash_private(sk),
            tidewild: self.tide_private(seat),
        }
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        bot::legal(self, sk)
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let Some(out) = &self.outcome else { return Vec::new() };
        // The base game's achievements are judged only in base games; each module judges its own.
        let modules = self.modules();
        if !modules.is_empty() {
            return modules.flat_map(|m| m.achievements(self, seat)).collect();
        }
        let won = self.winner == Some(seat);
        let mut got = Vec::new();
        if won {
            got.push("emberholm.win");
        }
        if won && self.longest == Some(seat) && self.largest == Some(seat) {
            got.push("emberholm.crowns");
        }
        if self.cornered.get(seat as usize).is_some_and(|&n| n >= 5) {
            got.push("emberholm.corner");
        }
        if won && out.0.iter().all(|p| p.seat == seat || p.score <= 6) {
            got.push("emberholm.landslide");
        }
        got
    }
}
