//! A6: the Ashfleet's attack, as a pure function of what is on the island.

use agora_core::Seat;

/// What one seat brings to an attack.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Side {
    /// Cities, metropolises included (A6.2: each adds one to the fleet).
    pub cities: u8,
    /// Cities that can be pillaged (not metropolises).
    pub open_cities: u8,
    /// Total rank of active guards (A6.2).
    pub strength: u8,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Outcome {
    /// A6.3: each of `losers` loses a city.
    Pillage { losers: Vec<Seat> },
    /// A6.4: `defenders` had the most strength (one: a Shield; several: a progress card each).
    /// Empty when nobody had any guard up.
    Held { defenders: Vec<Seat> },
}

/// Fleet strength (every city on the island) against the island's (every active guard).
pub fn strengths(sides: &[Side]) -> (u32, u32) {
    let fleet = sides.iter().map(|s| s.cities as u32).sum();
    let island = sides.iter().map(|s| s.strength as u32).sum();
    (fleet, island)
}

/// A6.3, A6.4
pub fn attack(sides: &[Side]) -> Outcome {
    let (fleet, island) = strengths(sides);
    if fleet > island {
        // Only seats with a city to lose count when finding the weakest (A6.3).
        let exposed = || sides.iter().enumerate().filter(|(_, s)| s.open_cities > 0);
        let weakest = exposed().map(|(_, s)| s.strength).min();
        let losers = exposed()
            .filter(|(_, s)| Some(s.strength) == weakest)
            .map(|(i, _)| i as Seat)
            .collect();
        return Outcome::Pillage { losers };
    }
    let best = sides.iter().map(|s| s.strength).max().unwrap_or(0);
    let defenders = if best == 0 {
        Vec::new()
    } else {
        (0..sides.len()).filter(|&i| sides[i].strength == best).map(|i| i as Seat).collect()
    };
    Outcome::Held { defenders }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn side(cities: u8, open_cities: u8, strength: u8) -> Side {
        Side { cities, open_cities, strength }
    }

    #[test]
    fn a6_3_the_weakest_exposed_seats_lose_a_city() {
        // The rulebook's example: A and B two cities each, C only a metropolis, D only settlements;
        // A, B and D one militia each.
        let sides = [side(2, 2, 1), side(2, 2, 1), side(1, 0, 0), side(0, 0, 1)];
        assert_eq!(attack(&sides), Outcome::Pillage { losers: vec![0, 1] });
    }

    #[test]
    fn a6_4_ties_and_the_sole_defender() {
        let sides = [side(1, 1, 2), side(1, 1, 1), side(1, 1, 0)];
        assert_eq!(attack(&sides), Outcome::Held { defenders: vec![0] });
        let sides = [side(1, 1, 2), side(1, 1, 2), side(1, 1, 0)];
        assert_eq!(attack(&sides), Outcome::Held { defenders: vec![0, 1] });
        // Equal strength holds the island.
        let sides = [side(2, 2, 1), side(1, 1, 2)];
        assert_eq!(attack(&sides), Outcome::Held { defenders: vec![1] });
        // No cities, no guards: nothing happens.
        assert_eq!(attack(&[side(0, 0, 0), side(0, 0, 0)]), Outcome::Held { defenders: vec![] });
    }
}
