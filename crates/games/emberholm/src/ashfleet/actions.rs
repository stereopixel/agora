//! Checking and applying Ashfleet's actions (A3–A7), except progress cards (`progress.rs`).

use super::rules::{
    ACTIVATE_COST, GUARD_COST, GUARDS_PER_RANK, HELD_LIMIT, MAX_LEVEL, PALISADE_COST, PALISADES,
    PROMOTE_COST, Track, improvement_cost,
};
use super::{AshAction, AshEvent, AshPending, AshPhase, Ask, Guard, Next};
use crate::rules::{Counts, RESOURCES, resource_of};
use crate::{Emberholm, Phase, Resume, Zone, counts_of, total};
use agora_core::{CardRef, Ctx, PublicKnowledge, RuleError, RuleResult, Seat, rule_error as err};

impl Emberholm {
    // ---- where things may go ----------------------------------------------------------

    /// A5.2: empty corners joined to `seat`'s routes.
    pub fn raise_corners(&self, seat: Seat) -> Vec<u8> {
        let m = self.map();
        (0..m.corners.len() as u8)
            .filter(|&c| {
                self.empty(c)
                    && m.corners[c as usize].sides.iter().any(|&s| self.route_of(s) == Some(seat))
            })
            .collect()
    }

    /// A4.2: `seat`'s cities without a palisade, while it has one to place.
    pub fn palisade_corners(&self, seat: Seat) -> Vec<u8> {
        let a = self.a();
        let placed =
            (0..a.palisades.len()).filter(|&c| a.palisades[c] && self.owns(seat, c as u8)).count();
        if placed >= PALISADES as usize {
            return vec![];
        }
        (0..self.buildings.len() as u8)
            .filter(|&c| {
                self.buildings[c as usize].is_some_and(|b| b.owner == seat && b.city)
                    && !a.palisades[c as usize]
            })
            .collect()
    }

    /// Corners reachable from `from` along `seat`'s routes, passing only through corners free of
    /// rivals' pieces (A5.4). Excludes `from`.
    pub fn reachable(&self, seat: Seat, from: u8) -> Vec<u8> {
        let m = self.map();
        let mut seen = vec![false; m.corners.len()];
        seen[from as usize] = true;
        let mut stack = vec![from];
        let mut out = Vec::new();
        while let Some(c) = stack.pop() {
            for &s in &m.corners[c as usize].sides {
                if self.route_of(s) != Some(seat) {
                    continue;
                }
                let side = &m.sides[s as usize];
                let o = if side.a == c { side.b } else { side.a };
                if seen[o as usize] {
                    continue;
                }
                seen[o as usize] = true;
                out.push(o);
                let rival = self.buildings[o as usize].is_some_and(|b| b.owner != seat)
                    || self.rival_guard(o, seat);
                if !rival {
                    stack.push(o);
                }
            }
        }
        out.sort_unstable();
        out
    }

    fn empty(&self, corner: u8) -> bool {
        self.buildings[corner as usize].is_none() && !self.occupied(corner)
    }

    /// A5.4, TA3: a guard may move or retreat to `corner`: nothing stands there, and it is a
    /// place to build or open water.
    fn room(&self, corner: u8) -> bool {
        self.buildings[corner as usize].is_none()
            && self.a().guard(corner).is_none()
            && (self.afloat(corner) || !self.occupied(corner))
    }

    /// A5.5, TA4: every `(hex, victim)` a guard on `corner` may chase a thief to.
    pub fn chases(&self, seat: Seat, corner: u8) -> Vec<(u8, Option<Seat>)> {
        if self.thief_locked() {
            return vec![];
        }
        let near = &self.map().corners[corner as usize].hexes;
        let mut out = Vec::new();
        for hex in 0..self.map().hexes.len() as u8 {
            let Some(from) = self.thief_from(hex) else { continue };
            if from == hex || !near.contains(&from) {
                continue;
            }
            let victims = (0..self.seats).map(Some).chain([None]);
            out.extend(
                victims.filter(|&v| self.check_thief(seat, hex, v).is_ok()).map(|v| (hex, v)),
            );
        }
        out
    }

    /// A5.4: every move and displacement `seat`'s ready guards can make, `(from, to)`.
    pub fn guard_moves(&self, seat: Seat) -> Vec<(u8, u8)> {
        let a = self.a();
        let mut out = Vec::new();
        for from in 0..a.guards.len() as u8 {
            let Some(g) = a.guard(from) else { continue };
            if g.owner != seat || !a.ready(from) {
                continue;
            }
            for to in self.reachable(seat, from) {
                let ok = match a.guard(to) {
                    None => self.room(to),
                    Some(r) => r.owner != seat && r.rank < g.rank,
                };
                if ok {
                    out.push((from, to));
                }
            }
        }
        out
    }

    /// A5.4: where a guard displaced from `from` may retreat, along its owner's roads.
    pub fn retreats(&self, owner: Seat, from: u8) -> Vec<u8> {
        self.reachable(owner, from).into_iter().filter(|&c| self.room(c)).collect()
    }

    /// A5.2: the rank a promotion of this guard reaches, if it may be promoted now.
    pub(crate) fn promotion(&self, seat: Seat, corner: u8) -> Option<u8> {
        let a = self.a();
        let g = a.guard(corner).filter(|g| g.owner == seat)?;
        let next = g.rank + 1;
        let ok = next <= 3
            && (next < 3 || a.level(seat, Track::Politics) >= 3)
            && a.on_board(seat, next) < GUARDS_PER_RANK
            && !a.promoted.contains(&corner);
        ok.then_some(next)
    }

    /// A3.1, A3.4: what the next level of `track` costs `seat` now, or why it can't.
    pub fn improvement(&self, seat: Seat, track: Track) -> RuleResult<Counts> {
        let a = self.a();
        let level = a.level(seat, track);
        if level >= MAX_LEVEL {
            return Err(err("top_level", "that track is complete"));
        }
        if self.cities(seat) == 0 {
            return Err(err("no_city", "you need a city to improve (A3.2)"));
        }
        if level + 1 >= 4 && self.open_cities(seat).is_empty() {
            return Err(err("no_spot", "levels 4 and 5 need a city without a metropolis (A3.4)"));
        }
        let mut cost = improvement_cost(track, level + 1);
        if a.hoist {
            cost[track.commodity() as usize] -= 1;
        }
        Ok(cost)
    }

    /// A3.4: whether reaching `level` on `track` wins its metropolis.
    pub fn wins_metropolis(&self, seat: Seat, track: Track, level: u8) -> bool {
        let a = self.a();
        match a.metropolises[track.index()] {
            None => level >= 4,
            Some(c) => {
                let holder = self.buildings[c as usize].map(|b| b.owner);
                level == 5 && holder != Some(seat) && holder.is_none_or(|h| a.level(h, track) < 5)
            }
        }
    }

    // ---- checks (no faces needed) ---------------------------------------------------

    pub(crate) fn ash_check(
        &self,
        seat: Seat,
        act: &AshAction,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if self.ash.is_none() {
            return Err(err("not_in_game", "that's an Ashfleet action"));
        }
        let on_turn = seat == self.current;
        let main = self.phase == Phase::Main && on_turn;
        let hand = Zone::Hand(seat);
        let a = self.a();
        if let Phase::Ash(AshPhase::Answer { ask, owed, .. }) = &self.phase {
            if owed[seat as usize] == 0 {
                return Err(err("not_your_turn", "you owe nothing"));
            }
            return self.check_answer(seat, ask, owed[seat as usize], act, pk);
        }
        match act {
            AshAction::Palisade { corner, pay } if main => {
                if !self.palisade_corners(seat).contains(corner) {
                    return Err(err(
                        "bad_corner",
                        "a palisade goes under one of your cities (A4.2)",
                    ));
                }
                self.paying(hand, pay, &PALISADE_COST, pk)
            }
            AshAction::Improve { track, pay, metropolis } if main => {
                let cost = self.improvement(seat, *track)?;
                let level = a.level(seat, *track) + 1;
                match (self.wins_metropolis(seat, *track, level), metropolis) {
                    (true, Some(c)) if self.open_cities(seat).contains(c) => {}
                    (true, _) => {
                        return Err(err("metropolis", "choose a city for the metropolis (A3.4)"));
                    }
                    (false, None) => {}
                    (false, Some(_)) => return Err(err("metropolis", "no metropolis to place")),
                }
                self.paying(hand, pay, &cost, pk)
            }
            AshAction::Raise { corner, pay } if main => {
                if a.on_board(seat, 1) >= GUARDS_PER_RANK {
                    return Err(err("no_guard", "both your militia are out (A5.1)"));
                }
                if !self.raise_corners(seat).contains(corner) {
                    return Err(err("bad_corner", "a guard goes on an empty corner on your roads"));
                }
                self.paying(hand, pay, &GUARD_COST, pk)
            }
            AshAction::Promote { corner, pay } if main => {
                if self.promotion(seat, *corner).is_none() {
                    return Err(err("no_promotion", "that guard can't be promoted now (A5.2)"));
                }
                self.paying(hand, pay, &PROMOTE_COST, pk)
            }
            AshAction::Activate { corner, pay } if main => {
                match a.guard(*corner) {
                    Some(g) if g.owner == seat && !g.active => {}
                    _ => return Err(err("bad_corner", "activate one of your idle guards")),
                }
                self.paying(hand, pay, &ACTIVATE_COST, pk)
            }
            AshAction::Move { from, to } if main => {
                if !self.guard_moves(seat).contains(&(*from, *to)) {
                    return Err(err("bad_move", "that guard can't go there (A5.4)"));
                }
                Ok(vec![])
            }
            AshAction::Chase { corner, hex, victim } if main => {
                if self.thief_locked() {
                    return Err(err(
                        "robber_locked",
                        "the robber stays put until the fleet lands (A6.6)",
                    ));
                }
                let m = self.map();
                let near = (*corner as usize) < m.corners.len()
                    && self
                        .thief_from(*hex)
                        .is_some_and(|h| m.corners[*corner as usize].hexes.contains(&h));
                if !a.guard(*corner).is_some_and(|g| g.owner == seat) || !a.ready(*corner) || !near
                {
                    return Err(err(
                        "bad_guard",
                        "a ready guard next to the robber (or the corsair) chases it (A5.5, TA4)",
                    ));
                }
                self.check_thief(seat, *hex, *victim)?;
                Ok(vec![])
            }
            AshAction::Drop { card } if main => {
                if self.held(seat).len() <= HELD_LIMIT {
                    return Err(err("under_limit", "you may keep your cards"));
                }
                self.own(Zone::Held(seat), &[*card])?;
                Ok(vec![])
            }
            AshAction::Use { card, kind, at, seat: who, pay } => {
                self.check_use(seat, *card, *kind, at, *who, pay, pk)
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn check_answer(
        &self,
        seat: Seat,
        ask: &Ask,
        owe: u8,
        act: &AshAction,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        let hand = Zone::Hand(seat);
        match (ask, act) {
            (Ask::Pillage, AshAction::Pillage { corner }) => {
                match self.open_cities(seat).contains(corner) {
                    true => Ok(vec![]),
                    false => Err(err("bad_corner", "choose one of your cities (not a metropolis)")),
                }
            }
            (Ask::Defend, AshAction::Pick { track }) => {
                match self.zones.is_empty(Zone::Progress(*track as u8)) {
                    true => Err(err("deck_empty", "that deck is empty")),
                    false => Ok(vec![]),
                }
            }
            (Ask::Overflow, AshAction::Drop { card }) => {
                self.own(Zone::Held(seat), &[*card])?;
                Ok(vec![])
            }
            (Ask::Cistern, AshAction::Take { good }) => {
                if *good as usize >= RESOURCES || self.bank(*good) == 0 {
                    return Err(err("bank_empty", "take a resource the bank has"));
                }
                Ok(vec![])
            }
            (Ask::Retreat { .. }, AshAction::Retreat { corner }) => {
                match self.ask_retreats().contains(corner) {
                    true => Ok(vec![]),
                    false => Err(err("bad_corner", "retreat along your roads to an empty corner")),
                }
            }
            (Ask::Surrender { .. }, AshAction::Surrender { corner }) => {
                match self.a().guard(*corner).is_some_and(|g| g.owner == seat) {
                    true => Ok(vec![]),
                    false => Err(err("bad_corner", "choose one of your guards")),
                }
            }
            (Ask::Recruit { .. }, AshAction::Recruit { corner }) => match corner {
                None => Ok(vec![]),
                Some(c) if self.raise_corners(seat).contains(c) => Ok(vec![]),
                Some(_) => Err(err("bad_corner", "a guard goes on an empty corner on your roads")),
            },
            (Ask::Gift { .. } | Ask::Halve, AshAction::Give { cards }) => {
                if cards.len() != owe as usize {
                    return Err(err("give_count", format!("give exactly {owe}")));
                }
                self.own(hand, cards)?;
                Ok(Self::hidden(cards, pk))
            }
            (Ask::Owe { goods, .. }, AshAction::Give { cards }) => {
                if cards.len() > owe as usize {
                    return Err(err("give_count", format!("give at most {owe}")));
                }
                self.own(hand, cards)?;
                // Cards everyone knows are owed must be among them.
                let known_owed = self
                    .hand(seat)
                    .iter()
                    .filter(|&&c| !cards.contains(&c))
                    .filter(|&&c| {
                        pk.get(c).and_then(resource_of).is_some_and(|g| goods.contains(&g))
                    })
                    .count();
                if cards.len() < owe as usize && known_owed > 0 {
                    return Err(err("hold_back", "you have more of those"));
                }
                Ok(Self::hidden(cards, pk))
            }
            (Ask::Inform { from }, AshAction::Grab { cards }) => {
                if cards.len() != 1 {
                    return Err(err("grab_count", "take one card"));
                }
                self.own(Zone::Held(*from), cards)?;
                Ok(vec![])
            }
            (Ask::Broker { from }, AshAction::Grab { cards }) => {
                if cards.len() != (owe as usize).min(self.hand(*from).len()) {
                    return Err(err("grab_count", "take two cards"));
                }
                self.own(Zone::Hand(*from), cards)?;
                Ok(vec![])
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    /// The retreat options of the guard the current answer is about.
    pub fn ask_retreats(&self) -> Vec<u8> {
        match &self.phase {
            Phase::Ash(AshPhase::Answer { ask: Ask::Retreat { from, guard }, .. }) => {
                self.retreats(guard.owner, *from)
            }
            _ => vec![],
        }
    }

    // ---- applying -------------------------------------------------------------------

    pub(crate) fn ash_apply(
        &mut self,
        seat: Seat,
        act: &AshAction,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if let Phase::Ash(AshPhase::Answer { ask, owed, next }) = self.phase.clone() {
            return self.apply_answer(seat, ask, owed, next, act, pk, ctx);
        }
        match act {
            AshAction::Palisade { corner, pay } => {
                self.pay(seat, pay, &PALISADE_COST, pk)?;
                self.a_mut()?.palisades[*corner as usize] = true;
                self.ash_log(AshEvent::Palisade { seat, at: *corner });
            }
            AshAction::Improve { track, pay, metropolis } => {
                let cost = self.improvement(seat, *track)?;
                self.pay(seat, pay, &cost, pk)?;
                let level = self.a().level(seat, *track) + 1;
                let wins = self.wins_metropolis(seat, *track, level);
                let a = self.a_mut()?;
                a.levels[seat as usize][track.index()] = level;
                a.hoist = false;
                self.ash_log(AshEvent::Improved { seat, track: *track, level });
                if wins && let Some(c) = metropolis {
                    self.a_mut()?.metropolises[track.index()] = Some(*c);
                    self.ash_log(AshEvent::Metropolis { seat, track: *track, at: *c });
                }
            }
            AshAction::Raise { corner, pay } => {
                self.pay(seat, pay, &GUARD_COST, pk)?;
                self.a_mut()?.guards[*corner as usize] =
                    Some(Guard { owner: seat, rank: 1, active: false });
                self.ash_log(AshEvent::Raised { seat, at: *corner });
                self.update_longest();
            }
            AshAction::Promote { corner, pay } => {
                self.pay(seat, pay, &PROMOTE_COST, pk)?;
                self.promote(seat, *corner)?;
            }
            AshAction::Activate { corner, pay } => {
                self.pay(seat, pay, &ACTIVATE_COST, pk)?;
                self.activate(seat, *corner)?;
            }
            AshAction::Move { from, to } => {
                let a = self.a_mut()?;
                let mut g =
                    a.guards[*from as usize].take().ok_or_else(|| err("bad_move", "no guard"))?;
                g.active = false;
                let rival = a.guards[*to as usize].replace(g);
                // It keeps what it did this turn.
                for list in [&mut a.fresh, &mut a.promoted] {
                    list.retain(|&c| c != *to);
                    for c in list.iter_mut().filter(|c| **c == *from) {
                        *c = *to;
                    }
                }
                match rival {
                    None => self.ash_log(AshEvent::Moved { seat, from: *from, to: *to }),
                    Some(r) => self.displace(seat, *to, r)?,
                }
                self.update_longest();
            }
            AshAction::Chase { corner, hex, victim } => {
                if let Some(g) = self.a_mut()?.guards[*corner as usize].as_mut() {
                    g.active = false;
                }
                self.move_thief(seat, *hex, *victim, Resume::Main, ctx)?;
            }
            AshAction::Drop { card } => self.drop_progress(seat, *card)?,
            AshAction::Use { card, kind, at, seat: who, pay } => {
                self.apply_use(seat, *card, *kind, at, *who, pay, pk, ctx)?;
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }

    pub(crate) fn promote(&mut self, seat: Seat, corner: u8) -> RuleResult<()> {
        let rank =
            self.promotion(seat, corner).ok_or_else(|| err("no_promotion", "can't promote"))?;
        let a = self.a_mut()?;
        if let Some(g) = a.guards[corner as usize].as_mut() {
            g.rank = rank;
        }
        a.promoted.push(corner);
        self.ash_log(AshEvent::Promoted { seat, at: corner, rank });
        Ok(())
    }

    pub(crate) fn activate(&mut self, seat: Seat, corner: u8) -> RuleResult<()> {
        let a = self.a_mut()?;
        if let Some(g) = a.guards[corner as usize].as_mut() {
            g.active = true;
        }
        a.fresh.push(corner);
        self.ash_log(AshEvent::Activated { seat, at: corner });
        Ok(())
    }

    /// A5.4: the rival guard `r` was pushed off `at`; it retreats (its owner chooses) or leaves.
    pub(crate) fn displace(&mut self, seat: Seat, at: u8, r: Guard) -> RuleResult<()> {
        let options = self.retreats(r.owner, at);
        match options[..] {
            [] => {
                self.ash_log(AshEvent::Displaced { seat, at, owner: r.owner, to: None });
            }
            [only] => {
                self.a_mut()?.guards[only as usize] = Some(r);
                self.ash_log(AshEvent::Displaced { seat, at, owner: r.owner, to: Some(only) });
            }
            _ => {
                let mut owed = vec![0u8; self.seats as usize];
                owed[r.owner as usize] = 1;
                self.ash_log(AshEvent::Displaced { seat, at, owner: r.owner, to: None });
                self.phase = Phase::Ash(AshPhase::Answer {
                    ask: Ask::Retreat { from: at, guard: r },
                    owed,
                    next: Next::Main,
                });
            }
        }
        Ok(())
    }

    /// A8.2: a progress card goes back under its deck, unseen.
    pub(crate) fn drop_progress(&mut self, seat: Seat, card: CardRef) -> RuleResult<()> {
        let t = self.deck_of(card).ok_or_else(|| err("not_progress", "not a progress card"))?;
        self.zones.move_card(card, Zone::Held(seat), Zone::Progress(t as u8))?;
        self.ash_log(AshEvent::Dropped { seat });
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    fn apply_answer(
        &mut self,
        seat: Seat,
        ask: Ask,
        mut owed: Vec<u8>,
        next: Next,
        act: &AshAction,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let mut done = true;
        match (&ask, act) {
            (Ask::Pillage, AshAction::Pillage { corner }) => self.pillage(seat, *corner)?,
            (Ask::Defend, AshAction::Pick { track }) => {
                self.a_mut()?.picks[seat as usize] = Some(*track)
            }
            (Ask::Overflow, AshAction::Drop { card }) => {
                self.drop_progress(seat, *card)?;
                owed[seat as usize] -= 1;
                done = owed[seat as usize] == 0;
            }
            (Ask::Cistern, AshAction::Take { good }) => {
                self.draw_bank(seat, *good, 1)?;
                self.ash_log(AshEvent::Cistern { seat, good: *good });
            }
            (Ask::Retreat { guard, from }, AshAction::Retreat { corner }) => {
                self.a_mut()?.guards[*corner as usize] = Some(*guard);
                self.ash_log(AshEvent::Moved { seat, from: *from, to: *corner });
                self.update_longest();
            }
            (Ask::Surrender { by }, AshAction::Surrender { corner }) => {
                let g = self.a_mut()?.guards[*corner as usize]
                    .take()
                    .ok_or_else(|| err("bad_corner", "no guard"))?;
                self.ash_log(AshEvent::Removed { seat, at: *corner });
                self.update_longest();
                owed[seat as usize] = 0;
                return self.recruit_or(*by, g, next, pk, ctx);
            }
            (Ask::Recruit { rank, active }, AshAction::Recruit { corner }) => {
                if let Some(c) = corner {
                    self.a_mut()?.guards[*c as usize] =
                        Some(Guard { owner: seat, rank: *rank, active: *active });
                    self.ash_log(AshEvent::Raised { seat, at: *c });
                    self.update_longest();
                }
            }
            (Ask::Gift { by }, AshAction::Give { cards }) => {
                let c =
                    counts_of(cards, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                for &card in cards {
                    self.zones.move_card(card, Zone::Hand(seat), Zone::Hand(*by))?;
                }
                self.ash_log(AshEvent::Gave { from: seat, to: *by, cards: c });
            }
            (Ask::Halve, AshAction::Give { cards }) => {
                let c =
                    counts_of(cards, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                self.return_to_bank(seat, cards, pk)?;
                self.log(crate::Event::Discarded { seat, cards: c });
            }
            (Ask::Owe { by, goods, swap, short }, AshAction::Give { cards }) => {
                let c =
                    counts_of(cards, |c| pk.get(c)).ok_or_else(|| err("hidden", "not shown"))?;
                if (0..crate::rules::GOODS).any(|g| c[g] > 0 && !goods.contains(&(g as u8))) {
                    return Err(err("wrong_cards", "give only what was named"));
                }
                for &card in cards {
                    self.zones.move_card(card, Zone::Hand(seat), Zone::Hand(*by))?;
                }
                if total(&c) > 0 {
                    self.ash_log(AshEvent::Gave { from: seat, to: *by, cards: c });
                    if let Some(Some(back)) = swap.get(seat as usize) {
                        self.zones.move_card(*back, Zone::Hand(*by), Zone::Hand(seat))?;
                    }
                }
                let mut short = short.clone();
                short.resize(self.seats as usize, 0);
                short[seat as usize] = owed[seat as usize] - cards.len() as u8;
                owed[seat as usize] = 0;
                let ask = Ask::Owe { by: *by, goods: goods.clone(), swap: swap.clone(), short };
                self.phase = Phase::Ash(AshPhase::Answer { ask, owed: owed.clone(), next });
                return self.answered(owed, next, pk, ctx);
            }
            (Ask::Inform { .. } | Ask::Broker { .. }, AshAction::Grab { cards }) => {
                let (from, zone, mine) = match ask {
                    Ask::Inform { from } => (from, Zone::Held(from), Zone::Held(seat)),
                    Ask::Broker { from } => (from, Zone::Hand(from), Zone::Hand(seat)),
                    _ => return Err(RuleError::wrong_phase()),
                };
                for &c in cards {
                    self.zones.move_card(c, zone, mine)?;
                }
                // Showing the hand handed its cards' keys to the player who looked; what is left
                // is shuffled and dealt back to its owner, as after a theft (R10.1). Progress
                // cards are shuffled only among slots of their own deck, whose track is public
                // (A8.1), so each still goes back under the right deck.
                let rest = self.zones.cards(zone).to_vec();
                owed[seat as usize] = 0;
                if !rest.is_empty() {
                    let mut decks: Vec<(Option<Track>, Vec<CardRef>)> = Vec::new();
                    for &c in &rest {
                        let t = self.deck_of(c);
                        match decks.iter_mut().find(|(d, _)| *d == t) {
                            Some((_, cards)) => cards.push(c),
                            None => decks.push((t, vec![c])),
                        }
                    }
                    for (_, cards) in decks {
                        ctx.shuffle(cards);
                    }
                    ctx.reveal_to(from, rest);
                    self.pending = Some(crate::Pending::Ash(AshPending::Rehand { owed, next }));
                    return Ok(());
                }
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        if done {
            owed[seat as usize] = 0;
        }
        self.answered(owed, next, pk, ctx)
    }

    /// One seat answered; when everyone has, play goes on.
    pub(crate) fn answered(
        &mut self,
        owed: Vec<u8>,
        next: Next,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Phase::Ash(AshPhase::Answer { ask, .. }) = self.phase.clone() else {
            return self.go(next, pk, ctx);
        };
        if owed.iter().any(|&o| o > 0) {
            self.phase = Phase::Ash(AshPhase::Answer { ask, owed, next });
            return Ok(());
        }
        match ask {
            // A6.4: the tied defenders' cards are dealt in turn order once all have chosen.
            Ask::Defend => {
                let picks = std::mem::take(&mut self.a_mut()?.picks);
                let n = self.seats;
                let order: Vec<(Seat, Track)> = (0..n)
                    .map(|i| (self.current + i) % n)
                    .filter_map(|s| picks.get(s as usize).copied().flatten().map(|t| (s, t)))
                    .collect();
                self.a_mut()?.picks = vec![None; n as usize];
                self.deal_progress(&order, next, pk, ctx)
            }
            Ask::Overflow => self.overflow_or(next, pk, ctx),
            // A7.2: the hands that gave less than asked prove the rest holds none of it.
            Ask::Owe { goods, short, .. } => {
                let mut checks = Vec::new();
                for s in 0..self.seats {
                    let n = short.get(s as usize).copied().unwrap_or(0);
                    let hidden: Vec<CardRef> =
                        self.hand(s).iter().copied().filter(|&c| pk.get(c).is_none()).collect();
                    if n == 0 || hidden.is_empty() {
                        continue;
                    }
                    for &g in &goods {
                        ctx.matching(hidden.clone(), crate::rules::good_id(g));
                    }
                    checks.push((s, n));
                }
                if checks.is_empty() {
                    return self.go(next, pk, ctx);
                }
                self.pending = Some(crate::Pending::Ash(AshPending::Owe { checks, next }));
                Ok(())
            }
            _ => self.go(next, pk, ctx),
        }
    }

    /// A9.2 Turncoat: `by` places a guard like the one `g` given up, if it can.
    fn recruit_or(
        &mut self,
        by: Seat,
        g: Guard,
        next: Next,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let a = self.a();
        let rank = if a.on_board(by, g.rank) < GUARDS_PER_RANK {
            Some(g.rank)
        } else if a.on_board(by, 1) < GUARDS_PER_RANK {
            Some(1)
        } else {
            None
        };
        match rank {
            Some(rank) if !self.raise_corners(by).is_empty() => {
                let mut owed = vec![0u8; self.seats as usize];
                owed[by as usize] = 1;
                self.phase = Phase::Ash(AshPhase::Answer {
                    ask: Ask::Recruit { rank, active: g.active },
                    owed,
                    next,
                });
                Ok(())
            }
            _ => self.go(next, pk, ctx),
        }
    }

    /// Resolves an Ashfleet request batch.
    pub(crate) fn ash_resolve(
        &mut self,
        p: AshPending,
        results: &[agora_core::Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        use agora_core::Resolved;
        match p {
            AshPending::Augury { dice } => {
                let Some(Resolved::Random { values }) = results.first() else {
                    return Err(err("bad_resolution", "expected the event die"));
                };
                self.ash_after_roll(dice, values[0] as u8, pk, ctx)
            }
            AshPending::Draw { cards, next } => {
                let hits = results.iter().filter_map(|r| match r {
                    Resolved::Matched { cards, hits } => Some((cards[0], hits[0])),
                    _ => None,
                });
                for (card, hit) in hits {
                    if !hit {
                        continue;
                    }
                    let Some(&(s, _)) = cards.iter().find(|(_, c)| *c == card) else { continue };
                    self.zones.move_card(card, Zone::Held(s), Zone::Shown(s))?;
                    let kind = pk
                        .get(card)
                        .and_then(super::rules::progress_of)
                        .ok_or_else(|| err("hidden", "point card not shown"))?;
                    self.ash_log(AshEvent::Point { seat: s, kind });
                }
                self.overflow_or(next, pk, ctx)
            }
            AshPending::Rehand { owed, next } => self.answered(owed, next, pk, ctx),
            AshPending::Reveal { ask, seat } => {
                let mut owed = vec![0u8; self.seats as usize];
                owed[seat as usize] = match ask {
                    Ask::Broker { .. } => 2,
                    _ => 1,
                };
                self.phase = Phase::Ash(AshPhase::Answer { ask, owed, next: Next::Main });
                Ok(())
            }
            AshPending::Owe { checks, next } => {
                let Phase::Ash(AshPhase::Answer { ask: Ask::Owe { by, goods, swap, .. }, .. }) =
                    self.phase.clone()
                else {
                    return self.go(next, pk, ctx);
                };
                let mut rounds = results.iter().filter_map(|r| match r {
                    Resolved::Matched { cards, hits } => Some((cards, hits)),
                    _ => None,
                });
                for (seat, short) in checks {
                    let mut seized: Vec<CardRef> = Vec::new();
                    for _ in &goods {
                        let Some((cs, hits)) = rounds.next() else { break };
                        for (&c, &h) in cs.iter().zip(hits) {
                            if h && !seized.contains(&c) && seized.len() < short as usize {
                                seized.push(c);
                            }
                        }
                    }
                    if seized.is_empty() {
                        continue;
                    }
                    let c = counts_of(&seized, |c| pk.get(c)).unwrap_or_default();
                    for &card in &seized {
                        self.zones.move_card(card, Zone::Hand(seat), Zone::Hand(by))?;
                    }
                    self.ash_log(AshEvent::Gave { from: seat, to: by, cards: c });
                    if let Some(Some(back)) = swap.get(seat as usize).copied()
                        && self.zones.contains(Zone::Hand(by), back)
                    {
                        self.zones.move_card(back, Zone::Hand(by), Zone::Hand(seat))?;
                    }
                }
                self.go(next, pk, ctx)
            }
        }
    }
}
