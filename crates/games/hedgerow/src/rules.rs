//! Pure rules: foods and payments, what a habitat gives, survey points. No state, no hidden cards.

use serde::{Deserialize, Serialize};

pub const SEATS: (u8, u8) = (1, 5);
/// Turns of each round (H3.1).
pub const TURNS: [u8; 4] = [8, 7, 6, 5];
pub const ROUNDS: usize = TURNS.len();
/// Spaces in a habitat.
pub const SPACES: usize = 5;
/// Birds in the path.
pub const PATH: usize = 3;
pub const DEALT: usize = 5;
pub const STUDIES_DEALT: usize = 2;
pub const DICE: usize = 5;
/// The most a survey counts when each scores (H9.1).
pub const EACH_MOST: u8 = 5;
/// What the first three places of a survey score, by round (H9.1).
pub const PLACES: [[i32; 3]; ROUNDS] = [[4, 1, 0], [5, 2, 1], [6, 3, 2], [7, 4, 3]];

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Food {
    Grub,
    Seed,
    Berry,
    Fish,
    Vole,
}

impl Food {
    pub const ALL: [Self; 5] = [Self::Grub, Self::Seed, Self::Berry, Self::Fish, Self::Vole];

    pub fn idx(self) -> usize {
        self as usize
    }
}

/// A die's face (H1.4).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Face {
    Grub,
    Seed,
    Berry,
    Fish,
    Vole,
    /// Grub or seed.
    Either,
}

impl Face {
    pub const ALL: [Self; 6] =
        [Self::Grub, Self::Seed, Self::Berry, Self::Fish, Self::Vole, Self::Either];

    pub fn rolled(v: u32) -> Self {
        Self::ALL[v as usize % Self::ALL.len()]
    }

    /// The face that shows just this food.
    pub fn of(food: Food) -> Self {
        Self::ALL[food.idx()]
    }

    pub fn gives(self, food: Food) -> bool {
        self == Self::of(food) || (self == Self::Either && matches!(food, Food::Grub | Food::Seed))
    }

    pub fn foods(self) -> impl Iterator<Item = Food> {
        Food::ALL.into_iter().filter(move |&f| self.gives(f))
    }
}

/// H5.5: every die left shows one face.
pub fn alike(tray: &[Face]) -> bool {
    !tray.is_empty() && tray.iter().all(|f| *f == tray[0])
}

/// How much of each food.
pub type Purse = [u8; 5];

pub fn total(p: &Purse) -> u8 {
    p.iter().sum()
}

/// What a bird eats (H4.3).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Cost {
    /// By [`Food`], then food of any kind.
    pub food: [u8; 6],
    /// Any one of them will do.
    pub either: bool,
}

impl Cost {
    /// Every plain list of foods that covers it.
    fn ways(&self) -> Vec<[u8; 6]> {
        if !self.either {
            return vec![self.food];
        }
        let one = |i: usize| {
            let mut w = [0; 6];
            w[i] = 1;
            w
        };
        (0..6).filter(|&i| self.food[i] > 0).map(one).collect()
    }

    /// How many foods it takes.
    pub fn meals(&self) -> u8 {
        if self.either { 1 } else { self.food.iter().sum() }
    }

    /// Whether `paid` covers it with nothing over; two foods stand for any one (H4.4).
    pub fn paid_by(&self, paid: &Purse) -> bool {
        self.ways().iter().any(|w| exact(w, paid))
    }

    /// The cheapest way to pay out of `purse`, from the foods there are most of; `None` if short.
    pub fn payment(&self, purse: &Purse) -> Option<Purse> {
        self.ways().iter().filter_map(|w| pay(w, purse)).min_by_key(total)
    }

    /// Every way to pay out of `purse`.
    pub fn payments(&self, purse: &Purse) -> Vec<Purse> {
        let mut out = vec![];
        spread(self, 0, self.meals() * 2, &mut [0; 5], purse, &mut out);
        out
    }
}

fn exact(need: &[u8; 6], paid: &Purse) -> bool {
    let (mut spare, mut lack) = (0, 0);
    for (need, have) in need.iter().zip(paid) {
        spare += have.saturating_sub(*need);
        lack += need.saturating_sub(*have);
    }
    spare == need[5] + 2 * lack
}

fn pay(need: &[u8; 6], purse: &Purse) -> Option<Purse> {
    let mut paid = [0; 5];
    let mut left = *purse;
    let mut spare = need[5];
    for i in 0..5 {
        paid[i] = need[i].min(left[i]);
        left[i] -= paid[i];
        spare += 2 * (need[i] - paid[i]);
    }
    for _ in 0..spare {
        let i = (0..5).rev().max_by_key(|&i| left[i]).filter(|&i| left[i] > 0)?;
        left[i] -= 1;
        paid[i] += 1;
    }
    Some(paid)
}

fn spread(c: &Cost, i: usize, most: u8, at: &mut Purse, purse: &Purse, out: &mut Vec<Purse>) {
    if i == 5 {
        if c.paid_by(at) {
            out.push(*at);
        }
        return;
    }
    for n in 0..=purse[i].min(most) {
        at[i] = n;
        spread(c, i + 1, most - n, at, purse, out);
    }
    at[i] = 0;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Habitat {
    Copse,
    Meadow,
    Mere,
}

impl Habitat {
    pub const ALL: [Self; 3] = [Self::Copse, Self::Meadow, Self::Mere];

    pub fn idx(self) -> usize {
        self as usize
    }
}

/// Eggs to play a bird in the space at `col` (H4.2).
pub const fn egg_cost(col: usize) -> usize {
    col.div_ceil(2)
}

/// What using a habitat with `birds` birds in it gives (H5.1).
pub const fn yields(habitat: Habitat, birds: usize) -> u8 {
    let n = (birds / 2) as u8;
    match habitat {
        Habitat::Copse | Habitat::Mere => 1 + n,
        Habitat::Meadow => 2 + n,
    }
}

/// Whether one more may be bought (H5.2, H6.2, H7.3).
pub const fn one_more(birds: usize) -> bool {
    birds % 2 == 1
}

/// H9.1, "most": what each count scores in this round (0-based).
pub fn most_points(counts: &[u8], round: usize) -> Vec<i32> {
    let place = |i: usize| PLACES[round].get(i).copied().unwrap_or(0);
    counts
        .iter()
        .map(|&c| {
            if c == 0 {
                return 0;
            }
            let above = counts.iter().filter(|&&o| o > c).count();
            let tied = counts.iter().filter(|&&o| o == c).count();
            (above..above + tied).map(place).sum::<i32>() / tied as i32
        })
        .collect()
}

/// H9.1, "each".
pub fn each_points(counts: &[u8]) -> Vec<i32> {
    counts.iter().map(|&c| i32::from(c.min(EACH_MOST))).collect()
}
