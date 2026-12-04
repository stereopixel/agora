//! Whole games through the multi-peer simulator: invariants every step.

use agora_core::{Game, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use game_briarwood::map::BoardId;
use game_briarwood::woods::Token;
use game_briarwood::{Action, Briarwood, Building, Config, Faction, Phase, Stage, Zone};

struct Engine;
impl Bot<Briarwood> for Engine {
    fn choose(&mut self, g: &Briarwood, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        g.bot(sk).filter(|a| legal.contains(a)).unwrap_or_else(|| legal[0].clone())
    }
}

/// Every piece, card and track accounted for.
fn check(sim: &Sim<Briarwood>) {
    let g = sim.game();
    let total = g.zones.cards(Zone::Deck).len()
        + g.zones.cards(Zone::Discard).len()
        + g.zones.cards(Zone::Available).len()
        + g.supporters().len()
        + (0..g.seats).map(|s| g.hand(s).len() + g.area(s).len()).sum::<usize>()
        + game_briarwood::COLUMNS.iter().map(|&c| g.zones.len(Zone::Edict(c))).sum::<usize>();
    let shared = game_briarwood::cards::shared_deck(g.seats).len();
    assert_eq!(total, shared, "R2: every shared card is somewhere");
    for (x, gs) in g.glades.iter().enumerate() {
        let slots = g.board().glades[x].slots;
        assert!(gs.buildings.len() <= slots as usize, "R2.3: glade {x} over its slots");
        assert!(gs.tokens.iter().filter(|&&t| t == Token::Dam).count() <= 1);
    }
    if let Some(s) = &g.marquise {
        let on_board: u8 = g.glades.iter().map(|gs| gs.warriors_of(Faction::Marquise)).sum();
        assert!(on_board + s.warriors <= 25, "R6.1 warriors");
        let timber = g
            .glades
            .iter()
            .map(|gs| gs.tokens.iter().filter(|&&t| t == Token::Timber).count())
            .sum::<usize>();
        assert_eq!(timber + s.timber as usize, 8, "R6.1 timber");
        for (k, b) in [Building::Mill, Building::Workshop, Building::Lodge].iter().enumerate() {
            let n: u8 = g.glades.iter().map(|gs| gs.count(*b)).sum();
            if !matches!(g.phase, Phase::Setup { .. }) {
                assert_eq!(n, s.built[k], "R6.3.6 track matches board for {b:?}");
            }
        }
        if g.phase != Phase::Over || g.marquise.as_ref().is_some_and(|s| s.dam.is_some()) {
            let dams = g.glades.iter().filter(|gs| gs.tokens.contains(&Token::Dam)).count();
            assert_eq!(dams, usize::from(s.dam.is_some()), "R6.2 one dam while it stands");
        }
    }
    if let Some(c) = &g.eyrie {
        let on_board: u8 = g.glades.iter().map(|gs| gs.warriors_of(Faction::Eyrie)).sum();
        assert!(on_board + c.warriors <= 20, "R7.1 warriors");
        let n: u8 = g.glades.iter().map(|gs| gs.count(Building::Eyrie)).sum();
        assert_eq!(n, c.eyries, "R7.3.6 eyries match");
        assert!(c.eyries <= 7);
        assert!(
            g.glades.iter().all(|gs| gs.count(Building::Eyrie) <= 1),
            "R7.5.2 one eyrie a glade"
        );
    }
    if let Some(r) = &g.alliance {
        let on_board: u8 = g.glades.iter().map(|gs| gs.warriors_of(Faction::Alliance)).sum();
        assert_eq!(on_board + r.warriors + r.captains, 10, "R8.3.1 warriors");
        let unrest: usize = g
            .glades
            .iter()
            .map(|gs| gs.tokens.iter().filter(|&&t| t == Token::Unrest).count())
            .inspect(|&n| assert!(n <= 1, "R8.2.5.I one unrest a glade"))
            .sum();
        assert_eq!(unrest + usize::from(r.unrest), 10, "R8.3.3 unrest");
        for s in game_briarwood::cards::GLADE_SUITS {
            let dens: u8 =
                g.glades.iter().filter(|gs| gs.suit == s).map(|gs| gs.count(Building::Den)).sum();
            assert!(dens <= 1, "R8.3.2 one den a suit");
        }
        if g.dens() == 0 && g.prompts.is_empty() && g.pending.is_none() && g.phase == Phase::Playing
        {
            assert!(g.supporters().len() <= 5, "R8.2.3.I: {}", g.supporters().len());
        }
    }
    if let Some(w) = &g.vagabond
        && !matches!(g.phase, Phase::Setup { .. })
    {
        let quests = g.zones.len(Zone::Quests)
            + g.zones.len(Zone::QuestsOpen)
            + g.zones.len(Zone::QuestsDone);
        assert_eq!(quests, 15, "R9.3.3: every quest is somewhere");
        assert!(g.zones.len(Zone::QuestsOpen) <= 3);
        for (x, glade) in g.board().glades.iter().enumerate() {
            let hidden = g.zones.len(Zone::Ruin(x as u8));
            let ruin = g.glades[x].count(Building::Ruin);
            assert_eq!(hidden, usize::from(ruin), "R9.3.4: an item under each ruin ({x})");
            assert!(glade.ruin || hidden == 0);
        }
        // R5.0: the supply, the boxes and the pack never grow past the items there are.
        let items = g.items.iter().map(|&n| usize::from(n)).sum::<usize>()
            + g.players.iter().map(|p| p.crafted.len()).sum::<usize>()
            + w.items.len();
        let ruins: usize = (0..12).map(|x| g.zones.len(Zone::Ruin(x))).sum();
        assert!(items + ruins <= 12 + 4 + 4, "{items} items and {ruins} under ruins");
        if g.turn.as_ref().is_some_and(|t| t.stage == Stage::DawnStart)
            && g.current() != g.vagabond_seat()
            && g.prompts.is_empty()
        {
            assert!(w.packed() <= w.limit() + 1, "R9.6.4");
        }
    }
    assert_eq!(g.revoked, None, "R12.1: nobody here lies");
    for p in &g.players {
        assert!(p.score >= 0);
    }
    if let Some(t) = &g.turn
        && t.stage == (Stage::Dusk { step: 3 })
    {
        assert!(g.hand(t.seat).len() <= 5, "R1.4 hand limit");
    }
    if g.phase == Phase::Over {
        assert!(g.outcome().is_some());
    }
}

fn play(
    seats: u8,
    seed: u64,
    cfg: &Config,
    bots: &mut [Box<dyn Bot<Briarwood>>],
    limit: usize,
) -> Sim<Briarwood> {
    let mut sim = Sim::<Briarwood>::new(cfg, seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
        if steps >= limit {
            break;
        }
    }
    sim
}

fn configs() -> [Config; 3] {
    [
        Config::default(),
        Config { board: BoardId::Frost, advanced: false },
        Config { board: BoardId::Standard, advanced: true },
    ]
}

#[test]
fn random_games_keep_invariants() {
    for seats in [2u8, 3, 4] {
        for (i, cfg) in configs().iter().enumerate() {
            for seed in 0..4u64 {
                let mut bots: Vec<Box<dyn Bot<Briarwood>>> = (0..u64::from(seats))
                    .map(|s| Box::new(RandomBot::new(seed * 10 + s)) as _)
                    .collect();
                play(seats, seed + 100 * i as u64, cfg, &mut bots, 1500);
            }
        }
    }
}

/// The engine bot, picking a faction of its own.
struct Picks(Faction);
impl Bot<Briarwood> for Picks {
    fn choose(&mut self, g: &Briarwood, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        let pick = Action::Pick { faction: self.0 };
        if legal.contains(&pick) { pick } else { Engine.choose(g, sk, legal) }
    }
}

/// Tables of three that leave a faction out.
#[test]
fn engine_bots_finish_without_a_faction() {
    use Faction::{Alliance, Eyrie, Marquise, Vagabond};
    for (i, three) in
        [[Eyrie, Alliance, Vagabond], [Marquise, Alliance, Vagabond], [Marquise, Eyrie, Vagabond]]
            .iter()
            .enumerate()
    {
        for (j, cfg) in configs().iter().enumerate() {
            let seed = 40 + (i * 3 + j) as u64;
            let mut bots: Vec<Box<dyn Bot<Briarwood>>> =
                three.iter().map(|&f| Box::new(Picks(f)) as _).collect();
            let sim = play(3, seed, cfg, &mut bots, 20_000);
            let g = sim.game();
            eprintln!(
                "{three:?} cfg {j}: winner {:?}, {:?}, steps {}",
                g.winner.and_then(|w| g.faction_of(w)),
                (0..3).map(|s| (g.faction_of(s), g.players[s as usize].score)).collect::<Vec<_>>(),
                sim.log.len()
            );
            assert!(sim.outcome().is_some(), "{three:?}, seed {seed}: no winner");
        }
    }
}

fn engines(seats: u8) -> Vec<Box<dyn Bot<Briarwood>>> {
    (0..seats).map(|_| Box::new(Engine) as _).collect()
}

#[test]
fn engine_bots_finish() {
    for seats in [2u8, 3, 4] {
        for (i, cfg) in configs().iter().enumerate() {
            for seed in 0..4u64 {
                let sim = play(seats, seed + 100 * i as u64, cfg, &mut engines(seats), 20_000);
                let g = sim.game();
                let o = sim
                    .outcome()
                    .unwrap_or_else(|| panic!("{seats} seats, cfg {i} seed {seed}: no winner"));
                eprintln!(
                    "{seats} seats, cfg {i} seed {seed}: winner {:?}, scores {:?}, steps {}",
                    g.winner.and_then(|w| g.faction_of(w)),
                    (0..seats)
                        .map(|s| (g.faction_of(s), g.players[s as usize].score))
                        .collect::<Vec<_>>(),
                    sim.log.len()
                );
                assert_eq!(o.0.len(), usize::from(seats));
            }
        }
    }
}

#[test]
fn engine_bots_beat_random() {
    for seats in [2u8, 3, 4] {
        // The engine bot plays one seat against random ones, each seat and faction in turn.
        let mut scores = (0i64, 0i64);
        let mut by = std::collections::BTreeMap::new();
        for seed in 0..12u64 {
            let engine = (seed % u64::from(seats)) as u8;
            let mut bots: Vec<Box<dyn Bot<Briarwood>>> = (0..seats)
                .map(|s| {
                    if s == engine {
                        Box::new(Engine) as Box<dyn Bot<Briarwood>>
                    } else {
                        Box::new(RandomBot::new(seed * 7 + u64::from(s)))
                    }
                })
                .collect();
            let sim = play(seats, seed, &Config::default(), &mut bots, 6000);
            let g = sim.game();
            let mine = i64::from(g.players[engine as usize].score);
            let rest: i64 = (0..seats)
                .filter(|&s| s != engine)
                .map(|s| i64::from(g.players[s as usize].score))
                .sum();
            scores.0 += mine;
            scores.1 += rest / i64::from(seats - 1);
            let e = by.entry(g.faction_of(engine)).or_insert((0, 0));
            e.0 += mine;
            e.1 += rest / i64::from(seats - 1);
        }
        eprintln!("{seats} seats: engine {} random {} {by:?}", scores.0, scores.1);
        assert!(scores.0 > scores.1 * 2, "the bot beats random play");
        assert!(by.values().all(|&(a, b)| a > b), "with every faction: {by:?}");
    }
}

/// A random player that leaves the Vagabond in the box.
struct Others(RandomBot);
impl Bot<Briarwood> for Others {
    fn choose(&mut self, g: &Briarwood, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        let legal: Vec<Action> = legal
            .iter()
            .filter(|&a| *a != Action::Pick { faction: Faction::Vagabond })
            .cloned()
            .collect();
        self.0.choose(g, sk, &legal)
    }
}

/// The Vagabond's bot against three random players, from every seat.
#[test]
fn the_vagabond_bot_beats_random() {
    let mut scores = (0i64, 0i64);
    for seed in 0..12u64 {
        let me = (seed % 4) as u8;
        let mut bots: Vec<Box<dyn Bot<Briarwood>>> = (0..4u8)
            .map(|s| {
                if s == me {
                    Box::new(Picks(Faction::Vagabond)) as Box<dyn Bot<Briarwood>>
                } else {
                    Box::new(Others(RandomBot::new(seed * 7 + u64::from(s))))
                }
            })
            .collect();
        let sim = play(4, seed, &Config::default(), &mut bots, 6000);
        let g = sim.game();
        assert_eq!(g.faction_of(me), Some(Faction::Vagabond));
        scores.0 += i64::from(g.players[usize::from(me)].score);
        scores.1 += (0..4u8)
            .filter(|&s| s != me)
            .map(|s| i64::from(g.players[usize::from(s)].score))
            .sum::<i64>()
            / 3;
    }
    eprintln!("vagabond {} random {}", scores.0, scores.1);
    assert!(scores.0 > scores.1 * 2, "the bot beats random play: {scores:?}");
}

/// R12.1: a seat that always claims "no matching card" is caught, by the end at the latest, and
/// forfeits; every replica agrees.
#[test]
fn a_seat_that_never_admits_a_match_forfeits_when_found_out() {
    use game_briarwood::Prompt;
    let mut caught = 0;
    for seed in 0..12u64 {
        let mut sim = Sim::<Briarwood>::new(&Config::default(), 3, seed).expect("setup");
        let mut bots = engines(3);
        let mut liar = None;
        let mut steps = 0;
        while sim.outcome().is_none() {
            steps += 1;
            assert!(steps < 20_000, "seed {seed}: runaway game");
            let g = sim.game();
            if let Some(Prompt::Outcry { seat, glade }) = g.prompts.first().cloned()
                && g.pending.is_none()
                && liar.is_none_or(|l| l == seat)
            {
                let p = sim.peer(seat);
                let suit = g.glades[usize::from(glade)].suit;
                let holds = g.hand(seat).iter().any(|&c| {
                    p.private
                        .get(c)
                        .and_then(game_briarwood::cards::card)
                        .is_some_and(|d| d.suit.serves(suit))
                });
                if holds {
                    liar = Some(seat);
                }
                sim.submit(seat, Action::NoMatch).expect("no desync").expect("accepted on trust");
                continue;
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
        }
        let o = sim.outcome().unwrap_or_else(|| panic!("seed {seed}: no end"));
        if let Some(l) = liar {
            assert_eq!(sim.game().revoked, Some(l), "seed {seed}");
            assert_eq!(o.0.last().map(|s| s.seat), Some(l), "seed {seed}: ranked last");
            caught += 1;
        }
    }
    assert!(caught > 3, "only {caught} games had a lie");
}

/// Seat 1 lies about the cards it plays: every face it names is a guess. Each lie is refused, the
/// replicas never drift, and the game still finishes.
#[test]
fn a_lying_seat_is_refused_and_never_breaks_the_table() {
    use agora_sim::SplitMix64;
    const LIAR: u8 = 1;
    let mut lies = 0;
    for seed in 0..6u64 {
        let mut sim = Sim::<Briarwood>::new(&Config::default(), 2, seed).expect("setup");
        let mut bots: Vec<Box<dyn Bot<Briarwood>>> = vec![Box::new(Engine), Box::new(Engine)];
        let mut rng = SplitMix64::new(seed);
        let mut steps = 0;
        while sim.outcome().is_none() {
            steps += 1;
            assert!(steps < 20_000, "seed {seed}: runaway game");
            let g = sim.game();
            if g.active_seats().contains(LIAR) && rng.below(3) == 0 {
                let p = sim.peer(LIAR);
                let hand = g.hand(LIAR).to_vec();
                if let Some(&card) = hand.first() {
                    let truth = p.private.get(card).expect("own card").0;
                    let face = (truth + 1 + rng.below(40) as u16) % 42;
                    let other = g.hand(0).first().copied();
                    let lie = match rng.below(4) {
                        0 => Action::Ambush { card: game_briarwood::Played { card, face } },
                        1 => Action::Craft { card, face, glades: vec![0] },
                        2 => Action::Discard { cards: vec![game_briarwood::Played { card, face }] },
                        // A card from someone else's hand.
                        _ => match other {
                            Some(c) => Action::Mend {
                                card: game_briarwood::Played { card: c, face: truth },
                            },
                            None => Action::Hawk { card: game_briarwood::Played { card, face } },
                        },
                    };
                    let r = sim.submit(LIAR, lie.clone()).expect("no desync");
                    assert!(r.is_err(), "seed {seed}: a lie was accepted: {lie:?}");
                    lies += 1;
                    check(&sim);
                    continue;
                }
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
            check(&sim);
        }
        assert!(sim.outcome().is_some());
    }
    assert!(lies > 20);
}

/// Real moments of seeded games for `/design` (`web/src/lib/design/briarwood-views.json`), each
/// seen by the seat it waits on. `DUMP_VIEWS=1 cargo test -p game_briarwood --test sim
/// design_views` rewrites the file.
#[test]
fn design_views() {
    use game_briarwood::{Prompt, Setup};
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/briarwood-views.json");
    let grab = |sim: &Sim<Briarwood>, seat: u8| {
        let p = sim.peer(seat);
        serde_json::json!({
            "me": seat,
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.active_seats().iter().collect::<Vec<u8>>(),
        })
    };
    let two = [
        "pick", "marquise", "timber", "edict", "eyrie", "ambush", "losses", "discard", "keep",
        "finished",
    ];
    let three = ["alliance", "uprising", "raids", "outcry", "purge", "finished3"];
    let four = ["character", "forest", "vagabond", "refresh", "damage", "finished4"];
    let mut views = serde_json::Map::new();
    let seeds = |n: u8| (0..80u64).map(move |s| (n, s));
    for (seats, seed) in seeds(2).chain(seeds(3)).chain(seeds(4)) {
        let need: &[&str] = match seats {
            2 => &two,
            3 => &three,
            _ => &four,
        };
        if need.iter().all(|k| views.contains_key(*k)) {
            continue;
        }
        let cfg = if seed % 2 == 0 {
            Config::default()
        } else {
            Config { board: BoardId::Frost, advanced: true }
        };
        let mut bots = engines(seats);
        let mut sim = Sim::<Briarwood>::new(&cfg, seats, seed).expect("setup");
        loop {
            let g = sim.game();
            let Some(who) = g.deciding().or_else(|| g.active_seats().iter().next()) else {
                if !sim.step(&mut bots).expect("step") {
                    break;
                }
                continue;
            };
            let f = g.faction_of(who);
            let stage = g.turn.as_ref().map(|t| t.stage);
            let built = g.glades.iter().map(|gs| gs.buildings.len()).sum::<usize>();
            let two_want = match (&g.phase, g.prompts.first()) {
                (Phase::Setup { step: Setup::Pick { .. } }, _) => Some("pick"),
                (Phase::Setup { step: Setup::Keep { .. } }, _) => Some("keep"),
                (Phase::Playing, Some(Prompt::Ambush { .. })) => Some("ambush"),
                (Phase::Playing, Some(Prompt::Losses { .. })) => Some("losses"),
                (Phase::Playing, Some(Prompt::Discard { .. })) => Some("discard"),
                (Phase::Playing, None)
                    if f == Some(Faction::Marquise)
                        && stage == Some(Stage::Day)
                        && built >= 8
                        && g.hand(who).len() >= 3 =>
                {
                    Some("marquise")
                }
                (Phase::Playing, None)
                    if f == Some(Faction::Marquise) && stage == Some(Stage::Dawn { step: 0 }) =>
                {
                    Some("timber")
                }
                (Phase::Playing, None)
                    if f == Some(Faction::Eyrie)
                        && stage == Some(Stage::Dawn { step: 1 })
                        && built >= 8 =>
                {
                    Some("edict")
                }
                (Phase::Playing, None)
                    if f == Some(Faction::Eyrie)
                        && stage == Some(Stage::Day)
                        && g.turn.as_ref().is_some_and(|t| t.todo.len() >= 2) =>
                {
                    Some("eyrie")
                }
                _ => None,
            };
            let rises = f == Some(Faction::Alliance);
            let restless = (0..12u8).filter(|&x| g.restless(x)).count();
            let three_want = match (&g.phase, g.prompts.first()) {
                (Phase::Playing, Some(Prompt::Purge { .. })) if g.supporters().len() >= 3 => {
                    Some("purge")
                }
                (Phase::Playing, Some(Prompt::Outcry { .. })) if g.hand(who).len() >= 2 => {
                    Some("outcry")
                }
                (Phase::Playing, None) if rises && stage == Some(Stage::Day) => {
                    (g.dens() >= 1 && restless >= 3 && g.hand(who).len() >= 3).then_some("alliance")
                }
                (Phase::Playing, None) if rises && stage == Some(Stage::Dawn { step: 0 }) => {
                    let p = sim.peer(who);
                    let can = p
                        .game
                        .legal_actions(&p.private)
                        .iter()
                        .any(|a| matches!(a, Action::Uprising { .. }));
                    can.then_some("uprising")
                }
                (Phase::Playing, None) if rises && stage == Some(Stage::Dusk { step: 0 }) => {
                    (restless >= 3).then_some("raids")
                }
                _ => None,
            };
            let walks = f == Some(Faction::Vagabond);
            let w = g.vagabond.as_ref();
            let four_want = match (&g.phase, g.prompts.first()) {
                (Phase::Setup { step: Setup::Faction { faction: Faction::Vagabond } }, _) => {
                    Some("character")
                }
                (Phase::Playing, Some(Prompt::Damage { .. })) => Some("damage"),
                (Phase::Playing, None) if walks && stage == Some(Stage::Dawn { step: 0 }) => {
                    Some("refresh")
                }
                (Phase::Playing, None) if walks && stage == Some(Stage::Dawn { step: 1 }) => w
                    .is_some_and(|w| matches!(w.place, Some(game_briarwood::Place::Forest(_))))
                    .then_some("forest")
                    .filter(|_| g.players[usize::from(who)].score >= 1),
                (Phase::Playing, None) if walks && stage == Some(Stage::Day) => {
                    let p = sim.peer(who);
                    let legal = p.game.legal_actions(&p.private);
                    (w.is_some_and(|w| w.items.len() >= 6)
                        && g.pawn().is_some()
                        && g.hand(who).len() >= 3
                        && legal.iter().any(|a| matches!(a, Action::Aid { .. }))
                        && legal.iter().any(|a| matches!(a, Action::Travel { .. })))
                    .then_some("vagabond")
                }
                _ => None,
            };
            let want = match seats {
                2 => two_want,
                3 => three_want,
                _ => four_want,
            };
            if let Some(k) = want
                && !views.contains_key(k)
            {
                views.insert(k.into(), grab(&sim, who));
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
        }
        let done = ["finished", "finished3", "finished4"][usize::from(seats - 2)];
        if !views.contains_key(done) && sim.outcome().is_some() {
            views.insert(done.into(), grab(&sim, 0));
        }
    }
    let missing: Vec<_> =
        two.iter().chain(&three).chain(&four).filter(|k| !views.contains_key(**k)).collect();
    assert!(missing.is_empty(), "no seed reached {missing:?}");
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "briarwood-views.json is stale: DUMP_VIEWS=1 cargo test -p game_briarwood --test sim design_views"
    );
}

/// Every replica reports the same achievements, none before the end, each one matching the final
/// board, and every one the bots play for is earned somewhere (a dominance win is in rules.rs).
#[test]
fn achievements_follow_the_board() {
    let mut seen = std::collections::BTreeMap::<&str, u32>::new();
    for seed in 0..48u64 {
        let seats = 2 + (seed % 3) as u8;
        let cfg = &configs()[(seed / 3 % 3) as usize];
        let mut sim = Sim::<Briarwood>::new(cfg, seats, seed).expect("setup");
        let mut bots = engines(seats);
        let mut steps = 0;
        while sim.step(&mut bots).expect("step") && steps < 20_000 {
            steps += 1;
            if sim.game().outcome().is_none() {
                assert!((0..seats).all(|s| sim.game().achievements(s).is_empty()), "seed {seed}");
            }
        }
        let g = sim.game();
        let out = g.outcome().expect("outcome");
        for s in 0..seats {
            let got = g.achievements(s);
            for p in 0..seats {
                assert_eq!(sim.peer(p).game.achievements(s), got, "seed {seed}: replicas agree");
            }
            assert_eq!(
                got.contains(&"briarwood.win"),
                out.winners().any(|w| w == s),
                "seed {seed}"
            );
            for id in got {
                *seen.entry(id).or_default() += 1;
            }
        }
    }
    eprintln!("{seen:?}");
    for id in [
        "briarwood.win",
        "briarwood.industry",
        "briarwood.rookery",
        "briarwood.groundswell",
        "briarwood.wayfarer",
    ] {
        assert!(seen.contains_key(id), "{id} never earned: {seen:?}");
    }
}
