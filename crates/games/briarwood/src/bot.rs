//! Legal actions (candidates checked by trying them on a copy) and a heuristic bot per faction:
//! one step of look-ahead over the legal actions, scored by what the seat can see.

use crate::alliance;
use crate::cards::{self, Cost, Effect, Item, Kind, Suit};
use crate::eyrie;
use crate::flow::crafting_pieces;
use crate::vagabond::CHARACTERS;
use crate::woods::Token;
use crate::{
    Action, Briarwood, Building, COLUMNS, EdictAdd, Faction, LORDS, Move, PLAYABLE, Phase, Played,
    Prompt, Setup, Stage, TurnPhase, WORKS, Zone,
};
use crate::{Allies, Place, Standing, Vagabond, WItem};
use agora_core::{CardId, CardRef, Ctx, Game, Seat, SeatKnowledge};

/// Most candidates of one combinatorial kind (discards, losses) offered.
const CAP: usize = 64;

pub fn legal(g: &Briarwood, sk: &SeatKnowledge) -> Vec<Action> {
    if !g.active_seats().contains(sk.seat) {
        return vec![];
    }
    let mut out: Vec<Action> = vec![];
    for a in candidates(g, sk) {
        if !out.contains(&a) && valid(g, sk, &a) {
            out.push(a);
        }
    }
    out
}

/// Tries `a` on a copy, reading faces as this seat knows them.
fn try_act(g: &Briarwood, sk: &SeatKnowledge, a: &Action) -> Option<Briarwood> {
    let mut c = g.clone();
    let faces = |x: CardRef| sk.get(x);
    c.act(sk.seat, a, &faces, &mut Ctx::new()).ok().map(|_| c)
}

fn valid(g: &Briarwood, sk: &SeatKnowledge, a: &Action) -> bool {
    try_act(g, sk, a).is_some()
}

/// Hand cards whose face this seat knows.
fn hand(g: &Briarwood, sk: &SeatKnowledge) -> Vec<Played> {
    g.hand(sk.seat)
        .iter()
        .filter_map(|&c| sk.get(c).map(|f| Played { card: c, face: f.0 }))
        .collect()
}

fn def(p: &Played) -> Option<&'static cards::CardDef> {
    cards::card(CardId(p.face))
}

/// The Alliance's supporters this seat can read (only the Alliance reads them).
fn supporters(g: &Briarwood, sk: &SeatKnowledge) -> Vec<Played> {
    g.supporters()
        .iter()
        .filter_map(|&c| sk.get(c).map(|f| Played { card: c, face: f.0 }))
        .collect()
}

/// `n` supporters serving `suit`, keeping Bird cards and good cards back; none if too few.
fn pay(pile: &[Played], suit: Suit, n: usize) -> Option<Vec<Played>> {
    let mut fit: Vec<Played> =
        pile.iter().copied().filter(|p| def(p).is_some_and(|d| d.suit.serves(suit))).collect();
    fit.sort_by_key(|p| (def(p).is_some_and(|d| d.suit == Suit::Bird), card_value(p.face)));
    (fit.len() >= n).then(|| fit[..n].to_vec())
}

/// Single moves of `f`'s warriors (one, or all of them) from glades `from` allows.
fn moves(g: &Briarwood, seat: Seat, f: Faction, from: impl Fn(u8) -> bool) -> Vec<Move> {
    let mut v = vec![];
    for x in 0..g.glades.len() as u8 {
        let w = g.glades[x as usize].warriors_of(f);
        if w == 0 || !from(x) {
            continue;
        }
        for &y in &g.board().glades[x as usize].neighbours {
            if !g.may_move(seat, x, y) {
                continue;
            }
            v.push(Move { from: x, to: y, count: w });
            if w > 1 {
                v.push(Move { from: x, to: y, count: 1 });
            }
            if w > 2 {
                v.push(Move { from: x, to: y, count: w - 1 });
            }
        }
    }
    v
}

/// Battles `seat` could start (glade, defender).
fn battles(g: &Briarwood, seat: Seat, f: Faction, suit: Option<Suit>) -> Vec<(u8, Seat)> {
    let mut v = vec![];
    for x in 0..g.glades.len() as u8 {
        let gs = &g.glades[x as usize];
        let there = gs.warriors_of(f) > 0 || (f == Faction::Vagabond && g.pawn() == Some(x));
        if !there || suit.is_some_and(|s| s != Suit::Bird && gs.suit != s) {
            continue;
        }
        for e in g.enemies(seat) {
            if g.faction_of(e).is_some_and(|ef| g.has_pieces(x, ef)) {
                v.push((x, e));
            }
        }
    }
    v
}

/// One way to pay a card's cost with unused crafting pieces, if any.
fn craft_glades(g: &Briarwood, f: Faction, cost: &[Cost]) -> Option<Vec<u8>> {
    let mut used = g.turn.as_ref().map(|t| t.activated.clone()).unwrap_or_default();
    let mut out = vec![0u8; cost.len()];
    let mut order: Vec<usize> = (0..cost.len()).collect();
    order.sort_by_key(|&i| matches!(cost[i], Cost::Any));
    for i in order {
        let x = (0..g.glades.len() as u8).find(|&x| {
            let ok = match cost[i] {
                Cost::Suit(s) => g.glades[x as usize].suit == s,
                Cost::Any => true,
            };
            ok && used[x as usize] < crafting_pieces(g, f, x)
        })?;
        used[x as usize] += 1;
        out[i] = x;
    }
    Some(out)
}

/// Every way to choose `n` of `items` (as a multiset), up to [`CAP`].
fn choose_n<T: Copy + PartialEq>(items: &[T], n: usize) -> Vec<Vec<T>> {
    let mut out = vec![];
    fn rec<T: Copy + PartialEq>(
        items: &[T],
        start: usize,
        n: usize,
        cur: &mut Vec<T>,
        out: &mut Vec<Vec<T>>,
    ) {
        if out.len() >= CAP {
            return;
        }
        if cur.len() == n {
            out.push(cur.clone());
            return;
        }
        let mut last: Option<T> = None;
        for i in start..items.len() {
            if last == Some(items[i]) {
                continue; // same kind as the one just tried at this depth
            }
            last = Some(items[i]);
            cur.push(items[i]);
            rec(items, i + 1, n, cur, out);
            cur.pop();
        }
    }
    rec(items, 0, n, &mut vec![], &mut out);
    out
}

/// Ways to name `n` of the Vagabond's items that satisfy `ok`, alike items counted once.
fn pick_items(w: &Vagabond, n: usize, ok: impl Fn(WItem) -> bool) -> Vec<Vec<u8>> {
    let mut list: Vec<(Item, bool, bool, u8)> = (0..w.items.len() as u8)
        .map(|i| (w.items[i as usize], i))
        .filter(|(x, _)| ok(*x))
        .map(|(x, i)| (x.item, x.up, x.damaged, i))
        .collect();
    list.sort();
    let kinds: Vec<(Item, bool, bool)> = list.iter().map(|x| (x.0, x.1, x.2)).collect();
    choose_n(&kinds, n)
        .into_iter()
        .map(|pick| {
            let mut left = list.clone();
            pick.iter()
                .filter_map(|k| {
                    let at = left.iter().position(|x| (x.0, x.1, x.2) == *k)?;
                    Some(left.remove(at).3)
                })
                .collect()
        })
        .collect()
}

fn candidates(g: &Briarwood, sk: &SeatKnowledge) -> Vec<Action> {
    let seat = sk.seat;
    let n = g.glades.len() as u8;
    let mine = hand(g, sk);
    let mut v = vec![];
    if let Some(p) = g.prompts.first() {
        match p {
            Prompt::Ambush { .. } | Prompt::Foil { .. } => {
                v.push(Action::Decline);
                v.extend(
                    mine.iter()
                        .filter(|p| def(p).is_some_and(|d| d.kind == Kind::Ambush))
                        .map(|&card| Action::Ambush { card }),
                );
            }
            Prompt::Effects { .. } => {
                let usable: Vec<CardRef> =
                    [Effect::BarkArmour, Effect::NoQuarter, Effect::Tunnellers]
                        .iter()
                        .filter_map(|&e| g.has_effect(seat, e))
                        .collect();
                for mask in 0..(1u32 << usable.len()) {
                    v.push(Action::Effects {
                        cards: usable
                            .iter()
                            .enumerate()
                            .filter(|(i, _)| mask & (1 << i) != 0)
                            .map(|(_, &c)| c)
                            .collect(),
                    });
                }
            }
            Prompt::Losses { glade, count, .. } => {
                if let Some(f) = g.faction_of(seat) {
                    let (mut bs, mut ts) = g.non_warriors(*glade, f);
                    bs.sort();
                    ts.sort();
                    let all: Vec<(Option<Building>, Option<Token>)> = bs
                        .iter()
                        .map(|&b| (Some(b), None))
                        .chain(ts.iter().map(|&t| (None, Some(t))))
                        .collect();
                    for pick in choose_n(&all, *count as usize) {
                        v.push(Action::Losses {
                            buildings: pick.iter().filter_map(|p| p.0).collect(),
                            tokens: pick.iter().filter_map(|p| p.1).collect(),
                        });
                    }
                }
            }
            Prompt::Mend { .. } => {
                v.push(Action::Decline);
                v.extend(mine.iter().map(|&card| Action::Mend { card }));
            }
            Prompt::Lord { .. } => v.extend(LORDS.iter().map(|&lord| Action::Lord { lord })),
            Prompt::Eyrie { .. } => v.extend(
                eyrie::new_eyrie_spots(g).into_iter().map(|glade| Action::NewEyrie { glade }),
            ),
            Prompt::Outcry { glade, .. } => {
                let suit = g.glades[*glade as usize].suit;
                let full = g.supporters_full();
                v.extend(
                    mine.iter()
                        .filter(|p| def(p).is_some_and(|d| d.suit.serves(suit)))
                        .map(|p| Action::Outcry { card: p.card, face: full.then_some(p.face) }),
                );
                // "No matching card" only when that is true.
                if v.is_empty() {
                    v.push(Action::NoMatch);
                }
            }
            Prompt::Purge { glade, .. } => {
                let suit = g.glades[*glade as usize].suit;
                v.push(Action::Purge {
                    cards: supporters(g, sk)
                        .into_iter()
                        .filter(|p| def(p).is_some_and(|d| d.suit.serves(suit)))
                        .collect(),
                });
            }
            Prompt::Trim { .. } => {
                let pile = supporters(g, sk);
                let k = pile.len().saturating_sub(alliance::SUPPORTERS);
                v.extend(choose_n(&pile, k).into_iter().map(|cards| Action::Trim { cards }));
            }
            Prompt::Allies { .. } => {
                v.push(Action::Allies { faction: None });
                if let Some(b) = g.battle.as_ref() {
                    v.extend(
                        g.allies_here(b.glade, b.defender)
                            .into_iter()
                            .map(|f| Action::Allies { faction: Some(f) }),
                    );
                }
            }
            Prompt::Damage { count, .. } => {
                if let Some(w) = g.vagabond.as_ref() {
                    let side = g.battle.as_ref().map(|b| usize::from(b.defender == seat));
                    let allies = side.map_or(0, |s| g.allied_warriors(s));
                    for k in 0..=allies.min(*count) {
                        let n = usize::from(count - k).min(w.undamaged());
                        v.extend(
                            pick_items(w, n, |i| !i.damaged)
                                .into_iter()
                                .map(|items| Action::Damage { items, allies: k }),
                        );
                    }
                }
            }
            Prompt::Capacity { count, .. } => {
                if let Some(w) = g.vagabond.as_ref() {
                    v.extend(
                        pick_items(w, usize::from(*count), |_| true)
                            .into_iter()
                            .map(|items| Action::Capacity { items }),
                    );
                }
            }
            Prompt::Discard { .. } => {
                let k = mine.len().saturating_sub(crate::HAND_LIMIT);
                for pick in choose_n(&mine, k) {
                    v.push(Action::Discard { cards: pick });
                }
            }
        }
        return v;
    }
    match &g.phase {
        Phase::Over => {}
        Phase::Setup { step } => match step {
            Setup::Pick { .. } => {
                v.extend(PLAYABLE.iter().map(|&faction| Action::Pick { faction }))
            }
            Setup::Faction { faction: Faction::Marquise } => {
                if g.dam().is_none() {
                    v.extend(g.board().corners.iter().map(|&glade| Action::PlaceDam { glade }));
                } else {
                    for works in WORKS {
                        v.extend((0..n).map(|glade| Action::PlaceWorks { works, glade }));
                    }
                }
            }
            Setup::Faction { faction: Faction::Eyrie } => {
                v.extend(
                    eyrie::start_corners(g).into_iter().map(|glade| Action::PlaceEyrie { glade }),
                );
                v.extend(LORDS.iter().map(|&lord| Action::Lord { lord }));
            }
            Setup::Faction { faction: Faction::Vagabond } => {
                v.extend(CHARACTERS.iter().map(|&character| Action::Character { character }));
                let forests = g.board().forests.len() as u8;
                v.extend((0..forests).map(|forest| Action::PlaceVagabond { forest }));
            }
            Setup::Faction { .. } => {}
            Setup::Keep { .. } => {
                let h = g.hand(seat);
                for i in 0..h.len() {
                    for j in i + 1..h.len() {
                        v.push(Action::KeepThree { back: vec![h[i], h[j]] });
                    }
                }
            }
        },
        Phase::Playing => turn_candidates(g, sk, &mine, &mut v),
    }
    v
}

fn turn_candidates(g: &Briarwood, sk: &SeatKnowledge, mine: &[Played], v: &mut Vec<Action>) {
    let seat = sk.seat;
    let Some(f) = g.faction_of(seat) else { return };
    let Some(t) = g.turn.as_ref() else { return };
    let n = g.glades.len() as u8;
    v.push(Action::Next);
    let area = |e: Effect| g.has_effect(seat, e);
    let others: Vec<Seat> = g.enemies(seat).collect();
    match t.stage {
        Stage::DawnStart => {
            if let Some(card) = area(Effect::RabbitExchange) {
                v.extend(others.iter().map(|&target| Action::Exchange { card, target }));
            }
        }
        Stage::DayStart => {
            if let Some(card) = area(Effect::WarBurrow) {
                v.extend(
                    battles(g, seat, f, None)
                        .into_iter()
                        .map(|(glade, defender)| Action::WarBurrow { card, glade, defender }),
                );
            }
        }
        Stage::DuskStart => {
            if let Some(card) = area(Effect::Bootmaker) {
                v.extend(
                    moves(g, seat, f, |_| true)
                        .into_iter()
                        .map(|step| Action::Bootmaker { card, step }),
                );
            }
        }
        _ => {}
    }
    if t.stage.phase() == TurnPhase::Dawn {
        if let Some(card) = area(Effect::GrandClaim) {
            v.push(Action::GrandClaim { card });
        }
        if let Some(card) = area(Effect::HighwayRobbery) {
            v.extend(others.iter().map(|&target| Action::Rob { card, target }));
        }
    }
    if t.stage.phase() == TurnPhase::Day {
        if let Some(card) = area(Effect::TitheReeve) {
            v.extend((0..n).map(|glade| Action::Tithe { card, glade }));
        }
        if let Some(card) = area(Effect::Eavesdroppers) {
            v.extend(
                (0..g.seats)
                    .filter(|&s| s != seat)
                    .map(|target| Action::Eavesdrop { card, target }),
            );
        }
        for p in mine {
            let Some(d) = def(p) else { continue };
            match d.kind {
                Kind::Dominance => v.push(Action::Activate { card: p.card, face: p.face }),
                Kind::Ambush => {}
                _ => {
                    let glades = if f == Faction::Vagabond {
                        g.pawn().map(|x| vec![x; d.cost.len()])
                    } else {
                        craft_glades(g, f, d.cost)
                    };
                    if let Some(glades) = glades {
                        v.push(Action::Craft { card: p.card, face: p.face, glades });
                    }
                }
            }
        }
        for &card in g.zones.cards(Zone::Available) {
            v.extend(mine.iter().map(|&pay| Action::TakeDominance { card, pay }));
        }
    }
    match f {
        Faction::Marquise if t.stage == Stage::Day => marquise_candidates(g, seat, mine, v),
        // R6.4: which mills get the timber, when there isn't one for each.
        Faction::Marquise if matches!(t.stage, Stage::Dawn { .. }) => {
            let supply = g.marquise.as_ref().map_or(0, |s| usize::from(s.timber));
            v.extend(
                choose_n(&g.mills(), supply).into_iter().map(|glades| Action::Timber { glades }),
            );
        }
        Faction::Eyrie => eyrie_candidates(g, seat, t.stage, mine, v),
        Faction::Alliance => alliance_candidates(g, sk, t.stage, mine, v),
        Faction::Vagabond => vagabond_candidates(g, seat, t.stage, mine, v),
        _ => {}
    }
}

/// Walking alone, or with all of each ally standing with the pawn.
fn companies(g: &Briarwood) -> Vec<Option<Allies>> {
    let mut v = vec![None];
    if let Some(x) = g.pawn() {
        for f in [Faction::Marquise, Faction::Eyrie, Faction::Alliance] {
            let count = g.glades[x as usize].warriors_of(f);
            if count > 0 && g.standing(f) == Some(Standing::Allied) {
                v.push(Some(Allies { faction: f, count }));
            }
        }
    }
    v
}

fn vagabond_candidates(
    g: &Briarwood,
    seat: Seat,
    stage: Stage,
    mine: &[Played],
    v: &mut Vec<Action>,
) {
    let Some(w) = g.vagabond.as_ref() else { return };
    match stage {
        Stage::Dawn { step: 0 } => {
            let n = w.refresh().min(w.exhausted());
            v.extend(
                pick_items(w, n, |i| !i.up).into_iter().map(|items| Action::Refresh { items }),
            );
        }
        Stage::Dawn { step: 1 } => {
            for to in g.slink_places() {
                for allies in companies(g) {
                    v.push(Action::Slink { to, allies });
                }
            }
        }
        Stage::DuskStart => {
            if let Some(card) = g.has_effect(seat, Effect::Bootmaker) {
                for to in g.travel_glades() {
                    for allies in companies(g) {
                        v.push(Action::Bootwalk { card, to, allies });
                    }
                }
            }
        }
        Stage::Day => {
            for to in g.travel_glades() {
                for allies in companies(g) {
                    v.push(Action::Travel { to, allies });
                }
            }
            let one_of = |ok: fn(WItem) -> bool| pick_items(w, 1, ok).into_iter().map(|x| x[0]);
            v.extend(one_of(|i| i.damaged).map(|item| Action::Repair { item }));
            let broken = w.items.iter().filter(|i| i.damaged).count().min(3);
            v.extend(
                pick_items(w, broken, |i| i.damaged)
                    .into_iter()
                    .map(|items| Action::LieLow { items }),
            );
            for p in mine {
                if def(p).is_some_and(|d| d.kind == Kind::Dominance) {
                    v.extend(
                        g.coalition_partners(seat).into_iter().map(|partner| Action::Coalition {
                            card: p.card,
                            face: p.face,
                            partner,
                        }),
                    );
                }
            }
            let Some(x) = g.pawn() else { return };
            v.push(Action::Explore);
            for &card in g.zones.cards(Zone::QuestsOpen) {
                v.push(Action::Quest { card, draw: false });
                v.push(Action::Quest { card, draw: true });
            }
            v.extend(g.zones.cards(Zone::Discard).iter().map(|&card| Action::OddJobs { card }));
            let suit = g.glades[x as usize].suit;
            for target in (0..g.seats).filter(|&s| s != seat) {
                let Some(tf) = g.faction_of(target) else { continue };
                if !g.has_pieces(x, tf) {
                    continue;
                }
                v.push(Action::Battle { glade: x, defender: target });
                v.push(Action::Lift { target });
                v.push(Action::Strike { target, building: None, token: None });
                let (bs, ts) = g.non_warriors(x, tf);
                v.extend(bs.into_iter().map(|b| Action::Strike {
                    target,
                    building: Some(b),
                    token: None,
                }));
                v.extend(ts.into_iter().map(|t| Action::Strike {
                    target,
                    building: None,
                    token: Some(t),
                }));
                let mut takes: Vec<Option<Item>> = vec![None];
                for &i in &g.players[target as usize].crafted {
                    if !takes.contains(&Some(i)) {
                        takes.push(Some(i));
                    }
                }
                for p in mine.iter().filter(|p| def(p).is_some_and(|d| d.suit.serves(suit))) {
                    for item in one_of(|i| i.ready()) {
                        v.extend(takes.iter().map(|&take| Action::Aid {
                            target,
                            item,
                            card: p.card,
                            take,
                        }));
                    }
                }
            }
        }
        _ => {}
    }
}

/// What an item is worth to the Vagabond.
fn item_value(i: WItem) -> i32 {
    let base = match i.item {
        Item::Torch => 26,
        Item::Boots => 18,
        Item::Kettle => 18,
        Item::Sword => 14,
        Item::Coins => 14,
        Item::Hammer => 12,
        Item::Crossbow => 12,
        Item::Bag => 10,
    };
    match (i.damaged, i.up) {
        (true, _) => base / 4,
        (false, true) => base + base / 3,
        (false, false) => base,
    }
}

/// What there is to do in glade `x` with the items now ready.
fn errand(g: &Briarwood, seat: Seat, x: u8) -> i32 {
    let Some(w) = g.vagabond.as_ref() else { return 0 };
    let suit = g.glades[x as usize].suit;
    let mut v = 0;
    if !g.zones.is_empty(Zone::Ruin(x)) {
        v += if w.items.iter().any(|i| i.item == Item::Torch && !i.damaged) { 90 } else { 20 };
    }
    for &c in g.zones.cards(Zone::QuestsOpen) {
        let Some(q) = g.face(c).and_then(cards::quest_def) else { continue };
        if q.suit != suit {
            continue;
        }
        // Owned now beats ready now: they refresh on the way.
        let mut have = w.clone();
        for i in &mut have.items {
            i.up = true;
        }
        let owned = q.items.iter().all(|&i| have.exhaust(i).is_ok());
        v += if owned { 70 } else { 6 };
    }
    if !g.hand(seat).is_empty() {
        for e in g.enemies(seat) {
            let Some(f) = g.faction_of(e) else { continue };
            if g.has_pieces(x, f) && g.standing(f) != Some(Standing::Hostile) {
                v += 8 + 6 * g.players[e as usize].crafted.len() as i32;
            }
        }
    }
    v
}

/// The Vagabond's items, friends and where it stands.
fn vagabond_plan(g: &Briarwood, seat: Seat) -> i32 {
    let Some(w) = g.vagabond.as_ref() else { return 0 };
    let mut v: i32 = w.items.iter().map(|&i| item_value(i)).sum();
    for (i, s) in w.standing.iter().enumerate() {
        v += match s {
            Standing::Wary => 0,
            Standing::FriendlyOne => 40,
            Standing::FriendlyTwo => 80,
            Standing::Allied => 130,
            Standing::Hostile => -50,
        };
        v += i32::from(w.aided[i]) * 14;
    }
    let b = g.board();
    // Steps to every glade, then the best errand discounted by the way there.
    let mut dist = vec![usize::MAX; g.glades.len()];
    let mut ring: Vec<u8> = match w.place {
        Some(Place::Glade(x)) => vec![x],
        Some(Place::Forest(f)) => b.forests[f as usize].glades.clone(),
        None => vec![],
    };
    let mut d = usize::from(matches!(w.place, Some(Place::Forest(_))));
    while !ring.is_empty() {
        let mut next = vec![];
        for x in ring {
            if dist[x as usize] == usize::MAX {
                dist[x as usize] = d;
                next.extend(b.glades[x as usize].neighbours.iter().copied());
            }
        }
        ring = next;
        d += 1;
    }
    // The best two things within reach, the nearer the better.
    let mut pull: Vec<i32> = (0..g.glades.len() as u8)
        .map(|x| errand(g, seat, x) * 2 / (2 + 2 * dist[x as usize].min(5) as i32))
        .collect();
    pull.sort_unstable_by(|a, b| b.cmp(a));
    v += pull.first().copied().unwrap_or(0) + pull.get(1).copied().unwrap_or(0) / 4;
    if matches!(w.place, Some(Place::Forest(_))) {
        v += 12 * w.items.iter().filter(|i| i.damaged).count() as i32;
    }
    v
}

fn marquise_candidates(g: &Briarwood, seat: Seat, mine: &[Played], v: &mut Vec<Action>) {
    let f = Faction::Marquise;
    let n = g.glades.len() as u8;
    v.extend(
        battles(g, seat, f, None)
            .into_iter()
            .map(|(glade, defender)| Action::Battle { glade, defender }),
    );
    let singles = moves(g, seat, f, |_| true);
    v.extend(singles.iter().map(|&m| Action::March { moves: vec![m] }));
    // Two moves: the whole stack onward, or two stacks at once.
    let whole: Vec<Move> = singles
        .iter()
        .copied()
        .filter(|m| m.count == g.glades[m.from as usize].warriors_of(f))
        .collect();
    for a in &whole {
        let mut after = g.clone();
        after.shift(f, a.from, a.to, a.count);
        for b in moves(&after, seat, f, |_| true) {
            if b.count == after.glades[b.from as usize].warriors_of(f) && b.to != a.from {
                v.push(Action::March { moves: vec![*a, b] });
            }
        }
    }
    let lodges = g.lodges();
    let k = lodges.len().min(g.supply(f) as usize);
    v.push(Action::Recruit { glades: lodges[..k].to_vec() });
    for (i, &works) in WORKS.iter().enumerate() {
        let built = g.marquise.as_ref().map_or(6, |s| s.built[i]);
        if built >= 6 {
            continue;
        }
        let cost = crate::WORKS_COST[built as usize] as usize;
        for glade in 0..n {
            if !g.rules(seat, glade) || g.open_slots(glade) == 0 {
                continue;
            }
            // Pay from the nearest timber first.
            let mut timber = vec![];
            for x in g.ruled_region(seat, glade) {
                let have =
                    g.glades[x as usize].tokens.iter().filter(|&&t| t == Token::Timber).count();
                for _ in 0..have {
                    if timber.len() < cost {
                        timber.push(x);
                    }
                }
            }
            if timber.len() == cost {
                v.push(Action::Build { works, glade, timber });
            }
        }
    }
    for p in mine {
        for glade in 0..n {
            if g.glades[glade as usize].count(Building::Mill) > 0 {
                v.push(Action::Overtime { card: *p, glade });
            }
        }
        if def(p).is_some_and(|d| d.suit == Suit::Bird) {
            v.push(Action::Hawk { card: *p });
        }
    }
}

fn eyrie_candidates(g: &Briarwood, seat: Seat, stage: Stage, mine: &[Played], v: &mut Vec<Action>) {
    let f = Faction::Eyrie;
    let n = g.glades.len() as u8;
    match stage {
        Stage::Dawn { step: 1 } => {
            for (i, a) in mine.iter().enumerate() {
                for column in COLUMNS {
                    v.push(Action::Edict {
                        cards: vec![EdictAdd { card: a.card, face: a.face, column }],
                    });
                    for b in &mine[i + 1..] {
                        for c2 in COLUMNS {
                            v.push(Action::Edict {
                                cards: vec![
                                    EdictAdd { card: a.card, face: a.face, column },
                                    EdictAdd { card: b.card, face: b.face, column: c2 },
                                ],
                            });
                        }
                    }
                }
            }
        }
        Stage::Day => {
            let Some(t) = g.turn.as_ref() else { return };
            for slot in t.todo.clone() {
                let suit = eyrie::slot_suit(g, &slot);
                let fits = |x: u8| suit == Suit::Bird || g.glades[x as usize].suit == suit;
                v.push(Action::Disgrace { slot });
                match slot.column {
                    crate::Column::Recruit | crate::Column::Build => {
                        for glade in (0..n).filter(|&x| fits(x)) {
                            v.push(if slot.column == crate::Column::Recruit {
                                Action::EdictRecruit { slot, glade }
                            } else {
                                Action::EdictBuild { slot, glade }
                            });
                        }
                    }
                    crate::Column::Move => v.extend(
                        moves(g, seat, f, fits)
                            .into_iter()
                            .map(|step| Action::EdictMove { slot, step }),
                    ),
                    crate::Column::Battle => v.extend(
                        battles(g, seat, f, Some(suit))
                            .into_iter()
                            .map(|(glade, defender)| Action::EdictBattle { slot, glade, defender }),
                    ),
                }
            }
        }
        _ => {}
    }
}

fn alliance_candidates(
    g: &Briarwood,
    sk: &SeatKnowledge,
    stage: Stage,
    mine: &[Played],
    v: &mut Vec<Action>,
) {
    let seat = sk.seat;
    let f = Faction::Alliance;
    let n = g.glades.len() as u8;
    let pile = supporters(g, sk);
    match stage {
        Stage::Dawn { step: 0 } => {
            for glade in (0..n).filter(|&x| g.uprising_spot(x)) {
                if let Some(supporters) = pay(&pile, g.glades[glade as usize].suit, 2) {
                    v.push(Action::Uprising { glade, supporters });
                }
            }
        }
        Stage::Dawn { step: 1 } => {
            for glade in (0..n).filter(|&x| g.stir_spot(x)) {
                let Some(cost) = g.stir_cost(glade) else { continue };
                if let Some(supporters) =
                    pay(&pile, g.glades[glade as usize].suit, usize::from(cost))
                {
                    v.push(Action::Stir { glade, supporters });
                }
            }
        }
        Stage::Day => {
            let full = g.supporters_full();
            for p in mine {
                v.push(Action::Rally { card: p.card, face: full.then_some(p.face) });
                v.push(Action::Drill { card: *p });
            }
        }
        Stage::Dusk { step: 0 } => {
            v.extend(moves(g, seat, f, |_| true).into_iter().map(|step| Action::RaidMove { step }));
            v.extend(
                battles(g, seat, f, None)
                    .into_iter()
                    .map(|(glade, defender)| Action::Battle { glade, defender }),
            );
            for glade in 0..n {
                v.push(Action::RaidRecruit { glade });
                v.push(Action::Organise { glade });
            }
        }
        _ => {}
    }
}

/// How much a card in hand is worth keeping.
fn card_value(face: u16) -> i32 {
    let Some(d) = cards::card(CardId(face)) else { return 0 };
    let base = match d.kind {
        Kind::Ambush => 5,
        Kind::Dominance => 1,
        Kind::Item { points, .. } => 2 + i32::from(points),
        Kind::Persistent { .. } => 4,
        Kind::Wrath => 3,
    };
    base + i32::from(d.suit == Suit::Bird)
}

/// The position as `seat` sees it, higher is better.
fn eval(g: &Briarwood, seat: Seat) -> i32 {
    let Some(f) = g.faction_of(seat) else { return 0 };
    if let Some(w) = g.winner {
        return if w == seat { 1_000_000 } else { -1_000_000 };
    }
    let mut v = g.players[seat as usize].score * 40;
    let best_other = g.enemies(seat).map(|e| g.players[e as usize].score).max().unwrap_or(0);
    v -= best_other * 15;
    for x in 0..g.glades.len() as u8 {
        let gs = &g.glades[x as usize];
        if g.rules(seat, x) {
            v += 8;
        }
        v += i32::from(gs.warriors_of(f)) * 3 + i32::from(gs.buildings_of(f)) * 10;
        v += gs.tokens.iter().filter(|&&t| t == Token::Timber).count() as i32 * 2;
        for e in g.enemies(seat) {
            if let Some(ef) = g.faction_of(e) {
                v -= i32::from(gs.warriors_of(ef)) * 2 + i32::from(gs.buildings_of(ef)) * 6;
            }
        }
    }
    v += g.hand(seat).len().min(6) as i32 * 4;
    v += g.area(seat).len() as i32 * 6;
    if f == Faction::Eyrie {
        v += eyrie_plan(g, seat);
    }
    if f == Faction::Vagabond {
        v += vagabond_plan(g, seat);
    }
    if f == Faction::Alliance
        && let Some(r) = g.alliance.as_ref()
    {
        let pile = g.supporters().len() as i32;
        // The first few supporters are what everything runs on.
        v += pile.min(4) * 14 + (pile - 4).max(0) * 6;
        v += i32::from(alliance::UNREST - r.unrest) * 18;
        v += i32::from(g.dens()) * 60 + i32::from(r.captains) * 30;
    }
    v
}

/// How well the Eyrie's Edict will carry out: recruits it has warriors for, an eyrie slot for
/// each Build card, something to move and fight with. Cards it can't carry out are a disgrace.
fn eyrie_plan(g: &Briarwood, seat: Seat) -> i32 {
    let Some(c) = g.eyrie.as_ref() else { return 0 };
    let mut v = i32::from(c.eyries) * 30;
    let per = if c.lord == Some(crate::Lord::Orator) { 2 } else { 1 };
    let mut supply = i32::from(g.supply(Faction::Eyrie));
    // Glades it could build in, by suit.
    let mut spots: Vec<Suit> = (0..g.glades.len() as u8)
        .filter(|&x| {
            g.rules(seat, x)
                && g.glades[x as usize].count(Building::Eyrie) == 0
                && g.open_slots(x) > 0
        })
        .map(|x| g.glades[x as usize].suit)
        .collect();
    let mut builds = i32::from(c.eyries);
    for col in COLUMNS {
        for s in eyrie::column_slots(g, col) {
            let suit = eyrie::slot_suit(g, &s);
            v += match col {
                crate::Column::Recruit => {
                    supply -= per;
                    if supply >= 0 { 5 } else { -25 }
                }
                crate::Column::Build => {
                    builds += 1;
                    match spots.iter().position(|&x| suit == Suit::Bird || x == suit) {
                        Some(i) if builds <= 7 => {
                            spots.remove(i);
                            14
                        }
                        _ => -20,
                    }
                }
                _ => {
                    if eyrie::slot_possible(g, &s) {
                        6
                    } else {
                        -15
                    }
                }
            };
        }
    }
    v
}

/// Extra weight for what one step of look-ahead can't see.
fn bonus(g: &Briarwood, sk: &SeatKnowledge, a: &Action) -> i32 {
    let seat = sk.seat;
    let f = g.faction_of(seat);
    let fight = |glade: u8, defender: Seat| {
        let gs = &g.glades[glade as usize];
        let other = g.faction_of(defender);
        if f == Some(Faction::Vagabond) {
            // The dice aren't rolled yet: guess at what the swords will bring.
            let swords = g.vagabond.as_ref().map_or(0, |w| i32::from(w.swords()));
            let guarded = other.map_or(0, |ef| i32::from(gs.warriors_of(ef)));
            let worth = other.map_or(0, |ef| i32::from(gs.buildings_of(ef) + gs.tokens_of(ef)));
            let hostile = other.and_then(|ef| g.standing(ef)) == Some(Standing::Hostile);
            return match (guarded, worth) {
                // Easy pickings: pieces with no warriors to guard them.
                (0, 1..) => 30 + worth.min(swords + 1) * 30,
                // Every piece of an enemy already made is a point.
                (1.., _) if hostile && swords >= 2 => 25 * swords.min(guarded + worth) - 25,
                _ => -40,
            };
        }
        if other == Some(Faction::Vagabond) {
            return if f.is_some_and(|f| gs.warriors_of(f) >= 2) { 8 } else { -30 };
        }
        let mine = f.map_or(0, |f| gs.warriors_of(f)) as i32;
        let theirs = g.faction_of(defender).map_or(0, |ef| gs.warriors_of(ef)) as i32;
        let worth = g
            .faction_of(defender)
            .map_or(0, |ef| i32::from(gs.buildings_of(ef)) + i32::from(gs.tokens_of(ef)));
        if mine > theirs {
            20 + worth * 15
        } else if mine >= 2 {
            worth * 8 - 10
        } else {
            -40
        }
    };
    match a {
        Action::Battle { glade, defender }
        | Action::EdictBattle { glade, defender, .. }
        | Action::WarBurrow { glade, defender, .. } => fight(*glade, *defender),
        // Don't throw good cards, or a useless one, on the pile.
        Action::Rally { card, .. } => {
            if g.supporters_full() {
                return -50;
            }
            let face = sk.get(*card).map_or(0, |f| f.0);
            let spare = g.hand(seat).len() > crate::HAND_LIMIT;
            if spare { 12 } else { -2 * card_value(face) }
        }
        Action::Drill { card } => -2 * card_value(card.face),
        // Walk somewhere unrest could be organised next.
        Action::RaidMove { step } => {
            let calm = !g.restless(step.to);
            let more = alliance::raids_left(g) > 1;
            let kept = g.glades[step.from as usize].warriors_of(Faction::Alliance) > step.count;
            if calm && more && step.count == 1 && kept { 12 } else { 0 }
        }
        // Dominance only when it is already won or nearly.
        Action::Activate { .. } | Action::TakeDominance { .. } | Action::Coalition { .. } => {
            -10_000
        }
        Action::Aid { card, .. } => 12 - 3 * sk.get(*card).map_or(0, |f| card_value(f.0)),
        // What these bring is only seen once the table has turned the card.
        Action::Explore => 110,
        Action::Lift { .. } => 22,
        Action::Quest { .. } => 45,
        Action::Next => 1,
        _ => 0,
    }
}

pub fn choose(g: &Briarwood, sk: &SeatKnowledge) -> Option<Action> {
    let seat = sk.seat;
    let legal = legal(g, sk);
    if legal.is_empty() {
        return None;
    }
    // Reactions with a clear answer.
    match g.prompts.first() {
        Some(Prompt::Ambush { .. } | Prompt::Foil { .. }) => {
            return legal
                .iter()
                .find(|a| matches!(a, Action::Ambush { .. }))
                .or(legal.first())
                .cloned();
        }
        Some(Prompt::Effects { .. }) => {
            return legal
                .iter()
                .max_by_key(|a| match a {
                    Action::Effects { cards } => cards.len(),
                    _ => 0,
                })
                .cloned();
        }
        Some(Prompt::Mend { .. }) => {
            return legal
                .iter()
                .filter(|a| matches!(a, Action::Mend { .. }))
                .min_by_key(|a| match a {
                    Action::Mend { card } => card_value(card.face),
                    _ => 0,
                })
                .or(legal.first())
                .cloned();
        }
        Some(Prompt::Outcry { .. }) => {
            return legal
                .iter()
                .min_by_key(|a| match a {
                    Action::Outcry { card, .. } => sk.get(*card).map_or(0, |f| card_value(f.0)),
                    _ => i32::MAX,
                })
                .cloned();
        }
        Some(Prompt::Damage { .. } | Prompt::Capacity { .. }) => {
            return legal
                .iter()
                .max_by_key(|a| try_act(g, sk, a).map_or(i32::MIN, |after| eval(&after, seat)))
                .cloned();
        }
        Some(Prompt::Trim { .. }) => {
            return legal
                .iter()
                .min_by_key(|a| match a {
                    Action::Trim { cards } => cards.iter().map(|p| card_value(p.face)).sum::<i32>(),
                    _ => i32::MAX,
                })
                .cloned();
        }
        Some(Prompt::Discard { .. }) => {
            return legal
                .iter()
                .min_by_key(|a| match a {
                    Action::Discard { cards } => {
                        cards.iter().map(|p| card_value(p.face)).sum::<i32>()
                    }
                    _ => i32::MAX,
                })
                .cloned();
        }
        _ => {}
    }
    if let Phase::Setup { step: Setup::Keep { .. } } = g.phase {
        let face = |c: &CardRef| sk.get(*c).map_or(0, |f| card_value(f.0));
        return legal
            .iter()
            .min_by_key(|a| match a {
                Action::KeepThree { back } => back.iter().map(face).sum::<i32>(),
                _ => i32::MAX,
            })
            .cloned();
    }
    if let Phase::Setup { step: Setup::Pick { left } } = &g.phase {
        // The first to pick takes the Marquise: it is the simpler faction to learn against.
        let _ = left;
        return legal.into_iter().next();
    }
    let mut best: Option<(i32, Action)> = None;
    for a in legal {
        let Some(after) = try_act(g, sk, &a) else { continue };
        // A card it would have to give the Alliance for this.
        let outcry = after
            .prompts
            .iter()
            .filter(|p| matches!(p, Prompt::Outcry { seat: s, .. } if *s == seat))
            .count() as i32;
        let s = eval(&after, seat) + bonus(g, sk, &a) - 14 * outcry;
        if best.as_ref().is_none_or(|(b, _)| s > *b) {
            best = Some((s, a));
        }
    }
    best.map(|(_, a)| a)
}
