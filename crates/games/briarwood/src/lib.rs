//! Briarwood (see `RULES.md`): an asymmetric woodland war for 2–4 players.
//!
//! Hands are hidden card slots. A card played from a hand names its face (`face`), and `apply`
//! checks the face the table shows matches. The engine branches only on public knowledge: faces
//! everyone has seen, counts, and the board.
//!
//! The game runs as a small machine. A turn walks through [`Stage`]s; a battle ([`Battle`]) sits
//! on top of the turn; reactions that wait on one player ([`Prompt`]) sit on top of both. Work for
//! the table (draws, dice, shuffles) parks the machine in [`Pending`] until `resolve`.

pub mod adjacency;
pub mod alliance;
pub mod battle;
pub mod bot;
pub mod cards;
pub mod claims;
pub mod company;
pub mod corvid;
pub mod cult;
pub mod duchy;
mod eyrie;
pub mod faction;
pub mod flow;
pub mod map;
mod marquise;
pub mod mech;
pub mod rules;
pub mod vagabond;
mod view;
pub mod woods;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error as err,
};
use cards::{Effect, Item, Suit};
use map::BoardId;
use serde::{Deserialize, Serialize};

pub use battle::Battle;
pub use claims::Claim;
pub use company::Company;
pub use corvid::{Corvid, PLOT_BASE, Plot};
pub use cult::Cult;
pub use duchy::{Duchy, Minister, Rank};
pub use mech::Mech;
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
    /// `RIVERFOLK.md`: the Lizard Cult, the Riverfolk Company, the second Vagabond and the
    /// Mechanical Marquise.
    pub riverfolk: bool,
    /// MM: the Mechanical Marquise takes the last seat and plays the Marquise by itself.
    pub mech: MechMode,
    /// `UNDERWORLD.md`: the Underground Duchy, the Corvid Conspiracy, the Lake and Mountain maps.
    pub underworld: bool,
    /// Optional victory-point target (1..=30) for short tutorial games.
    #[serde(default, skip_serializing)]
    pub win_points: Option<u8>,
}

/// MM: how the Mechanical Marquise plays.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MechMode {
    #[default]
    Off,
    /// In place of a human Marquise, in a competitive game.
    Rival,
    /// Against one to four players, who win together (a lone player is the solo game).
    Coop,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Faction {
    Marquise,
    Eyrie,
    Alliance,
    /// RV10, with the Riverfolk Expansion.
    Cult,
    /// RV11, with the Riverfolk Expansion.
    Company,
    /// UW11, with the Underworld Expansion.
    Corvid,
    /// UW10, with the Underworld Expansion.
    Duchy,
    Vagabond,
    /// RV9.7: the second Vagabond.
    Vagabond2,
}

/// How many factions the engine knows: sizes every per-faction array.
pub const NFACTIONS: usize = 9;

/// Every faction, in setup order (RV0.4).
pub const FACTIONS: [Faction; NFACTIONS] = [
    Faction::Marquise,
    Faction::Eyrie,
    Faction::Alliance,
    Faction::Cult,
    Faction::Company,
    Faction::Corvid,
    Faction::Duchy,
    Faction::Vagabond,
    Faction::Vagabond2,
];

impl Faction {
    pub fn idx(self) -> usize {
        self as usize
    }
    /// Either Vagabond.
    pub fn is_vagabond(self) -> bool {
        matches!(self, Faction::Vagabond | Faction::Vagabond2)
    }
    /// R5.2.
    pub fn reach(self) -> u8 {
        crate::faction::rules(self).reach(self)
    }
}

/// The factions of the base game.
pub const BASE_FACTIONS: [Faction; 4] =
    [Faction::Marquise, Faction::Eyrie, Faction::Alliance, Faction::Vagabond];

/// The factions a table may pick, in setup order.
pub fn playable(cfg: &Config) -> Vec<Faction> {
    FACTIONS
        .iter()
        .copied()
        .filter(|f| match f {
            // UW0.4: the Company starts beside a river, and some maps have none.
            Faction::Company => cfg.riverfolk && !crate::map::board(cfg.board).rivers.is_empty(),
            Faction::Cult | Faction::Vagabond2 => cfg.riverfolk,
            Faction::Corvid | Faction::Duchy => cfg.underworld,
            _ => true,
        })
        .collect()
}

/// R5.1.1: the factions a table of `seats` may pick from: two players get the recommended first
/// pairing.
pub fn pickable(cfg: &Config, seats: u8) -> Vec<Faction> {
    let all: Vec<Faction> = if seats == 2 && !cfg.riverfolk && !cfg.underworld {
        BASE_FACTIONS[..2].to_vec()
    } else {
        playable(cfg)
    };
    // MM: the automaton is the Marquise.
    all.iter()
        .copied()
        .filter(|&f| !(cfg.mech != MechMode::Off && f == Faction::Marquise))
        .collect()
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
    /// RV10.6: every card spent or discarded while the Cult is in play.
    LostSouls,
    /// RV10.5: cards the Cult has revealed this Day.
    Revealed,
    /// MM: the Mechanical Marquise's Schedule of Orders, leftmost first, face down.
    Orders,
    /// UW10.5: cards the Duchy has revealed this turn.
    Shown,
    /// UW11.2.2: plot tokens in the Corvids' supply, face down.
    PlotSupply,
    /// UW11.2.2: the plot token in a clearing (at most one).
    Plot(u8),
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
    /// RV9.7.3: the item taken from a ruin that holds two, or none.
    Loot {
        card: Option<CardRef>,
    },
    /// V.4.2 Vagrant: exhaust a torch to make `aggressor` battle `defender` in his glade.
    Instigate {
        aggressor: Seat,
        defender: Seat,
    },
    /// V.5.2 Arbiter: a defender enlists him, or not.
    Protect {
        enlist: bool,
    },
    /// V.6.2 Scoundrel: a torch laid in his glade clears it of enemy pieces for good.
    Scorch,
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

    // The Lizard Cult (RV10).
    /// RV10.3.2.
    PlaceCult {
        glade: u8,
    },
    /// RV10.3.3.
    SetOutcast {
        suit: Suit,
    },
    /// RV10.4.3.I: battle in an Outcast glade, or move from it and then battle where you land.
    Crusade {
        glade: u8,
        step: Option<Move>,
        defender: Option<Seat>,
    },
    /// RV10.4.3.II.
    Convert {
        glade: u8,
        victim: Seat,
    },
    /// RV10.4.3.III.
    Sanctify {
        glade: u8,
        building: Building,
    },
    /// RV10.5: show cards from your hand.
    Reveal {
        cards: Vec<Played>,
    },
    /// RV10.5: one ritual for a revealed card.
    Ritual {
        card: CardRef,
        ritual: Ritual,
    },

    // The Underground Duchy (UW10).
    /// UW10.3.
    PlaceDuchy {
        glade: u8,
    },
    /// UW10.5.1.I: reveal a card to place a citadel or market.
    Raise {
        card: Played,
        glade: u8,
        building: Building,
    },
    /// UW10.5.1.II: one warrior in the Burrow.
    Burrow,
    /// UW10.5.1.V: a tunnel in a matching clearing, then warriors from the Burrow; `remove` takes a
    /// tunnel off the map first when all three are out (UW10.2.4).
    Dig {
        card: Played,
        glade: u8,
        warriors: u8,
        remove: Option<u8>,
    },
    /// UW10.5.2: a swayed minister's action (`copy` names whose, for the Mayor).
    Minister {
        minister: Minister,
        copy: Option<Minister>,
        act: Option<Box<Action>>,
    },
    /// The Banker's cards (UW10.5.2.V).
    Bank {
        cards: Vec<Played>,
    },
    /// UW10.5.3.
    Sway {
        minister: Minister,
        cards: Vec<Played>,
    },

    // The Mountain (UW12.2).
    /// Spend a card to remove a closed path next to your pieces, for a point.
    Clear {
        card: Played,
        path: [u8; 2],
    },

    // The Corvid Conspiracy (UW11).
    /// UW11.3: one warrior in a clearing of each suit.
    PlaceCorvid {
        glades: Vec<u8>,
    },
    /// UW11.4.2: flip the plot in a clearing face up.
    Flip {
        glade: u8,
        plot: CardRef,
    },
    /// UW11.4.3: spend a card for a warrior in each clearing of `suit`.
    Muster {
        card: Played,
        suit: Suit,
    },
    /// UW11.5.2: place a plot token from the supply, removing warriors there.
    Scheme {
        glade: u8,
        plot: CardRef,
    },
    /// UW11.5.4: swap the plot tokens of two clearings.
    Trick {
        a: u8,
        b: u8,
    },
    /// UW11.2.4: show a matching card and guess the plot in `glade`.
    Expose {
        glade: u8,
        card: Played,
        plot: Plot,
    },

    // The Riverfolk Company (RV11).
    /// RV11.3.2: four warriors in glades touching a river.
    PlaceCompany {
        glades: Vec<u8>,
    },
    /// RV11.3.5, RV11.6.2: the price of each service, by [`company::SERVICES`].
    SetPrices {
        prices: [u8; 3],
    },
    /// RV11.5: a deed paid with funds, named by the faction that owns each warrior.
    Fund {
        funds: Vec<Faction>,
        deed: Deed,
    },
    /// RV11.2.5.I: which funds go with a removed trade post.
    Disrupt {
        funds: Vec<Faction>,
    },
    /// RV11.2.6: buy a service at the start of your Dawn.
    Buy {
        service: company::Service,
        /// The Vagabond's items exhausted to pay (RV11.2.6.III).
        items: Vec<u8>,
        /// Hand Card: the card taken from the Company's public hand.
        take: Option<CardRef>,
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

/// RV11.5: what a fund pays for.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Deed {
    Move {
        step: Move,
    },
    Battle {
        glade: u8,
        defender: Seat,
    },
    /// RV11.5.3; `export` discards the card for a warrior in Payments (RV11.5.3.I).
    Craft {
        card: Played,
        export: bool,
    },
    Draw,
    Recruit {
        glade: u8,
    },
    Post {
        glade: u8,
    },
}

/// RV10.5: what a revealed card does.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Ritual {
    Build { glade: u8 },
    Recruit { glade: u8 },
    Score,
    Sacrifice,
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
    /// UW12.1: the Ferry has carried pieces this turn.
    pub ferried: bool,
    /// UW12.2: a closed path has been removed this Daylight.
    pub cleared: bool,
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
    /// RV9.7.3: the Vagabond picks which of a ruin's items to take.
    Loot { seat: Seat, glade: u8, cards: Vec<CardRef> },
    /// V.5.2: the defender may enlist the Arbiter standing in the glade.
    Protector { seat: Seat },
    /// RV11.2.5.I: the Company chooses `count` funds to lose with a removed trade post.
    Trade { seat: Seat, count: u8 },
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
            | Prompt::Protector { seat }
            | Prompt::Loot { seat, .. }
            | Prompt::Damage { seat, .. }
            | Prompt::Capacity { seat, .. }
            | Prompt::Trade { seat, .. } => *seat,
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
    Explore { seat: Seat, glade: u8, cards: Vec<CardRef> },
    /// The game is won; every claimed card is being shown (R12.1).
    Audit,
    /// RV10.2.5: a random card of the Cult's went to the Lost Souls, face up now.
    Fear { card: CardRef },
    /// MM: the order the Mechanical Marquise turned up.
    Order { card: CardRef },
    /// UW11.2.4: an enemy's guess at a plot; the answer is a match of its slot.
    Expose { seat: Seat, glade: u8, card: CardRef, slot: CardRef },
    /// UW11.7.4: plots removed face down, shown as they leave the map.
    Plots,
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
    /// UW11.4.2: a plot flipped face up.
    Flipped {
        glade: u8,
        plot: Plot,
    },
    /// UW11.2.4: an enemy guessed a plot; right or wrong.
    Exposed {
        seat: Seat,
        glade: u8,
        hit: bool,
    },
    /// UW10.5.3: the Duchy swayed a minister.
    Swayed {
        seat: Seat,
        minister: Minister,
    },
    /// UW10.2.3: the Duchy lost a minister to the Price of Failure.
    Failed {
        seat: Seat,
        minister: Minister,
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
        item: Option<cards::Item>,
    },
    /// MM: the Mechanical Marquise carried out an order.
    Order {
        face: u16,
    },
    /// V.5.2: the Arbiter was enlisted.
    Enlisted {
        seat: Seat,
    },
    /// V.4.2: the Vagrant forced a battle.
    Instigated {
        seat: Seat,
        aggressor: Seat,
        defender: Seat,
    },
    /// V.6.2: the Scoundrel's torch burned a glade.
    Scorched {
        seat: Seat,
        glade: u8,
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
    /// RV11.3.5, RV11.6.2: the Company set its prices.
    Priced {
        seat: Seat,
        prices: [u8; 3],
    },
    /// RV11.5.3.I: a card discarded for a warrior in Payments.
    Exported {
        seat: Seat,
        face: u16,
    },
    /// RV11.2.6: a service bought.
    Bought {
        seat: Seat,
        service: company::Service,
    },
    /// RV10.4.1: the Outcast, and whether it is Hated.
    Outcast {
        suit: Suit,
        hated: bool,
    },
    /// RV10.5: cards the Cult showed.
    Revealed {
        seat: Seat,
        faces: Vec<u16>,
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
    /// MM: the automaton, when it plays.
    pub mech: Option<mech::Mech>,
    /// RV9.7: the second Vagabond.
    pub vagabond2: Option<Vagabond>,
    /// Which Vagabond the Vagabond rules in `vagabond.rs` are acting for: set by whoever acts.
    pub vcx: Faction,
    pub cult: Option<Cult>,
    pub company: Option<Company>,
    pub duchy: Option<Duchy>,
    pub corvid: Option<Corvid>,
    /// Seats owed a card for a ferry crossing (UW12.1).
    pub owed: Vec<Seat>,
    /// UW12.2: the Mountain's paths still closed.
    pub closed: Vec<[u8; 2]>,
    /// UW12.1: where the Ferry is on the Lake map.
    pub ferry: Option<u8>,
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
    /// Optional victory-point target override for short tutorial matches (skipped in state hash).
    #[serde(skip, default)]
    pub win_points_override: Option<i32>,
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

    /// Points required to win (30 in a standard game; lower in short tutorial matches).
    pub fn win_points(&self) -> i32 {
        self.win_points_override.unwrap_or(WIN_POINTS)
    }

    /// R3.1: 30 points wins at once; on a tie, the first in turn order from the current player.
    /// A broken claim ends the game before anything else (R12.1).
    pub fn check_win(&mut self) {
        if self.phase == Phase::Over {
            return;
        }
        if self.revoked.is_some() {
            self.finish(None);
            return;
        }
        let target = self.win_points();
        let n = self.order.len();
        let start =
            self.current().and_then(|s| self.order.iter().position(|&o| o == s)).unwrap_or(0);
        // MM Cooperative Play: the players win together once every one of them has 30 points,
        // unless the automaton gets there first.
        if self.coop() {
            let mech = self.mech_seat().unwrap_or(0);
            let humans: Vec<Seat> = (0..self.seats).filter(|&s| s != mech).collect();
            if self.players[mech as usize].score >= target {
                self.finish(Some(mech));
            } else if humans.iter().all(|&s| self.players[s as usize].score >= target) {
                self.finish(humans.first().copied());
            }
            return;
        }
        let winner = (0..n).map(|i| self.order[(start + i) % n]).find(|&s| {
            self.players[s as usize].dominance.is_none() && self.players[s as usize].score >= target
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
                // MM Cooperative Play: a win is the players' together.
                let team = self.coop() && w != self.mech_seat().unwrap_or(w) && !self.is_mech(s);
                w == s || team || self.coalition(s, w)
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
        let dominance = cards::card(CardId(face)).map(|d| d.kind) == Some(cards::Kind::Dominance);
        // RV10.2.6: with the Cult in play, even dominance cards wait in the Lost Souls.
        let to = match (self.cult.is_some(), dominance) {
            (true, _) => Zone::LostSouls,
            (false, true) => Zone::Available,
            (false, false) => Zone::Discard,
        };
        self.zones.move_card(card, from, to)
    }

    /// Where spent and discarded cards go (R2.1.3, RV10.2.6).
    pub(crate) fn pile(&self) -> Zone {
        if self.cult.is_some() { Zone::LostSouls } else { Zone::Discard }
    }

    /// Glades that are some player's starting glade (R6.3.2, R7.3.2, RV10.3.2).
    pub(crate) fn starts(&self) -> Vec<u8> {
        let mut v: Vec<u8> = self.dam().into_iter().collect();
        v.extend(self.eyrie.as_ref().and_then(|c| c.start));
        v.extend(self.cult.as_ref().and_then(|c| c.start));
        v.extend(self.duchy.as_ref().and_then(|d| d.start));
        v
    }
}

impl Game for Briarwood {
    const ID: &'static str = "briarwood";
    /// Every player needs a faction.
    /// Nine factions with both expansions, but a table seats eight (`agora_core::MAX_SEATS`).
    const SEATS: (u8, u8) = (2, agora_core::MAX_SEATS as u8);
    const HAS_BOT: bool = true;
    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(cfg: &Config, seats: u8) -> Vec<CardId> {
        flow::deck(cfg, seats)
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
