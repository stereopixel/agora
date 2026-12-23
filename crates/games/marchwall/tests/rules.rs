//! Scenarios for each rule in `RULES.md`. Rule numbers are cited in the test names.

mod common;

use agora_core::Game;
use common::{Table, canon, id, sig, turn_for};
use game_marchwall::board::{Board, Feature, FeatureKind, Grid, Placed, features, fields, fits};
use game_marchwall::rules::{field_points, points, winners};
use game_marchwall::{Config, Event, Follower, Kind, LAYOUTS, Phase, Piece, TILE_COUNT, Zone};
use std::collections::BTreeMap;

fn start_board() -> Board {
    Board { tiles: vec![Placed { x: 0, y: 0, tile: 0, rot: 0 }] }
}

fn feature(kind: FeatureKind, members: &[(usize, Piece)], gaps: u32) -> Feature {
    Feature { kind, members: members.to_vec(), gaps }
}

/// The follower spots offered for the drawn tile at `at` that match `want`.
fn offered(table: &Table, at: (i32, i32, u8), want: impl Fn(&Piece) -> bool) -> Vec<Piece> {
    table.open(at).into_iter().filter(|p| want(p)).collect()
}

/// R2.4: the 72 tiles, grouped by sides under rotation, with the counts of the reference list.
#[test]
fn r2_4_tile_list() {
    assert_eq!(LAYOUTS.len(), 24, "24 layouts");
    let copies: u32 = LAYOUTS.iter().map(|t| u32::from(t.copies)).sum();
    assert_eq!(copies as usize, TILE_COUNT, "72 tiles in the box");

    let expected: &[(&str, u32)] = &[
        ("cccc", 1),
        ("cccf", 4),
        ("cccr", 3),
        ("ccff", 7),
        ("ccrr", 5),
        ("cfcf", 6),
        ("cfff", 5),
        ("cfrr", 3),
        ("crfr", 4),
        ("crrf", 3),
        ("crrr", 3),
        ("ffff", 4),
        ("fffr", 2),
        ("ffrr", 9),
        ("frfr", 8),
        ("frrr", 4),
        ("rrrr", 1),
    ];
    let mut groups: BTreeMap<String, u32> = BTreeMap::new();
    for t in &LAYOUTS {
        *groups.entry(canon(&sig(t))).or_default() += u32::from(t.copies);
    }
    for (s, n) in expected {
        assert_eq!(groups.get(&canon(s)).copied().unwrap_or(0), *n, "tiles shaped {s}");
    }
    assert_eq!(groups.len(), expected.len(), "no other shapes");

    let with = |f: fn(&game_marchwall::Tile) -> bool| -> u32 {
        LAYOUTS.iter().filter(|t| f(t)).map(|t| u32::from(t.copies)).sum()
    };
    assert_eq!(with(|t| t.priory), 6, "six priories");
    assert_eq!(with(|t| t.banner), 10, "ten banners (O1)");
    for t in LAYOUTS.iter().filter(|t| t.banner) {
        assert_eq!(t.towns.len(), 1, "{}: a banner sits in the tile's only town", t.id);
    }
    let mut names = std::collections::BTreeSet::new();
    assert!(LAYOUTS.iter().all(|t| names.insert(t.id)), "layout names are unique");
}

/// R2.1: segments are disjoint and cover exactly the sides of their kind; fields cover every third
/// of every meadow side and both thirds beside a road, once.
#[test]
fn r2_1_segments_and_fields_cover_their_edges() {
    for t in &LAYOUTS {
        let (mut town, mut road, mut slots) = (0u8, 0u8, 0u16);
        for m in t.towns {
            assert_eq!(town & m, 0, "{}: town segments overlap", t.id);
            town |= m;
        }
        for m in t.roads {
            assert_eq!(road & m, 0, "{}: road segments overlap", t.id);
            road |= m;
        }
        for f in t.fields {
            assert_eq!(slots & f.slots, 0, "{}: fields overlap", t.id);
            slots |= f.slots;
            assert!(u32::from(f.towns) < 1 << t.towns.len(), "{}: unknown town", t.id);
        }
        for (d, k) in t.sides.iter().enumerate() {
            let bit = 1u8 << d;
            let thirds = (slots >> (d * 3)) & 0b111;
            let (in_town, in_road, want) = match k {
                Kind::Town => (true, false, 0b000),
                Kind::Road => (false, true, 0b101),
                Kind::Meadow => (false, false, 0b111),
            };
            assert_eq!(town & bit != 0, in_town, "{}: side {d} town", t.id);
            assert_eq!(road & bit != 0, in_road, "{}: side {d} road", t.id);
            assert_eq!(thirds, want, "{}: side {d} fields", t.id);
        }
    }
}

/// R13.4: a field is listed as touching a town exactly when they sit side by side around the edge.
#[test]
fn r13_4_fields_touch_the_towns_beside_them() {
    for t in &LAYOUTS {
        for f in t.fields {
            for (j, town) in t.towns.iter().enumerate() {
                let c = game_marchwall::board::town_contacts(*town);
                let beside = (0..12).any(|s| {
                    f.slots >> s & 1 == 1
                        && (c >> ((s + 1) % 12) & 1 == 1 || c >> ((s + 11) % 12) & 1 == 1)
                });
                assert_eq!(
                    f.towns >> j & 1 == 1,
                    beside,
                    "{}: field {:#x}, town {j}",
                    t.id,
                    f.slots
                );
            }
        }
    }
}

/// R2.1: the roads out of a village are separate roads (the rulesheet's own example), and so are
/// two towns that meet only at a corner of the tile.
#[test]
fn r2_1_a_village_ends_each_road_and_corner_towns_may_be_two() {
    let layout = |name: &str| &LAYOUTS[id(name) as usize];
    assert_eq!(layout("village-three").roads, &[0x2, 0x4, 0x8]);
    assert_eq!(layout("village-four").roads, &[0x1, 0x2, 0x4, 0x8]);
    assert_eq!(layout("two-towns-corner").towns, &[0x4, 0x8]);
    assert_eq!(layout("town-corner").towns.len(), 1);
    assert_eq!(layout("two-towns-opposite").towns.len(), 2);
    assert_eq!(layout("town-through").towns.len(), 1);
}

/// R5.1, R5.2: on a village tile each road segment is offered; the arm that joins an occupied road
/// is not.
#[test]
fn r5_2_each_arm_of_a_village_is_its_own_road() {
    let village = id("village-three");
    let t = Table::stacked(2, &[village]);
    assert_eq!(
        offered(&t, (1, 0, 0), |p| matches!(p, Piece::Road(_))).len(),
        3,
        "three travellers' spots"
    );

    let straight = id("road-straight");
    let mut t = Table::stacked_with(
        &Config { farmers: false, ..Default::default() },
        2,
        &[straight, village],
    );
    t.play(0, (1, 0, 0), Some(Piece::Road(0))).expect("road east, with a traveller");
    let open = offered(&t, (2, 0, 0), |p| matches!(p, Piece::Road(_)));
    assert_eq!(open, vec![Piece::Road(0), Piece::Road(1)], "only the west arm is taken");
}

/// R5.1: two separate towns on one tile are offered separately.
#[test]
fn r5_1_two_towns_on_a_tile_are_two_choices() {
    let t = Table::stacked(2, &[id("two-towns-corner")]);
    // Its meadow faces north as drawn, its towns south and west.
    assert_eq!(offered(&t, (0, 1, 0), |p| matches!(p, Piece::Town(_))).len(), 2);
}

/// R13.3: a road that ends in a town splits the fields beside it, and a village splits the field
/// between every pair of its roads.
#[test]
fn r13_3_roads_into_towns_and_villages_split_fields() {
    let count = |name: &str| LAYOUTS[id(name) as usize].fields.len();
    assert_eq!(count("town-three-road"), 2);
    assert_eq!(count("village-three"), 3);
    assert_eq!(count("village-four"), 4);
    assert_eq!(count("road-straight"), 2);
    assert_eq!(count("priory-road"), 1, "a road ending at a priory splits nothing");
    assert_eq!(count("priory"), 1);
}

/// R4.2: a tile with no legal place goes back to the box and the same seat draws again.
#[test]
fn r4_2_an_unplaceable_tile_is_discarded() {
    // The cap closes the start's only town edge; the four-sided town then fits nowhere.
    let mut t = Table::stacked(2, &[id("town-cap"), id("town-four-banner"), id("road-straight")]);
    t.play(0, (0, -1, 0), None).expect("the cap's town faces south");
    assert_eq!(t.drawn(), id("road-straight"));
    assert_eq!(t.game().turn(), 1, "the same seat's turn");
    assert_eq!(t.game().zones().len(Zone::Discard), 1);
    assert!(
        t.game().events().iter().any(|e| matches!(e, Event::Discarded { seat: 1, .. })),
        "the table hears about it"
    );
}

/// R4.1: a space far off the board is refused, however far.
#[test]
fn r4_1_a_far_away_space_is_refused() {
    let mut t = Table::stacked(2, &[id("priory")]);
    for (x, y) in [(i32::MAX, 0), (0, i32::MIN), (500, 500)] {
        let err = t.play(0, (x, y, 0), None).expect_err("nowhere near the board");
        assert_eq!(err.code, "illegal_placement");
    }
}

/// R5.4, R6.6: a follower sent to a feature the placement closes scores at once and comes home,
/// and the view records both.
#[test]
fn r5_4_a_follower_on_a_closing_town_scores_at_once() {
    let mut t = Table::stacked(2, &[id("town-cap")]);
    t.play(0, (0, -1, 0), Some(Piece::Town(0))).expect("a knight on the closing town");
    let g = t.game();
    assert_eq!(g.scores(), &[4, 0], "two tiles of town, two points each");
    assert_eq!(g.supply()[0], 7);
    let events = g.events();
    assert!(events.iter().any(|e| matches!(e, Event::Deployed { seat: 0, .. })));
    assert!(events.iter().any(|e| matches!(
        e,
        Event::Scored { feature: FeatureKind::Town, points: 4, seats, last: false, .. }
            if seats == &[0]
    )));
}

/// R4.1: the drawn tile must match every side it touches, not just one.
#[test]
fn r4_1_every_touching_side_must_match() {
    let board = start_board();
    let grid = Grid::new(&board);
    // Start tile: town N, road E, meadow S, road W. A tile with a meadow north, road west:
    // "frfr" turned so its roads sit east and west and its north is meadow, placed east of the start.
    let road_west = id("road-straight");
    assert!(
        fits(&board, &grid, road_west, 1, 0, 0),
        "road west, meadow north: fits east of the start"
    );
    assert!(!fits(&board, &grid, road_west, 1, 0, 1), "turned, its road faces north");

    // A tile with a town north (the start tile itself) placed east of the start, with a meadow
    // tile north of that cell: the west side matches, the north side does not.
    let mut two = start_board();
    two.tiles.push(Placed { x: 1, y: -1, tile: id("priory"), rot: 0 });
    let grid = Grid::new(&two);
    assert!(!fits(&two, &grid, 0, 1, 0, 0), "the west side matches but the north side doesn't");
}

/// R4.3: a tile may be turned before it is placed.
#[test]
fn r4_3_rotation_changes_the_fit() {
    let board = start_board();
    let grid = Grid::new(&board);
    // Start's north is a town. A tile with one town side fits north of the start only when its
    // town faces south (rot 2 turns the north-facing town to the south).
    let city = id("town-cap");
    assert!(
        fits(&board, &grid, city, 0, -1, turn_for(city, Kind::Town, 2)),
        "town facing south fits"
    );
    assert!(
        !fits(&board, &grid, city, 0, -1, turn_for(city, Kind::Town, 0)),
        "town facing north doesn't"
    );
}

/// R4.1 and R3.2: a placement that doesn't match is refused, and the tile stays drawn.
#[test]
fn r4_1_refuses_a_mismatch_and_takes_a_legal_one() {
    let mut t = Table::stacked(2, &[id("priory")]);
    assert_eq!(t.game().phase(), Phase::Placing);
    let err = t.play(0, (0, -1, 0), None).expect_err("north of the start is a town");
    assert_eq!(err.code, "illegal_placement");
    assert_eq!(t.drawn(), id("priory"), "still the same tile");
    t.play(0, (0, 1, 0), None).expect("meadow south of a meadow side is legal");
    assert_eq!(t.game().turn(), 1, "the turn passed in one move");
}

/// R5.1, R5.3, R6.2, R6.6: a road closed at both ends scores its tiles, and the follower returns.
#[test]
fn r6_2_a_closed_road_scores_per_tile_and_returns_the_follower() {
    let a = id("priory-road");
    let b = id("priory-road");
    let mut t = Table::stacked(2, &[a, b]);
    // Seat 0 places a monastery road east of the start, facing west, and deploys a traveller.
    let east = (1, 0, turn_for(a, Kind::Road, 3));
    assert!(t.open(east).contains(&Piece::Road(0)), "the open road is offered");
    t.play(0, east, Some(Piece::Road(0))).expect("traveller on the open road");
    assert_eq!(t.game().supply()[0], 6);
    assert_eq!(t.game().followers().len(), 1);
    assert_eq!(t.game().turn(), 1, "R3.1: the turn passes");

    // Seat 1 closes the road on the start's west side, with a road east, and does not deploy.
    let west = (-1, 0, turn_for(b, Kind::Road, 1));
    let options = t.open(west);
    assert!(
        options.iter().all(|p| !matches!(p, Piece::Road(_))),
        "R5.2: the closed road is occupied, so it can't take a follower: {options:?}"
    );
    let err = t.play(1, west, Some(Piece::Road(0))).expect_err("an occupied road");
    assert_eq!(err.code, "not_free");
    t.play(1, west, None).expect("no follower");

    let g = t.game();
    assert_eq!(g.scores(), &[3, 0], "R6.2: start, and two monastery tiles, one point each");
    assert_eq!(g.supply()[0], 7, "R6.6: the traveller returns");
    assert!(g.followers().is_empty(), "R6.6: the scored feature is clear");
    assert_eq!(g.turn(), 0);
}

/// R5.2: an occupied feature takes no more followers, even when the next tile extends it.
#[test]
fn r5_2_an_occupied_road_takes_no_second_follower() {
    let a = id("priory-road");
    let c = id("road-straight");
    // Farmers off: the new tile's fields would otherwise take a herder, which is not this rule.
    let mut t = Table::stacked_with(&Config { farmers: false, ..Default::default() }, 2, &[a, c]);
    t.play(0, (1, 0, turn_for(a, Kind::Road, 3)), Some(Piece::Road(0))).expect("road, traveller");
    t.play(1, (-1, 0, turn_for(c, Kind::Road, 1)), None).expect("straight road extends west");
    // The new tile's only road is the same, occupied road, so seat 1 has nothing to deploy.
    assert_eq!(t.game().turn(), 0, "no deployment offered, the turn passed");
    assert_eq!(t.game().followers().len(), 1, "R5.2: still one follower on the road");
    assert_eq!(t.game().scores(), &[0, 0], "the road is still open");
}

/// R5.1: a follower is refused on a feature the placed tile doesn't have.
#[test]
fn r5_1_deploy_only_on_the_tile_just_placed() {
    let a = id("priory-road");
    let mut t = Table::stacked(2, &[a, a]);
    let at = (1, 0, turn_for(a, Kind::Road, 3));
    t.play(0, at, Some(Piece::Priory)).expect("this tile has a priory");
    let b = (-1, 0, turn_for(a, Kind::Road, 1));
    t.play(1, b, Some(Piece::Priory)).expect("and so has this");
    let c = id("road-straight");
    let mut t = Table::stacked(2, &[c]);
    let err = t
        .play(0, (1, 0, turn_for(c, Kind::Road, 3)), Some(Piece::Priory))
        .expect_err("a straight road has no priory");
    assert_eq!(err.code, "not_free");
}

/// R6.3: a complete town scores 2 per tile and 2 per banner; an open one 1 and 1.
#[test]
fn r6_3_town_points() {
    let banner = id("town-through-banner");
    let board = Board {
        tiles: vec![
            Placed { x: 0, y: 0, tile: banner, rot: 0 },
            Placed { x: 0, y: 0, tile: 0, rot: 0 },
            Placed { x: 0, y: 0, tile: 0, rot: 0 },
        ],
    };
    let town = |gaps| {
        feature(
            FeatureKind::Town,
            &[(0, Piece::Town(0)), (1, Piece::Town(0)), (2, Piece::Town(0))],
            gaps,
        )
    };
    assert_eq!(points(&town(0), &board), 8, "R6.3 example: three tiles with a banner");
    assert_eq!(points(&town(1), &board), 4, "R10.1: open town, 1 per tile and banner");
}

/// R6.2: a tile with two road segments in the same road counts once.
#[test]
fn r6_2_two_segments_on_one_tile_count_once() {
    let board = Board {
        tiles: vec![Placed { x: 0, y: 0, tile: 0, rot: 0 }, Placed { x: 0, y: 0, tile: 0, rot: 0 }],
    };
    let f = feature(
        FeatureKind::Road,
        &[(0, Piece::Road(0)), (0, Piece::Road(1)), (1, Piece::Road(0))],
        0,
    );
    assert_eq!(points(&f, &board), 2);
}

/// R6.4 and R10.1: a priory scores 1 plus each placed tile around it; 9 when complete.
#[test]
fn r6_4_priory_points() {
    let mut tiles = vec![Placed { x: 0, y: 0, tile: id("priory"), rot: 0 }];
    let f = feature(FeatureKind::Priory, &[(0, Piece::Priory)], 8);
    assert_eq!(points(&f, &Board { tiles: tiles.clone() }), 1, "alone: 1");
    for dy in -1..=1 {
        for dx in -1..=1 {
            if (dx, dy) != (0, 0) {
                tiles.push(Placed { x: dx, y: dy, tile: 0, rot: 0 });
            }
        }
    }
    let board = Board { tiles };
    assert_eq!(points(&f, &board), 9, "complete with eight around it");
    let done = Feature { gaps: 0, ..f.clone() };
    assert_eq!(points(&done, &board), 9);
}

/// R6.5: the most followers wins; ties all win; no followers, no one.
#[test]
fn r6_5_majority_and_ties() {
    let f = feature(FeatureKind::Road, &[(0, Piece::Road(0)), (1, Piece::Road(0))], 0);
    let fo = |seat, tile, piece| Follower { seat, tile, piece };
    assert_eq!(
        winners(&f, &[fo(0, 0, Piece::Road(0)), fo(1, 1, Piece::Road(0))], 3),
        vec![0, 1],
        "tie"
    );
    assert_eq!(winners(&f, &[fo(2, 1, Piece::Road(0))], 3), vec![2], "one follower");
    assert!(winners(&f, &[fo(1, 5, Piece::Town(0))], 3).is_empty(), "not on this feature");
}

/// R13.2: meadow sides that touch are one field, and it spans both tiles. Fields are not scored
/// during play.
#[test]
fn r13_2_touching_meadows_are_one_field() {
    let mut table = Table::stacked(2, &[id("priory")]);
    table.play(0, (0, 1, 0), None).expect("the field meets the start tile's south field");
    let g = table.game();
    let all = fields(g.board());
    let joined = all
        .iter()
        .filter(|f| {
            f.members.iter().any(|(t, _)| *t == 0) && f.members.iter().any(|(t, _)| *t == 1)
        })
        .count();
    assert_eq!(joined, 1, "the south field continues onto the new tile");
    assert_eq!(all.len(), 2, "plus the start tile's north field");
    assert!(g.scores().iter().all(|&s| s == 0), "fields score at the end only");
}

/// R13.1: after placing a tile with a field, the seat may put a herder on that field.
#[test]
fn r13_1_a_herder_may_take_a_field_of_the_placed_tile() {
    let table = Table::stacked(2, &[id("priory")]);
    let herders = offered(&table, (0, 1, 0), |p| matches!(p, Piece::Meadow(_)));
    assert_eq!(herders.len(), 1, "one field of the placed tile: {herders:?}");
}

/// R13.2 and R5.2: a herder stays on its field, so the field takes no second follower even when a
/// later tile joins it.
#[test]
fn r13_2_a_herder_holds_its_field_until_the_end() {
    let mut table = Table::stacked(2, &[id("priory"), id("priory")]);
    table.play(0, (0, 1, 0), Some(Piece::Meadow(0))).expect("a herder on the field");
    let herders = offered(&table, (0, 2, 0), |p| matches!(p, Piece::Meadow(_))).len();
    assert_eq!(herders, 0, "the joined field already holds a herder");
    let g = table.game();
    assert!(
        g.followers().iter().any(|f| f.seat == 0 && f.tile == 1 && f.piece == Piece::Meadow(0)),
        "the herder is still on its field"
    );
}

/// R13.5: a field scores 3 for each completed town next to it. An open town scores nothing.
#[test]
fn r13_5_a_field_scores_for_each_completed_adjacent_town() {
    let board = start_board();
    let all = features(&board);
    let towns: Vec<Feature> = all.iter().filter(|f| f.kind == FeatureKind::Town).cloned().collect();
    let closed: Vec<Feature> = towns.iter().map(|f| Feature { gaps: 0, ..f.clone() }).collect();
    let on_fields: Vec<u32> =
        fields(&board).iter().map(|f| field_points(f, &board, &closed)).collect();
    assert_eq!(on_fields.iter().sum::<u32>(), 3, "only the field by the town: {on_fields:?}");
    assert!(on_fields.contains(&3), "the north field lies against the town");
    let open: Vec<u32> = fields(&board).iter().map(|f| field_points(f, &board, &towns)).collect();
    assert_eq!(open.iter().sum::<u32>(), 0, "an open town does not count");
}

/// R13.6: with Farmers off, no herder is offered, and the rest of the game is unchanged.
#[test]
fn r13_6_farmers_off_offers_no_herders() {
    assert!(Config::default().farmers, "Farmers is on by default");
    let config = Config { farmers: false, ..Default::default() };
    let table = Table::stacked_with(&config, 2, &[id("priory")]);
    let herders = offered(&table, (0, 1, 0), |p| matches!(p, Piece::Meadow(_))).len();
    assert_eq!(herders, 0, "no herders with Farmers off");
}

/// R10.4: the history adds up to the scores, and is shown only once the game is over.
#[test]
fn r10_4_the_history_adds_up_to_the_scores() {
    let config = Config { farmers: true, pile_size: Some(2) };
    let mut table = Table::stacked_with(&config, 2, &[id("town-cap"), id("priory")]);
    table.play(0, (0, -1, 0), Some(Piece::Town(0))).expect("close town for 4");
    let view = |t: &Table| t.game().public_view(t.sim.public());
    assert!(view(&table).tally.is_none(), "not while playing");
    table.play(1, (0, 1, 0), Some(Piece::Priory)).expect("place priory as last tile");
    let tally = view(&table).tally.expect("the game is over");
    assert_eq!(tally.turns, vec![vec![4, 0], vec![4, 0], vec![4, 2]], "two tiles, then the count");
    assert_eq!(tally.from[0].town, 4);
    assert_eq!(tally.from[1].priory, 2);
    for (f, score) in tally.from.iter().zip(table.game().scores()) {
        assert_eq!(f.road + f.town + f.priory + f.field, *score);
    }
}

/// Optional `pile_size` caps the draw pile so short/tutorial games reach real R9.1/R10 end scoring.
#[test]
fn pile_size_caps_draw_pile_and_finishes() {
    let config = Config { farmers: true, pile_size: Some(2) };
    let cap = id("town-cap");
    let priory = id("priory");
    let mut table = Table::stacked_with(&config, 2, &[cap, priory]);
    assert_eq!(table.game().zones().len(Zone::Pile), 1, "1 drawn, 1 left in pile");
    table.play(0, (0, -1, 0), Some(Piece::Town(0))).expect("close town for 4");
    assert_eq!(table.game().scores()[0], 4);
    table.play(1, (0, 1, 0), Some(Piece::Priory)).expect("place priory as last tile");
    assert_eq!(table.game().phase(), Phase::Finished);
    assert_eq!(table.game().scores()[1], 2, "incomplete priory scores 1 + 1 neighbour at game end");
}
