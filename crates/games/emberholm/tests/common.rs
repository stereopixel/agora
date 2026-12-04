//! Test harness: simulated tables, the settler bot as a sim bot, and invariants.
#![allow(dead_code)]

use agora_core::PublicKnowledge;
use agora_core::{CardRef, Game, RuleError, Seat, SeatKnowledge};
use agora_sim::{Bot, Sim};
use game_emberholm::ashfleet::rules::{FLEET_STEPS, HELD_LIMIT, progress_of};
use game_emberholm::rules::{RESOURCES, Terrain, Turns, resource_of};
use game_emberholm::tidewild::SHIPS;
use game_emberholm::tidewild::goals::{Goal, GoalState, LOOM_CLOTH, STAGES};
use game_emberholm::tidewild::scenarios::SCENARIOS;
use game_emberholm::{Action, Config, Emberholm, Event, Phase, Zone};

/// Every valid set of expansions: the base game, each alone, and both together, for every
/// Tidewild scenario. A new scenario joins every sim that loops over this.
pub fn combos() -> Vec<Config> {
    let mut out = vec![Config::default(), Config::ashfleet()];
    for s in SCENARIOS {
        out.push(Config::tidewild(s));
        if s.rules().ashfleet_ok {
            out.push(Config { ashfleet: true, tidewild: Some(s) });
        }
    }
    out
}

/// The game's own bot.
pub struct Settler;

impl Bot<Emberholm> for Settler {
    fn choose(&mut self, game: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        game.bot(sk).unwrap_or_else(|| legal[0].clone())
    }
}

/// The settler, but it never buys or plays development cards (tests stack the deck for a seat).
pub struct Quiet;

impl Bot<Emberholm> for Quiet {
    fn choose(&mut self, game: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        match game.bot(sk) {
            Some(Action::Buy { .. } | Action::Play { .. }) | None => {
                let calm = |a: &&Action| !matches!(a, Action::Buy { .. } | Action::Play { .. });
                let end = legal.iter().find(|a| matches!(a, Action::End | Action::Roll));
                end.or_else(|| legal.iter().find(calm)).unwrap_or(&legal[0]).clone()
            }
            Some(a) => a,
        }
    }
}

pub fn check_invariants(sim: &Sim<Emberholm>) {
    let g = sim.game();
    // R4.1: the log says which hex paid whom, and it adds up to what each seat took
    if let Some(Event::Produced { gains, from }) = g.events().last() {
        for (seat, got) in gains {
            let mut sum = [0u8; game_emberholm::rules::GOODS];
            for s in from.iter().filter(|s| s.seat == *seat) {
                for (k, n) in s.counts.0.iter().enumerate() {
                    sum[k] += n;
                }
            }
            assert_eq!(sum, got.0, "R4.1: per-hex shares add up to seat {seat}'s gain");
        }
        assert!(from.iter().all(|s| gains.iter().any(|(seat, _)| *seat == s.seat)));
    }
    assert!(g.zones().is_partition(g.cards() as u16), "every card in exactly one zone");
    for r in 0..RESOURCES as u8 {
        for &c in g.zones().cards(Zone::Bank(r)) {
            assert_eq!(
                sim.public().get(c).and_then(resource_of),
                Some(r),
                "R1.6: the bank is face up"
            );
        }
    }
    for s in 0..g.seats() {
        // R10.1: a seat always knows its own hand.
        for &c in g.hand(s) {
            assert!(sim.peer(s).private.get(c).is_some(), "seat {s} knows its cards");
        }
        for &c in g.devs(s) {
            assert!(sim.peer(s).private.get(c).is_some(), "seat {s} knows its development cards");
        }
        // A6.3: a pillaged city becomes a settlement, even past the five.
        let settlements = if g.ashfleet().is_some() { 9 } else { 5 };
        assert!(
            g.settlements(s) <= settlements && g.cities(s) <= 4 && g.road_count(s) <= 15,
            "R1.8"
        );
    }
    if g.ashfleet().is_some() {
        for s in 0..g.seats() {
            for &c in g.held(s) {
                let face = progress_of(sim.table().face(c)).map(|p| p.track());
                assert_eq!(face, g.deck_of(c), "A8.1: a progress card stays in its deck's slots");
            }
        }
    }
    for &c in g.zones().cards(Zone::DevDeck) {
        for s in 0..g.seats() {
            assert_eq!(sim.peer(s).private.get(c), None, "R2.3: the deck is face down");
        }
    }
    if let Some(lead) = g.lead() {
        assert_eq!(g.ed().turns, Turns::Paired, "R3.3: second turns only on the large island");
        assert_eq!(g.current(), (lead + 3) % g.seats(), "R3.3: three seats on");
        assert!(!matches!(g.phase(), Phase::Roll), "R3.3: no roll on a second turn");
        assert!(g.offers().is_empty(), "R3.3: no player trades on a second turn");
    }
    if !matches!(g.phase(), Phase::Over) {
        for s in 0..g.seats() {
            if s != g.current() {
                let most = g.rules().win_points + 2;
                assert!(g.points(s, sim.public()) < most, "points stay sane");
            }
        }
    }
    if g.ashfleet().is_some() {
        check_ash(sim);
    }
    if g.tidewild().is_some() {
        check_tide(sim);
    }
}

/// Ashfleet's invariants, checked after every step.
fn check_ash(sim: &Sim<Emberholm>) {
    let g = sim.game();
    let a = g.ashfleet().expect("an Ashfleet game");
    for s in 0..g.seats() {
        // A8.2: only the player on turn may sit over the limit, and only until End.
        if s != g.current() && !matches!(g.phase(), Phase::Ash(_)) && g.pending_free() {
            assert!(g.held(s).len() <= HELD_LIMIT, "A8.2: seat {s} holds {}", g.held(s).len());
        }
        for rank in 1..=3 {
            assert!(a.on_board(s, rank) <= 2, "A5.1");
        }
        let walls = (0..a.palisades.len())
            .filter(|&c| a.palisades[c] && g.buildings()[c].is_some_and(|b| b.owner == s))
            .count();
        assert!(walls <= 3, "A4.2");
    }
    for (c, &p) in a.palisades.iter().enumerate() {
        if p {
            assert!(g.buildings()[c].is_some_and(|b| b.city), "A4.2: palisades only under cities");
        }
    }
    for (i, c) in a.metropolises.iter().enumerate() {
        if let Some(c) = c {
            assert!(
                g.buildings()[*c as usize].is_some_and(|b| b.city),
                "A3.4: a metropolis is a city"
            );
            assert!(!a.metropolises[i + 1..].contains(&Some(*c)), "A3.4: one metropolis per city");
        }
    }
    for (c, guard) in a.guards.iter().enumerate() {
        if let Some(guard) = guard {
            assert!(g.buildings()[c].is_none(), "A5.1: a guard stands on an empty corner");
            let land = g.map().corners[c].hexes.iter().any(|&h| g.terrain()[h as usize].is_land());
            let owner = guard.owner;
            let afloat = g.map().corners[c].sides.iter().any(|&s| g.route_of(s) == Some(owner));
            assert!(land || afloat, "TA3: a guard at sea stands on one of its owner's ships");
        }
    }
    assert!(a.fleet < FLEET_STEPS, "A6.1: the fleet lands on its last step");
    if a.attacks == 0 {
        assert!(g.thief_locked(), "A6.6");
    }
    assert!(g.zones().is_empty(Zone::DevDeck), "A1.1: no development cards");
    // A10: points as everyone sees them include the shown point cards.
    let pk: &PublicKnowledge = sim.public();
    for s in 0..g.seats() {
        for &c in g.zones().cards(Zone::Shown(s)) {
            assert!(pk.get(c).is_some(), "A8.3: point cards are shown");
        }
    }
}

/// Tidewild's invariants, checked after every step.
fn check_tide(sim: &Sim<Emberholm>) {
    let g = sim.game();
    let t = g.tidewild().expect("a Tidewild game");
    if g.terrain().is_empty() {
        return;
    }
    assert_eq!(g.terrain()[t.corsair as usize], Terrain::Sea, "T5.3: the corsair is at sea");
    assert!(g.terrain()[g.robber() as usize].is_land(), "T5.3: the robber is on land");
    for (side, ship) in t.ships.iter().enumerate() {
        if ship.is_some() {
            assert!(g.sea_side(side as u8), "T3.2: ship on side {side} is at sea");
            assert!(g.roads()[side].is_none(), "T3.2: a ship and a road never share a side");
        }
    }
    for s in 0..g.seats() {
        assert!(t.ships_of(s) <= SHIPS, "T1.2");
    }
    // T8: what the mist still hides is what is still drawn from.
    let hidden = g.terrain().iter().filter(|&&x| x == Terrain::Mist).count();
    assert_eq!(hidden, t.mist.len(), "T8.3: a revealed hex stays revealed");
    if let Some(goal) = &t.goal {
        check_goal(g, goal);
    }
}

/// T14–T17: what the spots hold and what the seats gained add up.
fn check_goal(g: &Emberholm, k: &GoalState) {
    let n = k.spots.len();
    let gained: usize = k.tally.iter().map(|&x| x as usize).sum();
    let left: usize = k.left.iter().map(|&x| x as usize).sum();
    match k.goal {
        Goal::Weavers => {
            assert_eq!(gained + left, n * LOOM_CLOTH as usize, "T14: cloth is only moved");
        }
        Goal::Kin => assert_eq!(gained + left, n, "T15: each kin goes home once"),
        Goal::Works => assert!(k.tally.iter().all(|&x| x <= STAGES), "T16: five stages"),
        Goal::Keeps => {
            let taken = k.left.iter().filter(|&&x| x == 0).count();
            assert_eq!(gained, taken, "T17: a keep is taken once");
        }
    }
    for (i, &h) in k.spots.iter().enumerate() {
        let land = g.terrain()[h as usize].is_land();
        assert_eq!(land, matches!(k.goal, Goal::Weavers | Goal::Works), "spot {i} terrain");
    }
    for s in 0..g.seats() {
        assert_eq!(g.goal_points(s), k.points(s));
    }
}

pub struct Table {
    pub sim: Sim<Emberholm>,
}

impl Table {
    pub fn new(seats: u8, seed: u64) -> Self {
        Self { sim: Sim::new(&game_emberholm::Config::default(), seats, seed).expect("setup") }
    }

    pub fn game(&self) -> &Emberholm {
        self.sim.game()
    }

    pub fn submit(&mut self, seat: Seat, a: Action) -> Result<(), RuleError> {
        self.sim.submit(seat, a).expect("no desync")
    }

    pub fn sk(&self, seat: Seat) -> &SeatKnowledge {
        &self.sim.peer(seat).private
    }

    /// The true resource of a card (the simulator's plaintext).
    pub fn face(&self, c: CardRef) -> Option<u8> {
        resource_of(self.sim.table().face(c))
    }
}

/// The scenarios Ashfleet can be played with (TA1).
#[allow(dead_code)]
pub fn ash_scenarios() -> impl Iterator<Item = game_emberholm::tidewild::scenarios::Scenario> {
    SCENARIOS.into_iter().filter(|s| s.rules().ashfleet_ok)
}
