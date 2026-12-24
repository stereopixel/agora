//! Stacked deals and small drivers for Colossi's tests.
#![allow(dead_code)]

use agora_core::{CardId, CardRef, Game, RuleError, Seat, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use game_colossi::boards::MONUMENTS;
use game_colossi::cards::{age_cards, guild_ids, guilds_used, named};
use game_colossi::pay::Pay;
use game_colossi::{Action, Colossi, Config, Means, Sides, Zone};

pub type Bots = Vec<Box<dyn Bot<Colossi>>>;

/// Plays the engine's own bot.
pub struct House;
impl Bot<Colossi> for House {
    fn choose(&mut self, g: &Colossi, sk: &SeatKnowledge, _: &[Action]) -> Action {
        g.bot(sk).expect("a move")
    }
}

pub fn houses(seats: u8) -> Bots {
    (0..seats).map(|_| Box::new(House) as _).collect()
}

pub fn randoms(seats: u8, seed: u64) -> Bots {
    (0..seats).map(|s| Box::new(RandomBot::new(seed * 31 + u64::from(s))) as _).collect()
}

pub fn id(name: &str) -> CardId {
    named(name).unwrap_or_else(|| panic!("no building {name}"))
}

pub const DAY: Config = Config { sides: Sides::Day };

/// The first deck with these first hands (by seat, the named cards first); the rest fills up from
/// what is left, cheapest names last so scenarios don't depend on it.
fn stack(all: Vec<CardId>, hands: &[&[&str]]) -> Vec<CardId> {
    let mut rest = all;
    let mut out: Vec<Vec<CardId>> = hands
        .iter()
        .map(|h| {
            h.iter()
                .map(|n| {
                    let at = rest.iter().position(|&c| c == id(n));
                    rest.swap_remove(at.unwrap_or_else(|| panic!("no {n} left in this deck")))
                })
                .collect()
        })
        .collect();
    for h in &mut out {
        while h.len() < 7 {
            h.push(rest.pop().expect("enough cards"));
        }
    }
    let mut deck = out.concat();
    deck.extend(rest);
    deck
}

/// A three-seat game on day sides: seats' monuments by id, then each age's first hands. Guilds
/// come in the box's order.
pub fn table(monuments: [&str; 3], ages: &[&[&[&str]]]) -> Sim<Colossi> {
    let seats = 3;
    let guilds: Vec<CardId> = guild_ids().collect();
    let mut stacks = vec![guilds.clone()];
    for (age, hands) in (1u8..).zip(ages) {
        let mut all: Vec<CardId> = age_cards(age, seats).collect();
        if age == 3 {
            all.extend(&guilds[..guilds_used(seats)]);
        }
        let mut hands = hands.to_vec();
        hands.resize(3, &[]);
        stacks.push(stack(all, &hands));
    }
    // The monuments come from the random draw: look for a seed that deals these.
    (0..100_000)
        .map(|seed| Sim::<Colossi>::stacked(&DAY, seats, seed, stacks.clone()).expect("setup"))
        .find(|sim| {
            let got = sim.game().cities.iter().map(|c| MONUMENTS[usize::from(c.monument)].id);
            got.eq(monuments)
        })
        .expect("a seed with these monuments")
}

/// The card in this seat's hand that shows `name`.
pub fn held(sim: &Sim<Colossi>, seat: Seat, name: &str) -> CardRef {
    let hand = sim.game().zones.cards(Zone::Hand(seat));
    let found = hand.iter().find(|&&c| sim.table().face(c) == id(name));
    *found.unwrap_or_else(|| panic!("seat {seat} doesn't hold {name}"))
}

pub fn pay(left: u8, right: u8) -> Pay {
    Pay { left, right }
}

pub fn build(sim: &Sim<Colossi>, seat: Seat, name: &str, pay: Pay) -> Action {
    Action::Build { card: held(sim, seat, name), building: id(name), pay, means: Means::Paid }
}

pub fn raise(sim: &Sim<Colossi>, seat: Seat, pay: Pay) -> Action {
    Action::Raise { card: sim.game().zones.cards(Zone::Hand(seat))[0], pay }
}

pub fn sell(sim: &Sim<Colossi>, seat: Seat) -> Action {
    Action::Sell { card: *sim.game().zones.cards(Zone::Hand(seat)).last().expect("a card") }
}

pub fn ok(sim: &mut Sim<Colossi>, seat: Seat, action: Action) {
    let got = sim.submit(seat, action.clone()).expect("sim");
    got.unwrap_or_else(|e| panic!("seat {seat} {action:?}: {e}"));
}

pub fn refused(sim: &mut Sim<Colossi>, seat: Seat, action: Action) -> String {
    let RuleError { code, .. } = sim.submit(seat, action).expect("sim").expect_err("refused");
    code
}

/// Everyone who hasn't picked sells.
pub fn rest_sell(sim: &mut Sim<Colossi>) {
    for seat in sim.game().active_seats().iter().collect::<Vec<_>>() {
        let action = sell(sim, seat);
        ok(sim, seat, action);
    }
}
