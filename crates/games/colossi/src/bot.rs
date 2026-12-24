//! The house player. It prices every pick in hundredths of a point (whole numbers, so every peer
//! gets the same answer) from public facts and its own hand, and takes the best.

use crate::cards::{AGES, BUILDINGS, Building, building};
use crate::effect::{CRAFT, Count, Effect, GOODS, GoodSet, Power, Side};
use crate::flow::{DEFEAT, VICTORY};
use crate::pay::Pay;
use crate::score::{best_learning, learning_points};
use crate::{Action, Colossi, Means, PICKS, Phase, Zone};
use agora_core::{CardId, Game, Seat, SeatKnowledge};

/// One coin, early (it buys goods) and in the last age (a third of a point).
const COIN: [i32; AGES as usize] = [55, 48, 34];
/// What a coin in a neighbour's hands costs its payer.
const RIVAL_COIN: i32 = 8;

pub fn choose(g: &Colossi, sk: &SeatKnowledge) -> Option<Action> {
    let seat = sk.seat;
    if !g.active_seats().contains(seat) {
        return None;
    }
    if g.phase == Phase::Sides {
        // Either side is worth playing; the later seats' sides vary with their monuments.
        return Some(Action::Side { side: (g.city(seat).monument + seat) % 2 });
    }
    let me = Eye { g, seat };
    let next = Eye { g, seat: g.passes_to(seat) };
    // What leaving a card behind gives the next player, who gets the hand (C3.3).
    let leave = |id: CardId| if g.pick + 1 < PICKS { next.worth(id).max(0) / 6 } else { 0 };
    let hand: Vec<CardId> =
        g.zones.cards(Zone::Hand(seat)).iter().filter_map(|&c| sk.get(c)).collect();
    let around: i32 = hand.iter().map(|&id| leave(id)).sum();
    let stage = me.stage();
    let mut best: Option<(i32, Action)> = None;
    for action in g.legal(sk) {
        let (value, card) = match &action {
            Action::Build { card, building: id, pay, means } => {
                let fee = building(*id).map_or(0, |b| b.coins);
                let cost = match means {
                    Means::Paid => me.coins(fee),
                    Means::Chained => 0,
                    // A gift is kept for something dear.
                    Means::Gift => 150,
                };
                (me.worth(*id) - cost - me.price(*pay), card)
            }
            Action::Raise { card, pay } => (stage - me.price(*pay), card),
            Action::Sell { card } => (me.coins(me.sale()), card),
            Action::Side { .. } => continue,
        };
        let taken = sk.get(*card).map_or(0, leave);
        let value = value - (around - taken);
        if best.as_ref().is_none_or(|(v, _)| value > *v) {
            best = Some((value, action));
        }
    }
    best.map(|(_, a)| a)
}

/// The game as one seat sees it.
struct Eye<'a> {
    g: &'a Colossi,
    seat: Seat,
}

impl Eye<'_> {
    fn age(&self) -> usize {
        usize::from(self.g.age.clamp(1, AGES)) - 1
    }

    /// Picks left after this one.
    fn left(&self) -> i32 {
        i32::from(AGES - self.g.age) * i32::from(PICKS) + i32::from(PICKS - self.g.pick) - 1
    }

    fn coins(&self, n: u8) -> i32 {
        i32::from(n) * COIN[self.age()]
    }

    fn price(&self, pay: Pay) -> i32 {
        self.coins(pay.total()) + i32::from(pay.total()) * RIVAL_COIN
    }

    fn sale(&self) -> u8 {
        crate::SALE + if self.g.city(self.seat).has_power(Power::Shrewd) { 2 } else { 0 }
    }

    /// A building, before its cost: what it gives and the later ones it makes free.
    fn worth(&self, id: CardId) -> i32 {
        let Some(b) = building(id) else { return 0 };
        if self.g.city(self.seat).has(id) {
            return 0;
        }
        let chains = BUILDINGS
            .iter()
            .filter(|next| next.after == Some(b.name) && next.age > self.g.age)
            .filter(|next| next.from.first().is_some_and(|&n| n <= self.g.seats))
            .count() as i32;
        self.gives(b.effects, matches!(b.family, crate::effect::Family::Raw)) + chains * 110
    }

    /// The next stage: its gifts, and a step towards those behind it.
    fn stage(&self) -> i32 {
        let city = self.g.city(self.seat);
        let mut rest = city.board().iter().skip(usize::from(city.stages));
        let Some(next) = rest.next() else { return 0 };
        self.gives(next.effects, false) + rest.count() as i32 * 60
    }

    fn gives(&self, effects: &[Effect], raw: bool) -> i32 {
        effects.iter().map(|e| self.effect(e)).sum::<i32>() + if raw { self.left() * 2 } else { 0 }
    }

    fn effect(&self, effect: &Effect) -> i32 {
        let left = self.left();
        let ages_after = i32::from(AGES) - i32::from(self.g.age);
        match *effect {
            Effect::Points { n } => i32::from(n) * 100,
            Effect::Coins { n } => self.coins(n),
            Effect::Per { count, who, coins, points } => {
                let now = i32::from(self.g.count(self.seat, count, who));
                let grows = match count {
                    Count::Family(_) => left / 6,
                    Count::Stages => left / 4,
                    Count::Victories => ages_after + 1,
                    Count::Chained => left / 5,
                };
                self.coins(coins) * now + i32::from(points) * 100 * (now + grows)
            }
            Effect::Arms { n } => self.arms(n),
            Effect::Study { discipline } => {
                let (mut known, any) = self.g.city(self.seat).learning();
                let before = learning_points(&best_learning(known, any));
                known[discipline as usize] += 1;
                let gain = learning_points(&best_learning(known, any)) - before;
                let started: i32 = known.iter().map(|&n| i32::from(n)).sum::<i32>() - 1;
                gain * 100 + ages_after * (90 + 45 * started.min(4))
            }
            Effect::StudyAny => {
                let (known, any) = self.g.city(self.seat).learning();
                let gain = learning_points(&best_learning(known, any + 1))
                    - learning_points(&best_learning(known, any));
                gain * 100 + ages_after * 200
            }
            Effect::Goods { units } => units.iter().map(|&u| self.good(u)).sum(),
            Effect::Discount { goods, side } => {
                // Only what the neighbour sells now, and something for what it may yet.
                let one = |seat: Seat, side: Side| {
                    let city = self.g.city(self.seat);
                    let new = goods & !city.cheap(side);
                    let sells = self.g.city(seat).for_sale();
                    let of_kind = sells.iter().filter(|&&u| u & new != 0).count() as i32;
                    if new == 0 { 0 } else { left * (5 + 4 * of_kind) }
                };
                let on = |s: Side| side == s || side == Side::Both;
                let mut out = 0;
                if on(Side::Left) {
                    out += one(self.g.left(self.seat), Side::Left);
                }
                if on(Side::Right) {
                    out += one(self.g.right(self.seat), Side::Right);
                }
                if goods == CRAFT { out / 2 } else { out }
            }
            Effect::Power { power } => match power {
                Power::MasterBuilders => (ages_after + 1) * 250,
                Power::Toll => left * 22,
                Power::Heritage => left * 28,
                Power::Truce => (ages_after + 1) * 90,
                Power::Shrewd => left * 24,
            },
        }
    }

    /// One more unit that gives any of `set`: how many of the buildings and stages still to come
    /// ask for more of it than the city makes.
    fn good(&self, set: GoodSet) -> i32 {
        let city = self.g.city(self.seat);
        let makes = city.makes();
        let builds = self.left() * 48;
        let ahead: Vec<&Building> = BUILDINGS
            .iter()
            .filter(|b| b.age > self.g.age || (b.age == self.g.age && self.g.pick < 3))
            .collect();
        if ahead.is_empty() {
            return 10;
        }
        let gap = |good: usize| {
            let have = makes.iter().map(|&u| if u & (1 << good) == 0 { 0 } else { 60 / units(u) });
            let have: i32 = have.sum();
            let short = |need: u8| (i32::from(need) * 60 - have).clamp(0, 60);
            let cards: i32 = ahead.iter().map(|b| short(b.cost[good])).sum();
            let board = city.board().iter().skip(usize::from(city.stages));
            let stages: i32 = board.map(|s| short(s.cost[good])).sum();
            builds * cards / (ahead.len() as i32 * 60) + stages
        };
        let mut gaps: Vec<i32> = (0..GOODS).filter(|&g| set & (1 << g) != 0).map(gap).collect();
        gaps.sort_unstable();
        // The best use counts in full; another choice helps when that isn't wanted.
        gaps.pop().unwrap_or(0) + gaps.iter().sum::<i32>() / 4
    }

    /// More arms, against both neighbours in every conflict to come.
    fn arms(&self, n: u8) -> i32 {
        let mine = i32::from(self.g.city(self.seat).arms());
        let foes = [self.g.left(self.seat), self.g.right(self.seat)];
        let mut out = 0;
        for age in self.g.age..=AGES {
            let later = i32::from(age - self.g.age);
            // How far apart two cities still can drift before this conflict.
            let drift = 1 + later * 2 + i32::from(PICKS - self.g.pick) / 3;
            for foe in foes {
                let gap = mine - i32::from(self.g.city(foe).arms());
                let chance = |gap: i32| (gap * 100 / drift).clamp(-100, 100);
                let stake = i32::from(VICTORY[usize::from(age - 1)] - DEFEAT);
                out += (chance(gap + i32::from(n)) - chance(gap)) * stake / 2;
            }
        }
        out
    }
}

/// How many goods a unit chooses between.
fn units(set: GoodSet) -> i32 {
    set.count_ones() as i32
}
