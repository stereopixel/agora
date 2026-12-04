//! Briarwood (see `RULES.md`): an asymmetric woodland war for 2–4 players.
//!
//! Hands are hidden card slots. A card played from a hand names its face (`face`), and `apply`
//! checks the face the table shows matches. The engine branches only on public knowledge: faces
//! everyone has seen, counts, and the board.
//!
//! The game runs as a small machine. A turn walks through [`Stage`]s; a battle ([`Battle`]) sits
//! on top of the turn; reactions that wait on one player ([`Prompt`]) sit on top of both. Work for
//! the table (draws, dice, shuffles) parks the machine in [`Pending`] until `resolve`.

pub mod alliance;
pub mod battle;
pub mod bot;
pub mod cards;
pub mod claims;
mod eyrie;
mod flow;
pub mod map;
mod marquise;
pub mod rules;
pub mod vagabond;
mod view;
pub mod woods;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error as err,
};
use cards::{Effect, Item};
use map::BoardId;
use serde::{Deserialize, Serialize};

pub use battle::Battle;
pub use claims::Claim;
pub use rules::*;
pub use vagabond::{Allies, Character, Place, Standing, Vagabond, WItem};
pub use view::{PrivateView, PublicView};
pub use woods::{Building, GladeState, Token};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// R5.4: which side of the board.
    pub board: BoardId,
    /// R5.3: draw five, keep three.
    pub advanced: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Faction {
    Marquise,
    Eyrie,
    Alliance,
    Vagabond,
}

pub const FACTIONS: [Faction; 4] =
    [Faction::Marquise, Faction::Eyrie, Faction::Alliance, Faction::Vagabond];

impl Faction {
    pub fn idx(self) -> usize {
        self as usize
    }
    /// R5.2.
    pub fn reach(self) -> u8 {
        match self {
            Faction::Marquise => 10,
            Faction::Eyrie => 7,
            Faction::Alliance => 3,
            Faction::Vagabond => 5,
        }
    }
}

/// The factions a table may pick.
pub const PLAYABLE: [Faction; 4] = FACTIONS;

/// R5.1.1: the factions a table of `seats` may pick from: two players get the recommended first
/// pairing.
pub fn pickable(seats: u8) -> &'static [Faction] {
    if seats == 2 { &PLAYABLE[..2] } else { &PLAYABLE }
}

/// The Eyrie's lords (R7.8).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Lord {
    Architect,
    Orator,
    Marshal,
    Tyrant,
}

pub const LORDS: [Lord; 4] = [Lord::Architect, Lord::Orator, Lord::Marshal, Lord::Tyrant];

/// The four Edict columns (R7.5.2).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Column {
    Recruit,
    Move,
    Battle,
    Build,
}

pub const COLUMNS: [Column; 4] = [Column::Recruit, Column::Move, Column::Battle, Column::Build];

impl Lord {
    /// R7.8: the columns its two Stewards start in.
    pub fn stewards(self) -> [Column; 2] {
        match self {
            Lord::Architect => [Column::Recruit, Column::Move],
            Lord::Orator => [Column::Recruit, Column::Battle],
            Lord::Marshal => [Column::Move, Column::Battle],
            Lord::Tyrant => [Column::Move, Column::Build],
        }
    }
}

/// The Marquise's three buildings (R6.3.6).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Works {
    Mill,
    Workshop,
    Lodge,
}

pub const WORKS: [Works; 3] = [Works::Mill, Works::Workshop, Works::Lodge];

impl Works {
    pub fn building(self) -> Building {
        match self {
            Works::Mill => Building::Mill,
            Works::Workshop => Building::Workshop,
            Works::Lodge => Building::Lodge,
        }
    }
}

/// Where a card slot is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck,
    Discard,
    Hand(Seat),
    /// Play area (R2.1.4): crafted persistent cards and an activated dominance card.
    Area(Seat),
    /// Dominance cards beside the board (R3.3.3).
    Available,
    /// The Eyrie's Edict, by column.
    Edict(Column),
    Supporters,
    Quests,
    QuestsOpen,
    QuestsDone,
    Ruin(u8),
    /// Ruin items before the Vagabond's setup places them (or forever, without him).
    RuinItems,
}

/// One move (R4.2).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Move {
    pub from: u8,
    pub to: u8,
    pub count: u8,
}

/// A hand card played, with the face its player says it is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Played {
    pub card: CardRef,
    pub face: u16,
}

/// A card on the Edict: one of the two Stewards (`card` none) or a card from hand.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EdictSlot {
    pub column: Column,
    pub card: Option<CardRef>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EdictAdd {
    pub card: CardRef,
    pub face: u16,
    pub column: Column,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    // Setup.
    /// R5.1.1.
    Pick {
        faction: Faction,
    },
    /// R6.3.2.
    PlaceDam {
        glade: u8,
    },
    /// R6.3.4.
    PlaceWorks {
        works: Works,
        glade: u8,
    },
    /// R7.3.2.
    PlaceEyrie {
        glade: u8,
    },
    /// R7.3.3, R7.7.3: choose a lord.
    Lord {
        lord: Lord,
    },
    /// R5.3.2: the two cards that go back on the deck.
    KeepThree {
        back: Vec<CardRef>,
    },

    // Anyone, on their turn.
    /// End the current step or phase.
    Next,
    /// R4.1: `glades` names the glade of the crafting piece for each cost icon, in order.
    Craft {
        card: CardRef,
        face: u16,
        glades: Vec<u8>,
    },
    /// R3.3.1.
    Activate {
        card: CardRef,
        face: u16,
    },
    /// R3.3.4: take an available dominance card, paying a card of its suit.
    TakeDominance {
        card: CardRef,
        pay: Played,
    },
    /// Grand Claim (R10).
    GrandClaim {
        card: CardRef,
    },
    /// Highway Robbery: take a random card from `target`.
    Rob {
        card: CardRef,
        target: Seat,
    },
    /// Rabbit Exchange: draw, then `target` draws.
    Exchange {
        card: CardRef,
        target: Seat,
    },
    /// Tithe Reeve: remove one of your warriors in `glade` to draw.
    Tithe {
        card: CardRef,
        glade: u8,
    },
    /// Eavesdroppers: look at `target`'s hand.
    Eavesdrop {
        card: CardRef,
        target: Seat,
    },
    /// War Burrow: a battle at the start of Day.
    WarBurrow {
        card: CardRef,
        glade: u8,
        defender: Seat,
    },
    /// Bootmaker: a move at the start of Dusk.
    Bootmaker {
        card: CardRef,
        step: Move,
    },
    /// Bootmaker, for the pawn.
    Bootwalk {
        card: CardRef,
        to: u8,
        allies: Option<Allies>,
    },
    /// Discard down to five (R6.6 etc.).
    Discard {
        cards: Vec<Played>,
    },

    // Battle and other reactions.
    /// R4.3.1: as defender, or as attacker to foil one.
    Ambush {
        card: Played,
    },
    /// Pass on a reaction (no ambush, no mending, no effects).
    Decline,
    /// R4.3.4: persistent cards used after the roll (Bark Armour, No Quarter, Tunnellers).
    Effects {
        cards: Vec<CardRef>,
    },
    /// R4.3.6: which buildings and tokens go, when there is a choice.
    Losses {
        buildings: Vec<Building>,
        tokens: Vec<Token>,
    },
    /// R6.2.3.
    Mend {
        card: Played,
    },

    // Alliance (R8).
    /// R8.4.1: two supporters of the glade's suit.
    Uprising {
        glade: u8,
        supporters: Vec<Played>,
    },
    /// R8.4.2.
    Stir {
        glade: u8,
        supporters: Vec<Played>,
    },
    /// R8.5.2: `face` only when the card won't fit and is discarded face up (R8.2.3.I).
    Rally {
        card: CardRef,
        face: Option<u16>,
    },
    /// R8.5.3.
    Drill {
        card: Played,
    },
    /// R8.6.1.I (R8.6.1.II is `Battle`).
    RaidMove {
        step: Move,
    },
    RaidRecruit {
        glade: u8,
    },
    Organise {
        glade: u8,
    },
    /// R8.2.6: a matching card for the supporters, face down on its giver's word; `face` only
    /// when it won't fit.
    Outcry {
        card: CardRef,
        face: Option<u16>,
    },
    /// R8.2.6: "no matching card": the hand is shown to the Alliance, which draws a supporter.
    NoMatch,
    /// R8.2.4: every supporter matching the lost den's glade.
    Purge {
        cards: Vec<Played>,
    },
    /// R8.2.4: down to five supporters.
    Trim {
        cards: Vec<Played>,
    },

    // The Vagabond (R9). `Battle`, `Craft` and the shared actions are his too.
    /// R9.3.1.
    Character {
        character: Character,
    },
    /// R9.3.2.
    PlaceVagabond {
        forest: u8,
    },
    /// R9.4.1: the exhausted items turned up, when there is a choice. Items are named by their
    /// place in the Vagabond's list.
    Refresh {
        items: Vec<u8>,
    },
    /// R9.4.2.
    Slink {
        to: Place,
        allies: Option<Allies>,
    },
    /// R9.5.1.
    Travel {
        to: u8,
        allies: Option<Allies>,
    },
    /// R9.2.9.II.c: at the start of his attack, whose warriors fight as his own.
    Allies {
        faction: Option<Faction>,
    },
    /// R9.5.3.
    Explore,
    /// R9.5.4: exhaust `item`, give `card` face down on his word, maybe take a crafted item.
    Aid {
        target: Seat,
        item: u8,
        card: CardRef,
        take: Option<cards::Item>,
    },
    /// R9.5.5: score, or draw two.
    Quest {
        card: CardRef,
        draw: bool,
    },
    /// R9.5.6: a warrior, or with none there the building or token named.
    Strike {
        target: Seat,
        building: Option<Building>,
        token: Option<Token>,
    },
    /// R9.5.7.
    Repair {
        item: u8,
    },
    /// R9.8.1.
    Lift {
        target: Seat,
    },
    /// R9.8.2.
    OddJobs {
        card: CardRef,
    },
    /// R9.8.3.
    LieLow {
        items: Vec<u8>,
    },
    /// R9.2.8.
    Coalition {
        card: CardRef,
        face: u16,
        partner: Seat,
    },
    /// R9.2.7: the items hit, and the allied warriors taking hits instead.
    Damage {
        items: Vec<u8>,
        allies: u8,
    },
    /// R9.6.4: items given up for good.
    Capacity {
        items: Vec<u8>,
    },

    // Marquise (R6.5), and `Battle` for the Alliance's night raids.
    Battle {
        glade: u8,
        defender: Seat,
    },
    March {
        moves: Vec<Move>,
    },
    /// R6.4: with less timber in the supply than mills, the mill glade of each one placed.
    Timber {
        glades: Vec<u8>,
    },
    /// One warrior per lodge; when short, the lodges' glades to recruit at.
    Recruit {
        glades: Vec<u8>,
    },
    /// `timber` names the glade of each timber paid.
    Build {
        works: Works,
        glade: u8,
        timber: Vec<u8>,
    },
    Overtime {
        card: Played,
        glade: u8,
    },
    /// Spend a Bird card for an extra action.
    Hawk {
        card: Played,
    },

    // Eyrie (R7.4, R7.5).
    Edict {
        cards: Vec<EdictAdd>,
    },
    NewEyrie {
        glade: u8,
    },
    EdictRecruit {
        slot: EdictSlot,
        glade: u8,
    },
    EdictMove {
        slot: EdictSlot,
        step: Move,
    },
    EdictBattle {
        slot: EdictSlot,
        glade: u8,
        defender: Seat,
    },
    EdictBuild {
        slot: EdictSlot,
        glade: u8,
    },
    /// R7.7: an Edict card that can't be carried out.
    Disgrace {
        slot: EdictSlot,
    },
}

/// Turn phases (R1.4).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TurnPhase {
    Dawn,
    Day,
    Dusk,
}

/// Where a turn is. `Start` stages are the "at start of" windows (R1.4).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Stage {
    DawnStart,
    /// Faction steps of Dawn, by index.
    Dawn {
        step: u8,
    },
    /// After the faction's Dawn: optional Dawn effects.
    DawnFree,
    DayStart,
    Day,
    DuskStart,
    Dusk {
        step: u8,
    },
}

impl Stage {
    pub fn phase(self) -> TurnPhase {
        match self {
            Stage::DawnStart | Stage::Dawn { .. } | Stage::DawnFree => TurnPhase::Dawn,
            Stage::DayStart | Stage::Day => TurnPhase::Day,
            Stage::DuskStart | Stage::Dusk { .. } => TurnPhase::Dusk,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Turn {
    pub seat: Seat,
    pub stage: Stage,
    /// Persistent effects used this turn (the "once in" ones).
    pub used: Vec<Effect>,
    /// Crafting pieces activated this turn, per glade (R4.1.1).
    pub activated: Vec<u8>,
    /// Marquise: actions left; Eyrie: unused here.
    pub actions: u8,
    /// Marquise: still in the crafting window at the start of Day; Eyrie: before the Edict.
    pub crafting: bool,
    /// Marquise: recruited this turn (R6.5.3).
    pub recruited: bool,
    /// Eyrie: the Edict column being resolved and its cards still to do.
    pub column: u8,
    pub todo: Vec<EdictSlot>,
}

/// Setup steps (R5.1).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Setup {
    /// Seats still to pick, the next one first.
    Pick { left: Vec<Seat> },
    /// A faction setting up (R5.1.7).
    Faction { faction: Faction },
    /// R5.3.2: seats still to put two cards back.
    Keep { left: Vec<Seat> },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Phase {
    Setup { step: Setup },
    Playing,
    Over,
}

/// A reaction that waits on one seat.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Prompt {
    /// R4.3.1: the defender may ambush.
    Ambush { seat: Seat },
    /// R4.3.1.I: the attacker may foil it.
    Foil { seat: Seat },
    /// R4.3.4: after-roll effects.
    Effects { seat: Seat },
    /// R4.3.6: choose which of `count` buildings and tokens to lose in `glade`.
    Losses { seat: Seat, glade: u8, count: u8 },
    /// R6.2.3: `count` Marquise warriors were removed from `glade`.
    Mend { seat: Seat, glade: u8, count: u8 },
    /// R7.7.3: choose a new lord.
    Lord { seat: Seat },
    /// R7.4.3: choose where the new eyrie goes (several glades tie).
    Eyrie { seat: Seat },
    /// Hand limit (R6.6, R7.6.2).
    Discard { seat: Seat },
    /// R8.2.6: `seat` owes the Alliance a card matching `glade`.
    Outcry { seat: Seat, glade: u8 },
    /// R8.2.4: the Alliance discards its supporters matching the den lost in `glade`.
    Purge { seat: Seat, glade: u8 },
    /// R8.2.4: with no den left, the Alliance discards down to five supporters.
    Trim { seat: Seat },
    /// R9.2.9.II.c: the Vagabond, attacking beside allies, says whether they fight with him.
    Allies { seat: Seat },
    /// R9.2.7: the Vagabond damages items for `count` hits.
    Damage { seat: Seat, count: u8 },
    /// R9.6.4: the Vagabond removes `count` items over its limit.
    Capacity { seat: Seat, count: u8 },
}

impl Prompt {
    pub fn seat(&self) -> Seat {
        match self {
            Prompt::Ambush { seat }
            | Prompt::Foil { seat }
            | Prompt::Effects { seat }
            | Prompt::Losses { seat, .. }
            | Prompt::Mend { seat, .. }
            | Prompt::Lord { seat }
            | Prompt::Eyrie { seat }
            | Prompt::Discard { seat }
            | Prompt::Outcry { seat, .. }
            | Prompt::Purge { seat, .. }
            | Prompt::Trim { seat }
            | Prompt::Allies { seat }
            | Prompt::Damage { seat, .. }
            | Prompt::Capacity { seat, .. } => *seat,
        }
    }
}

/// Work the table is doing for the engine (resolved in `resolve`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Pending {
    /// Turn order and the frost suits (R5.1.1, R5.3.1), and the deck shuffle.
    Setup,
    /// Cards dealt; nothing to read back.
    Dealt,
    /// The battle dice (R4.3.3).
    Dice,
    /// A robbery: `thief` takes the first card of `victim`'s shuffled hand.
    Rob { thief: Seat, victim: Seat },
    /// A supporter drawn that didn't fit, shown to everyone as it is discarded (R8.2.3.I).
    Spill { card: CardRef },
    /// Quests turned face up (R9.3.3, R9.5.5).
    Quests,
    /// A ruin's item being revealed (R9.5.3).
    Explore { seat: Seat, glade: u8, card: CardRef },
    /// The game is won; every claimed card is being shown (R12.1).
    Audit,
}

/// What happened lately, for the table's beats and log.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Event {
    Picked {
        seat: Seat,
        faction: Faction,
    },
    Moved {
        seat: Seat,
        from: u8,
        to: u8,
        count: u8,
    },
    Placed {
        seat: Seat,
        glade: u8,
        building: Option<Building>,
        token: Option<Token>,
        warriors: u8,
    },
    Battle {
        glade: u8,
        attacker: Seat,
        defender: Seat,
    },
    Ambushed {
        seat: Seat,
        foiled: bool,
    },
    Rolled {
        dice: [u8; 2],
        attacker: u8,
        defender: u8,
    },
    Removed {
        glade: u8,
        faction: Faction,
        warriors: u8,
        buildings: Vec<Building>,
        tokens: Vec<Token>,
    },
    Mended {
        glade: u8,
        count: u8,
    },
    Crafted {
        seat: Seat,
        face: u16,
    },
    Scored {
        seat: Seat,
        points: i32,
    },
    Drew {
        seat: Seat,
        count: u8,
    },
    Discarded {
        seat: Seat,
        faces: Vec<u16>,
    },
    Dominance {
        seat: Seat,
        face: u16,
    },
    Edict {
        seat: Seat,
        faces: Vec<u16>,
    },
    Disgraced {
        seat: Seat,
        lost: u8,
    },
    Lord {
        seat: Seat,
        lord: Lord,
    },
    Robbed {
        thief: Seat,
        victim: Seat,
    },
    Looked {
        seat: Seat,
        target: Seat,
    },
    Turn {
        seat: Seat,
    },
    /// A card went face down to the supporters.
    Supporter {
        seat: Seat,
    },
    Uprising {
        seat: Seat,
        glade: u8,
    },
    /// A warrior became a captain (R8.5.3).
    Captain {
        seat: Seat,
    },
    /// R8.2.6: `seat` said it had no card matching `glade`.
    NoMatch {
        seat: Seat,
        glade: u8,
    },
    /// The pawn moved (R9.4.2, R9.5.1).
    Wandered {
        seat: Seat,
        to: Place,
    },
    Explored {
        seat: Seat,
        glade: u8,
        item: cards::Item,
    },
    Quest {
        seat: Seat,
        face: u16,
    },
    Aided {
        seat: Seat,
        target: Seat,
    },
    /// A faction's regard for the Vagabond moved (R9.2.9).
    Regard {
        faction: Faction,
        standing: Standing,
    },
    /// Items damaged (R9.2.7).
    Damaged {
        count: u8,
    },
    /// R9.8.2: a card taken back from the discard pile.
    Took {
        seat: Seat,
        face: u16,
    },
    Coalition {
        seat: Seat,
        partner: Seat,
    },
    /// R12.1: a claim of `seat`'s turned out false.
    Forfeit {
        seat: Seat,
    },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub faction: Option<Faction>,
    pub score: i32,
    /// The face of an activated dominance card (R3.3.1).
    pub dominance: Option<u16>,
    /// Crafted Items box.
    pub crafted: Vec<Item>,
}

/// The Marquise's supplies and tracks.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Marquise {
    pub warriors: u8,
    pub timber: u8,
    /// Buildings of each kind on the board (mill, workshop, lodge): the track's uncovered spaces.
    pub built: [u8; 3],
    /// The dam's glade, while it stands.
    pub dam: Option<u8>,
    /// Setup: starting buildings still to place.
    pub to_place: Vec<Works>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Eyrie {
    pub warriors: u8,
    /// Eyries on the board.
    pub eyries: u8,
    pub lord: Option<Lord>,
    /// Lords turned face down (R7.7.3).
    pub spent: Vec<Lord>,
    /// The two Stewards' columns.
    pub stewards: Vec<Column>,
    /// Setup: its corner.
    pub start: Option<u8>,
}

/// The Alliance's supplies. Dens still in the box and the supporters are read from the board and
/// the zones.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Alliance {
    pub warriors: u8,
    /// Unrest still on the track.
    pub unrest: u8,
    pub captains: u8,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Briarwood {
    pub cfg: Config,
    pub seats: u8,
    pub phase: Phase,
    /// Seats in turn order (R5.1.1); `order[0]` is the first player.
    pub order: Vec<Seat>,
    pub glades: Vec<GladeState>,
    pub players: Vec<Player>,
    pub marquise: Option<Marquise>,
    pub eyrie: Option<Eyrie>,
    pub alliance: Option<Alliance>,
    pub vagabond: Option<Vagabond>,
    /// Claims about hidden cards still to be checked (R12.1).
    pub claims: Vec<Claim>,
    /// Who made a claim that turned out false: they forfeit (R12.1).
    pub revoked: Option<Seat>,
    /// The item supply (R5.1.5), by [`cards::ITEMS`] order.
    pub items: [u8; 8],
    pub turn: Option<Turn>,
    pub battle: Option<Battle>,
    pub prompts: Vec<Prompt>,
    pub pending: Option<Pending>,
    pub zones: Zones<Zone>,
    /// Faces of every public card slot the engine has read (discard pile, Edict, play areas).
    pub faces: std::collections::BTreeMap<u16, u16>,
    pub events: Vec<Event>,
    /// Events ever logged (the view's `events` are the latest of them).
    pub logged: u32,
    pub seq: u32,
    pub outcome: Option<Standings>,
    pub winner: Option<Seat>,
}

/// Reads a card's face: from public knowledge in play, from a seat's knowledge when a bot or the
/// UI tries an action out.
pub type Faces<'a> = &'a dyn Fn(CardRef) -> Option<CardId>;

impl Briarwood {
    pub fn faction_of(&self, seat: Seat) -> Option<Faction> {
        self.players.get(seat as usize).and_then(|p| p.faction)
    }

    pub fn seat_of(&self, f: Faction) -> Option<Seat> {
        (0..self.seats).find(|&s| self.faction_of(s) == Some(f))
    }

    pub fn hand(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Hand(seat))
    }

    pub fn area(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Area(seat))
    }

    /// The face of a public card the engine has recorded.
    pub fn face(&self, card: CardRef) -> Option<CardId> {
        self.faces.get(&card.0).map(|&f| CardId(f))
    }

    /// Persistent effects in `seat`'s play area.
    pub fn has_effect(&self, seat: Seat, e: Effect) -> Option<CardRef> {
        self.area(seat).iter().copied().find(|&c| {
            self.face(c)
                .and_then(cards::card)
                .is_some_and(|d| d.kind == cards::Kind::Persistent { effect: e })
        })
    }

    pub fn current(&self) -> Option<Seat> {
        self.turn.as_ref().map(|t| t.seat)
    }

    /// Every other player but a coalition partner (R4.3, R9.2.8).
    pub fn enemies(&self, seat: Seat) -> impl Iterator<Item = Seat> + '_ {
        (0..self.seats)
            .filter(move |&s| s != seat && self.faction_of(s).is_some() && !self.coalition(seat, s))
    }

    fn event(&mut self, e: Event) {
        self.logged += 1;
        self.events.push(e);
        if self.events.len() > 80 {
            self.events.remove(0);
        }
    }

    /// Score points (R3.2); a dominance player scores nothing (R3.3.1). Points lost never take a
    /// score below zero.
    pub fn score(&mut self, seat: Seat, points: i32) {
        let p = &mut self.players[seat as usize];
        if p.dominance.is_some() || points == 0 {
            return;
        }
        let before = p.score;
        p.score = (p.score + points).max(0);
        let d = p.score - before;
        if d != 0 {
            self.event(Event::Scored { seat, points: d });
        }
    }

    /// R3.1: 30 points wins at once; on a tie, the first in turn order from the current player.
    /// A broken claim ends the game before anything else (R12.1).
    fn check_win(&mut self) {
        if self.phase == Phase::Over {
            return;
        }
        if self.revoked.is_some() {
            self.finish(None);
            return;
        }
        let n = self.order.len();
        let start =
            self.current().and_then(|s| self.order.iter().position(|&o| o == s)).unwrap_or(0);
        let winner = (0..n).map(|i| self.order[(start + i) % n]).find(|&s| {
            self.players[s as usize].dominance.is_none() && self.players[s as usize].score >= 30
        });
        if let Some(w) = winner {
            self.finish(Some(w));
        }
    }

    /// Stops play. The standings follow in [`Briarwood::close`], once claimed cards are shown.
    fn finish(&mut self, winner: Option<Seat>) {
        self.winner = winner;
        self.phase = Phase::Over;
        self.prompts.clear();
        self.battle = None;
        self.pending = None;
    }

    /// R12.1: once the game is over, shows every claimed card still hidden, then ranks the
    /// players (R12.3): a broken claim forfeits and ranks last.
    fn close(&mut self, ctx: &mut Ctx) {
        if self.phase != Phase::Over || self.outcome.is_some() || self.pending.is_some() {
            return;
        }
        if self.revoked.is_none() {
            let mut hidden: Vec<CardRef> =
                self.claims.iter().flat_map(|c| c.cards.iter().copied()).collect();
            hidden.sort_by_key(|c| c.0);
            hidden.dedup();
            if !hidden.is_empty() {
                ctx.reveal_public(hidden);
                self.pending = Some(Pending::Audit);
                return;
            }
        }
        self.rank();
    }

    fn rank(&mut self) {
        if let Some(cheat) = self.revoked {
            self.winner = self.winner.filter(|&w| w != cheat);
            self.event(Event::Forfeit { seat: cheat });
        }
        let (winner, cheat) = (self.winner, self.revoked);
        // R9.2.8: the Vagabond wins with its partner.
        let wins = |s: Seat| {
            winner.is_some_and(|w| {
                w == s || (self.vagabond_seat() == Some(s) && self.coalition(s, w))
            })
        };
        let key = |s: Seat| {
            (u8::from(Some(s) != cheat), u8::from(wins(s)), self.players[s as usize].score)
        };
        self.outcome = Some(Standings::ranked_by(
            (0..self.seats).map(|s| (s, key(s), i64::from(self.players[s as usize].score))),
        ));
    }

    /// Keeps a claim about hidden cards, testing it against any of them already public.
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

    /// Who is waiting on whom right now.
    pub fn deciding(&self) -> Option<Seat> {
        if self.pending.is_some() {
            return None;
        }
        match &self.phase {
            Phase::Over => None,
            Phase::Setup { step } => match step {
                Setup::Pick { left } => left.first().copied(),
                Setup::Faction { faction } => {
                    if let Some(p) = self.prompts.first() {
                        return Some(p.seat());
                    }
                    self.seat_of(*faction)
                }
                Setup::Keep { .. } => None,
            },
            Phase::Playing => match self.prompts.first() {
                Some(p) => Some(p.seat()),
                None => self.current(),
            },
        }
    }

    /// Checks a played card is in `seat`'s hand and shows `face`.
    fn check_played(
        &self,
        seat: Seat,
        p: &Played,
        faces: Faces,
    ) -> RuleResult<&'static cards::CardDef> {
        self.check_card(Zone::Hand(seat), p, faces)
    }

    /// Checks a played card is in `zone` and shows `face`.
    fn check_card(
        &self,
        zone: Zone,
        p: &Played,
        faces: Faces,
    ) -> RuleResult<&'static cards::CardDef> {
        if !self.zones.contains(zone, p.card) {
            return Err(match zone {
                Zone::Supporters => err("not_supporter", "that card isn't among your supporters"),
                _ => err("not_in_hand", "that card isn't in your hand"),
            });
        }
        match faces(p.card) {
            Some(f) if f.0 == p.face => {}
            Some(_) => return Err(err("wrong_face", "that card isn't what you said")),
            None => return Err(err("hidden_card", "that card hasn't been shown")),
        }
        cards::card(CardId(p.face)).ok_or_else(|| err("no_card", "no such card"))
    }

    /// Records a card's face once it is public, and checks what was claimed about it.
    fn learn(&mut self, card: CardRef, face: u16) {
        self.faces.insert(card.0, face);
        for c in &mut self.claims {
            if !c.show(card, CardId(face)) {
                self.revoked.get_or_insert(c.seat);
            }
        }
        self.claims.retain(|c| !c.settled());
    }

    /// Moves a hand card to the discard pile (or beside the board, if dominance: R3.3.3).
    fn discard_card(&mut self, from: Zone, card: CardRef, face: u16) -> RuleResult<()> {
        self.learn(card, face);
        let to = match cards::card(CardId(face)).map(|d| d.kind) {
            Some(cards::Kind::Dominance) => Zone::Available,
            _ => Zone::Discard,
        };
        self.zones.move_card(card, from, to)
    }
}

impl Game for Briarwood {
    const ID: &'static str = "briarwood";
    /// Every player needs a faction.
    const SEATS: (u8, u8) = (2, PLAYABLE.len() as u8);
    const HAS_BOT: bool = true;
    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, seats: u8) -> Vec<CardId> {
        flow::deck(seats)
    }

    fn random_draws(_: &Config, _: u8) -> usize {
        4000
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        flow::setup(cfg, seats, ctx)
    }

    fn active_seats(&self) -> SeatSet {
        if self.pending.is_some() {
            return SeatSet::EMPTY;
        }
        match &self.phase {
            Phase::Setup { step: Setup::Keep { left } } => left.iter().copied().collect(),
            _ => self.deciding().map_or(SeatSet::EMPTY, SeatSet::one),
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        _: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        flow::may_show(self, seat, action)?;
        Ok(flow::shown(action))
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

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        flow::achievements(self, seat)
    }
}

impl Briarwood {
    /// `apply`, with faces read through `faces` (public knowledge in play; a seat's own knowledge
    /// when trying an action out).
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
        self.seq += 1;
        flow::act(self, seat, action, faces, ctx)?;
        self.check_win();
        if self.pending.is_none() && self.phase != Phase::Over {
            flow::advance(self, ctx);
            self.check_win();
        }
        self.close(ctx);
        Ok(())
    }
}
