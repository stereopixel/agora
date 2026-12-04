//! Offers between players, shared by the trading games (Quayside R5, Emberholm R5).
//!
//! An offer goes to one player, who accepts (the trade happens) or declines (it's gone), or to
//! **anyone**: others put their name down by accepting, with what they'd give ([`Taker`]), may
//! back out or refuse it by declining, and the sender picks one ([`Offers::check_choose`]). The sender may
//! withdraw it at any time. What an offer moves, and whether a side can still pay, is each
//! game's: it implements [`Offer`] for its own offer type, and [`Offers::prune`] asks it.

use serde::{Deserialize, Serialize};

use crate::{RuleResult, Seat, rule_error as err};

/// Someone who'd take an offer to anyone, with what they'd give.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Taker<G> {
    pub seat: Seat,
    pub give: G,
}

/// A game's offer: who it's from and to, and who would take it.
pub trait Offer {
    /// What a taker gives (named when it puts its name down).
    type Give;
    fn id(&self) -> u32;
    fn from(&self) -> Seat;
    /// `None`: anyone may take it, and `from` chooses among the takers.
    fn to(&self) -> Option<Seat>;
    fn takers(&self) -> &[Taker<Self::Give>];
    fn takers_mut(&mut self) -> &mut Vec<Taker<Self::Give>>;
    /// Seats that refused an offer to anyone.
    fn declined(&self) -> &[Seat];
    fn declined_mut(&mut self) -> &mut Vec<Seat>;

    /// Whether `seat` may accept (or take) this offer.
    fn open_to(&self, seat: Seat) -> bool {
        match self.to() {
            Some(to) => to == seat,
            None => seat != self.from(),
        }
    }

    fn taker(&self, seat: Seat) -> Option<&Taker<Self::Give>> {
        self.takers().iter().find(|t| t.seat == seat)
    }
}

/// The open offers, oldest first.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Offers<O>(Vec<O>);

impl<O> Default for Offers<O> {
    fn default() -> Self {
        Self(Vec::new())
    }
}

impl<O> std::ops::Deref for Offers<O> {
    type Target = [O];
    fn deref(&self) -> &[O] {
        &self.0
    }
}

impl<O: Offer> Offers<O> {
    pub fn find(&self, id: u32) -> RuleResult<&O> {
        self.0.iter().find(|o| o.id() == id).ok_or_else(|| err("no_offer", "that offer is gone"))
    }

    /// How many offers `seat` has open.
    pub fn open_from(&self, seat: Seat) -> usize {
        self.0.iter().filter(|o| o.from() == seat).count()
    }

    pub fn push(&mut self, offer: O) {
        self.0.push(offer);
    }

    pub fn clear(&mut self) {
        self.0.clear();
    }

    /// Takes offer `id` off the table (it's been carried out).
    pub fn remove(&mut self, id: u32) -> Option<O> {
        let pos = self.0.iter().position(|o| o.id() == id)?;
        Some(self.0.remove(pos))
    }

    /// `seat` may accept offer `id`: it's open to them and they haven't put their name down.
    pub fn check_accept(&self, seat: Seat, id: u32) -> RuleResult<&O> {
        let o = self.find(id)?;
        if !o.open_to(seat) {
            return Err(err("not_to_you", "that offer isn't to you"));
        }
        if o.taker(seat).is_some() {
            return Err(err("already_taken", "you've already said you'd take it"));
        }
        Ok(o)
    }

    /// `seat` may decline offer `id`: it's to them, they're one of its takers, or it's to anyone
    /// but them and they haven't refused it yet.
    pub fn check_decline(&self, seat: Seat, id: u32) -> RuleResult<()> {
        let o = self.find(id)?;
        if !o.open_to(seat) {
            return Err(err("not_to_you", "that offer isn't to you"));
        }
        if o.declined().contains(&seat) {
            return Err(err("already_declined", "you've already refused it"));
        }
        Ok(())
    }

    /// `seat` may trade its offer `id` with taker `who`.
    pub fn check_choose(
        &self,
        seat: Seat,
        id: u32,
        who: Seat,
    ) -> RuleResult<(&O, &Taker<O::Give>)> {
        let o = self.find(id)?;
        if o.from() != seat {
            return Err(err("not_yours", "that isn't your offer"));
        }
        let t = o.taker(who).ok_or_else(|| err("no_taker", "they haven't offered to take it"))?;
        Ok((o, t))
    }

    /// `seat` may withdraw offer `id`: it's theirs.
    pub fn check_withdraw(&self, seat: Seat, id: u32) -> RuleResult<()> {
        match self.find(id)?.from() == seat {
            true => Ok(()),
            false => Err(err("not_yours", "that isn't your offer")),
        }
    }

    /// `taker` puts their name down for offer `id` (to anyone), whatever they said before.
    pub fn take(&mut self, id: u32, taker: Taker<O::Give>) {
        if let Some(o) = self.0.iter_mut().find(|o| o.id() == id) {
            o.declined_mut().retain(|&s| s != taker.seat);
            o.takers_mut().push(taker);
        }
    }

    /// `seat` declines offer `id`: a direct one is gone; on one to anyone a taker backs out, and
    /// anyone else is noted as refusing it.
    pub fn decline(&mut self, seat: Seat, id: u32) {
        match self.0.iter_mut().find(|o| o.id() == id) {
            Some(o) if o.to().is_none() => match o.taker(seat) {
                Some(_) => o.takers_mut().retain(|t| t.seat != seat),
                None => o.declined_mut().push(seat),
            },
            _ => self.withdraw(id),
        }
    }

    pub fn withdraw(&mut self, id: u32) {
        self.0.retain(|o| o.id() != id);
    }

    /// Drops offers that can no longer be met (`keep` is false), and takers who can no longer
    /// give what they named (`can_take` is false).
    pub fn prune(
        &mut self,
        keep: impl Fn(&O) -> bool,
        can_take: impl Fn(&O, &Taker<O::Give>) -> bool,
    ) {
        self.0.retain(&keep);
        for o in &mut self.0 {
            let takers = std::mem::take(o.takers_mut());
            *o.takers_mut() = takers.into_iter().filter(|t| can_take(o, t)).collect();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Clone, Debug, PartialEq, Eq)]
    struct Swap {
        id: u32,
        from: Seat,
        to: Option<Seat>,
        takers: Vec<Taker<u8>>,
        declined: Vec<Seat>,
    }

    impl Offer for Swap {
        type Give = u8;
        fn id(&self) -> u32 {
            self.id
        }
        fn from(&self) -> Seat {
            self.from
        }
        fn to(&self) -> Option<Seat> {
            self.to
        }
        fn takers(&self) -> &[Taker<u8>] {
            &self.takers
        }
        fn takers_mut(&mut self) -> &mut Vec<Taker<u8>> {
            &mut self.takers
        }
        fn declined(&self) -> &[Seat] {
            &self.declined
        }
        fn declined_mut(&mut self) -> &mut Vec<Seat> {
            &mut self.declined
        }
    }

    fn book() -> Offers<Swap> {
        let mut b = Offers::default();
        b.push(Swap { id: 1, from: 0, to: Some(1), takers: vec![], declined: vec![] });
        b.push(Swap { id: 2, from: 0, to: None, takers: vec![], declined: vec![] });
        b
    }

    fn code<T>(r: RuleResult<T>) -> String {
        r.err().map(|e| e.code).unwrap_or_default()
    }

    #[test]
    fn a_direct_offer_is_for_its_partner_alone() {
        let b = book();
        assert!(b.check_accept(1, 1).is_ok());
        assert_eq!(code(b.check_accept(2, 1)), "not_to_you");
        assert_eq!(code(b.check_decline(2, 1)), "not_to_you");
        assert_eq!(code(b.check_accept(1, 9)), "no_offer");
        let mut b = b;
        b.decline(1, 1);
        assert_eq!(code(b.find(1)), "no_offer");
    }

    #[test]
    fn an_offer_to_anyone_collects_takers_and_its_sender_chooses() {
        let mut b = book();
        assert_eq!(code(b.check_accept(0, 2)), "not_to_you");
        assert_eq!(code(b.check_decline(0, 2)), "not_to_you");
        b.take(2, Taker { seat: 1, give: 7 });
        b.take(2, Taker { seat: 2, give: 8 });
        assert_eq!(code(b.check_accept(1, 2)), "already_taken");
        assert_eq!(code(b.check_choose(1, 2, 2)), "not_yours");
        assert_eq!(code(b.check_choose(0, 2, 3)), "no_taker");
        assert_eq!(b.check_choose(0, 2, 2).map(|(_, t)| t.give), Ok(8));
        // Backing out leaves the offer up for the others.
        b.decline(1, 2);
        assert_eq!(b.find(2).map(|o| o.takers.len()), Ok(1));
        // Takers who can no longer give drop off; offers that can't be met go.
        b.prune(|o| o.id == 2, |_, t| t.give != 8);
        assert_eq!(b.len(), 1);
        assert!(b[0].takers.is_empty());
        assert_eq!(code(b.check_withdraw(1, 2)), "not_yours");
        b.withdraw(2);
        assert!(b.is_empty());
    }

    #[test]
    fn anyone_may_refuse_an_open_offer_once_and_still_take_it_later() {
        let mut b = book();
        assert!(b.check_decline(2, 2).is_ok());
        b.decline(2, 2);
        assert_eq!(b.find(2).map(|o| o.declined.clone()), Ok(vec![2]));
        assert_eq!(code(b.check_decline(2, 2)), "already_declined");
        // A change of mind clears the refusal.
        assert!(b.check_accept(2, 2).is_ok());
        b.take(2, Taker { seat: 2, give: 8 });
        assert_eq!(b.find(2).map(|o| o.declined.len()), Ok(0));
        // Backing out is not a refusal.
        b.decline(2, 2);
        assert_eq!(b.find(2).map(|o| (o.takers.len(), o.declined.len())), Ok((0, 0)));
    }
}
