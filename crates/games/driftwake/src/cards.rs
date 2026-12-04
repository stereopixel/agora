//! Every card's numbers (D1): action kinds, crew (D7.9), modules (D7.10), jobs and ambitions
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

/// The five requirements on a job, in this order everywhere.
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
pub enum JobKind {
    Rescue,
    Haul,
    Bounty,
    Survey,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobDef {
    pub id: u8,
    pub name: &'static str,
    pub kind: JobKind,
    /// Reactor, Thruster, Shield, Damage, Crew ([`REQS`] order).
    pub need: [u8; 5],
    pub dice: u8,
    pub renown: u8,
    pub scrip: u8,
    pub bonus: u8,
}

#[allow(clippy::too_many_arguments)]
const fn job(
    id: u8,
    name: &'static str,
    kind: JobKind,
    need: [u8; 5],
    dice: u8,
    renown: u8,
    scrip: u8,
    bonus: u8,
) -> JobDef {
    JobDef { id, name, kind, need, dice, renown, scrip, bonus }
}

use JobKind::{Bounty, Haul, Rescue, Survey};

/// D1.4: the 40 jobs.
pub const JOBS: [JobDef; 40] = [
    job(0, "Bond Courier", Haul, [0, 3, 0, 1, 0], 2, 1, 2, 1),
    job(1, "Cash a Warrant", Bounty, [2, 0, 0, 3, 0], 1, 1, 3, 0),
    job(2, "Cold Sleepers", Rescue, [4, 0, 4, 0, 0], 3, 3, 7, 0),
    job(3, "Convoy Watch", Haul, [0, 3, 0, 0, 1], 1, 1, 2, 1),
    job(4, "Core Breach", Rescue, [1, 0, 1, 0, 0], 0, 0, 3, 0),
    job(5, "Crack Wing", Bounty, [4, 0, 3, 8, 0], 3, 4, 6, 1),
    job(6, "Crown Freight", Haul, [0, 5, 0, 5, 2], 4, 5, 10, 0),
    job(7, "Curfew", Rescue, [0, 0, 2, 0, 2], 2, 1, 4, 1),
    job(8, "Dead World", Survey, [5, 2, 0, 0, 3], 2, 3, 8, 0),
    job(9, "Dry Tanks", Haul, [0, 2, 0, 2, 0], 1, 1, 3, 0),
    job(10, "Exodus", Haul, [0, 3, 0, 0, 2], 2, 2, 7, 0),
    job(11, "Flagship Hunt", Bounty, [5, 0, 5, 8, 0], 4, 5, 11, 1),
    job(12, "Flare Escape", Rescue, [0, 1, 2, 0, 0], 1, 1, 3, 0),
    job(13, "Gaol Moon", Rescue, [0, 4, 5, 2, 0], 4, 5, 10, 0),
    job(14, "Ghost Hulk", Survey, [3, 0, 0, 3, 0], 2, 1, 4, 1),
    job(15, "Gunship Wall", Bounty, [0, 3, 0, 6, 0], 3, 3, 9, 0),
    job(16, "Hostage Proof", Haul, [4, 4, 0, 0, 0], 2, 3, 4, 0),
    job(17, "Hunter Pack", Bounty, [0, 0, 0, 6, 2], 3, 3, 6, 0),
    job(18, "Inner-World Duelist", Bounty, [0, 0, 0, 5, 0], 1, 1, 5, 1),
    job(19, "Lifeboats", Rescue, [0, 0, 3, 3, 0], 2, 2, 7, 0),
    job(20, "Liner Rescue", Rescue, [0, 0, 2, 0, 1], 1, 1, 3, 0),
    job(21, "Lost Probe", Survey, [3, 2, 0, 0, 0], 1, 1, 2, 1),
    job(22, "Lost Signal", Survey, [3, 0, 0, 0, 1], 1, 1, 3, 0),
    job(23, "Medic Rush", Haul, [3, 4, 0, 4, 0], 2, 3, 8, 0),
    job(24, "Odd Reading", Survey, [1, 0, 0, 1, 0], 0, 0, 3, 0),
    job(25, "Old Vaults", Survey, [4, 4, 0, 0, 0], 2, 2, 7, 0),
    job(26, "Patrol Cutter", Bounty, [0, 0, 2, 5, 0], 3, 3, 6, 0),
    job(27, "Picket Slip", Haul, [0, 1, 1, 0, 0], 0, 0, 3, 0),
    job(28, "Powder Haul", Haul, [0, 4, 3, 0, 0], 2, 3, 7, 0),
    job(29, "Rebel Chief", Rescue, [0, 2, 4, 0, 2], 3, 4, 6, 0),
    job(30, "Rival Crew", Bounty, [0, 0, 1, 2, 0], 1, 1, 3, 0),
    job(31, "Rock Belt", Survey, [4, 0, 0, 0, 3], 2, 2, 8, 0),
    job(32, "Siege of Carrow", Bounty, [0, 0, 0, 8, 0], 2, 3, 5, 1),
    job(33, "Slaver Raid", Bounty, [0, 1, 0, 1, 0], 0, 0, 4, 0),
    job(34, "Smuggler's Cache", Survey, [2, 0, 1, 0, 0], 1, 1, 2, 0),
    job(35, "Star Flare", Survey, [5, 0, 3, 0, 0], 3, 3, 7, 0),
    job(36, "Stim Drop", Haul, [1, 2, 0, 0, 0], 1, 1, 2, 0),
    job(37, "Stranded Envoy", Rescue, [0, 0, 2, 2, 0], 2, 1, 2, 1),
    job(38, "Sunward Dash", Rescue, [0, 3, 3, 0, 0], 2, 2, 8, 0),
    job(39, "The Maw", Survey, [4, 4, 0, 0, 5], 4, 5, 12, 0),
];

pub fn job_def(id: u8) -> &'static JobDef {
    &JOBS[id as usize % JOBS.len()]
}

/// A module's ability (D7.10), one per module.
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
pub struct ModuleDef {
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

const fn module(
    id: u8,
    ability: Mod,
    name: &'static str,
    maker: Maker,
    cost: u8,
    adds: &'static [Kind],
    text: &'static str,
) -> ModuleDef {
    ModuleDef { id, name, maker, cost, adds, ability, text }
}

/// D7.10: the 37 modules.
pub const MODULES: [ModuleDef; 37] = [
    module(
        0,
        Mod::SpongeCoil,
        "Sponge Coil",
        Veil,
        3,
        &[R],
        "Start: +1 Card if you have no Reactor in hand.",
    ),
    module(
        1,
        Mod::KickCore,
        "Kick Core",
        Kestrel,
        4,
        &[R],
        "Your first Reactor gives 1 more Action.",
    ),
    module(
        2,
        Mod::WardShell,
        "Ward Shell",
        Veil,
        2,
        &[S],
        "Start: +1 Card if you have no Shield in hand.",
    ),
    module(3, Mod::ShroudField, "Shroud Field", Hollins, 5, &[], "Roll 1 fewer peril die."),
    module(4, Mod::SpareBridge, "Spare Bridge", Kestrel, 6, &[], "Start every job with +1 Action."),
    module(
        5,
        Mod::ShadeBattery,
        "Shade Battery",
        Kestrel,
        4,
        &[D2],
        "As 1 Action: discard a Damage 1 and a Damage 2 to deal 5 Damage.",
    ),
    module(
        6,
        Mod::PatchWall,
        "Patch Wall",
        Hollins,
        3,
        &[S],
        "As 1 Action: discard any 2 cards to play as a Shield.",
    ),
    module(
        7,
        Mod::DoubleWard,
        "Double Ward",
        Hollins,
        4,
        &[S],
        "Your first Shield counts as 2 Shields.",
    ),
    module(
        8,
        Mod::EchoPlate,
        "Echo Plate",
        Kestrel,
        3,
        &[S],
        "Play your first Shield without an Action.",
    ),
    module(
        9,
        Mod::BoltVanes,
        "Bolt Vanes",
        Veil,
        3,
        &[T],
        "Start: +1 Card if you have no Thruster in hand.",
    ),
    module(10, Mod::WideRack, "Wide Rack", Veil, 6, &[], "Your hand limit is 6."),
    module(11, Mod::TowFins, "Tow Fins", Veil, 2, &[T], "Start: your allies draw 1 card each."),
    module(
        12,
        Mod::OverchargeCell,
        "Overcharge Cell",
        Marrow,
        3,
        &[R],
        "As 1 Action: play a Damage 1 as a Damage 3, then add a Miss to your discard pile.",
    ),
    module(
        13,
        Mod::PhaseCell,
        "Phase Cell",
        Marrow,
        3,
        &[R],
        "If you play 2 or more Reactors, the Damage requirement is 1 less.",
    ),
    module(
        14,
        Mod::LoaderCell,
        "Loader Cell",
        Marrow,
        3,
        &[R, R],
        "Play your first Damage card without an Action.",
    ),
    module(
        15,
        Mod::JumpCell,
        "Jump Cell",
        Marrow,
        5,
        &[T],
        "Draw 2 cards when you play your first Damage card.",
    ),
    module(
        16,
        Mod::SlugDriver,
        "Slug Driver",
        Marrow,
        3,
        &[D1, D1, M],
        "Trash a Damage 1 from your hand: the Damage requirement is 3 less.",
    ),
    module(
        17,
        Mod::LongRail,
        "Long Rail",
        Marrow,
        3,
        &[D2, M],
        "The Damage requirement is 2 less if you play no Shield.",
    ),
    module(
        18,
        Mod::TwinTurrets,
        "Twin Turrets",
        Marrow,
        2,
        &[D1, D1],
        "As 1 Action: discard 2 Damage 1 to deal 4 Damage.",
    ),
    module(
        19,
        Mod::QuadBeam,
        "Quad Beam",
        Marrow,
        4,
        &[D3],
        "Start: +2 Cards if you have no Damage card in hand.",
    ),
    module(
        20,
        Mod::RelayStack,
        "Relay Stack",
        Veil,
        4,
        &[T, T],
        "Once per job: discard up to 3 cards; each ally draws that many.",
    ),
    module(
        21,
        Mod::TalonMount,
        "Talon Mount",
        Kestrel,
        3,
        &[D2, M],
        "Every participant may play one Damage 1 without an Action.",
    ),
    module(
        22,
        Mod::StormLens,
        "Storm Lens",
        Veil,
        4,
        &[S, S],
        "Start: +1 Card per peril die targeting you.",
    ),
    module(23, Mod::PulseFeed, "Pulse Feed", Kestrel, 2, &[R], "Your allies start with +1 Action."),
    module(
        24,
        Mod::TwinPress,
        "Twin Press",
        Kestrel,
        3,
        &[T],
        "As 1 Action: discard 2 of the same card to play as a Shield, Thruster, Reactor or Damage 1.",
    ),
    module(
        25,
        Mod::BlueValve,
        "Blue Valve",
        Kestrel,
        3,
        &[R],
        "The Reactor requirement is 1 less.",
    ),
    module(
        26,
        Mod::HiveRack,
        "Hive Rack",
        Kestrel,
        4,
        &[D2, M],
        "Discard a Damage 1 from your hand: +2 Actions.",
    ),
    module(
        27,
        Mod::GraftHull,
        "Graft Hull",
        Hollins,
        3,
        &[S],
        "Once per job: trash a card from your hand to block 1 of your peril.",
    ),
    module(
        28,
        Mod::MirrorBay,
        "Mirror Bay",
        Halcyon,
        6,
        &[],
        "Once per job: play a crew card from your play area again (it costs an Action).",
    ),
    module(
        29,
        Mod::IronProw,
        "Iron Prow",
        Halcyon,
        6,
        &[S, S],
        "Each Shield you play also makes the Damage requirement 1 less.",
    ),
    module(
        30,
        Mod::SpinnerGun,
        "Spinner Gun",
        Halcyon,
        5,
        &[D3, M],
        "The Damage requirement is 1 less.",
    ),
    module(
        31,
        Mod::DrainCoil,
        "Drain Coil",
        Halcyon,
        5,
        &[R, R],
        "Start: +1 Action for each ally.",
    ),
    module(
        32,
        Mod::Chaser,
        "Chaser",
        Halcyon,
        6,
        &[T, T],
        "Once per job: discard up to 3 cards, then draw that many.",
    ),
    module(
        33,
        Mod::QuantumRam,
        "Quantum Ram",
        Halcyon,
        7,
        &[D3, M],
        "Once per job: play a Damage 1 as a Damage 3.",
    ),
    module(34, Mod::Bulwark, "Bulwark", Hollins, 3, &[S], "The Shield requirement is 1 less."),
    module(35, Mod::PairVanes, "Pair Vanes", Veil, 3, &[T], "The Thruster requirement is 1 less."),
    module(36, Mod::LeadVanes, "Lead Vanes", Veil, 3, &[T], "As Captain, start: +1 Card."),
];

pub fn module_def(id: u8) -> &'static ModuleDef {
    &MODULES[id as usize % MODULES.len()]
}

impl Mod {
    /// D13.3: modules that speak of allies, which a solo captain may clear from the Yard.
    pub fn mentions_allies(self) -> bool {
        matches!(self, Mod::TowFins | Mod::PulseFeed | Mod::RelayStack | Mod::DrainCoil)
    }

    /// D7.10.1: start-of-job draws that need "no X in hand", and the faces they forbid.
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
        "Play as a Shield. Re-roll any of your peril dice.",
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
        "Negate one of your peril dice. Play as Damage equal to the peril negated.",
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
        "Negate 1 peril. The Shield requirement is 1 less. +1 Card or +1 Action.",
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
        "Negate 2 peril, or the Shield requirement is 2 less.",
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
/// First ambition face.
pub const AMBITION_BASE: u16 = 200;

pub fn crew_def(id: u8) -> &'static CrewDef {
    &CREW[id as usize % CREW.len()]
}

pub fn crew_of_face(face: u16) -> Option<&'static CrewDef> {
    face.checked_sub(CREW_BASE).and_then(|i| CREW.get(i as usize))
}

/// An ambition's condition (D10.6).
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
pub struct AmbitionDef {
    pub id: u8,
    pub name: &'static str,
    pub goal: Goal,
    pub text: &'static str,
}

const fn amb(id: u8, goal: Goal, name: &'static str, text: &'static str) -> AmbitionDef {
    AmbitionDef { id, name, goal, text }
}

/// D10.6: the 23 ambitions.
pub const AMBITIONS: [AmbitionDef; 23] = [
    amb(0, Goal::Daring, "Daring", "Complete a job with 2 or more peril dice targeting you."),
    amb(1, Goal::Broadside, "Broadside", "Play at least 5 Damage on one job."),
    amb(2, Goal::Overdrive, "Overdrive", "Play at least 4 Reactors on one job."),
    amb(3, Goal::BareHull, "Bare Hull", "Complete a Rescue without playing a Shield."),
    amb(4, Goal::LeanRun, "Lean Run", "Complete a Haul without playing a Thruster."),
    amb(5, Goal::HandsOff, "Hands Off", "Complete a Bounty without playing a Damage card."),
    amb(
        6,
        Goal::Patchwork,
        "Patchwork",
        "Have a Marrow, a Hollins, a Kestrel and a Veil module installed.",
    ),
    amb(7, Goal::LoneGun, "Lone Gun", "Complete a Bounty alone."),
    amb(8, Goal::MarrowLoyalist, "Marrow Loyalist", "Have 3 Marrow modules installed."),
    amb(
        9,
        Goal::DeepPockets,
        "Deep Pockets",
        "Have 8 or more Scrip at the end of your turn as Captain.",
    ),
    amb(10, Goal::FullMuster, "Full Muster", "Play at least 3 Crew on one job."),
    amb(11, Goal::KestrelLoyalist, "Kestrel Loyalist", "Have 3 Kestrel modules installed."),
    amb(12, Goal::SoloHaul, "Solo Haul", "Complete a Haul alone."),
    amb(13, Goal::Afterburn, "Afterburn", "Play at least 3 Thrusters on one job."),
    amb(14, Goal::Turncoat, "Turncoat", "Fail a job as an ally."),
    amb(15, Goal::Pathfinder, "Pathfinder", "Complete a Survey alone."),
    amb(16, Goal::HoldTheLine, "Hold the Line", "Play at least 3 Shields on one job."),
    amb(17, Goal::HalcyonLoyalist, "Halcyon Loyalist", "Have 2 Halcyon modules installed."),
    amb(18, Goal::VeilLoyalist, "Veil Loyalist", "Have 3 Veil modules installed."),
    amb(19, Goal::HollinsLoyalist, "Hollins Loyalist", "Have 3 Hollins modules installed."),
    amb(20, Goal::Refit, "Refit", "Replace a module when you already have 4 installed."),
    amb(21, Goal::GrandFleet, "Grand Fleet", "Complete a job with every other player as an ally."),
    amb(22, Goal::LoneRescuer, "Lone Rescuer", "Complete a Rescue alone."),
];

pub fn ambition_of_face(face: u16) -> Option<&'static AmbitionDef> {
    face.checked_sub(AMBITION_BASE).and_then(|i| AMBITIONS.get(i as usize))
}

/// Card slots (D1): the supply in [`SUPPLY`] order, then the crew, then the ambitions.
pub fn deck() -> Vec<CardId> {
    let mut d: Vec<CardId> =
        SUPPLY.iter().flat_map(|&(k, n)| (0..n).map(move |_| k.id())).collect();
    d.extend((0..CREW.len() as u16).map(|i| CardId(CREW_BASE + i)));
    d.extend((0..AMBITIONS.len() as u16).map(|i| CardId(AMBITION_BASE + i)));
    d
}

/// The peril on each die face (D1.6).
pub const DIE_FACES: [u8; 6] = [0, 0, 1, 1, 2, 2];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_match_d1() {
        assert_eq!(SUPPLY.iter().map(|&(_, n)| n as usize).sum::<usize>(), 130);
        assert_eq!(deck().len(), 130 + 20 + 23);
        for (i, j) in JOBS.iter().enumerate() {
            assert_eq!(j.id as usize, i);
            assert!(j.dice <= 4);
        }
        for (i, m) in MODULES.iter().enumerate() {
            assert_eq!(m.id as usize, i);
            assert_eq!(m.ability as usize, i, "{} out of order", m.name);
        }
        for (i, c) in CREW.iter().enumerate() {
            assert_eq!(c.id as usize, i);
            assert_eq!(c.ability as usize, i);
        }
        for (i, a) in AMBITIONS.iter().enumerate() {
            assert_eq!(a.id as usize, i);
            assert_eq!(a.goal as usize, i);
        }
    }

    /// D1.4.1: a job's main requirement follows its kind.
    #[test]
    fn main_requirement_follows_kind() {
        for j in &JOBS {
            let main = match j.kind {
                JobKind::Survey => Req::Reactor,
                JobKind::Haul => Req::Thruster,
                JobKind::Rescue => Req::Shield,
                JobKind::Bounty => Req::Damage,
            };
            assert!(j.need[main.idx()] > 0, "{}", j.name);
        }
    }

    /// D2.3 needs enough low-peril jobs to fill the Board.
    #[test]
    fn enough_low_jobs() {
        assert!(JOBS.iter().filter(|j| j.dice <= 2).count() >= 8);
        assert_eq!(JOBS.iter().filter(|j| j.dice == 4).count(), 4);
    }
}
