//! Every rule in `RULES.md`, by number.

mod common;

use agora_core::{Audience, Game, Request};
use common::{Table, city, kind, route, ticket};
use game_mainline::rules::{self, Network, longest, points, score_tickets};
use game_mainline::{Action, Config, Event, Mainline, Phase, Zone};

/// Seats 0 and 1 with these hands, this row and this deck; whoever starts, seat `s` is up.
fn two(up: &str, other: &str, row: &str, deck: &str) -> (Table, u8) {
    let t = Table::ready(2, &format!("{up}{other}{row}{deck}"));
    if t.now() == 0 {
        return (t, 0);
    }
    let t = Table::ready(2, &format!("{other}{up}{row}{deck}"));
    assert_eq!(t.now(), 1);
    (t, 1)
}

#[test]
fn l1_l2_setup() {
    for seats in 2..=5u8 {
        let t = Table::new(seats, 3);
        let g = t.game();
        for s in 0..seats {
            assert_eq!(g.zones.len(Zone::Hand(s)), 4); // L2.1
            assert_eq!(g.zones.len(Zone::Offered(s)), 4); // L2.2
            assert_eq!((g.player(s).trains, g.player(s).stations.len()), (45, 0)); // L1.1
            let longs = g.zones.cards(Zone::Offered(s)).iter();
            let longs = longs.filter(|&&c| t.sim.table().face(c).0 < 16 + 6).count();
            assert_eq!(longs, 1);
        }
        assert!(!t.row().contains('-'));
        assert_eq!(g.active_seats().len(), usize::from(seats)); // L2.3: all at once
    }
    assert!(Table::new(5, 1).game().start < 5);
    for seats in [1, 6] {
        assert!(Mainline::setup(&Config {}, seats, &mut agora_core::Ctx::new()).is_err());
    }
}

#[test]
fn l2_3_first_tickets_stay_secret() {
    let mut t = Table::new(3, 7);
    let offered = t.game().zones.cards(Zone::Offered(1)).to_vec();
    let one = Action::KeepTickets { cards: offered[..1].to_vec() };
    assert_eq!(t.refused(1, one), "too_few_tickets");
    let twice = Action::KeepTickets { cards: vec![offered[0], offered[0]] };
    assert_eq!(t.refused(1, twice), "not_offered");
    t.act(1, Action::KeepTickets { cards: offered[..2].to_vec() }).expect("keep two");
    assert_eq!(t.game().zones.len(Zone::Held(1)), 2);
    assert!(offered[2..].iter().all(|&c| t.game().zones.contains(Zone::Box, c)));
    // Nobody else ever learns any of the four.
    assert!(offered.iter().all(|&c| t.sim.public().get(c).is_none() && t.sk(0).get(c).is_none()));
    // The four are mixed before their owner sees them, so a place says nothing about its ticket.
    let mut ctx = agora_core::Ctx::new();
    let mut g = Mainline::setup(&Config {}, 2, &mut ctx).expect("setup");
    ctx.take();
    g.resolve(&[], t.sim.public(), &mut ctx).expect("deal");
    let reqs = ctx.take();
    for s in 0..2 {
        let four = g.zones.cards(Zone::Offered(s)).to_vec();
        assert!(reqs.contains(&Request::Shuffle { cards: four.clone() }));
        assert!(!reqs.iter().any(|r| matches!(r, Request::Reveal { to: Audience::Seat(_), .. })));
    }
}

#[test]
fn l4_1_two_cards_from_row_or_deck() {
    let (mut t, s) = two("pppp", "bbbb", "rgywk", "orr");
    t.act(s, Action::TakeRow { slot: 1 }).expect("take green");
    assert_eq!(t.row(), "roywk", "replaced at once, in its place");
    assert_eq!(t.now(), s);
    // Only a second card now.
    let r = route("Dieppe", "Paris", None);
    assert_eq!(t.claim(s, r, "p").expect_err("one thing a turn").code, "take_second");
    assert_eq!(t.refused(s, Action::DrawTickets), "take_second");
    t.act(s, Action::TakeDeck).expect("blind");
    assert_eq!(t.hand(s), "gppppr");
    assert_ne!(t.now(), s);
    assert_eq!(t.refused(s, Action::TakeDeck), "not_active");
}

#[test]
fn l4_2_a_face_up_locomotive_is_the_whole_turn() {
    let (mut t, s) = two("pppp", "bbbb", "r*ywk", "o");
    t.act(s, Action::TakeRow { slot: 1 }).expect("take it");
    assert_ne!(t.now(), s);
    let o = t.now();
    assert_eq!(t.row(), "roywk");
    t.act(o, Action::TakeDeck).expect("first");
    let (mut t, s) = two("pppp", "bbbb", "r*ywk", "*");
    t.act(s, Action::TakeRow { slot: 0 }).expect("red");
    assert_eq!(t.row(), "**ywk");
    // Neither one that was there nor one that has just turned up.
    assert_eq!(t.refused(s, Action::TakeRow { slot: 0 }), "second_locomotive");
    assert_eq!(t.refused(s, Action::TakeRow { slot: 1 }), "second_locomotive");
    t.act(s, Action::TakeRow { slot: 2 }).expect("yellow");
}

#[test]
fn l4_3_a_blind_locomotive_counts_as_one() {
    let (mut t, s) = two("pppp", "bbbb", "rgywk", "*o");
    t.act(s, Action::TakeDeck).expect("blind");
    assert_eq!(t.now(), s);
    t.act(s, Action::TakeDeck).expect("second");
    assert_eq!(t.hand(s), "*oppp".to_owned() + "p");
    // Only its owner knows what a blind card was.
    let got = *t.game().zones.cards(Zone::Hand(s)).last().expect("card");
    assert!(t.sim.public().get(got).is_none() && t.sk(1 - s).get(got).is_none());
}

#[test]
fn l4_4_three_locomotives_clear_the_row() {
    let (mut t, s) = two("pppp", "bbbb", "r**wk", "*ogybk");
    t.act(s, Action::TakeRow { slot: 0 }).expect("red");
    assert_eq!(t.row(), "ogybk");
    assert_eq!(t.game().zones.len(Zone::Discard), 5);
    assert!(
        t.game()
            .events
            .iter()
            .any(|e| matches!(e, Event::RowCleared { cards } if cards.len() == 5))
    );
    assert_eq!(t.now(), s, "the second card comes from the new row");
    // At the deal too, and again if the new row is as bad.
    let t = Table::ready(2, "ppppbbbb***rk**g*rogybk");
    assert_eq!(t.row(), "ogybk");
}

#[test]
fn l5_1_payments() {
    let pay = |r: u8, cards: &str| {
        let cards: Vec<_> = cards.chars().map(kind).collect();
        rules::check_payment(&game_mainline::map::ROUTES[usize::from(r)], &cards)
            .map_err(|e| e.code)
    };
    let blue = route("Wilno", "Petrograd", None);
    for ok in ["bbbb", "bb**", "****"] {
        assert!(pay(blue, ok).is_ok(), "{ok}");
    }
    assert_eq!(pay(blue, "rrrr"), Err("wrong_colour".into()));
    assert_eq!(pay(blue, "bbb"), Err("wrong_count".into()));
    assert_eq!(pay(blue, "bbbr"), Err("mixed_colours".into()));
    let grey = route("Zágráb", "Wien", None);
    for ok in ["rr", "y*", "**"] {
        assert!(pay(grey, ok).is_ok(), "{ok}");
    }
    assert_eq!(pay(grey, "ry"), Err("mixed_colours".into()));
    // L6.1: Smyrna–Palermo takes two locomotives and four of a colour.
    let ferry = route("Smyrna", "Palermo", None);
    assert!(pay(ferry, "gggg**").is_ok() && pay(ferry, "ggg***").is_ok());
    assert_eq!(pay(ferry, "ggggg*"), Err("needs_locomotives".into()));
}

#[test]
fn l5_2_l5_3_claiming_scores_and_uses_trains() {
    assert_eq!([1, 2, 3, 4, 6, 8].map(points), [1, 2, 4, 7, 15, 21]);
    let (mut t, s) = two("kkk*", "bbbb", "rgywo", "");
    let r = route("Brest", "Paris", None);
    t.claim(s, r, "kk*").expect("three black");
    assert_eq!((t.points(s), t.game().player(s).trains), (4, 42));
    assert_eq!(t.game().owners[usize::from(r)], Some(s));
    assert_eq!(t.game().zones.len(Zone::Discard), 3);
    let o = t.now();
    assert_ne!(o, s);
    let cards = t.game().zones.cards(Zone::Hand(o))[..3].to_vec();
    assert_eq!(t.refused(o, Action::Claim { route: r, cards }), "route_taken");
    // Someone else's cards.
    let theirs = t.game().zones.cards(Zone::Hand(s)).to_vec();
    let paris = route("Dieppe", "Paris", None);
    assert_eq!(t.refused(o, Action::Claim { route: paris, cards: theirs }), "not_in_hand");
}

#[test]
fn l5_4_double_routes() {
    let (red, white) = (route("Wien", "Budapest", Some('r')), route("Wien", "Budapest", Some('w')));
    for seats in 2..=5u8 {
        let hands = "rwpp".repeat(usize::from(seats));
        let mut t = Table::ready(seats, &format!("{hands}bgyko"));
        let s = t.now();
        t.claim(s, red, "r").expect("first line");
        let o = t.now();
        let second = t.claim(o, white, "w").map_err(|e| e.code);
        if seats <= 3 {
            assert_eq!(second, Err("double_route".into()), "{seats} seats");
        } else {
            assert_eq!(second, Ok(()), "{seats} seats");
        }
        // Never both by one player.
        assert!(t.game().closed(white, Some(s)));
    }
}

/// A tunnel attempt on Zürich–München (2 yellow): the deck shows `turned`.
fn dig(hand: &str, pay: &str, turned: &str) -> (Table, u8, u8) {
    let (mut t, s) = two(hand, "bbbb", "rgwko", turned);
    let r = route("Zürich", "München", None);
    t.claim(s, r, pay).expect("lay cards");
    (t, s, r)
}

#[test]
fn l7_tunnels() {
    // Nothing matches: open at once.
    let (t, s, r) = dig("yyyy", "yy", "rgb");
    assert_eq!((t.game().owners[usize::from(r)], t.points(s)), (Some(s), 2));
    assert_eq!(t.game().zones.len(Zone::Discard), 5); // L7.5
    // L7.2: a yellow and a locomotive cost two more.
    let (mut t, s, r) = dig("yyy*", "yy", "y*b");
    assert_eq!((t.game().phase, t.game().dig.as_ref().map(|d| d.extra)), (Phase::Tunnel, Some(2)));
    let few = t.cards(s, "y");
    assert_eq!(t.refused(s, Action::PayTunnel { cards: few }), "wrong_count");
    let cards = t.cards(s, "y*");
    t.act(s, Action::PayTunnel { cards }).expect("pay");
    assert_eq!(t.game().owners[usize::from(r)], Some(s));
    assert_eq!((t.hand(s).as_str(), t.game().zones.len(Zone::Discard)), ("", 7));
    // The wrong colour can't be added.
    let (mut t, s, _) = dig("yyrr", "yy", "yrb");
    let cards = t.cards(s, "r");
    assert_eq!(t.refused(s, Action::PayTunnel { cards }), "wrong_colour");
    // L7.4: back in hand, turn over, the turned cards gone.
    t.act(s, Action::LeaveTunnel).expect("leave");
    assert_eq!((t.hand(s).as_str(), t.game().zones.len(Zone::Discard)), ("rryy", 3));
    assert_ne!(t.now(), s);
    // A colour counts even when a locomotive was among the cards laid.
    let (t, _, _) = dig("y*bb", "y*", "ygb");
    assert_eq!(t.game().dig.as_ref().map(|d| d.extra), Some(1));
}

#[test]
fn l7_3_only_locomotives() {
    let (t, s, r) = dig("**yy", "**", "yyb");
    assert_eq!(t.game().owners[usize::from(r)], Some(s), "colours don't count");
    let (mut t, s, _) = dig("***y", "**", "*yb");
    assert_eq!(t.game().dig.as_ref().map(|d| d.extra), Some(1));
    let cards = t.cards(s, "y");
    assert_eq!(t.refused(s, Action::PayTunnel { cards }), "wrong_colour");
    let cards = t.cards(s, "*");
    t.act(s, Action::PayTunnel { cards }).expect("a locomotive");
}

#[test]
fn l8_drawing_tickets() {
    let (mut t, s) = two("pppp", "bbbb", "rgywk", "");
    let pile = t.game().zones.cards(Zone::Tickets).to_vec();
    t.act(s, Action::DrawTickets).expect("draw");
    assert_eq!((t.game().phase, t.now()), (Phase::Tickets, s));
    assert_eq!(t.refused(s, Action::KeepTickets { cards: vec![] }), "too_few_tickets");
    t.act(s, Action::KeepTickets { cards: vec![pile[1]] }).expect("keep one");
    let now = t.game().zones.cards(Zone::Tickets);
    assert_eq!((now[0], &now[now.len() - 2..]), (pile[3], &[pile[0], pile[2]][..]));
    assert_eq!(t.game().zones.len(Zone::Held(s)), 5);
    assert!(t.sim.public().get(pile[1]).is_none());
    assert_ne!(t.now(), s);
}

#[test]
fn l9_stations() {
    let (mut t, s) = two("pbb*", "rrrr", "gywko", "");
    t.build(s, "Paris", "p").expect("one card");
    let o = t.now();
    assert_eq!(t.build(o, "Paris", "r").expect_err("taken").code, "station_taken");
    t.build(o, "Wien", "r").expect("another city");
    assert_eq!(t.build(s, "Roma", "b").expect_err("the second costs two").code, "wrong_count");
    t.build(s, "Roma", "b*").expect("two of a colour");
    // Mixed colours don't pay for one.
    t.act(o, Action::TakeDeck).expect("draw");
    t.act(o, Action::TakeDeck).expect("draw");
    let (mut t, s) = two("pbrr", "rrrr", "gywko", "");
    t.build(s, "Paris", "p").expect("one");
    let o = 1 - s;
    t.act(o, Action::TakeDeck).expect("draw");
    t.act(o, Action::TakeDeck).expect("draw");
    assert_eq!(t.build(s, "Roma", "br").expect_err("mixed").code, "mixed_colours");
}

/// An owner list from `(a, b, seat)`.
fn owned(list: &[(&str, &str, u8)]) -> Vec<Option<u8>> {
    let mut o = vec![None; 101];
    for (a, b, s) in list {
        o[usize::from(route(a, b, None))] = Some(*s);
    }
    o
}

#[test]
fn l11_2_tickets_need_a_whole_path() {
    let o = owned(&[("London", "Amsterdam", 0), ("Amsterdam", "Essen", 0), ("Essen", "Berlin", 1)]);
    let t = [ticket("London", "Berlin")];
    assert!(!Network::of(&o, 0).joined(city("London"), city("Berlin")));
    let s = score_tickets(&o, 0, &[], &t);
    assert_eq!((s.total, s.missed), (-7, t.to_vec()));
    let mut o = o;
    o[usize::from(route("Essen", "Berlin", None))] = Some(0);
    assert_eq!(score_tickets(&o, 0, &[], &t).total, 7);
}

#[test]
fn l9_3_a_station_borrows_one_route() {
    let o = owned(&[("London", "Amsterdam", 0), ("Amsterdam", "Essen", 0), ("Essen", "Berlin", 1)]);
    let t = [ticket("London", "Berlin")];
    let s = score_tickets(&o, 0, &[city("Berlin")], &t);
    assert_eq!((s.total, s.borrowed), (7, vec![(city("Berlin"), route("Essen", "Berlin", None))]));
    assert_eq!(score_tickets(&o, 0, &[city("Essen")], &t).total, 7, "from either end");
    assert_eq!(score_tickets(&o, 0, &[city("Paris")], &t).total, -7);
    // The same route for every ticket: two rivals' routes into one city serve only one ticket.
    let o = owned(&[
        ("Berlin", "Danzig", 1),
        ("Danzig", "Warszawa", 1),
        ("Bruxelles", "Frankfurt", 0),
        ("Frankfurt", "Berlin", 0),
        ("Warszawa", "Wilno", 0),
        ("Wilno", "Smolensk", 0),
    ]);
    let both = [ticket("Bruxelles", "Danzig"), ticket("Frankfurt", "Smolensk")];
    let s = score_tickets(&o, 0, &[city("Danzig")], &both);
    assert_eq!(s.total, 9 - 13, "one route in, not both");
    // A second station takes the other one.
    let s = score_tickets(&o, 0, &[city("Danzig"), city("Warszawa")], &both);
    assert_eq!((s.total, s.borrowed.len()), (22, 2));
}

#[test]
fn l11_4_the_longest_line() {
    let r = |a, b| route(a, b, None);
    // A branch: only one arm counts.
    let star = [r("Paris", "Brest"), r("Paris", "Dieppe"), r("Paris", "Marseille")];
    assert_eq!(longest(&star).0, 7);
    // A loop with a tail: through the city twice, each route once.
    let loop_ =
        [r("Paris", "Brest"), r("Brest", "Dieppe"), r("Dieppe", "Paris"), r("Paris", "Zürich")];
    let (n, line) = longest(&loop_);
    assert_eq!((n, line.len()), (3 + 2 + 1 + 3, 4));
    // Two lines that don't meet.
    assert_eq!(longest(&[r("Paris", "Brest"), r("Kyïv", "Budapest")]).0, 6);
    assert_eq!(longest(&[]), (0, vec![]));
}

#[test]
fn l11_4_matches_a_plain_search() {
    // Every walk, tried one by one, on small random networks.
    fn slow(routes: &[u8], used: u32, at: Option<u8>) -> u8 {
        let mut best = 0;
        for (i, &id) in routes.iter().enumerate() {
            let r = &game_mainline::map::ROUTES[usize::from(id)];
            if used >> i & 1 == 1 {
                continue;
            }
            for (from, to) in [(r.a, r.b), (r.b, r.a)] {
                if at.is_none_or(|c| c == from) {
                    best = best.max(r.len + slow(routes, used | 1 << i, Some(to)));
                }
            }
        }
        best
    }
    let mut x = 12345u32;
    for _ in 0..200 {
        let mut set: Vec<u8> = vec![];
        while set.len() < 9 {
            x = x.wrapping_mul(1_103_515_245).wrapping_add(12345);
            let r = ((x >> 16) % 40) as u8;
            if !set.contains(&r) {
                set.push(r);
            }
        }
        let (n, line) = longest(&set);
        assert_eq!(n, slow(&set, 0, None), "{set:?}");
        let sum: u8 = line.iter().map(|&r| game_mainline::map::ROUTES[usize::from(r)].len).sum();
        assert_eq!(sum, n);
    }
}
