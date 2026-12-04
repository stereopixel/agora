//! Ashfleet (`ASHFLEET.md`): the rules expansion. Tests cite its rules as `A<n>`.
//!
//! The expansion owns its state ([`Ashfleet`], kept in `Emberholm::ash` and absent in base
//! games), its own action, phase, event and pending enums (each wrapped in one variant of the
//! base enum: `Action::Ash`, `Phase::Ash`, `Event::Ash`, `Pending::Ash`) and its views. The
//! base engine calls into it only through [`module::AshfleetModule`] (the seams: setup, the
//! opening, the roll, production, sevens, blocking, bank rates, points, turn starts, the bot)
//! and the wrapper variants.

pub mod actions;
pub mod bot;
pub mod fleet;
pub mod module;
pub mod progress;
pub mod rules;

pub use module::MODULE;

use crate::rules::{Counts, RESOURCES};
use crate::{Emberholm, Phase, Zone};
use agora_core::{CardRef, Ctx, PublicKnowledge, RuleResult, Seat, SeatKnowledge};
use rules::{
    AshEdition, FLEET_STEPS, HELD_LIMIT, PROGRESS, Progress, TRACKS, Track, ash_edition,
    point_card, progress_of,
};
use serde::{Deserialize, Serialize};

/// A5.1: a guard on a corner.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Guard {
    pub owner: Seat,
    /// 1 militia, 2 veteran, 3 champion.
    pub rank: u8,
    pub active: bool,
}

/// Ashfleet's part of the state.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ashfleet {
    /// Per corner.
    pub guards: Vec<Option<Guard>>,
    /// Per corner: a palisade under the city there (A4.2).
    pub palisades: Vec<bool>,
    /// Per seat, the level on each track (A3).
    pub levels: Vec<[u8; 3]>,
    /// Per track, the corner holding its metropolis (A3.4).
    pub metropolises: [Option<u8>; 3],
    /// Steps the fleet has taken (A6.1).
    pub fleet: u8,
    /// Attacks so far: the robber stays put until the first (A6.6).
    pub attacks: u8,
    /// Shields each seat holds (A6.4).
    pub shields: Vec<u8>,
    pub shields_left: u8,
    /// A9.1 Factor: its holder and hex.
    pub factor: Option<(Seat, u8)>,
    /// The last event die (0–2 ship, 3–5 a gate).
    pub event: Option<u8>,
    /// Corners whose guard was activated this turn (it can't act yet, A5.3).
    pub fresh: Vec<u8>,
    /// Corners whose guard was promoted this turn (once a turn, A5.2).
    pub promoted: Vec<u8>,
    /// A9.1 Convoy: the good tradeable 2:1 this turn.
    pub convoy: Option<u8>,
    /// A9.3 Hoist: the next improvement this turn costs one less.
    pub hoist: bool,
    /// Defenders' chosen decks while they choose (A6.4).
    pub picks: Vec<Option<Track>>,
    /// Cities each seat has lost to the fleet (for achievements).
    pub pillaged: Vec<u8>,
    /// Most Shields each seat held at once (for achievements).
    pub most_shields: Vec<u8>,
}

/// What the Ashfleet expects of the seats it waits on (A7: answers).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Ask {
    /// A6.3: choose a city to lose.
    Pillage,
    /// A6.4: tied defenders choose a deck to draw from.
    Defend,
    /// A8.2: put a progress card back.
    Overflow,
    /// A3.3 Cistern: take a resource.
    Cistern,
    /// A5.4: where your displaced guard goes.
    Retreat { from: u8, guard: Guard },
    /// A9.2 Turncoat: remove one of your guards; `by` then places one like it.
    Surrender { by: Seat },
    /// A9.2 Turncoat: place a guard of this rank (`active` as the one removed).
    Recruit { rank: u8, active: bool },
    /// A9.2 Alliance: give `by` this many cards of your choice.
    Gift { by: Seat },
    /// A9.2 Arsonist: discard half.
    Halve,
    /// A9.1 Hoard, Levy, Wharf: give `by` what you owe of `goods`. Wharf: `swap[s]` is the
    /// card `by` gives each seat that pays.
    Owe {
        by: Seat,
        goods: Vec<u8>,
        swap: Vec<Option<CardRef>>,
        /// Per seat, how many fewer it gave than asked (checked once everyone has answered,
        /// A7.2, so no answer waits on another's check).
        short: Vec<u8>,
    },
    /// A9.2 Informer: take one of `from`'s progress cards (shown to you).
    Inform { from: Seat },
    /// A9.1 Broker: take two of `from`'s cards (shown to you).
    Broker { from: Seat },
}

/// Where play goes once a roll's steps or the answers are done.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Next {
    Main,
    /// The roll goes on with production (A2.3).
    Produce,
    /// The roll goes on with the seven (A2.5).
    Seven,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum AshPhase {
    /// A7: `owed[s]` is what seat `s` still owes (cards, or 1 for a choice).
    Answer { ask: Ask, owed: Vec<u8>, next: Next },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum AshPending {
    /// A9.3 Augury: the production dice are chosen; the event die is being rolled.
    Augury { dice: [u8; 2] },
    /// A2.2: progress cards dealt (the point cards among them are being proved).
    Draw { cards: Vec<(Seat, CardRef)>, next: Next },
    /// Informer or Broker: a hand is being shown to the player; then they choose.
    Reveal { ask: Ask, seat: Seat },
    /// A7.2: the hands that gave less than owed are being checked, one match round per good
    /// for each `(seat, short)` in order.
    Owe { checks: Vec<(Seat, u8)>, next: Next },
    /// After Informer or Broker: the rest of the hand is going back to its owner.
    Rehand { owed: Vec<u8>, next: Next },
}

/// A2–A9: what players do in Ashfleet. Wrapped as `Action::Ash { act }`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AshAction {
    /// A4.2
    Palisade {
        corner: u8,
        pay: Vec<CardRef>,
    },
    /// A3.1: one level up a track. `metropolis`: the city to hold the metropolis this wins (A3.4).
    Improve {
        track: Track,
        pay: Vec<CardRef>,
        metropolis: Option<u8>,
    },
    /// A5.2
    Raise {
        corner: u8,
        pay: Vec<CardRef>,
    },
    Promote {
        corner: u8,
        pay: Vec<CardRef>,
    },
    /// A5.3
    Activate {
        corner: u8,
        pay: Vec<CardRef>,
    },
    /// A5.4: to an empty corner (move) or onto a weaker rival guard (displace).
    Move {
        from: u8,
        to: u8,
    },
    /// A5.5
    Chase {
        corner: u8,
        hex: u8,
        victim: Option<Seat>,
    },
    /// A8.4: play a progress card. `kind` is declared so it can be checked before the card is
    /// shown; `at`, `seat` and `pay` are its choices (A9).
    Use {
        card: CardRef,
        kind: Progress,
        at: Vec<u8>,
        seat: Option<Seat>,
        pay: Vec<CardRef>,
    },
    /// A8.2: put a progress card back under its deck.
    Drop {
        card: CardRef,
    },
    // Answers (A7).
    Pillage {
        corner: u8,
    },
    Retreat {
        corner: u8,
    },
    Surrender {
        corner: u8,
    },
    Pick {
        track: Track,
    },
    Take {
        good: u8,
    },
    Give {
        cards: Vec<CardRef>,
    },
    Grab {
        cards: Vec<CardRef>,
    },
    /// `None`: place nothing.
    Recruit {
        corner: Option<u8>,
    },
}

/// What happened, for the log. Wrapped as `Event::Ash`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AshEvent {
    /// A2.1: the event die.
    Event {
        face: u8,
    },
    Fleet {
        step: u8,
    },
    /// A6: an attack and how it went.
    Attack {
        fleet: u8,
        island: u8,
        held: bool,
    },
    Pillaged {
        seat: Seat,
        at: u8,
    },
    Shield {
        seat: Seat,
    },
    /// Progress cards drawn (who, from which track).
    Drew {
        seat: Seat,
        track: Track,
    },
    /// A8.3: a point card shown.
    Point {
        seat: Seat,
        kind: Progress,
    },
    Used {
        seat: Seat,
        kind: Progress,
    },
    Dropped {
        seat: Seat,
    },
    Improved {
        seat: Seat,
        track: Track,
        level: u8,
    },
    Metropolis {
        seat: Seat,
        track: Track,
        at: u8,
    },
    Palisade {
        seat: Seat,
        at: u8,
    },
    Raised {
        seat: Seat,
        at: u8,
    },
    Promoted {
        seat: Seat,
        at: u8,
        rank: u8,
    },
    Activated {
        seat: Seat,
        at: u8,
    },
    Moved {
        seat: Seat,
        from: u8,
        to: u8,
    },
    Displaced {
        seat: Seat,
        at: u8,
        owner: Seat,
        to: Option<u8>,
    },
    Removed {
        seat: Seat,
        at: u8,
    },
    /// Cards that changed hands for a card (counts shown).
    Gave {
        from: Seat,
        to: Seat,
        cards: Counts,
    },
    Took {
        seat: Seat,
        cards: Counts,
    },
    Swapped {
        a: u8,
        b: u8,
    },
    Cistern {
        seat: Seat,
        good: u8,
    },
    Factor {
        seat: Seat,
        hex: u8,
    },
}

static NONE: Ashfleet = Ashfleet {
    guards: Vec::new(),
    palisades: Vec::new(),
    levels: Vec::new(),
    metropolises: [None; 3],
    fleet: 0,
    attacks: 0,
    shields: Vec::new(),
    shields_left: 0,
    factor: None,
    event: None,
    fresh: Vec::new(),
    promoted: Vec::new(),
    convoy: None,
    hoist: false,
    picks: Vec::new(),
    pillaged: Vec::new(),
    most_shields: Vec::new(),
};

impl Ashfleet {
    pub fn new(seats: u8, corners: usize, shields: u8) -> Self {
        let n = seats as usize;
        Self {
            guards: vec![None; corners],
            palisades: vec![false; corners],
            levels: vec![[0; 3]; n],
            shields: vec![0; n],
            shields_left: shields,
            picks: vec![None; n],
            pillaged: vec![0; n],
            most_shields: vec![0; n],
            ..NONE.clone()
        }
    }

    pub fn level(&self, seat: Seat, t: Track) -> u8 {
        self.levels.get(seat as usize).map_or(0, |l| l[t.index()])
    }

    pub fn guard(&self, corner: u8) -> Option<Guard> {
        self.guards.get(corner as usize).copied().flatten()
    }

    /// Guards of `rank` `seat` has on the board (A5.1: two of each).
    pub fn on_board(&self, seat: Seat, rank: u8) -> u8 {
        self.guards.iter().flatten().filter(|g| g.owner == seat && g.rank == rank).count() as u8
    }

    /// Active guard strength (A6.2).
    pub fn strength(&self, seat: Seat) -> u8 {
        self.guards.iter().flatten().filter(|g| g.owner == seat && g.active).map(|g| g.rank).sum()
    }

    /// May the guard on `corner` act now (A5.3)?
    pub fn ready(&self, corner: u8) -> bool {
        self.guard(corner).is_some_and(|g| g.active) && !self.fresh.contains(&corner)
    }

    pub fn metropolis_at(&self, corner: u8) -> bool {
        self.metropolises.contains(&Some(corner))
    }
}

/// Which deck a progress slot belongs to: the decks are shuffled only among their own slots,
/// so a slot's track is public (A8.1).
pub fn slot_track(card: CardRef, first_progress: usize) -> Option<Track> {
    let i = card.index().checked_sub(first_progress)?;
    let mut start = 0;
    for t in TRACKS {
        let n: usize = PROGRESS.iter().filter(|p| p.0.track() == t).map(|p| p.1).sum();
        if i < start + n {
            return Some(t);
        }
        start += n;
    }
    None
}

impl Emberholm {
    // ---- state and helpers ------------------------------------------------------------

    /// Ashfleet's state (an empty one in a base game; seams check `self.ash.is_some()`).
    pub fn ashfleet(&self) -> Option<&Ashfleet> {
        self.ash.as_deref()
    }

    pub(crate) fn a(&self) -> &Ashfleet {
        self.ash.as_deref().unwrap_or(&NONE)
    }

    pub(crate) fn a_mut(&mut self) -> RuleResult<&mut Ashfleet> {
        self.ash
            .as_deref_mut()
            .ok_or_else(|| agora_core::rule_error("not_in_game", "not in this game"))
    }

    pub fn ash_ed(&self) -> &'static AshEdition {
        ash_edition(self.ed())
    }

    /// Slot of the first progress card.
    pub(crate) fn first_progress(&self) -> usize {
        self.ed().resource_cards() + self.ash_ed().commodity_cards()
    }

    /// The decks and the expansion's state (A1, A2.3). The base setup has put the resources in
    /// the bank; every other slot is still in the development zone. Commodities go to the bank
    /// and progress cards to their shuffled decks.
    pub(crate) fn ash_setup(&mut self, ctx: &mut Ctx) -> RuleResult<Ashfleet> {
        let (ed, seats) = (self.ed(), self.seats);
        let a = ash_edition(ed);
        let res = ed.resource_cards();
        for i in 0..a.commodity_cards() {
            let g = RESOURCES as u8 + (i / a.per_commodity) as u8;
            self.zones.move_card(CardRef((res + i) as u16), Zone::DevDeck, Zone::Bank(g))?;
        }
        let first = res + a.commodity_cards();
        for i in 0..a.progress_cards() {
            let c = CardRef((first + i) as u16);
            let t = slot_track(c, first).unwrap_or(Track::Trade);
            self.zones.move_card(c, Zone::DevDeck, Zone::Progress(t as u8))?;
        }
        for t in TRACKS {
            ctx.shuffle(self.zones.cards(Zone::Progress(t as u8)).to_vec());
        }
        Ok(Ashfleet::new(seats, self.map().corners.len(), a.shields))
    }

    pub(crate) fn owns(&self, seat: Seat, corner: u8) -> bool {
        self.buildings[corner as usize].is_some_and(|b| b.owner == seat)
    }

    /// A5.1: a rival's guard stands on `corner`.
    pub fn rival_guard(&self, corner: u8, seat: Seat) -> bool {
        self.a().guard(corner).is_some_and(|g| g.owner != seat)
    }

    /// A5.1: some guard stands on `corner` (nothing can be built there).
    pub(crate) fn guarded(&self, corner: u8) -> bool {
        self.a().guard(corner).is_some()
    }

    /// R5.4, A1.4, A3.3, A9.1: how many of `good` buy one card.
    pub(crate) fn ash_ratio(&self, seat: Seat, good: u8, base: u8) -> u8 {
        let a = self.a();
        let mut best = base;
        if good as usize >= RESOURCES {
            // Commodities: a resource landing doesn't help; an open one does (A1.4).
            best = if base <= 3 && self.open_landing(seat) { 3 } else { 4 };
            if a.level(seat, Track::Trade) >= 3 {
                best = best.min(2); // A3.3 Exchange
            }
        } else if let Some((holder, hex)) = a.factor
            && holder == seat
            && self.terrain[hex as usize].yields() == Some(good)
        {
            best = best.min(2); // A9.1 Factor
        }
        if a.convoy == Some(good) {
            best = best.min(2); // A9.1 Convoy
        }
        best
    }

    fn open_landing(&self, seat: Seat) -> bool {
        let m = self.map();
        m.landings.iter().zip(&self.landings).any(|(l, kind)| {
            let s = &m.sides[l.side as usize];
            kind.is_none() && (self.owns(seat, s.a) || self.owns(seat, s.b))
        })
    }

    /// The deck a progress card slot belongs to (public, A8.1).
    pub fn deck_of(&self, card: CardRef) -> Option<Track> {
        slot_track(card, self.first_progress())
    }

    /// Progress cards `seat` holds.
    pub fn held(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Held(seat))
    }

    // ---- shared steps ---------------------------------------------------------------

    pub(crate) fn ash_log(&mut self, e: AshEvent) {
        self.log(crate::Event::Ash { event: e });
    }

    /// A2.2, A6.4: deal one card from each `(seat, track)` deck in order (empty decks are
    /// skipped). Point cards are proved by a match round and shown at once (A8.3); then play
    /// goes to `next`, via any seat now over the limit (A8.2).
    pub(crate) fn deal_progress(
        &mut self,
        order: &[(Seat, Track)],
        next: Next,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let mut dealt = Vec::new();
        for &(s, t) in order {
            if self.zones.is_empty(Zone::Progress(t as u8)) {
                continue;
            }
            let card = self.zones.deal(Zone::Progress(t as u8), Zone::Held(s), 1)?[0];
            ctx.reveal_to(s, vec![card]);
            self.ash_log(AshEvent::Drew { seat: s, track: t });
            if let Some(p) = point_card(t) {
                ctx.matching(vec![card], p.id());
                dealt.push((s, card));
            }
        }
        if dealt.is_empty() && ctx.is_empty() {
            return self.overflow_or(next, pk, ctx);
        }
        self.pending = Some(crate::Pending::Ash(AshPending::Draw { cards: dealt, next }));
        Ok(())
    }

    /// A8.2: seats other than the one on turn over the limit put cards back; then `next`.
    pub(crate) fn overflow_or(
        &mut self,
        next: Next,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let owed: Vec<u8> = (0..self.seats)
            .map(|s| {
                let n = self.held(s).len();
                if s != self.current && n > HELD_LIMIT { (n - HELD_LIMIT) as u8 } else { 0 }
            })
            .collect();
        if owed.iter().any(|&o| o > 0) {
            self.phase = Phase::Ash(AshPhase::Answer { ask: Ask::Overflow, owed, next });
            return Ok(());
        }
        self.go(next, pk, ctx)
    }

    /// Carries play on to `next` (A2.3–A2.5).
    pub(crate) fn go(&mut self, next: Next, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        match next {
            Next::Main => {
                self.phase = Phase::Main;
                Ok(())
            }
            Next::Produce => self.ash_produce(pk, ctx),
            Next::Seven => {
                self.ash_seven();
                Ok(())
            }
        }
    }

    /// A2.3 (and A3.3 Cistern), then the seven.
    fn ash_produce(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        let dice = self.dice.unwrap_or([1, 1]);
        let roll = dice[0] + dice[1];
        if roll == 7 {
            return self.go(Next::Seven, pk, ctx);
        }
        let got = self.produce(roll)?;
        let resources_left = (0..RESOURCES as u8).any(|r| self.bank(r) > 0);
        let owed: Vec<u8> = (0..self.seats)
            .map(|s| {
                let cistern = self.a().level(s, Track::Science) >= 3;
                u8::from(cistern && resources_left && !got.contains(&s))
            })
            .collect();
        // Not a 7, so the seven (A2.5) has nothing to do: play goes on to the Cistern or the
        // turn, after anything a module still asks of production.
        let then = if owed.iter().any(|&o| o > 0) {
            Phase::Ash(AshPhase::Answer { ask: Ask::Cistern, owed, next: Next::Seven })
        } else {
            Phase::Main
        };
        self.after_production(roll, then);
        Ok(())
    }

    /// R4.3 with palisades (A4.2); the robber only once the fleet has landed (A6.6).
    fn ash_seven(&mut self) {
        let dice = self.dice.unwrap_or([1, 1]);
        if dice[0] + dice[1] != 7 {
            self.phase = Phase::Main;
            return;
        }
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
    }

    /// The roll (A2): the event first, then production and the seven.
    pub(crate) fn ash_after_roll(
        &mut self,
        dice: [u8; 2],
        event: u8,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.dice = Some(dice);
        self.log(crate::Event::Rolled { seat: self.current, dice });
        self.a_mut()?.event = Some(event);
        self.ash_log(AshEvent::Event { face: event });
        match rules::event_face(event) {
            rules::EventFace::Ship => {
                let a = self.a_mut()?;
                a.fleet += 1;
                let step = a.fleet;
                self.ash_log(AshEvent::Fleet { step });
                if step >= FLEET_STEPS {
                    return self.attack(pk, ctx);
                }
                self.go(Next::Produce, pk, ctx)
            }
            rules::EventFace::Gate(t) => {
                let red = dice[1];
                let order: Vec<(Seat, Track)> = (0..self.seats)
                    .map(|i| (self.current + i) % self.seats)
                    .filter(|&s| rules::draws(self.a().level(s, t), red))
                    .map(|s| (s, t))
                    .collect();
                self.deal_progress(&order, Next::Produce, pk, ctx)
            }
        }
    }

    /// A6: the fleet lands.
    fn attack(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        let sides: Vec<fleet::Side> = (0..self.seats)
            .map(|s| fleet::Side {
                cities: self.cities(s),
                open_cities: self.open_cities(s).len() as u8,
                strength: self.a().strength(s),
            })
            .collect();
        let (f, i) = fleet::strengths(&sides);
        let outcome = fleet::attack(&sides);
        let a = self.a_mut()?;
        // A6.5: the fleet sails home and every guard stands down.
        a.fleet = 0;
        a.attacks = a.attacks.saturating_add(1);
        for g in a.guards.iter_mut().flatten() {
            g.active = false;
        }
        let held = matches!(outcome, fleet::Outcome::Held { .. });
        self.ash_log(AshEvent::Attack { fleet: f as u8, island: i as u8, held });
        match outcome {
            fleet::Outcome::Pillage { losers } => {
                let mut owed = vec![0u8; self.seats as usize];
                for s in losers {
                    match self.open_cities(s)[..] {
                        [only] => self.pillage(s, only)?,
                        _ => owed[s as usize] = 1,
                    }
                }
                if owed.iter().any(|&o| o > 0) {
                    self.phase = Phase::Ash(AshPhase::Answer {
                        ask: Ask::Pillage,
                        owed,
                        next: Next::Produce,
                    });
                    return Ok(());
                }
                self.go(Next::Produce, pk, ctx)
            }
            fleet::Outcome::Held { defenders } => {
                if let [d] = defenders[..]
                    && self.a().shields_left > 0
                {
                    let a = self.a_mut()?;
                    a.shields[d as usize] += 1;
                    a.shields_left -= 1;
                    a.most_shields[d as usize] =
                        a.most_shields[d as usize].max(a.shields[d as usize]);
                    self.ash_log(AshEvent::Shield { seat: d });
                    return self.go(Next::Produce, pk, ctx);
                }
                // Several tied, or the Shields ran out (our ruling): a progress card each.
                let mut owed = vec![0u8; self.seats as usize];
                for d in defenders {
                    if self.decks_left() {
                        owed[d as usize] = 1;
                    }
                }
                if owed.iter().any(|&o| o > 0) {
                    self.phase = Phase::Ash(AshPhase::Answer {
                        ask: Ask::Defend,
                        owed,
                        next: Next::Produce,
                    });
                    return Ok(());
                }
                self.go(Next::Produce, pk, ctx)
            }
        }
    }

    fn decks_left(&self) -> bool {
        TRACKS.iter().any(|&t| !self.zones.is_empty(Zone::Progress(t as u8)))
    }

    /// Cities `seat` could lose: not metropolises (A6.3).
    pub fn open_cities(&self, seat: Seat) -> Vec<u8> {
        (0..self.buildings.len() as u8)
            .filter(|&c| {
                self.buildings[c as usize].is_some_and(|b| b.owner == seat && b.city)
                    && !self.a().metropolis_at(c)
            })
            .collect()
    }

    /// A6.3: a city becomes a settlement and loses its palisade.
    pub(crate) fn pillage(&mut self, seat: Seat, corner: u8) -> RuleResult<()> {
        if let Some(b) = self.buildings[corner as usize].as_mut() {
            b.city = false;
        }
        let a = self.a_mut()?;
        a.palisades[corner as usize] = false;
        a.pillaged[seat as usize] = a.pillaged[seat as usize].saturating_add(1);
        self.ash_log(AshEvent::Pillaged { seat, at: corner });
        Ok(())
    }

    // ---- views ----------------------------------------------------------------------

    pub(crate) fn ash_public(&self, pk: &PublicKnowledge) -> Option<AshView> {
        let a = self.ash.as_deref()?;
        let sides: Vec<fleet::Side> = (0..self.seats)
            .map(|s| fleet::Side {
                cities: self.cities(s),
                open_cities: 0,
                strength: a.strength(s),
            })
            .collect();
        let (fleet_strength, island) = fleet::strengths(&sides);
        Some(AshView {
            guards: a.guards.clone(),
            palisades: a.palisades.clone(),
            metropolises: a.metropolises,
            fleet: a.fleet,
            fleet_steps: FLEET_STEPS,
            attacks: a.attacks,
            fleet_strength: fleet_strength as u8,
            island: island as u8,
            event: a.event,
            shields_left: a.shields_left,
            factor: a.factor,
            convoy: a.convoy,
            hoist: a.hoist,
            fresh: a.fresh.clone(),
            decks: TRACKS.map(|t| self.zones.len(Zone::Progress(t as u8)) as u8),
            players: (0..self.seats)
                .map(|s| AshSeat {
                    levels: a.levels[s as usize],
                    held: self.held(s).len() as u8,
                    shown: self
                        .zones
                        .cards(Zone::Shown(s))
                        .iter()
                        .filter_map(|&c| pk.get(c).and_then(progress_of))
                        .collect(),
                    shields: a.shields[s as usize],
                    strength: a.strength(s),
                    hand_limit: self.hand_limit(s) as u8,
                    owed: match &self.phase {
                        Phase::Ash(AshPhase::Answer { owed, .. }) => owed[s as usize],
                        _ => 0,
                    },
                })
                .collect(),
            ask: match &self.phase {
                Phase::Ash(AshPhase::Answer { ask, .. }) => Some(ask.clone()),
                _ => None,
            },
            ratios: (0..self.seats)
                .map(|s| Counts(std::array::from_fn(|g| self.ratio(s, g as u8))))
                .collect(),
        })
    }

    pub(crate) fn ash_private(&self, sk: &SeatKnowledge) -> Option<AshPrivate> {
        self.ash.as_ref()?;
        let seat = sk.seat;
        let main = self.phase == Phase::Main && self.current == seat && self.pending.is_none();
        Some(AshPrivate {
            held: self
                .held(seat)
                .iter()
                .map(|&c| HeldCard { card: c, kind: sk.get(c).and_then(progress_of) })
                .collect(),
            raise_corners: if main { self.raise_corners(seat) } else { vec![] },
            palisade_corners: if main { self.palisade_corners(seat) } else { vec![] },
            moves: if main { self.guard_moves(seat) } else { vec![] },
            shown: match &self.phase {
                Phase::Ash(AshPhase::Answer {
                    ask: Ask::Inform { from } | Ask::Broker { from },
                    ..
                }) if self.current == seat => {
                    let zone = match &self.phase {
                        Phase::Ash(AshPhase::Answer { ask: Ask::Inform { .. }, .. }) => {
                            Zone::Held(*from)
                        }
                        _ => Zone::Hand(*from),
                    };
                    self.zones
                        .cards(zone)
                        .iter()
                        .map(|&c| ShownCard { card: c, id: sk.get(c).map(|i| i.0) })
                        .collect()
                }
                _ => vec![],
            },
        })
    }
}

/// One seat's Ashfleet standing.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AshSeat {
    /// Trade, Politics, Science.
    pub levels: [u8; 3],
    /// Progress cards in hand.
    pub held: u8,
    /// Point cards shown.
    pub shown: Vec<Progress>,
    pub shields: u8,
    /// Active guard strength.
    pub strength: u8,
    pub hand_limit: u8,
    /// What this seat still owes in an answer.
    pub owed: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AshView {
    pub guards: Vec<Option<Guard>>,
    pub palisades: Vec<bool>,
    /// Trade, Politics, Science: the corner holding each metropolis.
    pub metropolises: [Option<u8>; 3],
    pub fleet: u8,
    pub fleet_steps: u8,
    pub attacks: u8,
    /// Cities on the island (what the fleet attacks with).
    pub fleet_strength: u8,
    /// Active guards (what the island defends with).
    pub island: u8,
    pub event: Option<u8>,
    pub shields_left: u8,
    pub factor: Option<(Seat, u8)>,
    pub convoy: Option<u8>,
    pub hoist: bool,
    /// Corners whose guard was activated this turn.
    pub fresh: Vec<u8>,
    /// Cards left in each progress deck (Trade, Politics, Science).
    pub decks: [u8; 3],
    pub players: Vec<AshSeat>,
    /// What the table is waiting on, if anything.
    pub ask: Option<Ask>,
    /// Per seat, the bank rate for each good.
    pub ratios: Vec<Counts>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HeldCard {
    pub card: CardRef,
    pub kind: Option<Progress>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShownCard {
    pub card: CardRef,
    /// The card id, as far as you know it.
    pub id: Option<u16>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AshPrivate {
    pub held: Vec<HeldCard>,
    pub raise_corners: Vec<u8>,
    pub palisade_corners: Vec<u8>,
    /// Guard moves: `(from, to)`.
    pub moves: Vec<(u8, u8)>,
    /// Informer or Broker: the cards being chosen from.
    pub shown: Vec<ShownCard>,
}

impl Emberholm {
    /// Ashfleet's achievements (judged from the shared state at the end).
    pub(crate) fn ash_achievements(&self, seat: Seat) -> Vec<&'static str> {
        let a = self.a();
        let won = self.winner == Some(seat);
        let mut got = Vec::new();
        if won {
            got.push("emberholm.ashfleet.win");
        }
        if a.most_shields.get(seat as usize).is_some_and(|&n| n >= 3) {
            got.push("emberholm.ashfleet.shield");
        }
        let metropolises = a.metropolises.iter().flatten().filter(|&&c| self.owns(seat, c)).count();
        if metropolises >= 2 {
            got.push("emberholm.ashfleet.metropolises");
        }
        if won && a.pillaged.get(seat as usize) == Some(&0) && a.attacks > 0 {
            got.push("emberholm.ashfleet.unbroken");
        }
        got
    }
}
