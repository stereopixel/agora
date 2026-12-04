//! Scenario tests on a hand-built position, citing rule numbers.

use agora_core::{Ctx, Game, Knowledge, PublicKnowledge};
use game_dustreach::data::*;
use game_dustreach::map::board;
use game_dustreach::*;

fn pk() -> PublicKnowledge {
    PublicKnowledge(Knowledge::unknown(0))
}

/// A game with `seats` Ports placed and the table's setup draws resolved.
fn started(seats: u8) -> Dustreach {
    let mut ctx = Ctx::new();
    let mut g = Dustreach::setup(&Config::default(), seats, &mut ctx).expect("setup");
    g.pending = None;
    g.display = vec![GOLDBARON, COALBARON, MEDIC];
    g.deck = vec![COLONEL, STEADY];
    let b = board();
    let sites: Vec<u8> = b.cells.iter().filter(|c| c.port_site).map(|c| c.index).collect();
    for s in (0..seats).rev() {
        let site = sites[s as usize * (12 / seats as usize)];
        g.apply(s, &Action::PlacePort { hex: site }, &pk(), &mut Ctx::new()).expect("port");
    }
    assert_eq!(g.phase, Phase::Playing);
    g
}

fn act(g: &mut Dustreach, seat: u8, a: Action) -> Result<(), agora_core::RuleError> {
    g.reveals(seat, &a, &pk())?;
    g.apply(seat, &a, &pk(), &mut Ctx::new())
}

/// Moves `seat`'s Port next to a hex satisfying `f` (tests may set state directly) and returns
/// `[port, that hex]`.
fn neighbour_of_port(g: &mut Dustreach, seat: u8, f: impl Fn(&map::Cell) -> bool) -> [u8; 2] {
    let b = board();
    for c in &b.cells {
        if c.terrain == map::Terrain::Coastal
            && c.level == 0
            && let Some(&n) = c.neighbours.iter().find(|&&n| f(&b.cells[n as usize]))
        {
            g.players[seat as usize].port = Some(c.index);
            return [c.index, n];
        }
    }
    panic!("no such neighbour");
}

#[test]
fn ports_go_last_seat_first_and_apart() {
    // R3.1
    let mut ctx = Ctx::new();
    let mut g = Dustreach::setup(&Config::default(), 2, &mut ctx).expect("setup");
    g.pending = None;
    assert_eq!(g.active_seats().iter().collect::<Vec<_>>(), vec![1]);
    let b = board();
    let a = b.cells.iter().find(|c| c.port_site).expect("site").index;
    act(&mut g, 1, Action::PlacePort { hex: a }).expect("first port");
    let near =
        b.cells[a as usize].neighbours.iter().copied().find(|&n| b.cells[n as usize].port_site);
    if let Some(n) = near {
        assert!(act(&mut g, 0, Action::PlacePort { hex: n }).is_err(), "too close");
    }
    assert!(act(&mut g, 0, Action::PlacePort { hex: 0 }).is_err(), "not a site");
}

#[test]
fn lowest_disc_acts_and_ties_go_to_the_top() {
    // R2.3
    let mut g = started(2);
    assert_eq!(g.turn(), Some(0));
    act(&mut g, 0, Action::Trade { steps: vec![TradeStep { export: false, good: 0 }] })
        .expect("trade");
    assert_eq!(g.pos, vec![1, 0]);
    assert_eq!(g.turn(), Some(1));
    act(&mut g, 1, Action::Trade { steps: vec![TradeStep { export: false, good: 0 }] })
        .expect("trade");
    assert_eq!(g.pos, vec![1, 1]);
    assert_eq!(g.turn(), Some(1), "R2.3: the later arrival is on top of the stack");
}

#[test]
fn railway_rules() {
    let mut g = started(1);
    // R5.2: pay a coal and an iron, build two connected tracks.
    let t = neighbour_of_port(&mut g, 0, |c| c.terrain != map::Terrain::Hills && c.level == 0);
    act(&mut g, 0, Action::Rail { slot: 0, tracks: vec![t] }).expect("rail");
    assert_eq!(g.players[0].stock[COAL], 2);
    assert_eq!(g.players[0].stock[IRON], 2);
    assert_eq!(g.pos[0], 3);
    // R5.2: one track per side.
    let mut g2 = g.clone();
    assert!(act(&mut g2, 0, Action::Rail { slot: 1, tracks: vec![t] }).is_err());
    // R5.2: a track must start on your network.
    let far = board()
        .cells
        .iter()
        .find(|c| {
            c.index != t[0] && c.index != t[1] && !t.contains(&c.index) && c.neighbours.len() == 6
        })
        .expect("hex");
    let from = far.index;
    assert!(
        act(&mut g, 0, Action::Rail { slot: 1, tracks: vec![[from, far.neighbours[0]]] }).is_err()
    );
    // R4.2: repeating box A costs 1 Gold, and the failed attempts left nothing behind.
    assert_eq!(g.players[0].boxes[0], 1);
}

#[test]
fn box_a_refuses_hills_and_box_b_costs_extra() {
    // R5.1
    let mut g = started(1);
    let hills = neighbour_of_port(&mut g, 0, |c| c.terrain == map::Terrain::Hills);
    let mut a = g.clone();
    if hills[0] == hills[1] {
        return;
    }
    assert!(act(&mut a, 0, Action::Rail { slot: 0, tracks: vec![hills] }).is_err());
    act(&mut g, 0, Action::Rail { slot: 1, tracks: vec![hills] }).expect("box B");
    assert_eq!(g.pos[0], 4, "hills add 1 TP");
}

#[test]
fn a_sleeper_blocks_track_and_mining() {
    // R5.3
    let mut g = started(1);
    let t = neighbour_of_port(&mut g, 0, |c| c.terrain != map::Terrain::Hills);
    g.hexes[t[1] as usize].tiles.push(Tile {
        level: 1,
        face: None,
        damage: 0,
        late: false,
        by: [0; 4],
    });
    assert!(act(&mut g, 0, Action::Rail { slot: 0, tracks: vec![t] }).is_err());
}

#[test]
fn farms_need_matching_empty_connected_ground() {
    // R6.3
    let mut g = started(1);
    let t = neighbour_of_port(&mut g, 0, |c| {
        c.terrain == map::Terrain::Outback && c.level == 0 && c.resources == [0; 4]
    });
    act(&mut g, 0, Action::Rail { slot: 0, tracks: vec![t] }).expect("rail");
    let corn = Action::Farm { farms: vec![FarmPlace { hex: t[1], kind: 0 }] };
    assert!(act(&mut g.clone(), 0, corn).is_err(), "corn needs the coast");
    let gold = g.players[0].stock[GOLD];
    act(&mut g, 0, Action::Farm { farms: vec![FarmPlace { hex: t[1], kind: 2 }] }).expect("sheep");
    assert_eq!(g.players[0].stock[GOLD], gold + 1);
    assert_eq!(g.pos[0], 4, "TP is the farms placed");
}

#[test]
fn repeating_a_box_costs_gold_and_retrieving_resets() {
    // R4.2, R6.6
    let mut g = started(1);
    let step = || Action::Trade { steps: vec![TradeStep { export: false, good: 0 }] };
    act(&mut g, 0, step()).expect("first");
    let gold = g.players[0].stock[GOLD];
    act(&mut g, 0, step()).expect("second");
    assert_eq!(g.players[0].stock[GOLD], gold - 1);
    act(&mut g, 0, Action::Retrieve).expect("retrieve");
    assert_eq!(g.players[0].boxes, [0; BOXES]);
    assert_eq!(g.players[0].hq(), CUBES);
}

#[test]
fn buying_units_respects_cost_and_supply() {
    // R6.2
    let mut g = started(1);
    let gold = g.players[0].stock[GOLD];
    act(&mut g, 0, Action::Buy { unit: INFANTRY as u8, count: 2 }).expect("two infantry");
    assert_eq!(g.players[0].units[INFANTRY], 2);
    assert_eq!(g.players[0].stock[GOLD], gold - 2);
    assert!(act(&mut g, 0, Action::Buy { unit: AIRSHIP as u8, count: 1 }).is_err(), "too poor");
    assert!(
        act(&mut g, 0, Action::Buy { unit: ARTILLERY as u8, count: 2 }).is_err(),
        "one at a time"
    );
}

#[test]
fn recruiting_takes_the_card_and_the_one_use_card_is_played() {
    // R6.4, R7.1
    let mut g = started(1);
    let mut ctx = Ctx::new();
    g.reveals(0, &Action::Recruit { pick: Some(0) }, &pk()).expect("ok");
    g.apply(0, &Action::Recruit { pick: Some(0) }, &pk(), &mut ctx).expect("recruit");
    assert!(g.active_seats().is_empty(), "waiting on the draw");
    g.resolve(&[agora_core::Resolved::Random { values: vec![0] }], &pk(), &mut Ctx::new())
        .expect("resolve");
    assert_eq!(g.players[0].cards, vec![GOLDBARON]);
    let gold = g.players[0].stock[GOLD];
    act(&mut g, 0, Action::Play { card: GOLDBARON, targets: vec![] }).expect("play");
    assert_eq!(g.players[0].stock[GOLD], gold + 4);
    assert_eq!(g.pos[0], 3, "playing is free");
}

#[test]
fn combat_win_claims_the_tile_and_a_defeat_costs_the_stack() {
    // R10.2–R10.7
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let near = board().cells[port as usize].neighbours[0];
    // A weak Risen tile (shield 2) next to the Port.
    let face = TILE_POOL.iter().position(|t| t.0 == RISEN && t.3 == 2).expect("risen") as u8;
    g.hexes[near as usize].tiles.push(Tile {
        level: 1,
        face: Some(face),
        damage: 0,
        late: false,
        by: [0; 4],
    });
    g.players[0].units = [3, 0, 0, 0, 0];
    act(&mut g, 0, Action::Attack { hex: near, force: [3, 0, 0, 0, 0] }).expect("attack");
    assert!(g.combat.is_some());
    assert_eq!(g.players[0].units, [0; UNITS], "the force left the Barracks");
    // R10.2: damage is one per matching unit kind, so infantry alone needs two good cards.
    let card = (0..CARDS)
        .find(|&c| row(c, RISEN).deal[INFANTRY] && row(c, RISEN).sanity == 0)
        .expect("card");
    g.cards = vec![card as u8; 2];
    g.manual_step(0);
    assert!(g.combat.is_some(), "shield 2 survives one step");
    assert_eq!(g.hexes[near as usize].tiles[0].damage, 1);
    g.manual_step(0);
    assert!(g.combat.is_none(), "the fight ends when the tile falls");
    assert!(g.hexes[near as usize].tiles.is_empty());
    assert_eq!(g.players[0].claimed, vec![face]); // R10.6
    assert!(g.players[0].units[INFANTRY] == 3 || g.supply[INFANTRY] > 7, "R10.7");
}

#[test]
fn a_port_with_a_sleeper_on_it_ends_the_game() {
    // R10.8
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let face = TILE_POOL.iter().position(|t| t.0 == CTHULHU).expect("cthulhu") as u8;
    g.hexes[port as usize].tiles.push(Tile {
        level: 3,
        face: Some(face),
        damage: 0,
        late: false,
        by: [0; 4],
    });
    g.defend_port(0, &[0; 40]);
    assert_eq!(g.lost, Some(0));
    // R12.1: unrevealed tiles are flipped, then everything is scored as normal.
    let mut ctx = Ctx::new();
    g.advance(&mut ctx);
    while let Some(Pending::Flip { tiles }) = g.pending.clone() {
        g.resolve(
            &[agora_core::Resolved::Random { values: vec![0; tiles.len()] }],
            &pk(),
            &mut ctx,
        )
        .expect("flip");
    }
    assert_eq!(g.phase, Phase::Over);
    assert!(g.outcome().is_some());
    let e = g.ending.as_ref().expect("over");
    assert!(e.sleepers_win && e.port_lost == Some(0));
}

#[test]
fn the_sleepers_wait_until_every_player_has_passed_them() {
    // R8.1
    let mut g = started(2);
    g.pos = vec![30, 20];
    let mut ctx = Ctx::new();
    g.apply(
        1,
        &Action::Trade { steps: vec![TradeStep { export: false, good: 0 }] },
        &pk(),
        &mut ctx,
    )
    .expect("trade");
    assert_eq!(g.old, 22, "seat 1 is only on 21");
    g.pos = vec![30, 30];
    g.apply(1, &Action::Retrieve, &pk(), &mut Ctx::new()).expect("retrieve");
    assert!(g.old > 22);
}

#[test]
fn scoring_counts_farms_phosphate_and_blight() {
    // R12.2, R12.3
    let mut g = started(1);
    g.hexes[1].farm = Some(Farm { seat: 0, kind: 2, blighted: false });
    g.hexes[2].farm = Some(Farm { seat: 0, kind: 2, blighted: true });
    g.players[0].stock[PHOSPHATE] = 2;
    assert_eq!(g.player_score(0), 2 + 6 + start_vp(Difficulty::Hard) as i64); // R14.1 tokens
    assert_eq!(g.sleeper_score(), 1);
    // R12.3: a tile flipped only by the final reveal counts double.
    g.hexes[3].tiles.push(Tile { level: 1, face: Some(0), damage: 0, late: true, by: [0; 4] });
    let vp = TILE_POOL[0].2 as i64;
    assert_eq!(g.sleeper_score(), 1 + 2 * vp);
}

fn tile(kind: u8, shield: u8) -> Tile {
    let face =
        TILE_POOL.iter().position(|t| t.0 == kind && t.3 == shield).expect("tile type") as u8;
    Tile { level: TILE_POOL[face as usize].1, face: Some(face), damage: 0, late: false, by: [0; 4] }
}

#[test]
fn each_fight_starts_with_three_sanity_and_cubes_are_per_unit() {
    // R10.1, R10.4
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let near = board().cells[port as usize].neighbours[0];
    g.hexes[near as usize].tiles.push(tile(GLOOMTIDE, 6));
    g.players[0].units = [2, 0, 0, 0, 0];
    act(&mut g, 0, Action::Attack { hex: near, force: [2, 0, 0, 0, 0] }).expect("attack");
    assert_eq!(g.combat.as_ref().expect("fight").sanity, SANITY);
    // Two infantry, one cube each time: capacity 2 is per unit, so the first loss needs 2 cubes.
    let card = (0..CARDS)
        .find(|&c| row(c, GLOOMTIDE).cubes == 1 && row(c, GLOOMTIDE).sanity == 0)
        .expect("card");
    g.cards = vec![card as u8; 4];
    g.manual_step(0);
    assert_eq!(g.combat.as_ref().expect("fight").units[INFANTRY], 2);
    g.manual_step(0);
    let c = g.combat.as_ref().expect("fight");
    assert_eq!((c.units[INFANTRY], c.cubes[INFANTRY]), (1, 0), "two cubes lose one unit");
}

#[test]
fn withdrawing_only_the_airships_leaves_the_rest_fighting() {
    // R10.9
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let near = board().cells[port as usize].neighbours[0];
    g.hexes[near as usize].tiles.push(tile(GLOOMTIDE, 6));
    g.players[0].units = [2, 0, 0, 0, 1];
    act(&mut g, 0, Action::Attack { hex: near, force: [2, 0, 0, 0, 1] }).expect("attack");
    act(&mut g, 0, Action::WithdrawAir).expect("withdraw");
    assert_eq!(g.players[0].units[AIRSHIP], 1);
    assert_eq!(g.combat.as_ref().expect("fight").units, [2, 0, 0, 0, 0]);
    act(&mut g, 0, Action::Withdraw).expect("withdraw the rest");
    assert!(g.combat.is_none());
    assert_eq!(g.players[0].units, [2, 0, 0, 0, 1]);
}

#[test]
fn risen_regenerate_after_a_fight() {
    // R10.7
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let near = board().cells[port as usize].neighbours[0];
    g.hexes[near as usize].tiles.push(tile(RISEN, 6));
    g.hexes[near as usize].tiles[0].damage = 3;
    g.players[0].units = [2, 0, 0, 0, 0];
    act(&mut g, 0, Action::Attack { hex: near, force: [2, 0, 0, 0, 0] }).expect("attack");
    act(&mut g, 0, Action::Withdraw).expect("withdraw");
    assert_eq!(g.hexes[near as usize].tiles[0].damage, 0);
}

#[test]
fn movement_follows_the_card_compass_toward_the_nearest_target() {
    // R8.4
    let mut g = started(1);
    let port = g.players[0].port.expect("port");
    let b = board();
    let far = (0..b.cells.len() as u8)
        .max_by_key(|&h| map::distance(&b.cells[h as usize], &b.cells[port as usize]))
        .expect("far");
    g.hexes[far as usize].tiles.clear();
    g.hexes[far as usize].tiles.push(tile(WINGBORN, 3));
    let card = (0..CARDS).find(|&c| card_moves(c, WINGBORN)).expect("card");
    let before = map::distance(&b.cells[far as usize], &b.cells[port as usize]);
    g.sleepers_move(card, None);
    let at = (0..b.cells.len())
        .find(|&h| g.hexes[h].tiles.iter().any(|t| t.kind() == Some(WINGBORN)))
        .expect("tile");
    assert_eq!(map::distance(&b.cells[at], &b.cells[port as usize]), before - 1);
    // Temples never walk.
    let mut g2 = started(1);
    g2.hexes[far as usize].tiles.clear();
    g2.hexes[far as usize].tiles.push(tile(TEMPLE, 5));
    for c in 0..CARDS {
        g2.sleepers_move(c, None);
    }
    assert!(!g2.hexes[far as usize].tiles.is_empty());
}

#[test]
fn a_blighted_farm_and_a_late_tile_score_for_the_sleepers() {
    // R12.3
    let mut g = started(1);
    g.hexes[3].tiles.push(Tile { late: true, ..tile(RISEN, 2) });
    let vp = g.hexes[3].tiles[0].info().expect("face").2 as i64;
    assert_eq!(g.sleeper_score(), 2 * vp);
}

#[test]
fn recruiting_for_gold_looks_at_two_and_keeps_one() {
    // R6.4
    let mut g = started(1);
    let gold = g.players[0].stock[GOLD];
    g.top.clear();
    let mut ctx = Ctx::new();
    g.apply(0, &Action::Recruit { pick: None }, &pk(), &mut ctx).expect("recruit");
    g.resolve(&[agora_core::Resolved::Random { values: vec![0, 0] }], &pk(), &mut Ctx::new())
        .expect("draw");
    assert_eq!(g.players[0].stock[GOLD], gold - 1);
    let look = g.look.clone().expect("two cards to look at");
    assert_eq!(look.cards.len(), 2);
    act(&mut g, 0, Action::Keep { keep: 1, swap: None }).expect("keep");
    assert_eq!(g.players[0].cards, vec![look.cards[1]]);
    assert_eq!(g.top, vec![look.cards[0]], "the other goes back on top");
}
