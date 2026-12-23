//! Driftwake (`RULES.md`): freelance starship crews build action decks, bargain over contracts and race
//! to 10 Prestige. 3–5 players play the standard game, 2 add the hired-hand deck (D12) and 1 plays
//! the 10-round solo game (D13); the mode follows the table size ([`Mode`]).
//!
//! Hidden: hands, draw piles and held objectives. Everything else is public, including discard
//! piles (D14.1). Contracts and ship parts never enter a hand, so they are plain data drawn with
//! [`Ctx::random`]; action cards, crew and objectives are card slots.

pub mod bot;
pub mod cards;
pub mod claims;
mod flow;
pub mod objectives;
pub mod rules;
mod run;
pub mod tally;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error,
};
use cards::{Kind, Mod, Req};
use claims::Claim;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub use objectives::Feats;
pub use view::{PrivateView, PublicView};

/// Host options. `no_big_contracts` is D13.4 (solo only).
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub no_big_contracts: bool,
    /// Optional Prestige target for short/tutorial games (default: `rules::WIN_PRESTIGE`).
    #[serde(default, skip_serializing)]
    pub win_prestige: Option<u8>,
}

/// The game the table size plays (D2.6).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Mode {
    Solo,
    Duel,
    Crew,
}

pub fn mode(seats: u8) -> Mode {
    match seats {
        1 => Mode::Solo,
        2 => Mode::Duel,
        _ => Mode::Crew,
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "zone", content = "of")]
pub enum Zone {
    Box,
    Supply(Kind),
    Draw(Seat),
    Hand(Seat),
    Play(Seat),
    Discard(Seat),
    /// Tamsin Rook's look at the next three (D7.9).
    Peek(Seat),
    CrewDeck,
    CrewRow,
    /// A bonus crew card drawn as a reward (D8.2).
    Bonus,
    /// Trashed crew (D3.6).
    Gone,
    AmbDeck,
    Objectives(Seat),
    Claimed(Seat),
    MercDeck,
    MercRow,
    MercUsed,
    MercDiscard,
}

/// A card named with the face its owner says it shows. `apply` checks the face once shown.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Shown {
    pub card: CardRef,
    pub face: u16,
}

/// Choices a played card needs (D7.9): the requirement to reduce, Hob Darrow's or Tess Hallam's
/// or Ruck Dunmore's alternative, a die (Bastion-7), dice to re-roll (Cipher), a card to trash
/// (Brisa Kolt, Nim Halvard), cards to discard (Wren Ashby), a crew card to retrieve (Relay-4).
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct How {
    pub req: Option<Req>,
    pub alt: bool,
    pub die: Option<u8>,
    pub dice: Vec<u8>,
    pub trash: Option<Shown>,
    pub cards: Vec<Shown>,
    pub crew: Option<CardRef>,
    /// Quantum Ram: play this Damage 1 as a Damage 3 (D7.10).
    pub ram: bool,
}

/// Ship Part abilities used during a contract (D7.10).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Ability {
    ShadeBattery { cards: Vec<Shown> },
    PatchWall { cards: Vec<Shown> },
    TwinPress { cards: Vec<Shown>, kind: Kind, how: How },
    Overcharge { card: Shown },
    SlugDriver { card: Shown },
    TwinTurrets { cards: Vec<Shown> },
    RelayStack { cards: Vec<Shown> },
    HiveRack { card: Shown },
    GraftHull { card: Shown },
    MirrorBay { card: CardRef, how: How },
    Chaser { cards: Vec<Shown> },
}

impl Ability {
    pub fn ship_part(&self) -> Mod {
        match self {
            Ability::ShadeBattery { .. } => Mod::ShadeBattery,
            Ability::PatchWall { .. } => Mod::PatchWall,
            Ability::TwinPress { .. } => Mod::TwinPress,
            Ability::Overcharge { .. } => Mod::OverchargeCell,
            Ability::SlugDriver { .. } => Mod::SlugDriver,
            Ability::TwinTurrets { .. } => Mod::TwinTurrets,
            Ability::RelayStack { .. } => Mod::RelayStack,
            Ability::HiveRack { .. } => Mod::HiveRack,
            Ability::GraftHull { .. } => Mod::GraftHull,
            Ability::MirrorBay { .. } => Mod::MirrorBay,
            Ability::Chaser { .. } => Mod::Chaser,
        }
    }

    /// Hand cards this ability shows.
    pub fn shown(&self) -> Vec<Shown> {
        match self {
            Ability::ShadeBattery { cards }
            | Ability::PatchWall { cards }
            | Ability::TwinPress { cards, .. }
            | Ability::TwinTurrets { cards }
            | Ability::RelayStack { cards }
            | Ability::Chaser { cards } => cards.clone(),
            Ability::Overcharge { card }
            | Ability::SlugDriver { card }
            | Ability::HiveRack { card }
            | Ability::GraftHull { card } => vec![*card],
            Ability::MirrorBay { how, .. } => how_shown(how),
        }
    }
}

pub(crate) fn how_shown(how: &How) -> Vec<Shown> {
    let mut v: Vec<Shown> = how.cards.clone();
    v.extend(how.trash);
    v
}

/// One player's part of a contract's terms (D5.1).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Share {
    pub seat: Seat,
    pub prestige: u8,
    pub credits: u8,
    pub bonus: u8,
    pub dice: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Proposal {
    pub id: u16,
    pub from: Seat,
    pub shares: Vec<Share>,
    /// Seats named that have accepted (the author has).
    pub accepted: SeatSet,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", rename_all_fields = "camelCase", tag = "type")]
pub enum Action {
    /// D2.4, D4.4.1: put this objective under the deck.
    KeepObjectives {
        drop: CardRef,
    },
    /// D4.1 (paid, Planning) or D4.4.4 (free, Stay at Base).
    SwapContract {
        slot: u8,
    },
    StayAtBase,
    /// D4.3: take a contract alone.
    Solo {
        slot: u8,
    },
    /// D4.3: open negotiation on a contract.
    Negotiate {
        slot: u8,
    },
    Propose {
        shares: Vec<Share>,
    },
    Accept {
        id: u16,
    },
    Decline {
        id: u16,
    },
    /// D5.4: the Mission Leader launches an accepted proposal, ordering the participants (D14.3).
    Launch {
        id: u16,
        order: Vec<Seat>,
    },
    /// D5.6: the negotiated contract, taken alone.
    GoSolo,
    /// D5.6: give the negotiation up.
    GiveUp,
    /// D6.3, D7.10.1, D7.10.7: before the roll: roll one die fewer (Shroud Field), and the
    /// ship parts whose "no X in hand" start draw this player claims.
    Ready {
        fewer: bool,
        claims: Vec<Mod>,
    },
    Play {
        card: Shown,
        how: How,
    },
    Use {
        ability: Ability,
    },
    /// D12.2: hire a hired hand.
    Hire {
        card: CardRef,
        how: How,
    },
    /// D6.5, D14.3.
    Pass {
        to: Option<Seat>,
    },
    /// Tamsin Rook, Lio Brand, Cobb Varga: the card to play (none: Cobb drew no Damage card).
    Pick {
        card: Option<Shown>,
        how: How,
    },
    /// Pell Ostrin: the card to trash, if any.
    Trash {
        card: Option<Shown>,
    },
    /// D8.2: which deck a bonus card comes from.
    BonusDeck {
        crew: bool,
    },
    /// D8.2: keep the bonus card drawn, or put it under its deck.
    BonusKeep {
        keep: bool,
    },
    /// D9.3: the installed ship part to remove for a fifth.
    Remove {
        ship_part: u8,
    },
    BuyShipPart {
        slot: u8,
    },
    BuyCrew {
        card: CardRef,
    },
    /// D9.5.
    SwapShipPart {
        slot: u8,
    },
    SwapCrew {
        card: CardRef,
    },
    /// D13.3: a solo mission leader puts an ally ship part under the deck.
    Clear {
        slot: u8,
    },
    /// Ends Stay at Base's replacement or Buying.
    Done,
    /// D10: objectives to claim (possibly none).
    Claim {
        cards: Vec<Shown>,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Die {
    pub face: u8,
    pub negated: bool,
}

/// One participant's part of a running contract.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Work {
    pub seat: Seat,
    pub actions: u8,
    /// Dice given by the terms (D5.1); `dice` are those rolled (D6.2).
    pub assigned: u8,
    pub dice: Vec<Die>,
    pub ready: bool,
    pub fewer: bool,
    pub claims: Vec<Mod>,
    pub passed: bool,
    /// Hazard blocked (D7.3, D7.9.1).
    pub blocks: u8,
    /// Cards played, by what they count as (D7.6.1), for objectives and "first" effects.
    pub reactors: u8,
    pub thrusters: u8,
    pub shields: u8,
    pub crew: u8,
    pub damage_cards: u8,
    /// Real Damage cards (D1–D3) played, and their printed damage, for Admiral Vos.
    pub real_damage: u8,
    pub printed: u8,
    /// Damage from cards played as Damage and from abilities (no Vos bonus).
    pub fixed: u8,
    /// "First" effects (D7.7.3): a Reactor, a Shield, a Damage card (cards played as one
    /// included), a real Damage card (Jump Cell) seen yet.
    pub seen_reactor: bool,
    pub seen_shield: bool,
    pub seen_damage: bool,
    pub seen_real: bool,
    /// Talon Mount's free Damage 1 used.
    pub talon: bool,
    pub once: Vec<Mod>,
}

impl Work {
    pub fn hazard(&self) -> u8 {
        let p: u8 = self.dice.iter().filter(|d| !d.negated).map(|d| d.face).sum();
        p.saturating_sub(self.blocks)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Stage {
    Ready,
    Play,
}

/// A step only the named seat can take before the contract goes on.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Prompt {
    /// Tamsin Rook: play one of `Peek(seat)`.
    Peek { seat: Seat },
    /// Lio Brand: play a card of your draw pile.
    Search { seat: Seat },
    /// Cobb Varga: play one of these as Damage 5 if it is a Damage card.
    Cobb { seat: Seat, cards: Vec<CardRef> },
    /// Pell Ostrin: trash a hand card if you like.
    Pell { seat: Seat },
}

impl Prompt {
    pub fn seat(&self) -> Seat {
        match self {
            Prompt::Peek { seat }
            | Prompt::Search { seat }
            | Prompt::Cobb { seat, .. }
            | Prompt::Pell { seat } => *seat,
        }
    }
}

/// A launched contract (D6).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Run {
    pub contract: u8,
    pub slot: u8,
    pub shares: Vec<Share>,
    pub stage: Stage,
    pub floor: Seat,
    /// Participants in the Mission Leader's order (D14.3), one [`Work`] each.
    pub work: Vec<Work>,
    /// Played toward each requirement, Damage aside ([`REQS`](cards::REQS) order).
    pub count: [u8; 5],
    pub reduce: [u8; 5],
    /// Admiral Vos plays (D7.9.2).
    pub vos: u8,
    /// Hired hands: damage and their cost owed from the Mission Leader's share (D12.2).
    pub merc_damage: u8,
    pub owe_prestige: u8,
    pub owe_credits: u8,
    pub hired: u8,
    pub prompts: Vec<Prompt>,
}

impl Run {
    pub fn work(&self, seat: Seat) -> Option<&Work> {
        self.work.iter().find(|w| w.seat == seat)
    }

    pub(crate) fn work_mut(&mut self, seat: Seat) -> Option<&mut Work> {
        self.work.iter_mut().find(|w| w.seat == seat)
    }

    pub fn seats(&self) -> impl Iterator<Item = Seat> + '_ {
        self.work.iter().map(|w| w.seat)
    }

    pub fn share(&self, seat: Seat) -> Option<&Share> {
        self.shares.iter().find(|s| s.seat == seat)
    }

    /// All Damage dealt so far (D7.9.2: Vos counts every real Damage card).
    pub fn damage(&self) -> u16 {
        let real: u16 = self.work.iter().map(|w| u16::from(w.real_damage)).sum();
        let base: u16 =
            self.work.iter().map(|w| u16::from(w.printed) + u16::from(w.fixed)).sum::<u16>();
        base + real * u16::from(self.vos) + u16::from(self.merc_damage)
    }

    /// Damage one participant dealt (D10.6.1).
    pub fn damage_by(&self, seat: Seat) -> u16 {
        self.work(seat).map_or(0, |w| {
            u16::from(w.printed)
                + u16::from(w.fixed)
                + u16::from(w.real_damage) * u16::from(self.vos)
        })
    }
}

/// A bonus card being drawn (D8.2).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bonus {
    pub seat: Seat,
    /// Bonus cards still to draw for this seat.
    pub left: u8,
    /// The drawn ship part or crew card waiting on keep or discard.
    pub ship_part: Option<u8>,
    pub crew: Option<CardRef>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "phase")]
pub enum Phase {
    Setup,
    /// D2.4: each player keeps 2 of 3.
    Keep {
        left: SeatSet,
    },
    Planning {
        negotiated: u8,
        swapped: bool,
    },
    Negotiate {
        slot: u8,
        negotiated: u8,
        swapped: bool,
        proposals: Vec<Proposal>,
        next: u16,
        authored: Vec<u8>,
    },
    /// D4.4: keeping an objective (`keep`), then the free contract replacement.
    StayAtBase {
        keep: bool,
        replaced: bool,
    },
    Execute {
        run: Box<Run>,
    },
    /// D8.2: rewards being taken, in order; then clean-up.
    Rewards {
        run: Box<Run>,
        success: bool,
        bonus: Vec<Bonus>,
    },
    /// D9.3: a fifth ship part came in; `then` resumes where it came from.
    Refit {
        seat: Seat,
        back: Box<Phase>,
    },
    Buying {
        swapped: bool,
    },
    /// D10: seats that may claim.
    Objectives {
        left: SeatSet,
    },
    Over,
}

/// What the table is waiting on (D6–D9 steps that need cards dealt, shown or drawn at random).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Pending {
    Setup,
    /// Cards dealt; nothing to continue.
    Dealt,
    /// Faces to record once shown (public reveals).
    Learn {
        cards: Vec<CardRef>,
    },
    /// Ties for first Mission Leader rolling again (D2.5).
    FirstRoll {
        tied: Vec<Seat>,
    },
    /// D2.3: refilling the Dispatch at setup; `tied` still roll for first Mission Leader.
    SetupContracts {
        tied: Vec<Seat>,
    },
    /// Jax Tallow: the top of a draw pile, shown as it is trashed.
    Trashed {
        seat: Seat,
        card: CardRef,
    },
    /// Row slots to fill from the contract deck.
    Contracts {
        slots: Vec<u8>,
    },
    /// Armory slots to fill from the ship part deck.
    ShipParts {
        slots: Vec<u8>,
    },
    /// A bonus ship part drawn (D8.2).
    BonusShipPart,
    /// A bonus crew card shown (D8.2).
    BonusCrew {
        card: CardRef,
    },
    Roll,
    Reroll {
        seat: Seat,
        dice: Vec<u8>,
    },
    /// Tamsin Rook's three shown.
    Peeked {
        seat: Seat,
    },
    /// D8.4: participants' hands shown before they are discarded.
    CleanUp,
    /// D3.2.1: the Mission Leader's hand shown before it is discarded.
    EndTurn,
    /// D14.4: every hand card still claimed about, shown at the end.
    Audit,
}

/// A contract deck or ship part deck (D2.2, D2.3): plain data. Draws are random from `pool`; cards put
/// under it wait in `bottom`, in order, below every unknown card.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pool {
    pub pool: Vec<u8>,
    pub bottom: Vec<u8>,
}

impl Pool {
    pub fn len(&self) -> usize {
        self.pool.len() + self.bottom.len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn draw(&mut self, v: u32) -> Option<u8> {
        if !self.pool.is_empty() {
            let i = v as usize % self.pool.len();
            return Some(self.pool.remove(i));
        }
        if self.bottom.is_empty() { None } else { Some(self.bottom.remove(0)) }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub prestige: u8,
    pub credits: u16,
    /// Installed ship parts (D9.3), at most 4.
    pub ship_parts: Vec<u8>,
    /// Cards in this player's deck by kind (public: every gain and trash is shown).
    pub kinds: [u8; 7],
    /// Crew cards this player owns.
    pub crew: Vec<u8>,
    /// Objectives claimed.
    pub claimed: Vec<u8>,
}

impl Player {
    pub fn has(&self, m: Mod) -> bool {
        self.ship_parts.iter().any(|&i| cards::ship_part_def(i).ability == m)
    }

    pub fn count(&self, m: Mod) -> u8 {
        self.ship_parts.iter().filter(|&&i| cards::ship_part_def(i).ability == m).count() as u8
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", rename_all_fields = "camelCase", tag = "type")]
pub enum Event {
    FirstMissionLeader { seat: Seat, dice: Vec<Vec<u8>> },
    Turn { seat: Seat, turn: u16 },
    SwappedContract { seat: Seat, contract: u8, paid: bool },
    StayedAtBase { seat: Seat },
    Negotiating { seat: Seat, contract: u8 },
    Proposed { seat: Seat, id: u16 },
    Accepted { seat: Seat, id: u16 },
    Declined { seat: Seat, id: u16 },
    GaveUp { seat: Seat, contract: u8 },
    Launched { contract: u8, shares: Vec<Share> },
    Rolled { seat: Seat, dice: Vec<u8> },
    Played { seat: Seat, face: u16, kind: Option<Kind> },
    Used { seat: Seat, ship_part: Mod },
    Hired { seat: Seat, face: u16 },
    Drew { seat: Seat, count: u8 },
    Trashed { seat: Seat, face: u16 },
    Floor { seat: Seat },
    Done { contract: u8, success: bool },
    Paid { seat: Seat, prestige: u8, credits: u8 },
    Hazard { seat: Seat, lost: u8 },
    Installed { seat: Seat, ship_part: u8 },
    Removed { seat: Seat, ship_part: u8 },
    Bought { seat: Seat, ship_part: Option<u8>, crew: Option<u8> },
    Claimed { seat: Seat, objective: u8 },
    Forfeit { seat: Seat },
}

/// How the game ended: 10 Prestige (D11), the solo score (D13.5), or a broken claim (D14.4).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    pub standings: Standings,
    pub winners: Vec<Seat>,
    pub score: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Driftwake {
    pub cfg: Config,
    pub seats: u8,
    pub zones: Zones<Zone>,
    /// Faces of slots everyone has seen (public).
    pub faces: BTreeMap<u16, u16>,
    pub players: Vec<Player>,
    pub contracts: Pool,
    pub contract_discard: Vec<u8>,
    /// D2.3: the Dispatch, 8 slots.
    pub board: Vec<Option<u8>>,
    pub ship_parts: Pool,
    /// D2.2: 6 face-up ship parts.
    pub armory: Vec<Option<u8>>,
    pub mission_leader: Seat,
    /// Turns taken, from 1.
    pub turn: u16,
    pub phase: Phase,
    pub pending: Option<Pending>,
    /// D12.2: hired hands used this round, and turns since the row was dealt.
    pub merc_round: u8,
    pub merc_turns: u8,
    pub feats: Vec<Feats>,
    pub claims: Vec<Claim>,
    pub revoked: Option<Seat>,
    pub events: Vec<Event>,
    pub logged: u32,
    pub seq: u32,
    pub outcome: Option<Outcome>,
    /// For the results only (D14.12).
    #[serde(skip)]
    pub(crate) tally: tally::Tally,
}

pub type Faces<'a> = &'a dyn Fn(CardRef) -> Option<CardId>;

pub(crate) fn err(code: &str, msg: &str) -> RuleError {
    rule_error(code, msg)
}

impl Driftwake {
    /// How the game is going, for the results (D14.12).
    pub fn tally(&self) -> &tally::Tally {
        &self.tally
    }

    pub fn mode(&self) -> Mode {
        mode(self.seats)
    }

    pub fn hand(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Hand(seat))
    }

    pub fn face(&self, card: CardRef) -> Option<u16> {
        self.faces.get(&card.0).copied()
    }

    pub fn kind_of(&self, card: CardRef) -> Option<Kind> {
        self.face(card).and_then(Kind::from_face)
    }

    pub fn run(&self) -> Option<&Run> {
        match &self.phase {
            Phase::Execute { run } | Phase::Rewards { run, .. } => Some(run),
            _ => None,
        }
    }

    pub(crate) fn event(&mut self, e: Event) {
        self.logged += 1;
        self.events.push(e);
        if self.events.len() > 80 {
            self.events.remove(0);
        }
    }

    /// Records a card's face once it is public, and checks what was claimed about it.
    pub(crate) fn learn(&mut self, card: CardRef, face: u16) {
        self.faces.insert(card.0, face);
        for c in &mut self.claims {
            if !c.show(card, face) {
                self.revoked.get_or_insert(c.seat);
            }
        }
        self.claims.retain(|c| !c.settled());
    }

    pub(crate) fn forget(&mut self, cards: &[CardRef]) {
        for c in cards {
            self.faces.remove(&c.0);
        }
    }

    /// Keeps a claim about hidden cards (D14.4), testing it against any already public.
    pub(crate) fn claim(&mut self, mut claim: Claim) {
        for c in claim.cards.clone() {
            if let Some(face) = self.face(c)
                && !claim.show(c, face)
            {
                self.revoked.get_or_insert(claim.seat);
            }
        }
        if !claim.settled() {
            self.claims.push(claim);
        }
    }

    /// Who must act now.
    pub fn deciding(&self) -> SeatSet {
        if self.pending.is_some() {
            return SeatSet::EMPTY;
        }
        match &self.phase {
            Phase::Setup | Phase::Over => SeatSet::EMPTY,
            Phase::Keep { left } | Phase::Objectives { left } => *left,
            Phase::Negotiate { .. } => SeatSet::all(self.seats),
            Phase::Execute { run } => {
                if let Some(p) = run.prompts.first() {
                    return SeatSet::one(p.seat());
                }
                match run.stage {
                    Stage::Ready => run.work.iter().filter(|w| !w.ready).map(|w| w.seat).collect(),
                    Stage::Play => SeatSet::one(run.floor),
                }
            }
            Phase::Rewards { bonus, .. } => {
                bonus.first().map_or(SeatSet::EMPTY, |b| SeatSet::one(b.seat))
            }
            Phase::Refit { seat, .. } => SeatSet::one(*seat),
            _ => SeatSet::one(self.mission_leader),
        }
    }

    /// Seats holding the table up (D5.4: the Mission Leader, and those named in a proposal the
    /// Mission Leader made who haven't answered).
    pub fn holding(&self) -> SeatSet {
        match &self.phase {
            Phase::Negotiate { proposals, .. } => {
                let mut s = SeatSet::one(self.mission_leader);
                for p in proposals.iter().filter(|p| p.from == self.mission_leader) {
                    for sh in &p.shares {
                        if !p.accepted.contains(sh.seat) {
                            s.insert(sh.seat);
                        }
                    }
                }
                s
            }
            _ => self.deciding(),
        }
    }

    /// `apply`, with faces read through `faces` (public knowledge in play; a seat's own
    /// knowledge when trying an action out).
    pub fn act(
        &mut self,
        seat: Seat,
        action: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.pending.is_some() {
            return Err(err("busy", "the table is still working"));
        }
        if self.phase == Phase::Over {
            return Err(RuleError::wrong_phase());
        }
        if !self.deciding().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        self.seq += 1;
        flow::act(self, seat, action, faces, ctx)?;
        self.settle(ctx);
        Ok(())
    }

    /// After an action or a resolution: run the table on, then end the game if it is over.
    pub(crate) fn settle(&mut self, ctx: &mut Ctx) {
        if self.revoked.is_some() && self.phase != Phase::Over {
            self.phase = Phase::Over;
            self.pending = None;
            let _ = ctx.take();
        }
        if self.pending.is_none() && self.phase != Phase::Over {
            flow::advance(self, ctx);
        }
        if self.revoked.is_some() && self.phase != Phase::Over {
            self.phase = Phase::Over;
            self.pending = None;
            let _ = ctx.take();
        }
        flow::close(self, ctx);
    }

    /// D11.2: installed ship parts and owned crew at cost, plus Credits.
    pub fn net_worth(&self, seat: Seat) -> i64 {
        let p = &self.players[seat as usize];
        let m: i64 = p.ship_parts.iter().map(|&i| i64::from(cards::ship_part_def(i).cost)).sum();
        let c: i64 = p.crew.iter().map(|&i| i64::from(cards::crew_def(i).cost)).sum();
        m + c + i64::from(p.credits)
    }

    /// D13.5.
    pub fn solo_score(&self) -> i64 {
        10 * i64::from(self.players[0].prestige) + self.net_worth(0)
    }
}

impl Game for Driftwake {
    const ID: &'static str = "driftwake";
    const SEATS: (u8, u8) = (1, 5);
    const HAS_BOT: bool = true;
    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Outcome;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        cards::deck()
    }

    fn random_draws(_: &Config, _: u8) -> usize {
        rules::RANDOM_DRAWS
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        flow::setup(cfg, seats, ctx)
    }

    fn active_seats(&self) -> SeatSet {
        self.deciding()
    }

    fn waiting(&self) -> SeatSet {
        self.holding()
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.deciding().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        let shown = flow::shown(action);
        // Try the action as if every card shows what its owner says: anything that fails now
        // fails before a card is shown.
        let faces = |c: CardRef| {
            pk.get(c).or_else(|| shown.iter().find(|s| s.card == c).map(|s| CardId(s.face)))
        };
        let mut trial = self.clone();
        trial.act(seat, action, &faces, &mut Ctx::new())?;
        Ok(shown.iter().map(|s| s.card).filter(|&c| pk.get(c).is_none()).collect())
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let faces = |c: CardRef| pk.get(c);
        self.act(seat, action, &faces, ctx)
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        flow::resolve(self, results, pk, ctx)
    }

    fn public_view(&self, _: &PublicKnowledge) -> PublicView {
        view::public(self)
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        view::private(self, sk)
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        bot::legal(self, sk)
    }

    fn outcome(&self) -> Option<&Outcome> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        objectives::achievements(self, seat)
    }
}
