use crate::{CardRef, RuleError, RuleResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt::Debug;

/// Where every card slot is. Each slot lives in exactly one zone; order within a zone is kept.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Zones<Z: Ord> {
    zones: BTreeMap<Z, Vec<CardRef>>,
}

impl<Z: Ord + Copy + Debug> Zones<Z> {
    /// All `slots` cards start in `zone`, in slot order.
    pub fn new(zone: Z, slots: u16) -> Self {
        let mut zones = BTreeMap::new();
        zones.insert(zone, (0..slots).map(CardRef).collect());
        Self { zones }
    }

    pub fn cards(&self, zone: Z) -> &[CardRef] {
        self.zones.get(&zone).map(Vec::as_slice).unwrap_or(&[])
    }

    pub fn len(&self, zone: Z) -> usize {
        self.cards(zone).len()
    }

    pub fn is_empty(&self, zone: Z) -> bool {
        self.cards(zone).is_empty()
    }

    pub fn contains(&self, zone: Z, card: CardRef) -> bool {
        self.cards(zone).contains(&card)
    }

    pub fn find(&self, card: CardRef) -> Option<Z> {
        self.zones.iter().find(|(_, cards)| cards.contains(&card)).map(|(z, _)| *z)
    }

    /// Moves one card to the end of `to`.
    pub fn move_card(&mut self, card: CardRef, from: Z, to: Z) -> RuleResult<()> {
        let src = self.zones.get_mut(&from).ok_or_else(|| missing(card, from))?;
        let pos = src.iter().position(|&c| c == card).ok_or_else(|| missing(card, from))?;
        src.remove(pos);
        self.zones.entry(to).or_default().push(card);
        Ok(())
    }

    /// Moves the first `n` cards of `from` to the end of `to`, keeping their order.
    pub fn deal(&mut self, from: Z, to: Z, n: usize) -> RuleResult<Vec<CardRef>> {
        let have = self.zones.get(&from).map_or(0, Vec::len);
        if have < n {
            return Err(RuleError::new(
                "not_enough_cards",
                format!("{from:?} has {have} cards, {n} needed"),
            ));
        }
        let moved: Vec<CardRef> = match self.zones.get_mut(&from) {
            Some(src) => src.drain(..n).collect(),
            None => Vec::new(),
        };
        self.zones.entry(to).or_default().extend(&moved);
        Ok(moved)
    }

    /// Moves everything in `from` to the end of `to`.
    pub fn move_all(&mut self, from: Z, to: Z) {
        let moved = self.zones.remove(&from).unwrap_or_default();
        self.zones.entry(to).or_default().extend(moved);
    }

    /// True when slots `0..slots` each appear exactly once across all zones.
    pub fn is_partition(&self, slots: u16) -> bool {
        let mut seen = vec![false; slots as usize];
        for card in self.zones.values().flatten() {
            match seen.get_mut(card.index()) {
                Some(s) if !*s => *s = true,
                _ => return false,
            }
        }
        seen.into_iter().all(|s| s)
    }
}

fn missing<Z: Debug>(card: CardRef, zone: Z) -> RuleError {
    RuleError::new("card_not_in_zone", format!("{card:?} is not in {zone:?}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
    enum Z {
        Deck,
        Hand(u8),
    }

    #[test]
    fn deal_and_move() {
        let mut z = Zones::new(Z::Deck, 5);
        let dealt = z.deal(Z::Deck, Z::Hand(0), 2).expect("deal");
        assert_eq!(dealt, vec![CardRef(0), CardRef(1)]);
        z.move_card(CardRef(1), Z::Hand(0), Z::Hand(1)).expect("move");
        assert_eq!(z.find(CardRef(1)), Some(Z::Hand(1)));
        assert!(z.is_partition(5));
        z.move_all(Z::Hand(0), Z::Deck);
        assert_eq!(z.cards(Z::Deck), &[CardRef(2), CardRef(3), CardRef(4), CardRef(0)]);
        assert!(z.is_partition(5));
    }

    #[test]
    fn errors_do_not_mutate() {
        let mut z = Zones::new(Z::Deck, 2);
        let before = z.clone();
        assert!(z.move_card(CardRef(0), Z::Hand(0), Z::Deck).is_err());
        assert!(z.deal(Z::Deck, Z::Hand(0), 3).is_err());
        assert_eq!(z, before);
    }

    #[test]
    fn partition_detects_missing_slots() {
        let z = Zones::new(Z::Deck, 3);
        assert!(!z.is_partition(4));
    }
}
