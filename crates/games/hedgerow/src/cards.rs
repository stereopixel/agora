//! What the cards are made of: birds, the few effects every power is built from (H8), studies and
//! surveys. The birds themselves are in `birds.rs`, generated from `data/`.

use crate::rules::{Cost, Food, Habitat, SPACES};
use crate::{Perch, birds::BIRDS};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Family {
    Wildfowl,
    Waterbird,
    Wader,
    Seabird,
    Prey,
    Gamebird,
    Woodlander,
    Warbler,
    Thrush,
    Finch,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Nest {
    Ground,
    Tussock,
    Branch,
    Hole,
    /// Counts as every kind (H1.5).
    Odd,
    None,
}

impl Nest {
    pub fn is(self, kind: Self) -> bool {
        self == kind || self == Self::Odd
    }
}

/// Which birds an egg may go to.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "nest")]
pub enum Where {
    Any,
    /// The bird whose power it is.
    Here,
    Nest(Nest),
    /// This nest, but not the bird whose power it is (H8.17).
    Other(Nest),
}

/// What a swap asks for.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "food")]
pub enum Give {
    Food(Food),
    Any,
    /// A bird from your hand goes under this one.
    Tuck,
    /// An egg of another bird of yours.
    Egg,
}

/// The effects powers are made of (H8).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "of")]
pub enum Eff {
    Nothing,
    /// From the supply.
    Food(Food, u8),
    Any(u8),
    /// Dice from the feeder, of your choice.
    Die(u8),
    /// One die showing this food, if there is one.
    DieOf(Food),
    /// Every die showing it.
    AllDice(Food),
    /// One die showing it, stored.
    StoreDie(Food),
    Store(Food, u8),
    Egg(Where, u8),
    /// One on each of your birds with this nest.
    EggEach(Nest),
    /// Everyone lays one on a bird with this nest; you may lay one on a second.
    AllEgg(Nest),
    Draw(u8),
    /// H8.10
    DrawDrop(u8),
    /// H8.11
    DealRound,
    /// H8.7
    Search(Food),
    /// H8.6
    Hunt(u16),
    FewestDie(Habitat),
    FewestDraw(Habitat),
    AllFood(Food),
    AllDraw,
    AllDie,
    /// From the deck, under this bird.
    Tuck(u8),
    Swap(Give, &'static Eff),
    Copy,
    CopyHunt,
    More,
    Study,
    Move,
}

/// What sets off a watching bird (H8.16).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "of")]
pub enum On {
    Play(Habitat),
    Lay,
    /// A hunt that caught something.
    Hunt,
    Takes(Food),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "does")]
pub enum Power {
    None,
    Arrives(Eff),
    Calls(Eff),
    Watches(On, Eff),
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Bird {
    pub name: &'static str,
    pub latin: &'static str,
    pub family: Family,
    pub homes: &'static [u8],
    pub cost: Cost,
    pub points: i32,
    pub nest: Nest,
    pub room: u8,
    /// Wingspan in cm.
    pub span: u16,
    pub power: Power,
}

impl Bird {
    pub fn lives_in(&self, h: Habitat) -> bool {
        self.homes.contains(&(h.idx() as u8))
    }

    pub fn eff(&self) -> Eff {
        match self.power {
            Power::None => Eff::Nothing,
            Power::Arrives(e) | Power::Calls(e) | Power::Watches(_, e) => e,
        }
    }

    pub fn calls(&self) -> bool {
        matches!(self.power, Power::Calls(_))
    }

    /// H12.4: a call another bird may copy.
    pub fn copied(&self, hunts: bool) -> bool {
        self.calls()
            && !matches!(self.eff(), Eff::Copy | Eff::CopyHunt)
            && (!hunts || matches!(self.eff(), Eff::Hunt(_)))
    }
}

pub fn bird(id: u8) -> &'static Bird {
    &BIRDS[usize::from(id)]
}

/// What a study or a survey counts in a reserve.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "of")]
pub enum Ask {
    BirdsIn(Habitat),
    Nest(Nest),
    /// Their cost shows this food.
    Eats(Food),
    Families(Family, Family),
    /// Wingspan of at least this.
    Wide(u16),
    /// Wingspan of at most this.
    Small(u16),
    /// Birds worth at most this.
    Plain(i32),
    /// Birds that could live in more than one habitat.
    Roamers,
    /// Birds whose power is used on arrival.
    Arrivals,
    /// Birds with at least this many eggs.
    Clutch(u8),
    /// Different families.
    Kinds,
    /// Columns with a bird in all three habitats.
    Columns,
    /// Birds in the habitat with fewest, and with most.
    Emptiest,
    Fullest,
    EggsIn(Habitat),
    Stored,
    Tucked,
}

impl Ask {
    /// For the asks one bird can meet alone.
    pub fn meets(self, b: &Bird) -> Option<bool> {
        Some(match self {
            Self::Nest(n) => b.nest.is(n),
            Self::Eats(f) => b.cost.food[f.idx()] > 0,
            Self::Families(x, y) => b.family == x || b.family == y,
            Self::Wide(cm) => b.span >= cm,
            Self::Small(cm) => b.span <= cm,
            Self::Plain(n) => b.points <= n,
            Self::Roamers => b.homes.len() > 1,
            Self::Arrivals => matches!(b.power, Power::Arrives(_)),
            _ => return None,
        })
    }

    pub fn count(self, rows: &[Vec<Perch>; 3]) -> u8 {
        let all = || rows.iter().flatten();
        let lens = || rows.iter().map(Vec::len);
        match self {
            Self::BirdsIn(h) => rows[h.idx()].len() as u8,
            Self::Clutch(n) => all().filter(|p| p.eggs >= n).count() as u8,
            Self::Kinds => {
                let mut f: Vec<Family> = all().map(|p| bird(p.bird).family).collect();
                f.sort_unstable();
                f.dedup();
                f.len() as u8
            }
            Self::Columns => {
                (0..SPACES).filter(|&c| rows.iter().all(|r| r.len() > c)).count() as u8
            }
            Self::Emptiest => lens().min().unwrap_or(0) as u8,
            Self::Fullest => lens().max().unwrap_or(0) as u8,
            Self::EggsIn(h) => rows[h.idx()].iter().map(|p| p.eggs).sum(),
            Self::Stored => all().map(|p| p.stored.iter().sum::<u8>()).sum(),
            Self::Tucked => all().map(|p| p.tucked).sum(),
            _ => all().filter(|p| self.meets(bird(p.bird)) == Some(true)).count() as u8,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "points")]
pub enum Pays {
    Each(i32),
    /// Points for enough of it, twice.
    Steps([(u8, i32); 2]),
}

/// A secret goal.
#[derive(Clone, Copy, Debug, Serialize)]
pub struct Study {
    pub name: &'static str,
    pub ask: Ask,
    pub pays: Pays,
}

impl Study {
    pub fn points(&self, count: u8) -> i32 {
        match self.pays {
            Pays::Each(n) => n * i32::from(count),
            Pays::Steps(s) => {
                s.iter().filter(|(n, _)| count >= *n).map(|(_, p)| *p).max().unwrap_or(0)
            }
        }
    }

    /// H11.1: one the Twitcher can have.
    pub fn for_twitcher(&self) -> bool {
        self.ask.meets(&BIRDS[0]).is_some()
    }
}

const fn steps(name: &'static str, ask: Ask, a: (u8, i32), b: (u8, i32)) -> Study {
    Study { name, ask, pays: Pays::Steps([a, b]) }
}

const fn each(name: &'static str, ask: Ask, points: i32) -> Study {
    Study { name, ask, pays: Pays::Each(points) }
}

pub const STUDIES: [Study; 26] = [
    steps("Mind Your Feet", Ask::Nest(Nest::Ground), (4, 3), (6, 7)),
    steps("In the Long Grass", Ask::Nest(Nest::Tussock), (3, 3), (5, 7)),
    steps("Up in the Branches", Ask::Nest(Nest::Branch), (4, 3), (6, 7)),
    steps("Holes and Hollows", Ask::Nest(Nest::Hole), (4, 4), (5, 7)),
    steps("Still Waters", Ask::Families(Family::Wildfowl, Family::Waterbird), (2, 3), (4, 7)),
    steps("Tide Tables", Ask::Families(Family::Wader, Family::Seabird), (2, 3), (4, 7)),
    steps("Dawn Chorus", Ask::Families(Family::Warbler, Family::Thrush), (2, 3), (4, 7)),
    each("Seed Merchants", Ask::Families(Family::Finch, Family::Gamebird), 2),
    each("Hooked Bills", Ask::Families(Family::Prey, Family::Prey), 2),
    each("Woodland Register", Ask::Families(Family::Woodlander, Family::Woodlander), 2),
    steps("Turning Stones", Ask::Eats(Food::Grub), (6, 3), (8, 7)),
    steps("Gleaners", Ask::Eats(Food::Seed), (4, 3), (6, 7)),
    each("Hips and Haws", Ask::Eats(Food::Berry), 2),
    each("Gone Fishing", Ask::Eats(Food::Fish), 2),
    each("Night Shift", Ask::Eats(Food::Vole), 2),
    steps("Long Shadows", Ask::Wide(100), (3, 4), (4, 7)),
    steps("Pocket Sized", Ask::Small(26), (3, 3), (5, 7)),
    steps("Everyday Birds", Ask::Plain(2), (4, 4), (6, 8)),
    steps("Full House", Ask::Clutch(4), (2, 3), (4, 7)),
    steps("No Fixed Address", Ask::Roamers, (4, 3), (6, 7)),
    steps("First Impressions", Ask::Arrivals, (4, 4), (6, 7)),
    steps("The Winter Larder", Ask::Stored, (4, 4), (8, 8)),
    steps("Flocks at Dusk", Ask::Tucked, (3, 3), (7, 7)),
    each("Top to Bottom", Ask::Columns, 2),
    steps("A Bit of Everything", Ask::Kinds, (5, 3), (7, 7)),
    steps("Favourite Corner", Ask::Fullest, (4, 4), (5, 7)),
];

/// Eight tiles, two sides each (H1.6).
pub const SURVEYS: [[Ask; 2]; 8] = [
    [Ask::BirdsIn(Habitat::Copse), Ask::EggsIn(Habitat::Mere)],
    [Ask::BirdsIn(Habitat::Meadow), Ask::EggsIn(Habitat::Copse)],
    [Ask::BirdsIn(Habitat::Mere), Ask::EggsIn(Habitat::Meadow)],
    [Ask::Nest(Nest::Ground), Ask::Tucked],
    [Ask::Nest(Nest::Branch), Ask::Stored],
    [Ask::Nest(Nest::Hole), Ask::Clutch(2)],
    [Ask::Nest(Nest::Tussock), Ask::Kinds],
    [Ask::Emptiest, Ask::Small(30)],
];

/// A survey by its id: twice its tile, plus its side.
pub fn survey(id: u8) -> Ask {
    SURVEYS[usize::from(id / 2)][usize::from(id % 2)]
}
