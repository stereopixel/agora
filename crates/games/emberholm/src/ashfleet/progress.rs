//! A8–A9: playing progress cards. Each kind's choices travel in `Use { at, seat, pay }`:
//!
//! | kind | `at` | `seat` | `pay` |
//! |---|---|---|---|
//! | Wharf | the rivals offered a card | | one resource for each, same order |
//! | Broker, Informer, Turncoat | | the rival | |
//! | Factor | hex | | |
//! | Convoy, Hoard, Levy | the good | | |
//! | Tithe | hex | | |
//! | Envoy | side to remove, then (own road) where it goes | | |
//! | Plot | corner of the rival guard | | |
//! | Augury | the two production dice | | |
//! | Mason | corner of the city | | |
//! | Surveyor | the two hexes | | |
//! | Kiln | corner of the settlement | | the cost |
//! | Armourer | up to two guards' corners | | |

use super::rules::{GUARDS_PER_RANK, KILN_COST, Progress, progress_of};
use super::{AshEvent, AshPending, AshPhase, Ask, Next};
use crate::rules::{GOODS, RESOURCES, Terrain, hot, resource_of};
use crate::{Emberholm, Phase, Resume, Zone};
use agora_core::{CardRef, Ctx, PublicKnowledge, RuleResult, Seat, distinct, rule_error as err};

impl Emberholm {
    /// Rivals with more points than `seat` (A9.1 Broker, A9.2 Alliance).
    pub fn above(&self, seat: Seat, pk: &PublicKnowledge) -> Vec<Seat> {
        let mine = self.points(seat, pk);
        (0..self.seats).filter(|&s| s != seat && self.points(s, pk) > mine).collect()
    }

    /// A9.2 Envoy (TA5): a road or ship with nothing of its owner's at one end.
    pub fn open_route(&self, side: u8) -> bool {
        let m = self.map();
        let Some(owner) = m.sides.get(side as usize).and_then(|_| self.route_of(side)) else {
            return false;
        };
        let s = &m.sides[side as usize];
        [s.a, s.b].iter().any(|&c| {
            let mine_here = self.buildings[c as usize].is_some_and(|b| b.owner == owner)
                || self.holds(c, owner)
                || m.corners[c as usize]
                    .sides
                    .iter()
                    .any(|&o| o != side && self.route_of(o) == Some(owner));
            !mine_here
        })
    }

    /// A9.2 Envoy: lift the open route on `side`; its owner may put it back elsewhere as the
    /// same kind of route (`to`).
    fn envoy(&mut self, side: u8, to: Option<u8>) -> RuleResult<()> {
        let road = self.roads[side as usize].is_some();
        let owner = self.lift_route(side);
        if let (Some(to), Some(o)) = (to, owner) {
            if road {
                if !self.can_road(o, to) {
                    return Err(err("bad_side", "the road can't go there"));
                }
                self.roads[to as usize] = Some(o);
            } else {
                let mut put = Err(err("bad_side", "the ship can't go there"));
                for m in self.modules() {
                    put = m.put_route(self, o, to);
                    if put.is_ok() {
                        break;
                    }
                }
                put?;
            }
        }
        self.update_longest();
        Ok(())
    }

    /// Hexes of `terrain` touching `seat`'s buildings (A9.3 Paddies, Quarry).
    fn touching(&self, seat: Seat, terrain: Terrain) -> usize {
        let m = self.map();
        (0..m.hexes.len())
            .filter(|&h| {
                self.terrain[h] == terrain
                    && m.hexes[h]
                        .corners
                        .iter()
                        .any(|&c| self.buildings[c as usize].is_some_and(|b| b.owner == seat))
            })
            .count()
    }

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn check_use(
        &self,
        seat: Seat,
        card: CardRef,
        kind: Progress,
        at: &[u8],
        who: Option<Seat>,
        pay: &[CardRef],
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if seat != self.current {
            return Err(err("not_your_turn", "play progress cards on your turn (A8.4)"));
        }
        match (&self.phase, kind) {
            (Phase::Roll, Progress::Augury) | (Phase::Main, _) => {}
            _ => return Err(err("wrong_phase", "progress cards are played after the roll (A8.4)")),
        }
        if kind == Progress::Augury && self.phase != Phase::Roll {
            return Err(err("before_roll", "Augury is played before the roll"));
        }
        if !self.zones.contains(Zone::Held(seat), card) {
            return Err(err("not_yours", "that card isn't yours"));
        }
        if pk.get(card).is_some_and(|id| progress_of(id) != Some(kind)) {
            return Err(err("wrong_card", "that card is a different kind"));
        }
        let rival = |s: Option<Seat>| s.filter(|&s| s != seat && s < self.seats);
        let a = self.a();
        let m = self.map();
        let mut shown = Self::hidden(&[card], pk);
        match kind {
            Progress::Charter | Progress::Press => {
                return Err(err("point_card", "point cards are shown when drawn (A8.3)"));
            }
            Progress::Wharf => {
                if at.len() != pay.len()
                    || !distinct(at)
                    || at.iter().any(|&s| rival(Some(s)).is_none())
                {
                    return Err(err("bad_wharf", "offer one resource to each rival you choose"));
                }
                self.own(Zone::Hand(seat), pay)?;
                shown.extend(Self::hidden(pay, pk));
            }
            Progress::Broker => match rival(who) {
                Some(s) if self.above(seat, pk).contains(&s) && !self.hand(s).is_empty() => {}
                _ => return Err(err("bad_seat", "choose a rival with more points and cards")),
            },
            Progress::Informer => match rival(who) {
                Some(s) if !self.held(s).is_empty() => {}
                _ => return Err(err("bad_seat", "choose a rival holding progress cards")),
            },
            Progress::Turncoat => match rival(who) {
                Some(s) if a.guards.iter().flatten().any(|g| g.owner == s) => {}
                _ => return Err(err("bad_seat", "choose a rival with a guard")),
            },
            Progress::Factor => {
                let [h] = at[..] else { return Err(err("bad_hex", "choose a hex")) };
                let ok = (h as usize) < m.hexes.len()
                    && self.terrain[h as usize].yields().is_some()
                    && m.hexes[h as usize]
                        .corners
                        .iter()
                        .any(|&c| self.buildings[c as usize].is_some_and(|b| b.owner == seat));
                if !ok {
                    return Err(err("bad_hex", "the Factor goes on a land hex by your building"));
                }
            }
            Progress::Convoy => {
                if !matches!(at, [g] if (*g as usize) < GOODS) {
                    return Err(err("bad_good", "name one good"));
                }
            }
            Progress::Hoard => {
                if !matches!(at, [g] if (*g as usize) < RESOURCES) {
                    return Err(err("bad_good", "name a resource"));
                }
            }
            Progress::Levy => {
                if !matches!(at, [g] if (RESOURCES..GOODS).contains(&(*g as usize))) {
                    return Err(err("bad_good", "name a commodity"));
                }
            }
            Progress::Tithe => {
                if self.thief_locked() {
                    return Err(err(
                        "robber_locked",
                        "the robber stays put until the fleet lands (A6.6)",
                    ));
                }
                let [h] = at[..] else { return Err(err("bad_hex", "choose a hex")) };
                if h as usize >= m.hexes.len()
                    || h == self.robber
                    || !self.terrain[h as usize].is_land()
                {
                    return Err(err("bad_hex", "the robber must move to another land hex"));
                }
            }
            Progress::Envoy => {
                let Some(&side) = at.first() else { return Err(err("bad_side", "choose a route")) };
                if at.len() > 2 || !self.open_route(side) {
                    return Err(err("bad_side", "choose an open road or ship (A9.2)"));
                }
                if at.len() == 2 && self.route_of(side) != Some(seat) {
                    return Err(err("bad_side", "only your own route moves"));
                }
                if let [_, to] = at {
                    if *to == side || *to as usize >= m.sides.len() {
                        return Err(err("bad_side", "put it on another free side"));
                    }
                    // Judged with the route lifted, as it will be.
                    self.clone().envoy(side, Some(*to))?;
                }
            }
            Progress::Plot => {
                let [c] = at[..] else { return Err(err("bad_corner", "choose a guard")) };
                let joined = (c as usize) < m.corners.len()
                    && m.corners[c as usize].sides.iter().any(|&s| self.route_of(s) == Some(seat));
                if !self.rival_guard(c, seat) || !joined {
                    return Err(err(
                        "bad_corner",
                        "choose a rival guard on your roads or ships (A9.2)",
                    ));
                }
            }
            Progress::Arsonist | Progress::Alliance | Progress::Rally | Progress::Hoist => {
                if kind == Progress::Hoist && a.hoist {
                    return Err(err("hoist", "one Hoist per improvement"));
                }
            }
            Progress::Augury => {
                if !matches!(at, [y, r] if (1..=6).contains(y) && (1..=6).contains(r)) {
                    return Err(err("bad_dice", "choose both production dice"));
                }
            }
            Progress::Mason => {
                let [c] = at[..] else { return Err(err("bad_corner", "choose a city")) };
                if !self.palisade_corners(seat).contains(&c) {
                    return Err(err("bad_corner", "a palisade goes under one of your cities"));
                }
            }
            Progress::Surveyor => {
                let [x, y] = at[..] else { return Err(err("bad_hex", "choose two hexes")) };
                let ok = |h: u8| {
                    self.tokens
                        .get(h as usize)
                        .copied()
                        .flatten()
                        .is_some_and(|t| !hot(t) && t != 2 && t != 12)
                };
                if x == y || !ok(x) || !ok(y) {
                    return Err(err("bad_hex", "swap two tokens, not 2, 12, 6 or 8 (A9.3)"));
                }
            }
            Progress::Paddies | Progress::Quarry => {}
            Progress::Kiln => {
                let [c] = at[..] else { return Err(err("bad_corner", "choose a settlement")) };
                if !self.can_city(seat, c) {
                    return Err(err("bad_corner", "a city replaces one of your settlements"));
                }
                shown.extend(self.paying(Zone::Hand(seat), pay, &KILN_COST, pk)?);
            }
            Progress::Pathfinders => {}
            Progress::Armourer => {
                if at.is_empty() || at.len() > 2 || !distinct(at) {
                    return Err(err("bad_corner", "choose one or two guards"));
                }
                if at.iter().any(|&c| self.promotion(seat, c).is_none()) {
                    return Err(err("no_promotion", "those guards can't be promoted now"));
                }
                if at.len() == 2 {
                    let r: Vec<u8> =
                        at.iter().filter_map(|&c| a.guard(c).map(|g| g.rank + 1)).collect();
                    if r[0] == r[1] && a.on_board(seat, r[0]) + 2 > GUARDS_PER_RANK {
                        return Err(err("no_promotion", "not enough guards of that rank"));
                    }
                }
            }
        }
        Ok(shown)
    }

    #[allow(clippy::too_many_arguments)]
    pub(crate) fn apply_use(
        &mut self,
        seat: Seat,
        card: CardRef,
        declared: Progress,
        at: &[u8],
        who: Option<Seat>,
        pay: &[CardRef],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let kind = pk.get(card).and_then(progress_of).ok_or_else(|| err("hidden", "not shown"))?;
        if kind != declared {
            return Err(err("wrong_card", "that card is a different kind"));
        }
        // A8.4: played cards go under their deck.
        self.zones.move_card(card, Zone::Held(seat), Zone::Progress(kind.track() as u8))?;
        self.ash_log(AshEvent::Used { seat, kind });
        let answer =
            |ask: Ask, owed: Vec<u8>| Phase::Ash(AshPhase::Answer { ask, owed, next: Next::Main });
        match kind {
            Progress::Charter | Progress::Press => {}
            Progress::Wharf => {
                let mut owed = vec![0u8; self.seats as usize];
                let mut swap = vec![None; self.seats as usize];
                for (&s, &c) in at.iter().zip(pay) {
                    if pk.get(c).and_then(resource_of).is_none_or(|g| g as usize >= RESOURCES) {
                        return Err(err("wrong_cards", "offer resources (A9.1)"));
                    }
                    if !self.hand(s).is_empty() {
                        owed[s as usize] = 1;
                        swap[s as usize] = Some(c);
                    }
                }
                if owed.iter().any(|&o| o > 0) {
                    self.phase = answer(
                        Ask::Owe { by: seat, goods: vec![5, 6, 7], swap, short: vec![] },
                        owed,
                    );
                }
            }
            Progress::Broker | Progress::Informer => {
                let s = who.unwrap_or(seat);
                let (zone, ask) = match kind {
                    Progress::Broker => (Zone::Hand(s), Ask::Broker { from: s }),
                    _ => (Zone::Held(s), Ask::Inform { from: s }),
                };
                ctx.reveal_to(seat, self.zones.cards(zone).to_vec());
                self.pending = Some(crate::Pending::Ash(AshPending::Reveal { ask, seat }));
            }
            Progress::Turncoat => {
                let s = who.unwrap_or(seat);
                let mine: Vec<u8> = (0..self.a().guards.len() as u8)
                    .filter(|&c| self.a().guard(c).is_some_and(|g| g.owner == s))
                    .collect();
                let mut owed = vec![0u8; self.seats as usize];
                owed[s as usize] = 1;
                self.phase = answer(Ask::Surrender { by: seat }, owed);
                if let [only] = mine[..] {
                    // Nothing to choose: give it up at once.
                    return self.ash_apply(
                        s,
                        &super::AshAction::Surrender { corner: only },
                        pk,
                        ctx,
                    );
                }
            }
            Progress::Factor => {
                self.a_mut()?.factor = Some((seat, at[0]));
                self.ash_log(AshEvent::Factor { seat, hex: at[0] });
            }
            Progress::Convoy => self.a_mut()?.convoy = Some(at[0]),
            Progress::Hoard | Progress::Levy => {
                let n = if kind == Progress::Hoard { 2 } else { 1 };
                let owed: Vec<u8> = (0..self.seats)
                    .map(|s| if s == seat { 0 } else { n.min(self.hand(s).len() as u8) })
                    .collect();
                if owed.iter().any(|&o| o > 0) {
                    self.phase = answer(
                        Ask::Owe { by: seat, goods: vec![at[0]], swap: vec![], short: vec![] },
                        owed,
                    );
                }
            }
            Progress::Tithe => {
                self.robber = at[0];
                self.log(crate::Event::Robber { seat, hex: at[0] });
                let victims = self.victims(seat, at[0]);
                self.steal_each(seat, &victims, Resume::Main, ctx)?;
            }
            Progress::Envoy => self.envoy(at[0], at.get(1).copied())?,
            Progress::Plot => {
                let c = at[0];
                let g = self.a_mut()?.guards[c as usize]
                    .take()
                    .ok_or_else(|| err("bad_corner", "no guard"))?;
                self.displace(seat, c, g)?;
                self.update_longest();
            }
            Progress::Arsonist => {
                let mine = self.points(seat, pk);
                let owed: Vec<u8> = (0..self.seats)
                    .map(|s| {
                        if s != seat && self.points(s, pk) >= mine {
                            (self.hand(s).len() / 2) as u8
                        } else {
                            0
                        }
                    })
                    .collect();
                if owed.iter().any(|&o| o > 0) {
                    self.phase = answer(Ask::Halve, owed);
                }
            }
            Progress::Alliance => {
                let above = self.above(seat, pk);
                let owed: Vec<u8> = (0..self.seats)
                    .map(|s| if above.contains(&s) { 2.min(self.hand(s).len() as u8) } else { 0 })
                    .collect();
                if owed.iter().any(|&o| o > 0) {
                    self.phase = answer(Ask::Gift { by: seat }, owed);
                }
            }
            Progress::Rally => {
                let corners: Vec<u8> = (0..self.a().guards.len() as u8)
                    .filter(|&c| self.a().guard(c).is_some_and(|g| g.owner == seat && !g.active))
                    .collect();
                for c in corners {
                    self.activate(seat, c)?;
                }
            }
            Progress::Hoist => self.a_mut()?.hoist = true,
            Progress::Augury => {
                ctx.random(6, 1);
                self.pending =
                    Some(crate::Pending::Ash(AshPending::Augury { dice: [at[0], at[1]] }));
            }
            Progress::Mason => {
                self.a_mut()?.palisades[at[0] as usize] = true;
                self.ash_log(AshEvent::Palisade { seat, at: at[0] });
            }
            Progress::Surveyor => {
                self.tokens.swap(at[0] as usize, at[1] as usize);
                self.ash_log(AshEvent::Swapped { a: at[0], b: at[1] });
            }
            Progress::Paddies | Progress::Quarry => {
                let (terrain, good) = match kind {
                    Progress::Paddies => (Terrain::Fields, 3),
                    _ => (Terrain::Mountain, 4),
                };
                let n = self.draw_bank(seat, good, 2 * self.touching(seat, terrain))?;
                let mut c = crate::rules::Counts::ZERO;
                c[good as usize] = n as u8;
                self.ash_log(AshEvent::Took { seat, cards: c });
            }
            Progress::Kiln => {
                self.pay(seat, pay, &KILN_COST, pk)?;
                self.buildings[at[0] as usize] =
                    Some(crate::rules::Building { owner: seat, city: true });
                self.log(crate::Event::Built { seat, piece: crate::Piece::City, at: at[0] });
                self.tell_built(seat, crate::Piece::City, at[0]);
            }
            Progress::Pathfinders => {
                if self.free_route(seat) {
                    self.phase = Phase::Roads { left: 2, resume: Resume::Main };
                }
            }
            Progress::Armourer => {
                for &c in at {
                    self.promote(seat, c)?;
                }
            }
        }
        Ok(())
    }
}
