//! The buildings (C1.3) and what each age's deck holds.

use crate::effect::Discipline::{Healing, Numbers, Stars};
use crate::effect::Family::{Civic, Craft, Guild, Learning, Raw, Trade, War};
use crate::effect::Who::{Neighbours, Three, You};
use crate::effect::{
    CRAFT, Cost, Count, Effect, Family, RAW, Side, arms, coins, discount, goods, makes, one_of,
    per, per_other, points, study,
};
use agora_core::CardId;
use serde::Serialize;

pub const HAND: usize = 7;
pub const AGES: u8 = 3;

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Building {
    pub name: &'static str,
    pub age: u8,
    pub family: Family,
    /// Coins to the bank, then goods (C4.1).
    pub coins: u8,
    pub cost: Cost,
    /// Free if this one stands in your city (C4.4).
    pub after: Option<&'static str>,
    pub effects: &'static [Effect],
    /// One copy from each of these player counts up; guilds have none (C1.4).
    pub from: &'static [u8],
}

const fn b(
    age: u8,
    family: Family,
    name: &'static str,
    cost: &str,
    effects: &'static [Effect],
    from: &'static [u8],
) -> Building {
    Building { name, age, family, coins: 0, cost: goods(cost), after: None, effects, from }
}

impl Building {
    const fn pay(mut self, coins: u8) -> Self {
        self.coins = coins;
        self
    }
    const fn after(mut self, name: &'static str) -> Self {
        self.after = Some(name);
        self
    }
}

const C: u8 = one_of("C");
const G: u8 = one_of("G");
const U: u8 = one_of("U");
const S: u8 = one_of("S");
const D: u8 = one_of("D");
const F: u8 = one_of("F");
const I: u8 = one_of("I");

pub const BUILDINGS: &[Building] = &[
    // First age
    b(1, Raw, "Cedar Grove", "", &[makes(&[C])], &[3, 5]),
    b(1, Raw, "Granite Ledge", "", &[makes(&[G])], &[3, 6]),
    b(1, Raw, "Copper Seam", "", &[makes(&[U])], &[3, 4]),
    b(1, Raw, "Salt Pans", "", &[makes(&[S])], &[3, 7]),
    b(1, Raw, "Wooded Ridge", "", &[makes(&[C | G])], &[3, 6]).pay(1),
    b(1, Raw, "Dry Lakebed", "", &[makes(&[U | S])], &[3]).pay(1),
    b(1, Raw, "Charcoal Camp", "", &[makes(&[C | U])], &[4]).pay(1),
    b(1, Raw, "White Cliffs", "", &[makes(&[G | S])], &[5]).pay(1),
    b(1, Raw, "Broken Hills", "", &[makes(&[G | U])], &[6]).pay(1),
    b(1, Raw, "Tidal Forest", "", &[makes(&[C | S])], &[7]).pay(1),
    b(1, Craft, "Dye Vats", "", &[makes(&[D])], &[3, 6]),
    b(1, Craft, "Faience Kiln", "", &[makes(&[F])], &[3, 5]),
    b(1, Craft, "Incense Yard", "", &[makes(&[I])], &[3, 7]),
    b(1, Civic, "Founder's Tomb", "G", &[points(3)], &[3, 5]),
    b(1, Civic, "Fountain Court", "F", &[points(3)], &[3, 7]),
    b(1, Civic, "Festival Ground", "", &[points(2)], &[3, 4]),
    b(1, Civic, "Processional Way", "S", &[points(3)], &[4]),
    b(1, Trade, "Dawn Road", "", &[discount(RAW, Side::Right)], &[3, 7]),
    b(1, Trade, "Dusk Road", "", &[discount(RAW, Side::Left)], &[3, 7]),
    b(1, Trade, "Harbour Scales", "", &[discount(CRAFT, Side::Both)], &[3, 6]),
    b(1, Trade, "Moneylender", "", &[coins(6)], &[4, 5]),
    b(1, War, "Watch Posts", "C", &[arms(1)], &[3, 7]),
    b(1, War, "Slingers' Yard", "S", &[arms(1)], &[3, 5]),
    b(1, War, "Shield Makers", "U", &[arms(1)], &[3, 4]),
    b(1, War, "Hill Fort", "G", &[arms(1)], &[6]),
    b(1, Learning, "Night Terrace", "D", &[study(Stars)], &[3, 6]),
    b(1, Learning, "Counting House", "F", &[study(Numbers)], &[3, 4]),
    b(1, Learning, "Herb Garden", "I", &[study(Healing)], &[3, 5]),
    // Second age
    b(2, Raw, "Log Rafts", "", &[makes(&[C, C])], &[3, 4]).pay(2),
    b(2, Raw, "Deep Quarry", "", &[makes(&[G, G])], &[3, 5]).pay(2),
    b(2, Raw, "Smelting Works", "", &[makes(&[U, U])], &[3, 6]).pay(2),
    b(2, Raw, "Salt Caravan", "", &[makes(&[S, S])], &[3, 7]).pay(2),
    b(2, Craft, "Purple Quay", "", &[makes(&[D])], &[3, 5]),
    b(2, Craft, "Glaze House", "", &[makes(&[F])], &[3, 6]),
    b(2, Craft, "Resin Hall", "", &[makes(&[I])], &[3, 7]),
    b(2, Civic, "Water Stair", "GGG", &[points(5)], &[3, 6]).after("Fountain Court"),
    b(2, Civic, "Orators' Steps", "USD", &[points(4)], &[3, 5]).after("Festival Ground"),
    b(2, Civic, "Hall of Names", "CCF", &[points(4)], &[3, 4]).after("Founder's Tomb"),
    b(2, Civic, "Council Ring", "SSU", &[points(4)], &[3, 7]).after("Processional Way"),
    b(2, Civic, "Lion Avenue", "CCSI", &[points(5)], &[6]),
    b(2, Trade, "Camel Yards", "SS", &[makes(&[RAW])], &[3, 5]),
    b(2, Trade, "Import House", "GG", &[makes(&[CRAFT])], &[3, 7]).after("Harbour Scales"),
    b(2, Trade, "Weighing Hall", "", &[coins(1), per(Raw, You, 2, 0)], &[3, 5]),
    b(2, Trade, "Silk Booths", "", &[coins(2), per(Craft, Three, 1, 0)], &[4, 7]),
    b(2, Trade, "Ferry Landing", "C", &[per(Trade, Three, 1, 0), points(1)], &[4, 6])
        .after("Moneylender"),
    b(2, War, "Chariot Sheds", "CCU", &[arms(2)], &[3, 7]),
    b(2, War, "Spear Hall", "UUS", &[arms(2)], &[3, 5]).after("Shield Makers"),
    b(2, War, "Bowyers' Row", "CSD", &[arms(2)], &[3, 7]).after("Slingers' Yard"),
    b(2, War, "Stone Ramparts", "GGG", &[arms(2)], &[4, 6]).after("Watch Posts"),
    b(2, Learning, "Chart Room", "UUI", &[study(Stars)], &[3, 5]).after("Night Terrace"),
    b(2, Learning, "Surveyors' Hall", "GGD", &[study(Numbers)], &[3, 4]).after("Counting House"),
    b(2, Learning, "House of Healing", "SSF", &[study(Healing)], &[3, 6]).after("Herb Garden"),
    b(2, Learning, "Dream Temple", "CSD", &[study(Healing)], &[3, 4]),
    // Third age
    b(3, Civic, "Golden Dome", "GUSDFI", &[points(7)], &[3, 4]),
    b(3, Civic, "Hanging Groves", "CCS", &[points(5)], &[3, 4, 7]).after("Water Stair"),
    b(3, Civic, "Great Assembly", "CGUUF", &[points(7)], &[3, 6]).after("Orators' Steps"),
    b(3, Civic, "Royal Tombs", "GGGD", &[points(6)], &[3, 6]).after("Hall of Names"),
    b(3, Civic, "Hall of Treaties", "SSSI", &[points(6)], &[3, 5, 7]).after("Council Ring"),
    b(3, Civic, "Terrace of Kings", "CUUUF", &[points(7)], &[5, 7]),
    b(3, Trade, "Freight Harbour", "CCF", &[coins(3), per(Raw, You, 0, 1)], &[3, 5])
        .after("Camel Yards"),
    b(3, Trade, "Jewellers' Street", "UD", &[per(Craft, You, 1, 2)], &[3, 6]).after("Silk Booths"),
    b(3, Trade, "Grand Exchange", "GCI", &[per(Trade, You, 1, 1)], &[3, 4, 7])
        .after("Import House"),
    b(3, Trade, "Festival Barges", "CSF", &[per_other(Count::Stages, You, 1, 1)], &[4, 6]),
    b(3, War, "Ram Foundry", "UUUC", &[arms(3)], &[3, 6]).after("Chariot Sheds"),
    b(3, War, "Great Citadel", "GGGU", &[arms(3)], &[3, 4]).after("Stone Ramparts"),
    b(3, War, "War Fleet", "CCCD", &[arms(3)], &[3, 5]).after("Bowyers' Row"),
    b(3, War, "Mercenary Camp", "", &[arms(3)], &[4, 7]).pay(5),
    b(3, Learning, "Sky Tower", "GGFI", &[study(Stars)], &[3, 5]).after("Chart Room"),
    b(3, Learning, "Hall of Geometers", "CCDI", &[study(Numbers)], &[3, 5])
        .after("Surveyors' Hall"),
    b(3, Learning, "Healers' Cloister", "SSSD", &[study(Healing)], &[3, 6])
        .after("House of Healing"),
    b(3, Learning, "Star Causeway", "GUUD", &[study(Stars)], &[3]),
    b(3, Learning, "Water Clock", "CSFI", &[study(Numbers)], &[3, 7]),
    // Guilds
    b(3, Guild, "Carriers' Guild", "CGUS", &[per(Raw, Three, 0, 1)], &[]),
    b(3, Guild, "Glaziers' Guild", "UUSS", &[per(Craft, Neighbours, 0, 2)], &[]),
    b(3, Guild, "Brokers' Guild", "SDFI", &[per(Trade, Three, 0, 1)], &[]),
    b(3, Guild, "Scholars' Guild", "CCUI", &[per(Learning, Neighbours, 0, 1)], &[]),
    b(3, Guild, "Captains' Guild", "GUUF", &[per(War, Three, 0, 1)], &[]),
    b(3, Guild, "Masons' Guild", "GGSD", &[per_other(Count::Stages, Three, 0, 1)], &[]),
    b(3, Guild, "Heralds' Guild", "CGSF", &[per(Civic, Neighbours, 0, 1)], &[]),
    b(3, Guild, "Veterans' Guild", "CUUUD", &[per_other(Count::Victories, You, 0, 2)], &[]),
    b(3, Guild, "Sages' Guild", "CCFD", &[Effect::StudyAny], &[]),
    b(3, Guild, "Founders' Guild", "GSI", &[per_other(Count::Chained, You, 0, 2)], &[]),
];

pub fn building(id: CardId) -> Option<&'static Building> {
    BUILDINGS.get(usize::from(id.0))
}

pub fn named(name: &str) -> Option<CardId> {
    BUILDINGS.iter().position(|b| b.name == name).map(|i| CardId(i as u16))
}

pub fn guild_ids() -> impl Iterator<Item = CardId> {
    (0..BUILDINGS.len()).filter(|&i| BUILDINGS[i].family == Guild).map(|i| CardId(i as u16))
}

/// C1.4: guilds in the third deck.
pub fn guilds_used(seats: u8) -> usize {
    usize::from(seats) + 2
}

/// The cards of one age for this many players; the third age's guilds aren't among them.
pub fn age_cards(age: u8, seats: u8) -> impl Iterator<Item = CardId> {
    BUILDINGS.iter().enumerate().filter(move |(_, b)| b.age == age).flat_map(move |(i, b)| {
        let copies = b.from.iter().filter(|&&n| n <= seats).count();
        std::iter::repeat_n(CardId(i as u16), copies)
    })
}

/// Every slot: the three ages in order, then all the guilds.
pub fn deck(seats: u8) -> Vec<CardId> {
    (1..=AGES).flat_map(|a| age_cards(a, seats)).chain(guild_ids()).collect()
}
