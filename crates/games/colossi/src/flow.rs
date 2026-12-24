//! From one pick to the next: setup, dealing, settling a pick, passing, conflicts and the count.

use crate::boards::MONUMENTS;
use crate::cards::{AGES, HAND, building, guilds_used};
use crate::city::Conflict;
use crate::effect::{Count, Effect, Power, Who};
use crate::pay::Pay;
use crate::{Action, Colossi, Deed, Event, Means, PICKS, Phase, Play, SALE, Sides, Zone};
use agora_core::{Ctx, Resolved, RuleResult, Seat, Standings, rule_error as err};
use std::cmp::Ordering;

/// C9.2
pub const VICTORY: [i8; AGES as usize] = [1, 3, 5];
pub const DEFEAT: i8 = -1;
/// C8.8
const HERITAGE: u8 = 3;
const SHREWD: u8 = 2;

/// C2.1: every order of the seven monuments, and a side for each.
pub(crate) const MONUMENT_DEALS: u32 = 5040 << MONUMENTS.len();

impl Colossi {
    /// C2.1, C2.2, C1.4
    pub(crate) fn hand_out_monuments(
        &mut self,
        results: &[Resolved],
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let [Resolved::Random { values }, ..] = results else {
            return Err(err("setup", "expected the monuments"));
        };
        let draw = values.first().copied().unwrap_or(0) as usize;
        let (faces, mut order) = (draw % (1 << MONUMENTS.len()), draw >> MONUMENTS.len());
        let mut left: Vec<u8> = (0..MONUMENTS.len() as u8).collect();
        for (i, city) in self.cities.iter_mut().enumerate() {
            let n = left.len();
            city.monument = left.remove(order % n);
            order /= n;
            city.side = match self.sides {
                Sides::Dealt => Some((faces >> i & 1) as u8),
                Sides::Day => Some(0),
                Sides::Choose => None,
            };
        }
        self.zones.deal(Zone::Guilds, Zone::Deck(AGES), guilds_used(self.seats))?;
        if self.sides == Sides::Choose {
            self.phase = Phase::Sides;
        } else {
            self.start_age(ctx);
        }
        Ok(())
    }

    /// C3.1
    fn start_age(&mut self, ctx: &mut Ctx) {
        self.age += 1;
        self.pick = 0;
        for city in &mut self.cities {
            city.gift_used = false;
        }
        self.events.push(Event::Age { age: self.age });
        self.phase = Phase::Shuffling;
        ctx.shuffle(self.zones.cards(Zone::Deck(self.age)).to_vec());
    }

    pub(crate) fn deal(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        for seat in 0..self.seats {
            let cards = self.zones.deal(Zone::Deck(self.age), Zone::Hand(seat), HAND)?;
            ctx.reveal_to(seat, cards);
        }
        self.phase = Phase::Dealing;
        Ok(())
    }

    /// Everyone has picked: all of it happens at once (C3.6).
    pub(crate) fn settle(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let picks: Vec<Action> = self.picks.iter_mut().filter_map(Option::take).collect();
        if self.phase == Phase::Sides {
            for (city, pick) in self.cities.iter_mut().zip(&picks) {
                if let Action::Side { side } = pick {
                    city.side = Some(*side);
                }
            }
            self.start_age(ctx);
            return Ok(());
        }
        let mut plays = Vec::new();
        let tolls: Vec<bool> = self.cities.iter().map(|c| c.has_power(Power::Toll)).collect();
        for (seat, pick) in (0u8..).zip(&picks) {
            plays.push(self.place(seat, pick)?);
        }
        self.pay_out(&mut plays, &tolls);
        self.pick += 1;
        self.events.push(Event::Picks { age: self.age, pick: self.pick, plays });
        if self.pick < PICKS {
            self.pass(ctx)?;
        } else {
            self.make_war();
        }
        self.history.push((0..self.seats).map(|s| self.tally(s).total).collect());
        if self.pick == PICKS {
            if self.age < AGES { self.start_age(ctx) } else { self.finish() }
        }
        Ok(())
    }

    /// Puts one pick on the table: where the card goes, and what it costs.
    fn place(&mut self, seat: Seat, pick: &Action) -> RuleResult<Play> {
        let mut play =
            Play { seat, deed: Deed::Sold, pay: Pay::default(), fee: 0, gained: 0, earned: 0 };
        match pick {
            Action::Build { card, building: id, pay, means } => {
                let means = *means;
                self.zones.move_card(*card, Zone::Hand(seat), Zone::City(seat))?;
                if means == Means::Paid {
                    play.fee = building(*id).map_or(0, |b| b.coins);
                }
                play.pay = *pay;
                play.deed = Deed::Built { building: *id, means };
                let city = self.city_mut(seat);
                city.chained += u8::from(means == Means::Chained);
                city.gift_used |= means == Means::Gift;
                city.built.push(*id);
            }
            Action::Raise { card, pay } => {
                self.zones.move_card(*card, Zone::Hand(seat), Zone::Buried(seat))?;
                play.pay = *pay;
                play.deed = Deed::Raised { stage: self.city(seat).stages };
                self.city_mut(seat).stages += 1;
            }
            Action::Sell { card } => self.zones.move_card(*card, Zone::Hand(seat), Zone::Sold)?,
            Action::Side { .. } => return Err(err("wrong_phase", "a side isn't a pick")),
        }
        Ok(play)
    }

    /// All the coins of a pick, with everything already standing (C12.1) but the `tolls` of before
    /// it (C12.4).
    fn pay_out(&mut self, plays: &mut [Play], tolls: &[bool]) {
        let pays: Vec<Pay> = plays.iter().map(|p| p.pay).collect();
        for play in plays.iter_mut() {
            let seat = play.seat;
            // I am my left neighbour's right neighbour.
            let from_left = pays[usize::from(self.left(seat))].right;
            let from_right = pays[usize::from(self.right(seat))].left;
            play.earned = from_left + from_right;
            if tolls[usize::from(seat)] {
                play.earned += u8::from(from_left > 0) + u8::from(from_right > 0);
            }
            play.gained = self.gains(seat, &play.deed);
        }
        for p in plays.iter() {
            let city = self.city_mut(p.seat);
            city.coins = (city.coins - p.fee - p.pay.total()).saturating_add(p.gained + p.earned);
        }
    }

    /// Coins from the bank for one deed, which stands already. A building doesn't count itself
    /// (C12.1).
    pub fn gains(&self, seat: Seat, deed: &Deed) -> u8 {
        let city = self.city(seat);
        let effects: &[Effect] = match deed {
            Deed::Sold if city.has_power(Power::Shrewd) => return SALE + SHREWD,
            Deed::Sold => return SALE,
            Deed::Built { building: id, .. } => building(*id).map_or(&[], |b| b.effects),
            Deed::Raised { stage } => city.board()[usize::from(*stage)].effects,
        };
        let itself = match deed {
            Deed::Built { building: id, .. } => building(*id).map(|b| Count::Family(b.family)),
            _ => None,
        };
        let printed: u8 = effects
            .iter()
            .map(|e| match e {
                Effect::Coins { n } => *n,
                Effect::Per { count, who, coins, .. } => {
                    let own = itself == Some(*count) && *who != Who::Neighbours;
                    coins * (self.count(seat, *count, *who) - u8::from(own))
                }
                _ => 0,
            })
            .sum();
        let chained = matches!(deed, Deed::Built { means: Means::Chained, .. });
        printed + if chained && city.has_power(Power::Heritage) { HERITAGE } else { 0 }
    }

    /// C3.3
    fn pass(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let hands: Vec<_> =
            (0..self.seats).map(|s| self.zones.cards(Zone::Hand(s)).to_vec()).collect();
        for (seat, hand) in (0u8..).zip(hands) {
            let to = self.passes_to(seat);
            for &card in &hand {
                self.zones.move_card(card, Zone::Hand(seat), Zone::Hand(to))?;
            }
            ctx.reveal_to(to, hand);
        }
        Ok(())
    }

    /// C3.4, C9
    fn make_war(&mut self) {
        for seat in 0..self.seats {
            self.zones.move_all(Zone::Hand(seat), Zone::Discard);
        }
        let arms: Vec<u8> = self.cities.iter().map(|c| c.arms()).collect();
        for seat in 0..self.seats {
            let truce = self.city(seat).has_power(Power::Truce);
            for foe in [self.left(seat), self.right(seat)] {
                let points = match arms[usize::from(seat)].cmp(&arms[usize::from(foe)]) {
                    Ordering::Greater => VICTORY[usize::from(self.age - 1)],
                    Ordering::Less if !truce => DEFEAT,
                    _ => 0,
                };
                let age = self.age;
                self.city_mut(seat).conflicts.push(Conflict { age, foe, points });
            }
        }
        self.events.push(Event::War { age: self.age, arms });
    }

    /// C10
    fn finish(&mut self) {
        self.phase = Phase::Over;
        self.finals = (0..self.seats).map(|s| self.tally(s)).collect();
        let entries = (0u8..)
            .zip(&self.finals)
            .map(|(s, f)| (s, (f.total, self.city(s).coins), i64::from(f.total)));
        self.outcome = Some(Standings::ranked_by(entries));
    }
}
