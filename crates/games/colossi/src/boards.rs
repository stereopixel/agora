//! The seven monuments (C1.5), each with a day and a night side.

use crate::effect::{
    CEDAR, COPPER, CRAFT, Cost, Count, DYE, Effect, FAIENCE, GRANITE, INCENSE, Power, RAW, SALT,
    Side, Who, arms, coins, discount, goods, makes, per_other, points, power,
};
use serde::Serialize;

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Stage {
    pub cost: Cost,
    pub effects: &'static [Effect],
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Monument {
    /// Stable, for art and saved states.
    pub id: &'static str,
    pub name: &'static str,
    pub city: &'static str,
    /// The starting good (C2.3).
    pub good: usize,
    /// Day, then night.
    pub sides: [&'static [Stage]; 2],
}

const fn s(cost: &str, effects: &'static [Effect]) -> Stage {
    Stage { cost: goods(cost), effects }
}

pub const MONUMENTS: [Monument; 7] = [
    Monument {
        id: "tidegate",
        name: "The Tidegate",
        city: "Orsa",
        good: SALT,
        sides: [
            &[s("CC", &[points(3)]), s("UUS", &[points(2), coins(6)]), s("GGGF", &[points(8)])],
            &[
                s("CU", &[power(Power::Toll), points(2)]),
                s("SSI", &[points(4), coins(3)]),
                s("CCCD", &[points(7)]),
            ],
        ],
    },
    Monument {
        id: "sunstair",
        name: "The Sun Stair",
        city: "Ismara",
        good: GRANITE,
        sides: [
            &[s("SS", &[points(5)]), s("CCC", &[points(6)]), s("GGGU", &[points(8)])],
            &[
                s("CC", &[points(4)]),
                s("UUS", &[points(5)]),
                s("GGGD", &[points(6)]),
                s("CCUUI", &[points(9)]),
            ],
        ],
    },
    Monument {
        id: "pillars",
        name: "The Singing Pillars",
        city: "Valdur",
        good: INCENSE,
        sides: [
            &[s("GG", &[points(3)]), s("SSC", &[Effect::StudyAny]), s("UUUF", &[points(7)])],
            &[
                s("CS", &[points(2), coins(3)]),
                s("GGD", &[Effect::StudyAny]),
                s("UUFI", &[Effect::StudyAny]),
            ],
        ],
    },
    Monument {
        id: "bull",
        name: "The Winged Bull",
        city: "Assarra",
        good: COPPER,
        sides: [
            &[s("GG", &[points(3)]), s("UUC", &[arms(2)]), s("SSSD", &[points(7)])],
            &[s("CCU", &[arms(1), points(3)]), s("UUUS", &[arms(2), points(4)])],
        ],
    },
    Monument {
        id: "mountain",
        name: "The Hollow Mountain",
        city: "Petrel",
        good: CEDAR,
        sides: [
            &[
                s("SS", &[points(3)]),
                s("GGC", &[makes(&[RAW]), points(1)]),
                s("UUUI", &[points(7)]),
            ],
            &[
                s("UU", &[power(Power::Heritage), points(2)]),
                s("CCG", &[points(5)]),
                s("SSSF", &[points(6), power(Power::Truce)]),
            ],
        ],
    },
    Monument {
        id: "skywheel",
        name: "The Sky Wheel",
        city: "Thessane",
        good: FAIENCE,
        sides: [
            &[
                s("UU", &[points(3)]),
                s("CCG", &[makes(&[CRAFT]), points(2)]),
                s("SSSF", &[points(7)]),
            ],
            &[
                s("SC", &[points(2)]),
                s("GGU", &[power(Power::MasterBuilders), points(2)]),
                s("CCCI", &[points(6)]),
            ],
        ],
    },
    Monument {
        id: "bridge",
        name: "The Bridge of Kings",
        city: "Ondra",
        good: DYE,
        sides: [
            &[
                s("CU", &[discount(RAW | CRAFT, Side::Both), points(1)]),
                s("SSG", &[points(4)]),
                s("GGCD", &[points(7)]),
            ],
            &[
                s("SS", &[power(Power::Shrewd), points(3)]),
                s("CCU", &[points(4)]),
                s("GGGF", &[points(3), per_other(Count::Stages, Who::Three, 0, 1)]),
            ],
        ],
    },
];
