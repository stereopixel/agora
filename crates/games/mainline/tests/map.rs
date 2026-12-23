//! The map's data (`RULES.md`, "The data").

use game_mainline::map::{CITIES, LONG, REGULAR, ROUTES};
use game_mainline::rules::{Colour, tickets};
use std::collections::BTreeSet;

#[test]
fn totals_match_the_published_board() {
    assert_eq!((CITIES.len(), ROUTES.len()), (47, 101)); // L1.4
    assert_eq!(ROUTES.iter().map(|r| u32::from(r.len)).sum::<u32>(), 300);
    assert_eq!(ROUTES.iter().filter(|r| r.tunnel).count(), 18);
    assert_eq!(ROUTES.iter().filter(|r| r.ferry > 0).count(), 13);
    assert_eq!((LONG.len(), REGULAR.len()), (6, 40)); // L1.3
    assert_eq!(tickets().map(|t| u32::from(t.points)).sum::<u32>(), 444);
    assert!(LONG.iter().all(|t| t.points >= 20) && REGULAR.iter().all(|t| t.points <= 13));
    // Each colour is on as many spaces as any other, within a few.
    let spaces = Colour::ALL.map(|c| {
        ROUTES.iter().filter(|r| r.colour == Some(c)).map(|r| u32::from(r.len)).sum::<u32>()
    });
    assert!(spaces.iter().all(|s| (17..=26).contains(s)), "{spaces:?}");
}

#[test]
fn double_routes_name_each_other() {
    for (i, r) in ROUTES.iter().enumerate() {
        if let Some(t) = r.twin {
            let o = &ROUTES[usize::from(t)];
            assert_eq!(o.twin, Some(i as u8));
            assert_eq!((r.a, r.b, r.len, r.tunnel, r.ferry), (o.a, o.b, o.len, o.tunnel, o.ferry));
        } else {
            let same =
                ROUTES.iter().filter(|o| (o.a, o.b) == (r.a, r.b) || (o.b, o.a) == (r.a, r.b));
            assert_eq!(same.count(), 1, "route {i}");
        }
        assert!(!r.tunnel || r.ferry == 0);
        assert!(r.ferry == 0 || r.colour.is_none());
    }
    assert_eq!(ROUTES.iter().filter(|r| r.twin.is_some()).count(), 22);
}

#[test]
fn every_city_can_be_reached_and_no_ticket_repeats() {
    let mut seen = BTreeSet::from([0u8]);
    while let Some(r) = ROUTES.iter().find(|r| seen.contains(&r.a) != seen.contains(&r.b)) {
        seen.extend([r.a, r.b]);
    }
    assert_eq!(seen.len(), CITIES.len());
    let pairs: BTreeSet<_> = tickets().map(|t| (t.a.min(t.b), t.a.max(t.b))).collect();
    assert_eq!(pairs.len(), 46);
}
