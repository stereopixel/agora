//! Ashfleet's tables (`ASHFLEET.md`): commodities, costs, improvement tracks, guards, the event
//! die, the progress decks and what grows with the table (A1, A12).
//!
//! The expansion has its own per-edition table, [`AshEdition`], picked from the seat count like
//! the base game's [`crate::rules::Edition`]: expansion × table size compose without either
//! knowing about the other.

use crate::rules::{Counts, Edition, GOODS, RESOURCES, Terrain};
use agora_core::CardId;
use serde::{Deserialize, Serialize};

/// A1.2: the commodities, as goods 5–7.
pub const PAPER: u8 = 5;
pub const CLOTH: u8 = 6;
pub const COIN: u8 = 7;
pub const COMMODITY_NAMES: [&str; 3] = ["paper", "cloth", "coin"];
/// Card ids of the commodities (paper, cloth, coin).
pub const COMMODITY_IDS: std::ops::Range<u16> = 10..13;
/// Card id of the first progress card kind.
pub const PROGRESS_ID: u16 = 13;

/// A10
pub const WIN_POINTS: u8 = 13;
/// A6.1: steps the fleet takes before it lands.
pub const FLEET_STEPS: u8 = 7;
/// A4.2
pub const PALISADES: u8 = 3;
/// A4.2: each palisade raises the hand limit by this.
pub const PALISADE_ROOM: usize = 2;
/// A5.1: guards of each rank per player.
pub const GUARDS_PER_RANK: u8 = 2;
/// A3.1
pub const MAX_LEVEL: u8 = 5;
/// A8.2
pub const HELD_LIMIT: usize = 4;

/// A4.1
pub const PALISADE_COST: Counts = Counts::of([0, 2, 0, 0, 0]);
pub const GUARD_COST: Counts = Counts::of([0, 0, 1, 0, 1]);
pub const PROMOTE_COST: Counts = Counts::of([0, 0, 1, 0, 1]);
pub const ACTIVATE_COST: Counts = Counts::of([0, 0, 0, 1, 0]);
/// A9.3 (Kiln): a city for less.
pub const KILN_COST: Counts = Counts::of([0, 0, 0, 1, 2]);

/// A3: the three improvement tracks, each paid in one commodity.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Track {
    Trade,
    Politics,
    Science,
}

pub const TRACKS: [Track; 3] = [Track::Trade, Track::Politics, Track::Science];

impl Track {
    pub fn index(self) -> usize {
        self as usize
    }

    /// A3.1: the commodity improvements on this track cost.
    pub fn commodity(self) -> u8 {
        match self {
            Track::Trade => CLOTH,
            Track::Politics => COIN,
            Track::Science => PAPER,
        }
    }
}

/// A3.1: level `level` (1–5) costs that many of the track's commodity.
pub fn improvement_cost(track: Track, level: u8) -> Counts {
    Counts::one(track.commodity(), level)
}

/// A2.2: whether a seat at `level` on a track draws its card when the red die shows `red`.
pub fn draws(level: u8, red: u8) -> bool {
    level > 0 && red <= level + 1
}

/// A2.1: the event die. Faces 0–2 are the fleet's ship, 3–5 the gates of the three tracks.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum EventFace {
    Ship,
    Gate(Track),
}

pub fn event_face(die: u8) -> EventFace {
    match die {
        3 => EventFace::Gate(Track::Trade),
        4 => EventFace::Gate(Track::Politics),
        5 => EventFace::Gate(Track::Science),
        _ => EventFace::Ship,
    }
}

/// A1.3: what one building on a hex of `terrain` produces. A city on forest, pasture or mountain
/// flow takes one resource and one commodity; anywhere else, two of the resource.
pub fn yields(terrain: Terrain, city: bool) -> Counts {
    let Some(r) = terrain.yields() else { return Counts::ZERO };
    let mut c = Counts::one(r, 1);
    if city {
        match terrain {
            Terrain::Forest => c[PAPER as usize] += 1,
            Terrain::Pasture => c[CLOTH as usize] += 1,
            Terrain::Mountain => c[COIN as usize] += 1,
            _ => c[r as usize] += 1,
        }
    }
    c
}

/// A8: the progress cards, by track. Names are ours.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Progress {
    // Trade (A9.1)
    Wharf,
    Broker,
    Factor,
    Convoy,
    Hoard,
    Levy,
    // Politics (A9.2)
    Tithe,
    Charter,
    Turncoat,
    Envoy,
    Plot,
    Arsonist,
    Informer,
    Rally,
    Alliance,
    // Science (A9.3)
    Augury,
    Hoist,
    Mason,
    Surveyor,
    Paddies,
    Kiln,
    Quarry,
    Press,
    Pathfinders,
    Armourer,
}

/// Every kind with how many of it the deck holds (A8.1), in card-id order.
pub const PROGRESS: [(Progress, usize); 25] = [
    (Progress::Wharf, 2),
    (Progress::Broker, 2),
    (Progress::Factor, 6),
    (Progress::Convoy, 2),
    (Progress::Hoard, 4),
    (Progress::Levy, 2),
    (Progress::Tithe, 2),
    (Progress::Charter, 1),
    (Progress::Turncoat, 2),
    (Progress::Envoy, 2),
    (Progress::Plot, 2),
    (Progress::Arsonist, 2),
    (Progress::Informer, 3),
    (Progress::Rally, 2),
    (Progress::Alliance, 2),
    (Progress::Augury, 2),
    (Progress::Hoist, 2),
    (Progress::Mason, 1),
    (Progress::Surveyor, 2),
    (Progress::Paddies, 2),
    (Progress::Kiln, 2),
    (Progress::Quarry, 2),
    (Progress::Press, 1),
    (Progress::Pathfinders, 2),
    (Progress::Armourer, 2),
];

impl Progress {
    pub fn id(self) -> CardId {
        CardId(PROGRESS_ID + self as u16)
    }

    /// The kind of card id `id` (≥ [`PROGRESS_ID`]).
    pub fn from_id(id: u16) -> Progress {
        let i = (id.saturating_sub(PROGRESS_ID) as usize).min(PROGRESS.len() - 1);
        PROGRESS[i].0
    }

    pub fn track(self) -> Track {
        match self as usize {
            0..=5 => Track::Trade,
            6..=14 => Track::Politics,
            _ => Track::Science,
        }
    }

    /// A8.3: shown at once for a point, never held.
    pub fn is_point(self) -> bool {
        matches!(self, Progress::Charter | Progress::Press)
    }
}

/// The point card in a track's deck, if it has one (A8.3).
pub fn point_card(track: Track) -> Option<Progress> {
    match track {
        Track::Trade => None,
        Track::Politics => Some(Progress::Charter),
        Track::Science => Some(Progress::Press),
    }
}

pub fn progress_of(id: CardId) -> Option<Progress> {
    match crate::rules::face(id) {
        crate::rules::Face::Progress(p) => Some(p),
        _ => None,
    }
}

/// What grows with the table in Ashfleet (A1.1, A12).
#[derive(Debug)]
pub struct AshEdition {
    /// The base edition this goes with (`"standard"` or `"large"`).
    pub edition: &'static str,
    /// A1.2: cards of each commodity.
    pub per_commodity: usize,
    /// A6.4: Shield cards.
    pub shields: u8,
}

pub static ASH_STANDARD: AshEdition =
    AshEdition { edition: "standard", per_commodity: 12, shields: 6 };
pub static ASH_LARGE: AshEdition = AshEdition { edition: "large", per_commodity: 18, shields: 8 };
pub const ASH_EDITIONS: [&AshEdition; 2] = [&ASH_STANDARD, &ASH_LARGE];

/// Ashfleet's table for a base edition: the one place that pairs them.
pub fn ash_edition(ed: &Edition) -> &'static AshEdition {
    ASH_EDITIONS.iter().copied().find(|a| a.edition == ed.name).unwrap_or(&ASH_STANDARD)
}

impl AshEdition {
    pub fn commodity_cards(&self) -> usize {
        (GOODS - RESOURCES) * self.per_commodity
    }

    pub fn progress_cards(&self) -> usize {
        PROGRESS.iter().map(|p| p.1).sum()
    }

    /// Ashfleet's slots, after the base edition's resources: commodities, then the three
    /// progress decks in [`Track`] order (A1.2, A8.1). No development cards.
    pub fn deck(&self, ed: &Edition) -> Vec<CardId> {
        let mut v: Vec<CardId> =
            (0..ed.resource_cards()).map(|i| CardId((i / ed.per_resource) as u16)).collect();
        v.extend(self.extra_deck());
        v
    }

    /// The slots Ashfleet adds: commodities, then the progress decks.
    pub fn extra_deck(&self) -> Vec<CardId> {
        let mut v = Vec::new();
        for c in COMMODITY_IDS {
            v.extend(std::iter::repeat_n(CardId(c), self.per_commodity));
        }
        for (p, n) in PROGRESS {
            v.extend(std::iter::repeat_n(p.id(), n));
        }
        v
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rules::{EDITIONS, resource_of};

    #[test]
    fn a1_decks_per_edition() {
        for (ed, (per, shields)) in EDITIONS.iter().zip([(12, 6), (18, 8)]) {
            let a = ash_edition(ed);
            assert_eq!((a.per_commodity, a.shields), (per, shields));
            let d = a.deck(ed);
            assert_eq!(d.len(), ed.resource_cards() + a.commodity_cards() + 54);
            for g in 0..GOODS as u8 {
                let n = d.iter().filter(|&&c| resource_of(c) == Some(g)).count();
                assert_eq!(n, if g < 5 { ed.per_resource } else { per });
            }
            for t in TRACKS {
                let n = d.iter().filter(|&&c| progress_of(c).is_some_and(|p| p.track() == t));
                assert_eq!(n.count(), 18, "A8.1: {t:?}");
            }
        }
        for (p, _) in PROGRESS {
            assert_eq!(Progress::from_id(p.id().0), p);
        }
    }

    #[test]
    fn a1_3_cities_yield_commodities() {
        assert_eq!(yields(Terrain::Forest, true), Counts([1, 0, 0, 0, 0, 1, 0, 0]));
        assert_eq!(yields(Terrain::Fields, true), Counts::of([0, 0, 0, 2, 0]));
        assert_eq!(yields(Terrain::Mountain, false), Counts::of([0, 0, 0, 0, 1]));
        assert_eq!(yields(Terrain::Desert, true), Counts::ZERO);
    }

    #[test]
    fn a2_2_red_die_draws_by_level() {
        assert!(!draws(0, 1));
        assert!(draws(1, 2) && !draws(1, 3));
        assert!(draws(5, 6));
    }
}
