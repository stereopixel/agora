use crate::Seat;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Place {
    pub seat: Seat,
    pub score: i64,
    /// 1-based; tied scores share a rank and the next rank skips (1, 1, 3).
    pub rank: u8,
}

/// Final placings, best first.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Standings(pub Vec<Place>);

impl Standings {
    /// Lower score is better (Hearts, golf).
    pub fn lowest_wins(scores: impl IntoIterator<Item = (Seat, i64)>) -> Self {
        Self::ranked_by(scores.into_iter().map(|(s, v)| (s, std::cmp::Reverse(v), v)))
    }

    /// Higher score is better.
    pub fn highest_wins(scores: impl IntoIterator<Item = (Seat, i64)>) -> Self {
        Self::ranked_by(scores.into_iter().map(|(s, v)| (s, v, v)))
    }

    /// Ranks `(seat, key, score)` by `key`, highest first; seats with equal keys share a place.
    /// The key can carry tie-breaks (money, then shops) while `score` is what the table shows.
    pub fn ranked_by<K: Ord>(entries: impl IntoIterator<Item = (Seat, K, i64)>) -> Self {
        let mut v: Vec<(Seat, K, i64)> = entries.into_iter().collect();
        // Stable by seat within equal keys, so placings are deterministic.
        v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
        let mut places: Vec<Place> = Vec::with_capacity(v.len());
        for i in 0..v.len() {
            let rank = match places.last() {
                Some(prev) if v[i - 1].1 == v[i].1 => prev.rank,
                _ => (i + 1) as u8,
            };
            places.push(Place { seat: v[i].0, score: v[i].2, rank });
        }
        Self(places)
    }

    pub fn winners(&self) -> impl Iterator<Item = Seat> + '_ {
        self.0.iter().filter(|p| p.rank == 1).map(|p| p.seat)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ties_share_rank_and_skip() {
        let s = Standings::lowest_wins([(0, 50), (1, 20), (2, 20), (3, 90)]);
        let ranks: Vec<(Seat, u8)> = s.0.iter().map(|p| (p.seat, p.rank)).collect();
        assert_eq!(ranks, vec![(1, 1), (2, 1), (0, 3), (3, 4)]);
        assert_eq!(s.winners().collect::<Vec<_>>(), vec![1, 2]);
    }

    #[test]
    fn ranked_by_breaks_ties_with_the_key_and_shows_the_score() {
        // Equal money, more shops wins; equal money and shops share the place.
        let s = Standings::ranked_by([(0, (90, 2), 90), (1, (90, 5), 90), (2, (90, 2), 90)]);
        let got: Vec<(Seat, u8, i64)> = s.0.iter().map(|p| (p.seat, p.rank, p.score)).collect();
        assert_eq!(got, vec![(1, 1, 90), (0, 2, 90), (2, 2, 90)]);
    }

    #[test]
    fn highest_wins_orders_descending() {
        let s = Standings::highest_wins([(0, 5), (1, 9)]);
        assert_eq!(s.0[0].seat, 1);
    }
}
