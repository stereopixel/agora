//! Every card's numbers (D1): action kinds, crew (D7.9), ship parts (D7.10), contracts and objectives
//! (D10.6). The web reads them from `rules.json` (`UPDATE_RULES=1 cargo test -p game_driftwake`).

use agora_core::CardId;
use serde::{Deserialize, Serialize};

/// An action card's kind (D7.1–D7.5). Its [`CardId`] is its index.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Reactor,
    Thruster,
    Shield,
    Damage1,
    Damage2,
    Damage3,
    Miss,
}

pub const KINDS: [Kind; 7] = [
    Kind::Reactor,
    Kind::Thruster,
    Kind::Shield,
    Kind::Damage1,
    Kind::Damage2,
    Kind::Damage3,
    Kind::Miss,
];

impl Kind {
    pub fn idx(self) -> usize {
        self as usize
    }

    pub fn id(self) -> CardId {
        CardId(self as u16)
    }

    pub fn from_face(face: u16) -> Option<Kind> {
        KINDS.get(face as usize).copied()
    }

    /// Damage printed on a Damage card.
    pub fn damage(self) -> u8 {
        match self {
            Kind::Damage1 => 1,
            Kind::Damage2 => 2,
            Kind::Damage3 => 3,
            _ => 0,
        }
    }

    pub fn is_damage(self) -> bool {
        self.damage() > 0
    }

    /// The requirement a card of this kind counts toward.
    pub fn req(self) -> Option<Req> {
        match self {
            Kind::Reactor => Some(Req::Reactor),
            Kind::Thruster => Some(Req::Thruster),
            Kind::Shield => Some(Req::Shield),
            Kind::Damage1 | Kind::Damage2 | Kind::Damage3 => Some(Req::Damage),
            Kind::Miss => None,
        }
    }
}

/// D1.1: the supply.
pub const SUPPLY: [(Kind, u8); 7] = [
    (Kind::Reactor, 30),
    (Kind::Thruster, 25),
    (Kind::Shield, 25),
    (Kind::Damage1, 20),
    (Kind::Damage2, 10),
    (Kind::Damage3, 5),
    (Kind::Miss, 15),
];

/// D2.1: each player's starting deck.
pub const START_DECK: [(Kind, u8); 5] = [
    (Kind::Damage1, 2),
    (Kind::Reactor, 3),
    (Kind::Shield, 2),
    (Kind::Thruster, 2),
    (Kind::Miss, 1),
];

/// D12.1: the hired-hand deck's action cards (plus [`MERC_CREW`] random crew).
pub const MERC_DECK: [(Kind, u8); 5] = [
    (Kind::Damage1, 2),
    (Kind::Damage2, 1),
    (Kind::Reactor, 3),
    (Kind::Shield, 3),
    (Kind::Thruster, 3),
];
pub const MERC_CREW: usize = 3;

/// The five requirements on a contract, in this order everywhere.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Req {
    Reactor,
    Thruster,
    Shield,
    Damage,
    Crew,
}

pub const REQS: [Req; 5] = [Req::Reactor, Req::Thruster, Req::Shield, Req::Damage, Req::Crew];

impl Req {
    pub fn idx(self) -> usize {
        self as usize
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Maker {
    Halcyon,
    Kestrel,
    Veil,
    Marrow,
    Hollins,
}

pub const MAKERS: [Maker; 5] =
    [Maker::Halcyon, Maker::Kestrel, Maker::Veil, Maker::Marrow, Maker::Hollins];

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ContractKind {
    Rescue,
    Haul,
    Bounty,
    Survey,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContractDef {
    pub id: u8,
    pub name: &'static str,
    pub kind: ContractKind,
    /// Reactor, Thruster, Shield, Damage, Crew ([`REQS`] order).
    pub need: [u8; 5],
    pub dice: u8,
    pub prestige: u8,
    pub credits: u8,
    pub bonus: u8,
}

#[allow(clippy::too_many_arguments)]
const fn contract(
    id: u8,
    name: &'static str,
    kind: ContractKind,
    need: [u8; 5],
    dice: u8,
    prestige: u8,
    credits: u8,
    bonus: u8,
) -> ContractDef {
    ContractDef { id, name, kind, need, dice, prestige, credits, bonus }
}

use ContractKind::{Bounty, Haul, Rescue, Survey};

/// D1.4: the 40 contracts.
pub const CONTRACTS: [ContractDef; 40] = [
    contract(0, "Bond Courier", Haul, [0, 3, 0, 1, 0], 2, 1, 2, 1),
    contract(1, "Cash a Warrant", Bounty, [2, 0, 0, 3, 0], 1, 1, 3, 0),
    contract(2, "Cold Sleepers", Rescue, [4, 0, 4, 0, 0], 3, 3, 7, 0),
    contract(3, "Convoy Watch", Haul, [0, 3, 0, 0, 1], 1, 1, 2, 1),
    contract(4, "Core Breach", Rescue, [1, 0, 1, 0, 0], 0, 0, 3, 0),
    contract(5, "Crack Wing", Bounty, [4, 0, 3, 8, 0], 3, 4, 6, 1),
    contract(6, "Crown Freight", Haul, [0, 5, 0, 5, 2], 4, 5, 10, 0),
    contract(7, "Curfew", Rescue, [0, 0, 2, 0, 2], 2, 1, 4, 1),
    contract(8, "Dead World", Survey, [5, 2, 0, 0, 3], 2, 3, 8, 0),
    contract(9, "Dry Tanks", Haul, [0, 2, 0, 2, 0], 1, 1, 3, 0),
    contract(10, "Exodus", Haul, [0, 3, 0, 0, 2], 2, 2, 7, 0),
    contract(11, "Flagship Hunt", Bounty, [5, 0, 5, 8, 0], 4, 5, 11, 1),
    contract(12, "Flare Escape", Rescue, [0, 1, 2, 0, 0], 1, 1, 3, 0),
    contract(13, "Gaol Moon", Rescue, [0, 4, 5, 2, 0], 4, 5, 10, 0),
    contract(14, "Ghost Hulk", Survey, [3, 0, 0, 3, 0], 2, 1, 4, 1),
    contract(15, "Gunship Wall", Bounty, [0, 3, 0, 6, 0], 3, 3, 9, 0),
    contract(16, "Hostage Proof", Haul, [4, 4, 0, 0, 0], 2, 3, 4, 0),
    contract(17, "Hunter Pack", Bounty, [0, 0, 0, 6, 2], 3, 3, 6, 0),
    contract(18, "Inner-World Duelist", Bounty, [0, 0, 0, 5, 0], 1, 1, 5, 1),
    contract(19, "Lifeboats", Rescue, [0, 0, 3, 3, 0], 2, 2, 7, 0),
    contract(20, "Liner Rescue", Rescue, [0, 0, 2, 0, 1], 1, 1, 3, 0),
    contract(21, "Lost Probe", Survey, [3, 2, 0, 0, 0], 1, 1, 2, 1),
    contract(22, "Lost Signal", Survey, [3, 0, 0, 0, 1], 1, 1, 3, 0),
    contract(23, "Medic Rush", Haul, [3, 4, 0, 4, 0], 2, 3, 8, 0),
    contract(24, "Odd Reading", Survey, [1, 0, 0, 1, 0], 0, 0, 3, 0),
    contract(25, "Old Vaults", Survey, [4, 4, 0, 0, 0], 2, 2, 7, 0),
    contract(26, "Patrol Cutter", Bounty, [0, 0, 2, 5, 0], 3, 3, 6, 0),
    contract(27, "Picket Slip", Haul, [0, 1, 1, 0, 0], 0, 0, 3, 0),
    contract(28, "Powder Haul", Haul, [0, 4, 3, 0, 0], 2, 3, 7, 0),
    contract(29, "Rebel Chief", Rescue, [0, 2, 4, 0, 2], 3, 4, 6, 0),
    contract(30, "Rival Crew", Bounty, [0, 0, 1, 2, 0], 1, 1, 3, 0),
    contract(31, "Rock Belt", Survey, [4, 0, 0, 0, 3], 2, 2, 8, 0),
    contract(32, "Siege of Carrow", Bounty, [0, 0, 0, 8, 0], 2, 3, 5, 1),
    contract(33, "Slaver Raid", Bounty, [0, 1, 0, 1, 0], 0, 0, 4, 0),
    contract(34, "Smuggler's Cache", Survey, [2, 0, 1, 0, 0], 1, 1, 2, 0),
    contract(35, "Star Flare", Survey, [5, 0, 3, 0, 0], 3, 3, 7, 0),
    contract(36, "Stim Drop", Haul, [1, 2, 0, 0, 0], 1, 1, 2, 0),
    contract(37, "Stranded Envoy", Rescue, [0, 0, 2, 2, 0], 2, 1, 2, 1),
    contract(38, "Sunward Dash", Rescue, [0, 3, 3, 0, 0], 2, 2, 8, 0),
    contract(39, "The Maw", Survey, [4, 4, 0, 0, 5], 4, 5, 12, 0),
];

pub fn contract_def(id: u8) -> &'static ContractDef {
    &CONTRACTS[id as usize % CONTRACTS.len()]
}

/// A ship part's ability (D7.10), one per ship part.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Mod {
    SpongeCoil,
    KickCore,
    WardShell,
    ShroudField,
    SpareBridge,
    ShadeBattery,
    PatchWall,
    DoubleWard,
    EchoPlate,
    BoltVanes,
    WideRack,
    TowFins,
    OverchargeCell,
    PhaseCell,
    LoaderCell,
    JumpCell,
    SlugDriver,
    LongRail,
    TwinTurrets,
    QuadBeam,
    RelayStack,
    TalonMount,
    StormLens,
    PulseFeed,
    TwinPress,
    BlueValve,
    HiveRack,
    GraftHull,
    MirrorBay,
    IronProw,
    SpinnerGun,
    DrainCoil,
    Chaser,
    QuantumRam,
    Bulwark,
    PairVanes,
    LeadVanes,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShipPartDef {
    pub id: u8,
    pub name: &'static str,
    pub maker: Maker,
    pub cost: u8,
    /// D9.2: action cards it adds to its owner's deck.
    pub adds: &'static [Kind],
    pub ability: Mod,
    pub text: &'static str,
}

use Kind::{
    Damage1 as D1, Damage2 as D2, Damage3 as D3, Miss as M, Reactor as R, Shield as S,
    Thruster as T,
};
use Maker::{Halcyon, Hollins, Kestrel, Marrow, Veil};

const fn ship_part(
    id: u8,
    ability: Mod,
    name: &'static str,
    maker: Maker,
    cost: u8,
    adds: &'static [Kind],
    text: &'static str,
) -> ShipPartDef {
    ShipPartDef { id, name, maker, cost, adds, ability, text }
}

/// D7.10: the 37 ship parts.
pub const SHIP_PARTS: [ShipPartDef; 37] = [
    ship_part(
        0,
        Mod::SpongeCoil,
        "Sponge Coil",
        Veil,
        3,
        &[R],
        "Start: +1 Card if you have no Reactor in hand.",
    ),
    ship_part(
        1,
        Mod::KickCore,
        "Kick Core",
        Kestrel,
        4,
        &[R],
        "Your first Reactor gives 1 more Action.",
    ),
    ship_part(
        2,
        Mod::WardShell,
        "Ward Shell",
        Veil,
        2,
        &[S],
        "Start: +1 Card if you have no Shield in hand.",
    ),
    ship_part(3, Mod::ShroudField, "Shroud Field", Hollins, 5, &[], "Roll 1 fewer hazard die."),
    ship_part(
        4,
        Mod::SpareBridge,
        "Spare Bridge",
        Kestrel,
        6,
        &[],
        "Start every contract with +1 Action.",
    ),
    ship_part(
        5,
        Mod::ShadeBattery,
        "Shade Battery",
        Kestrel,
        4,
        &[D2],
        "As 1 Action: discard a Damage 1 and a Damage 2 to deal 5 Damage.",
    ),
    ship_part(
        6,
        Mod::PatchWall,
        "Patch Wall",
        Hollins,
        3,
        &[S],
        "As 1 Action: discard any 2 cards to play as a Shield.",
    ),
    ship_part(
        7,
        Mod::DoubleWard,
        "Double Ward",
        Hollins,
        4,
        &[S],
        "Your first Shield counts as 2 Shields.",
    ),
    ship_part(
        8,
        Mod::EchoPlate,
        "Echo Plate",
        Kestrel,
        3,
        &[S],
        "Play your first Shield without an Action.",
    ),
    ship_part(
        9,
        Mod::BoltVanes,
        "Bolt Vanes",
        Veil,
        3,
        &[T],
        "Start: +1 Card if you have no Thruster in hand.",
    ),
    ship_part(10, Mod::WideRack, "Wide Rack", Veil, 6, &[], "Your hand limit is 6."),
    ship_part(11, Mod::TowFins, "Tow Fins", Veil, 2, &[T], "Start: your allies draw 1 card each."),
    ship_part(
        12,
        Mod::OverchargeCell,
        "Overcharge Cell",
        Marrow,
        3,
        &[R],
        "As 1 Action: play a Damage 1 as a Damage 3, then add a Miss to your discard pile.",
    ),
    ship_part(
        13,
        Mod::PhaseCell,
        "Phase Cell",
        Marrow,
        3,
        &[R],
        "If you play 2 or more Reactors, the Damage requirement is 1 less.",
    ),
    ship_part(
        14,
        Mod::LoaderCell,
        "Loader Cell",
        Marrow,
        3,
        &[R, R],
        "Play your first Damage card without an Action.",
    ),
    ship_part(
        15,
        Mod::JumpCell,
        "Jump Cell",
        Marrow,
        5,
        &[T],
        "Draw 2 cards when you play your first Damage card.",
    ),
    ship_part(
        16,
        Mod::SlugDriver,
        "Slug Driver",
        Marrow,
        3,
        &[D1, D1, M],
        "Trash a Damage 1 from your hand: the Damage requirement is 3 less.",
    ),
    ship_part(
        17,
        Mod::LongRail,
        "Long Rail",
        Marrow,
        3,
        &[D2, M],
        "The Damage requirement is 2 less if you play no Shield.",
    ),
    ship_part(
        18,
        Mod::TwinTurrets,
        "Twin Turrets",
        Marrow,
        2,
        &[D1, D1],
        "As 1 Action: discard 2 Damage 1 to deal 4 Damage.",
    ),
    ship_part(
        19,
        Mod::QuadBeam,
        "Quad Beam",
        Marrow,
        4,
        &[D3],
        "Start: +2 Cards if you have no Damage card in hand.",
    ),
    ship_part(
        20,
        Mod::RelayStack,
        "Relay Stack",
        Veil,
        4,
        &[T, T],
        "Once per contract: discard up to 3 cards; each ally draws that many.",
    ),
    ship_part(
        21,
        Mod::TalonMount,
        "Talon Mount",
        Kestrel,
        3,
        &[D2, M],
        "Every participant may play one Damage 1 without an Action.",
    ),
    ship_part(
        22,
        Mod::StormLens,
        "Storm Lens",
        Veil,
        4,
        &[S, S],
        "Start: +1 Card per hazard die targeting you.",
    ),
    ship_part(
        23,
        Mod::PulseFeed,
        "Pulse Feed",
        Kestrel,
        2,
        &[R],
        "Your allies start with +1 Action.",
    ),
    ship_part(
        24,
        Mod::TwinPress,
        "Twin Press",
        Kestrel,
        3,
        &[T],
        "As 1 Action: discard 2 of the same card to play as a Shield, Thruster, Reactor or Damage 1.",
    ),
    ship_part(
        25,
        Mod::BlueValve,
        "Blue Valve",
        Kestrel,
        3,
        &[R],
        "The Reactor requirement is 1 less.",
    ),
    ship_part(
        26,
        Mod::HiveRack,
        "Hive Rack",
        Kestrel,
        4,
        &[D2, M],
        "Discard a Damage 1 from your hand: +2 Actions.",
    ),
    ship_part(
        27,
        Mod::GraftHull,
        "Graft Hull",
        Hollins,
        3,
        &[S],
        "Once per contract: trash a card from your hand to block 1 of your hazard.",
    ),
    ship_part(
        28,
        Mod::MirrorBay,
        "Mirror Bay",
        Halcyon,
        6,
        &[],
        "Once per contract: play a crew card from your play area again (it costs an Action).",
    ),
    ship_part(
        29,
        Mod::IronProw,
        "Iron Prow",
        Halcyon,
        6,
        &[S, S],
        "Each Shield you play also makes the Damage requirement 1 less.",
    ),
    ship_part(
        30,
        Mod::SpinnerGun,
        "Spinner Gun",
        Halcyon,
        5,
        &[D3, M],
        "The Damage requirement is 1 less.",
    ),
    ship_part(
        31,
        Mod::DrainCoil,
        "Drain Coil",
        Halcyon,
        5,
        &[R, R],
        "Start: +1 Action for each ally.",
    ),
    ship_part(
        32,
        Mod::Chaser,
        "Chaser",
        Halcyon,
        6,
        &[T, T],
        "Once per contract: discard up to 3 cards, then draw that many.",
    ),
    ship_part(
        33,
        Mod::QuantumRam,
        "Quantum Ram",
        Halcyon,
        7,
        &[D3, M],
        "Once per contract: play a Damage 1 as a Damage 3.",
    ),
    ship_part(34, Mod::Bulwark, "Bulwark", Hollins, 3, &[S], "The Shield requirement is 1 less."),
    ship_part(
        35,
        Mod::PairVanes,
        "Pair Vanes",
        Veil,
        3,
        &[T],
        "The Thruster requirement is 1 less.",
    ),
    ship_part(
        36,
        Mod::LeadVanes,
        "Lead Vanes",
        Veil,
        3,
        &[T],
        "As Mission Leader, start: +1 Card.",
    ),
];

pub fn ship_part_def(id: u8) -> &'static ShipPartDef {
    &SHIP_PARTS[id as usize % SHIP_PARTS.len()]
}

impl Mod {
    /// D13.3: ship parts that speak of allies, which a solo mission leader may clear from the Armory.
    pub fn mentions_allies(self) -> bool {
        matches!(self, Mod::TowFins | Mod::PulseFeed | Mod::RelayStack | Mod::DrainCoil)
    }

    /// D7.10.1: start-of-contract draws that need "no X in hand", and the faces they forbid.
    pub fn none_in_hand(self) -> Option<(&'static [Kind], u8)> {
        match self {
            Mod::SpongeCoil => Some((&[Kind::Reactor], 1)),
            Mod::WardShell => Some((&[Kind::Shield], 1)),
            Mod::BoltVanes => Some((&[Kind::Thruster], 1)),
            Mod::QuadBeam => Some((&[Kind::Damage1, Kind::Damage2, Kind::Damage3], 2)),
            _ => None,
        }
    }
}

/// A crew card's ability (D7.9), one per crew card.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Crew {
    Cipher,
    OrlaFenn,
    Bastion7,
    Relay4,
    HobDarrow,
    JaxTallow,
    SableQuint,
    PellOstrin,
    AdmiralVos,
    TamsinRook,
    NimHalvard,
    BrisaKolt,
    DaceFerrow,
    WrenAshby,
    InesMarlow,
    CobbVarga,
    TessHallam,
    MiraSelk,
    RuckDunmore,
    LioBrand,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CrewDef {
    pub id: u8,
    pub name: &'static str,
    pub role: &'static str,
    pub maker: Maker,
    pub cost: u8,
    pub ability: Crew,
    pub text: &'static str,
}

const fn crew(
    id: u8,
    ability: Crew,
    name: &'static str,
    role: &'static str,
    maker: Maker,
    cost: u8,
    text: &'static str,
) -> CrewDef {
    CrewDef { id, name, role, maker, cost, ability, text }
}

/// D7.9: the 20 crew.
pub const CREW: [CrewDef; 20] = [
    crew(
        0,
        Crew::Cipher,
        "Cipher",
        "Strike lead",
        Hollins,
        3,
        "Play as a Shield. Re-roll any of your hazard dice.",
    ),
    crew(
        1,
        Crew::OrlaFenn,
        "Orla Fenn",
        "Reactor hand",
        Kestrel,
        3,
        "+3 Actions. The Reactor requirement is 1 less.",
    ),
    crew(
        2,
        Crew::Bastion7,
        "Bastion-7",
        "Tactics unit",
        Hollins,
        3,
        "Negate one of your hazard dice. Play as Damage equal to the hazard negated.",
    ),
    crew(
        3,
        Crew::Relay4,
        "Relay-4",
        "Signals unit",
        Veil,
        2,
        "Retrieve a crew card from your play area or discard pile. +1 Action.",
    ),
    crew(
        4,
        Crew::HobDarrow,
        "Hob Darrow",
        "Quartermaster",
        Hollins,
        2,
        "Negate 1 hazard. The Shield requirement is 1 less. +1 Card or +1 Action.",
    ),
    crew(
        5,
        Crew::JaxTallow,
        "Jax Tallow",
        "Hotshot",
        Marrow,
        3,
        "Play as Damage 4. Trash the top card of your draw pile.",
    ),
    crew(
        6,
        Crew::SableQuint,
        "Sable Quint",
        "Bounty hunter",
        Marrow,
        4,
        "Play as Damage 3. +1 Action.",
    ),
    crew(
        7,
        Crew::PellOstrin,
        "Pell Ostrin",
        "Scavenger",
        Veil,
        2,
        "+2 Cards. You may trash a card from your hand.",
    ),
    crew(
        8,
        Crew::AdmiralVos,
        "Admiral Vos",
        "Fleet admiral",
        Marrow,
        3,
        "Every participant's Damage cards count 1 more. +1 Action.",
    ),
    crew(
        9,
        Crew::TamsinRook,
        "Tamsin Rook",
        "Scout",
        Kestrel,
        3,
        "Look at your next 3 cards: play 1 without an Action, discard the rest. +1 Action.",
    ),
    crew(
        10,
        Crew::NimHalvard,
        "Nim Halvard",
        "Lieutenant",
        Kestrel,
        2,
        "Trash a card from your hand and add a Reactor to your discard pile. +1 Action.",
    ),
    crew(
        11,
        Crew::BrisaKolt,
        "Brisa Kolt",
        "Mine engineer",
        Halcyon,
        4,
        "Trash a card from your hand. Subtract 2 from any one requirement. +1 Action.",
    ),
    crew(
        12,
        Crew::DaceFerrow,
        "Dace Ferrow",
        "Saboteur",
        Halcyon,
        4,
        "Subtract 2 from any one requirement.",
    ),
    crew(
        13,
        Crew::WrenAshby,
        "Wren Ashby",
        "Daredevil pilot",
        Veil,
        3,
        "Discard any number of cards and draw as many. +1 Action.",
    ),
    crew(
        14,
        Crew::InesMarlow,
        "Ines Marlow",
        "Engine mechanic",
        Veil,
        3,
        "+3 Cards. The Thruster requirement is 1 less.",
    ),
    crew(
        15,
        Crew::CobbVarga,
        "Cobb Varga",
        "Gunsmith",
        Marrow,
        3,
        "+2 Cards. If one is a Damage card, play it without an Action as Damage 5.",
    ),
    crew(
        16,
        Crew::TessHallam,
        "Tess Hallam",
        "Sergeant",
        Hollins,
        3,
        "Negate 2 hazard, or the Shield requirement is 2 less.",
    ),
    crew(
        17,
        Crew::MiraSelk,
        "Mira Selk",
        "Ensign",
        Halcyon,
        4,
        "Subtract 1 from any one requirement. +1 Card and +1 Action.",
    ),
    crew(
        18,
        Crew::RuckDunmore,
        "Ruck Dunmore",
        "Deckhand",
        Marrow,
        2,
        "Play as Damage 2 or as a Shield.",
    ),
    crew(
        19,
        Crew::LioBrand,
        "Lio Brand",
        "Navigator",
        Veil,
        2,
        "Search your draw pile for a card and play it without an Action. Shuffle your draw pile.",
    ),
];

/// First crew card face; crew `i` is `CREW_BASE + i`.
pub const CREW_BASE: u16 = 100;
/// First objective face.
pub const OBJECTIVE_BASE: u16 = 200;

pub fn crew_def(id: u8) -> &'static CrewDef {
    &CREW[id as usize % CREW.len()]
}

pub fn crew_of_face(face: u16) -> Option<&'static CrewDef> {
    face.checked_sub(CREW_BASE).and_then(|i| CREW.get(i as usize))
}

/// An objective's condition (D10.6).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Goal {
    Daring,
    Broadside,
    Overdrive,
    BareHull,
    LeanRun,
    HandsOff,
    Patchwork,
    LoneGun,
    MarrowLoyalist,
    DeepPockets,
    FullMuster,
    KestrelLoyalist,
    SoloHaul,
    Afterburn,
    Turncoat,
    Pathfinder,
    HoldTheLine,
    HalcyonLoyalist,
    VeilLoyalist,
    HollinsLoyalist,
    Refit,
    GrandFleet,
    LoneRescuer,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectiveDef {
    pub id: u8,
    pub name: &'static str,
    pub goal: Goal,
    pub text: &'static str,
}

const fn amb(id: u8, goal: Goal, name: &'static str, text: &'static str) -> ObjectiveDef {
    ObjectiveDef { id, name, goal, text }
}

/// D10.6: the 23 objectives.
pub const OBJECTIVES: [ObjectiveDef; 23] = [
    amb(0, Goal::Daring, "Daring", "Complete a contract with 2 or more hazard dice targeting you."),
    amb(1, Goal::Broadside, "Broadside", "Play at least 5 Damage on one contract."),
    amb(2, Goal::Overdrive, "Overdrive", "Play at least 4 Reactors on one contract."),
    amb(3, Goal::BareHull, "Bare Hull", "Complete a Rescue without playing a Shield."),
    amb(4, Goal::LeanRun, "Lean Run", "Complete a Haul without playing a Thruster."),
    amb(5, Goal::HandsOff, "Hands Off", "Complete a Bounty without playing a Damage card."),
    amb(
        6,
        Goal::Patchwork,
        "Patchwork",
        "Have a Marrow, a Hollins, a Kestrel and a Veil ship part installed.",
    ),
    amb(7, Goal::LoneGun, "Lone Gun", "Complete a Bounty alone."),
    amb(8, Goal::MarrowLoyalist, "Marrow Loyalist", "Have 3 Marrow ship parts installed."),
    amb(
        9,
        Goal::DeepPockets,
        "Deep Pockets",
        "Have 8 or more Credits at the end of your turn as Mission Leader.",
    ),
    amb(10, Goal::FullMuster, "Full Muster", "Play at least 3 Crew on one contract."),
    amb(11, Goal::KestrelLoyalist, "Kestrel Loyalist", "Have 3 Kestrel ship parts installed."),
    amb(12, Goal::SoloHaul, "Solo Haul", "Complete a Haul alone."),
    amb(13, Goal::Afterburn, "Afterburn", "Play at least 3 Thrusters on one contract."),
    amb(14, Goal::Turncoat, "Turncoat", "Fail a contract as an ally."),
    amb(15, Goal::Pathfinder, "Pathfinder", "Complete a Survey alone."),
    amb(16, Goal::HoldTheLine, "Hold the Line", "Play at least 3 Shields on one contract."),
    amb(17, Goal::HalcyonLoyalist, "Halcyon Loyalist", "Have 2 Halcyon ship parts installed."),
    amb(18, Goal::VeilLoyalist, "Veil Loyalist", "Have 3 Veil ship parts installed."),
    amb(19, Goal::HollinsLoyalist, "Hollins Loyalist", "Have 3 Hollins ship parts installed."),
    amb(20, Goal::Refit, "Refit", "Replace a ship part when you already have 4 installed."),
    amb(
        21,
        Goal::GrandFleet,
        "Grand Fleet",
        "Complete a contract with every other player as an ally.",
    ),
    amb(22, Goal::LoneRescuer, "Lone Rescuer", "Complete a Rescue alone."),
];

pub fn objective_of_face(face: u16) -> Option<&'static ObjectiveDef> {
    face.checked_sub(OBJECTIVE_BASE).and_then(|i| OBJECTIVES.get(i as usize))
}

/// Card slots (D1): the supply in [`SUPPLY`] order, then the crew, then the objectives.
pub fn deck() -> Vec<CardId> {
    let mut d: Vec<CardId> =
        SUPPLY.iter().flat_map(|&(k, n)| (0..n).map(move |_| k.id())).collect();
    d.extend((0..CREW.len() as u16).map(|i| CardId(CREW_BASE + i)));
    d.extend((0..OBJECTIVES.len() as u16).map(|i| CardId(OBJECTIVE_BASE + i)));
    d
}

/// The hazard on each die face (D1.6).
pub const DIE_FACES: [u8; 6] = [0, 0, 1, 1, 2, 2];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_match_d1() {
        assert_eq!(SUPPLY.iter().map(|&(_, n)| n as usize).sum::<usize>(), 130);
        assert_eq!(deck().len(), 130 + 20 + 23);
        for (i, j) in CONTRACTS.iter().enumerate() {
            assert_eq!(j.id as usize, i);
            assert!(j.dice <= 4);
        }
        for (i, m) in SHIP_PARTS.iter().enumerate() {
            assert_eq!(m.id as usize, i);
            assert_eq!(m.ability as usize, i, "{} out of order", m.name);
        }
        for (i, c) in CREW.iter().enumerate() {
            assert_eq!(c.id as usize, i);
            assert_eq!(c.ability as usize, i);
        }
        for (i, a) in OBJECTIVES.iter().enumerate() {
            assert_eq!(a.id as usize, i);
            assert_eq!(a.goal as usize, i);
        }
    }

    /// D1.4.1: a contract's main requirement follows its kind.
    #[test]
    fn main_requirement_follows_kind() {
        for j in &CONTRACTS {
            let main = match j.kind {
                ContractKind::Survey => Req::Reactor,
                ContractKind::Haul => Req::Thruster,
                ContractKind::Rescue => Req::Shield,
                ContractKind::Bounty => Req::Damage,
            };
            assert!(j.need[main.idx()] > 0, "{}", j.name);
        }
    }

    /// D2.3 needs enough low-hazard contracts to fill the Dispatch.
    #[test]
    fn enough_low_contracts() {
        assert!(CONTRACTS.iter().filter(|j| j.dice <= 2).count() >= 8);
        assert_eq!(CONTRACTS.iter().filter(|j| j.dice == 4).count(), 4);
    }
}
