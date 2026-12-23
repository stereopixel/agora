//! What a building or a monument stage gives (C8): data, composed from this small set.

use serde::Serialize;

/// C1.2, in the order costs and stocks are indexed.
pub const GOODS: usize = 7;
pub const CEDAR: usize = 0;
pub const GRANITE: usize = 1;
pub const COPPER: usize = 2;
pub const SALT: usize = 3;
pub const DYE: usize = 4;
pub const FAIENCE: usize = 5;
pub const INCENSE: usize = 6;

/// A set of goods, one bit each.
pub type GoodSet = u8;
pub const RAW: GoodSet = 0b000_1111;
pub const CRAFT: GoodSet = 0b111_0000;

/// How many of each good.
pub type Cost = [u8; GOODS];

/// The index of a good's letter, in `C G U S D F I` order.
const fn good(letter: u8) -> usize {
    match letter {
        b'C' => CEDAR,
        b'G' => GRANITE,
        b'U' => COPPER,
        b'S' => SALT,
        b'D' => DYE,
        b'F' => FAIENCE,
        b'I' => INCENSE,
        _ => panic!("not a good"),
    }
}

/// `goods("GGF")`: two granite and a faience.
pub const fn goods(letters: &str) -> Cost {
    let (b, mut out, mut i) = (letters.as_bytes(), [0; GOODS], 0);
    while i < b.len() {
        out[good(b[i])] += 1;
        i += 1;
    }
    out
}

/// `one_of("CG")`: cedar or granite.
pub const fn one_of(letters: &str) -> GoodSet {
    let (b, mut out, mut i) = (letters.as_bytes(), 0, 0);
    while i < b.len() {
        out |= 1 << good(b[i]);
        i += 1;
    }
    out
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Family {
    Raw,
    Craft,
    Civic,
    Trade,
    War,
    Learning,
    Guild,
}

pub const DISCIPLINES: usize = 3;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Discipline {
    Stars,
    Numbers,
    Healing,
}

/// Whose city is counted, or which neighbour a discount is for.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Who {
    You,
    Neighbours,
    /// You and both neighbours.
    Three,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Side {
    Left,
    Right,
    Both,
}

/// C8.4
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "of", content = "family", rename_all = "camelCase")]
pub enum Count {
    Family(Family),
    Stages,
    Victories,
    /// Buildings built by a chain (C4.4).
    Chained,
}

/// C8.8
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Power {
    MasterBuilders,
    Toll,
    Heritage,
    Truce,
    Shrewd,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Effect {
    /// Each set gives one of its goods a pick (C4.2).
    Goods {
        units: &'static [GoodSet],
    },
    Points {
        n: u8,
    },
    Coins {
        n: u8,
    },
    /// Coins at once and points at the end for each of `count`.
    Per {
        count: Count,
        who: Who,
        coins: u8,
        points: u8,
    },
    Arms {
        n: u8,
    },
    Study {
        discipline: Discipline,
    },
    StudyAny,
    Discount {
        goods: GoodSet,
        side: Side,
    },
    Power {
        power: Power,
    },
}

pub const fn points(n: u8) -> Effect {
    Effect::Points { n }
}
pub const fn coins(n: u8) -> Effect {
    Effect::Coins { n }
}
pub const fn arms(n: u8) -> Effect {
    Effect::Arms { n }
}
pub const fn study(discipline: Discipline) -> Effect {
    Effect::Study { discipline }
}
pub const fn makes(units: &'static [GoodSet]) -> Effect {
    Effect::Goods { units }
}
pub const fn power(power: Power) -> Effect {
    Effect::Power { power }
}
pub const fn discount(goods: GoodSet, side: Side) -> Effect {
    Effect::Discount { goods, side }
}
/// `coins` and `points` for each building of a family.
pub const fn per(family: Family, who: Who, coins: u8, points: u8) -> Effect {
    Effect::Per { count: Count::Family(family), who, coins, points }
}
pub const fn per_other(count: Count, who: Who, coins: u8, points: u8) -> Effect {
    Effect::Per { count, who, coins, points }
}
