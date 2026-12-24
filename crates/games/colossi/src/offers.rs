//! What a seat may do with a card, and what it costs: checked for an action, listed for a player.

use crate::cards::{AGES, age_cards, building, guild_ids};
use crate::effect::{Cost, Power, Side};
use crate::pay::{Market, Pay, missing, payments, worthwhile};
use crate::{Action, Colossi, Means, Phase, Zone};
use agora_core::{
    CardId, CardRef, PublicKnowledge, RuleResult, Seat, SeatKnowledge, rule_error as err,
};
use serde::Serialize;

/// Whether something can be paid for, and how.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    /// Affordable ways to pay worth choosing from, the cheapest first; one free one for a chain.
    pub pays: Vec<Pay>,
    /// The other affordable ones: dearer for both neighbours, or paying where a chain is free.
    pub others: Vec<Pay>,
    pub chained: bool,
    /// *Master builders* would build it free (never set where it is free anyway).
    pub gift: bool,
    /// You have one already (C4.5).
    pub twin: bool,
    /// Goods nobody within reach makes.
    pub missing: Cost,
    /// Coins you lack for the cheapest payment.
    pub short: u8,
}

impl Colossi {
    /// C5: this seat's own goods and its two neighbours'.
    pub fn market(&self, seat: Seat) -> Market {
        let city = self.city(seat);
        Market {
            own: city.makes(),
            left: self.city(self.left(seat)).for_sale(),
            right: self.city(self.right(seat)).for_sale(),
            cheap_left: city.cheap(Side::Left),
            cheap_right: city.cheap(Side::Right),
        }
    }

    fn priced(&self, seat: Seat, market: &Market, fee: u8, cost: &Cost) -> Offer {
        let coins = self.city(seat).coins;
        let all = payments(cost, market);
        let missing = if all.is_empty() { missing(cost, market) } else { Cost::default() };
        let cheapest = all.first().map_or(0, |p| p.total());
        let short = fee.saturating_add(cheapest).saturating_sub(coins);
        let good = worthwhile(&all);
        let can = all.into_iter().filter(|p| fee.saturating_add(p.total()) <= coins);
        let (pays, others) = can.partition(|p| good.contains(p));
        Offer { pays, others, missing, short, ..Offer::default() }
    }

    /// C4, for a building this seat might hold.
    pub fn build_offer(&self, seat: Seat, market: &Market, id: CardId) -> Offer {
        let city = self.city(seat);
        let Some(b) = building(id) else { return Offer::default() };
        if city.has(id) {
            return Offer { twin: true, ..Offer::default() };
        }
        let mut offer = self.priced(seat, market, b.coins, &b.cost);
        if city.chains(id) {
            let others = [offer.pays, offer.others].concat();
            let pays = vec![Pay::default()];
            return Offer { pays, others, chained: true, ..Offer::default() }; // C4.4
        }
        let free = b.coins == 0 && offer.pays.first() == Some(&Pay::default());
        offer.gift = !free && !city.gift_used && city.has_power(Power::MasterBuilders);
        offer
    }

    /// C6: the next stage; `None` once all are raised.
    pub fn raise_offer(&self, seat: Seat, market: &Market) -> Option<Offer> {
        let stage = self.city(seat).next_stage()?;
        Some(self.priced(seat, market, 0, &stage.cost))
    }

    pub(crate) fn check_hand(&self, seat: Seat, card: CardRef) -> RuleResult<()> {
        if self.zones.contains(Zone::Hand(seat), card) {
            Ok(())
        } else {
            Err(err("not_in_hand", "pick a card from your hand"))
        }
    }

    /// Copies of a building that could still be in somebody's hand this age.
    fn unseen(&self, id: CardId, pk: &PublicKnowledge) -> bool {
        let guilds = guild_ids().filter(|_| self.age == AGES);
        let copies = age_cards(self.age, self.seats).chain(guilds).filter(|&c| c == id).count();
        let shown = (0..self.seats)
            .flat_map(|s| self.zones.cards(Zone::City(s)))
            .filter(|&&c| pk.get(c) == Some(id))
            .count();
        shown < copies
    }

    /// Everything about building `id` that can be told before the card is shown.
    pub(crate) fn check_build(
        &self,
        seat: Seat,
        id: CardId,
        pay: Pay,
        means: Means,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        if !self.unseen(id, pk) {
            return Err(err("not_in_play", "no such card is left in this age"));
        }
        let offer = self.build_offer(seat, &self.market(seat), id);
        if offer.twin {
            return Err(err("twin", "you already have that building")); // C4.5
        }
        match means {
            Means::Gift if offer.gift && pay == Pay::default() => Ok(()),
            Means::Gift => Err(err("no_gift", "your master builders can't do that")),
            Means::Chained if !offer.chained => {
                Err(err("no_chain", "nothing in your city makes that free"))
            }
            // The free way is the chain's; paying is one of the others.
            Means::Chained => check_pay(&offer.pays, &[], pay),
            Means::Paid if offer.chained => check_pay(&[], &offer.others, pay),
            Means::Paid => check_pay(&offer.pays, &offer.others, pay),
        }
    }

    pub(crate) fn check_raise(&self, seat: Seat, pay: Pay) -> RuleResult<()> {
        let offer = self
            .raise_offer(seat, &self.market(seat))
            .ok_or_else(|| err("no_stage", "your monument is finished"))?;
        check_pay(&offer.pays, &offer.others, pay)
    }

    pub(crate) fn legal(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if self.phase == Phase::Sides {
            return vec![Action::Side { side: 0 }, Action::Side { side: 1 }];
        }
        let seat = sk.seat;
        let market = self.market(seat);
        let raise = self.raise_offer(seat, &market).unwrap_or_default();
        let raise = [raise.pays, raise.others].concat();
        let mut out = Vec::new();
        for &card in self.zones.cards(Zone::Hand(seat)) {
            if let Some(id) = sk.get(card) {
                let offer = self.build_offer(seat, &market, id);
                let build = |pay, means| Action::Build { card, building: id, pay, means };
                let first = if offer.chained { Means::Chained } else { Means::Paid };
                out.extend(offer.pays.iter().map(|&p| build(p, first)));
                if offer.gift {
                    out.push(build(Pay::default(), Means::Gift));
                }
                out.extend(offer.others.iter().map(|&p| build(p, Means::Paid)));
            }
            out.extend(raise.iter().map(|&pay| Action::Raise { card, pay }));
            out.push(Action::Sell { card });
        }
        out
    }
}

fn check_pay(pays: &[Pay], others: &[Pay], pay: Pay) -> RuleResult<()> {
    if pays.contains(&pay) || others.contains(&pay) {
        Ok(())
    } else if pays.is_empty() && others.is_empty() {
        Err(err("cant_pay", "you can't pay for that"))
    } else {
        Err(err("wrong_pay", "that isn't what it costs")) // C5.4
    }
}
