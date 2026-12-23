//! Placing dice (T3) and serving: earning, spending and bonuses (T4–T8, T10).

use crate::cards::{self, Bonus, Kind, NOBLE, Tile};
use crate::rules::{self, Die, Space};
use crate::{Action, Phase, Taproom, Zone};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, RuleError, RuleResult, Seat, SeatKnowledge, rule_error as err,
};

impl Taproom {
    /// The face a table space asks of a die, if the space is a table with a card.
    fn need(&self, seat: Seat, space: Space) -> Option<u8> {
        match space {
            Space::Table { index } => {
                let seated = self.player(seat).tables.get(usize::from(index))?.as_ref()?;
                cards::table_card(seated.face).map(|c| c.0)
            }
            _ => None,
        }
    }

    /// Dishwasher steps `die` uses where it sits now.
    fn used_boost(&self, seat: Seat, die: &Die) -> u8 {
        die.at.and_then(|s| rules::boost(s, die.value, self.need(seat, s))).unwrap_or(0)
    }

    /// Why `die` can't go on `space` now, if it can't (T3).
    pub fn check_place(&self, seat: Seat, die: u8, space: Space) -> RuleResult<()> {
        let p = self.player(seat);
        let d = p
            .dice
            .iter()
            .find(|d| d.id == die)
            .ok_or_else(|| err("no_such_die", "you have no such die"))?;
        if let Space::Table { index } = space
            && self.need(seat, space).is_none()
        {
            return Err(err("empty_table", format!("table {index} has no guest")));
        }
        let step = rules::boost(space, d.value, self.need(seat, space))
            .ok_or_else(|| err("wrong_die", "that die doesn't fit there"))?; // T3.1
        if space.once() && (p.used.contains(&space) || p.dice_at(space).any(|o| o.id != die)) {
            return Err(err("space_taken", "that space takes one die, once a turn")); // T3.1, T3.4
        }
        let others: u8 =
            p.dice.iter().filter(|o| o.id != die).map(|o| self.used_boost(seat, o)).sum();
        if others + step > p.dish_cap {
            return Err(err("no_dishwasher", "you have no Dishwasher left for that")); // T3.2
        }
        Ok(())
    }

    pub(crate) fn place_die(
        &mut self,
        seat: Seat,
        die: u8,
        space: Option<Space>,
    ) -> RuleResult<()> {
        if let Some(space) = space {
            self.check_place(seat, die, space)?;
        }
        let d = self
            .pl(seat)
            .dice
            .iter_mut()
            .find(|d| d.id == die)
            .ok_or_else(|| err("no_such_die", "you have no such die"))?;
        d.at = space;
        Ok(())
    }

    pub(crate) fn apply_serve(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.player(seat).denied > 0
            && !matches!(
                action,
                Action::Deny { .. } | Action::Skip | Action::Place { .. } | Action::Unplace { .. }
            )
        {
            return Err(err("choose_first", "decide on Service Denied first")); // T10
        }
        match action {
            Action::Place { die, space } => self.place_die(seat, *die, Some(*space)),
            Action::Unplace { die } => self.place_die(seat, *die, None),
            Action::Remove { die } => self.remove_die(seat, *die),
            Action::Buy { kind } => self.buy(seat, *kind),
            Action::Upgrade { tile, returns } => self.upgrade(seat, *tile, *returns, pk),
            Action::Recruit { card } => self.recruit(seat, *card, pk, ctx),
            Action::Nobles { count } => self.recruit_nobles(seat, *count),
            Action::Counter => {
                let p = self.pl(seat);
                if p.counter_guests == 0 {
                    return Err(err("no_counter_guest", "you have no Counter Guest")); // T7.1
                }
                p.counter_guests -= 1;
                self.advance(seat, 1)
            }
            Action::Deny { table } => self.deny(seat, *table),
            Action::Skip => {
                if self.player(seat).denied == 0 {
                    return Err(err("nothing_to_skip", "no Service Denied is waiting"));
                }
                self.pl(seat).denied -= 1;
                Ok(())
            }
            Action::Done => {
                let p = self.pl(seat);
                p.stored_thalers = p.thalers.min(p.keep_thalers()); // T8.1
                p.stored_beer = p.beer.min(p.keep_beer());
                p.dice.clear();
                self.next_server(ctx)
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    /// T4: a die comes off its space and pays.
    fn remove_die(&mut self, seat: Seat, die: u8) -> RuleResult<()> {
        let p = self.player(seat);
        let d = *p
            .dice
            .iter()
            .find(|d| d.id == die)
            .ok_or_else(|| err("no_such_die", "you have no such die"))?;
        let space = d.at.ok_or_else(|| err("not_placed", "that die isn't on a space"))?;
        let (mut thalers, mut beer, mut steps) = (0u16, 0u16, 0u8);
        match space {
            Space::Table { index } => {
                let face =
                    p.tables.get(usize::from(index)).and_then(|t| t.as_ref()).map(|t| t.face);
                let face = face.ok_or_else(|| err("empty_table", "no guest there"))?;
                thalers = cards::table_card(face).map_or(0, |c| u16::from(c.1)); // T4.1
            }
            Space::Cashbox => thalers = if p.is_up(Tile::Cashbox) { 3 } else { 1 }, // T4.2
            Space::Brewer => {
                beer = rules::brewer_beer(p.is_up(Tile::Brewer), p.drawn[Kind::Brewer.idx()])
            } // T4.3
            Space::Barrel => beer = if p.is_up(Tile::Barrel) { 2 } else { 1 },      // T4.5
            Space::Monk => steps = if p.is_up(Tile::Monk) { 2 } else { 1 },         // T4.6
        }
        let p = self.pl(seat);
        p.dice.retain(|d| d.id != die);
        if space.once() {
            p.used.push(space);
        }
        p.thalers += thalers;
        p.beer += beer;
        self.tally.earn(seat, thalers, beer);
        self.advance(seat, steps)
    }

    /// T4.6: move the Monastery marker, collecting the bonus of every space passed or reached.
    fn advance(&mut self, seat: Seat, steps: u8) -> RuleResult<()> {
        for _ in 0..steps {
            let to = rules::next_space(self.player(seat).monastery);
            self.pl(seat).monastery = to;
            self.grant(seat, cards::monastery_bonus(to))?;
        }
        Ok(())
    }

    /// T10: a bonus is taken now or lost.
    fn grant(&mut self, seat: Seat, bonus: Bonus) -> RuleResult<()> {
        match bonus {
            Bonus::None => Ok(()),
            Bonus::Card { kind } => self.take_card(seat, kind),
            Bonus::Thalers { n } => {
                self.pl(seat).thalers += u16::from(n);
                self.tally.earn(seat, u16::from(n), 0);
                Ok(())
            }
            Bonus::Monk { n } => self.advance(seat, n),
            Bonus::ServiceDenied => {
                if !self.deniable(seat).is_empty() {
                    self.pl(seat).denied += 1;
                }
                Ok(())
            }
            Bonus::Noble => self.take_noble(seat),
        }
    }

    /// Tables whose Regular or Guest could be removed: no die on it, and not a Noble (T10).
    pub fn deniable(&self, seat: Seat) -> Vec<u8> {
        let p = self.player(seat);
        p.tables
            .iter()
            .enumerate()
            .filter_map(|(i, t)| {
                t.as_ref().filter(|t| t.face != NOBLE)?;
                let space = Space::Table { index: i as u8 };
                p.dice_at(space).next().is_none().then_some(i as u8)
            })
            .collect()
    }

    fn deny(&mut self, seat: Seat, table: u8) -> RuleResult<()> {
        if self.player(seat).denied == 0 {
            return Err(err("nothing_to_deny", "no Service Denied is waiting"));
        }
        if !self.deniable(seat).contains(&table) {
            return Err(err("cannot_deny", "that guest can't be removed"));
        }
        let seated = self.pl(seat).tables[usize::from(table)]
            .take()
            .ok_or_else(|| err("empty_table", "no guest there"))?;
        for c in seated.cards {
            self.zones.move_card(c, Zone::Play(seat), Zone::Box)?;
        }
        if let Some(w) = self.tally.of(seat) {
            w.guests -= u16::from(cards::vp(seated.face)); // a Regular is worth 0
        }
        self.pl(seat).denied -= 1;
        Ok(())
    }

    /// T5.1
    fn buy(&mut self, seat: Seat, kind: Kind) -> RuleResult<()> {
        let p = self.player(seat);
        if p.bought[kind.idx()] {
            return Err(err("already_bought", "one card of each type a turn"));
        }
        if p.thalers < u16::from(kind.cost()) {
            return Err(err("too_poor", "not enough Thalers"));
        }
        if self.zones.is_empty(Zone::Supply(kind)) {
            return Err(err("sold_out", "none left"));
        }
        let p = self.pl(seat);
        p.thalers -= u16::from(kind.cost());
        p.bought[kind.idx()] = true;
        self.take_card(seat, kind)
    }

    /// T5.2–T5.5
    fn upgrade(
        &mut self,
        seat: Seat,
        tile: Tile,
        returns: u8,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let p = self.player(seat);
        if p.is_up(tile) {
            return Err(err("already_upgraded", "that tile is already flipped"));
        }
        let have = tile.discount().map_or(0, |(k, _)| p.drawn[k.idx()]);
        if returns > have {
            return Err(err("not_drawn", "you haven't drawn that many cards of that type"));
        }
        let cost = rules::upgrade_cost(tile, returns);
        if p.thalers < cost {
            return Err(err("too_poor", "not enough Thalers"));
        }
        if let Some((kind, _)) = tile.discount() {
            let back: Vec<CardRef> = self
                .zones
                .cards(Zone::Play(seat))
                .iter()
                .copied()
                .filter(|&c| pk.get(c) == Some(kind.face()))
                .take(usize::from(returns))
                .collect();
            if back.len() < usize::from(returns) {
                return Err(err("not_drawn", "those cards aren't in your tavern"));
            }
            for c in back {
                self.zones.move_card(c, Zone::Play(seat), Zone::Supply(kind))?;
            }
            self.pl(seat).drawn[kind.idx()] -= returns;
            if let Some(w) = self.tally.of(seat) {
                w.staff -= u16::from(kind.vp()) * u16::from(returns);
            }
        }
        let p = self.pl(seat);
        p.thalers -= cost;
        p.upgraded[tile.idx()] = true;
        self.take_noble(seat) // T5.4
    }

    /// T6.1
    fn recruit(
        &mut self,
        seat: Seat,
        card: CardRef,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.player(seat).recruited {
            return Err(err("already_recruited", "one Guest a turn"));
        }
        let cheap = self.zones.contains(Zone::Pile3, card);
        if !cheap && !self.zones.contains(Zone::Display, card) {
            return Err(err("not_offered", "that Guest isn't on offer"));
        }
        let face = pk.get(card).ok_or_else(|| err("not_face_up", "that Guest isn't face up"))?;
        let def = cards::guest_def(face).ok_or_else(|| err("not_a_guest", "that isn't a Guest"))?;
        if self.player(seat).beer < u16::from(def.cost) {
            return Err(err("too_poor", "not enough Beer"));
        }
        let from = if cheap { Zone::Pile3 } else { Zone::Display };
        self.zones.move_card(card, from, Zone::Deck(seat))?;
        let p = self.pl(seat);
        p.beer -= u16::from(def.cost);
        p.recruited = true;
        if let Some(w) = self.tally.of(seat) {
            w.guests += u16::from(def.vp);
        }
        if cheap {
            if self.zones.is_empty(Zone::Pile3) {
                self.deal_display(ctx)?;
            }
        } else {
            self.deal_display(ctx)?;
        }
        self.grant(seat, def.bonus)
    }

    /// T6.2
    fn recruit_nobles(&mut self, seat: Seat, count: u8) -> RuleResult<()> {
        let cost = rules::noble_beer(count).ok_or_else(|| err("bad_count", "1, 2 or 3 Nobles"))?;
        if self.player(seat).beer < cost {
            return Err(err("too_poor", "not enough Beer"));
        }
        if self.zones.len(Zone::Nobles) < usize::from(count) {
            return Err(err("sold_out", "not enough Nobles left"));
        }
        self.pl(seat).beer -= cost;
        for _ in 0..count {
            self.take_noble(seat)?;
        }
        Ok(())
    }

    // ---- legal actions (a UI and bot aid) ----

    pub(crate) fn legal(&self, sk: &SeatKnowledge) -> Vec<Action> {
        let seat = sk.seat;
        let p = self.player(seat);
        match self.phase {
            Phase::Bonus if rules::turn_choice(self.turn) => {
                vec![Action::Choose { option: 0 }, Action::Choose { option: 1 }]
            }
            Phase::Bonus => Tile::ALL
                .iter()
                .filter(|t| !p.is_up(**t))
                .map(|&tile| Action::FreeUpgrade { tile })
                .collect(),
            Phase::Draw => vec![Action::Keep, Action::Redo],
            Phase::Draft => {
                let n = self.coasters[seat as usize].len();
                (0..n).map(|i| Action::Pick { index: i as u8 }).collect()
            }
            Phase::Plan => {
                let mut out = self.placements(seat);
                out.push(Action::Ready);
                out
            }
            Phase::Serve => self.serve_legal(seat, sk),
            _ => vec![],
        }
    }

    /// Every way to put an unplaced die on a space now.
    pub fn placements(&self, seat: Seat) -> Vec<Action> {
        let p = self.player(seat);
        let mut spaces = vec![Space::Cashbox, Space::Brewer, Space::Barrel, Space::Monk];
        spaces.extend((0..p.tables.len()).map(|i| Space::Table { index: i as u8 }));
        let mut out = Vec::new();
        for d in p.dice.iter().filter(|d| d.at.is_none()) {
            for &space in &spaces {
                if self.check_place(seat, d.id, space).is_ok() {
                    out.push(Action::Place { die: d.id, space });
                }
            }
        }
        out
    }

    fn serve_legal(&self, seat: Seat, sk: &SeatKnowledge) -> Vec<Action> {
        let p = self.player(seat);
        if p.denied > 0 {
            let mut out: Vec<Action> =
                self.deniable(seat).into_iter().map(|table| Action::Deny { table }).collect();
            out.push(Action::Skip);
            return out;
        }
        let mut out: Vec<Action> = p
            .dice
            .iter()
            .filter(|d| d.at.is_some())
            .map(|d| Action::Remove { die: d.id })
            .collect();
        out.extend(self.placements(seat));
        for kind in Kind::ALL {
            if !p.bought[kind.idx()]
                && p.thalers >= u16::from(kind.cost())
                && !self.zones.is_empty(Zone::Supply(kind))
            {
                out.push(Action::Buy { kind });
            }
        }
        for tile in Tile::ALL {
            if p.is_up(tile) {
                continue;
            }
            let have = tile.discount().map_or(0, |(k, _)| p.drawn[k.idx()]);
            let best = rules::useful_returns(tile, have);
            for returns in if best > 0 { vec![0, best] } else { vec![0] } {
                if p.thalers >= rules::upgrade_cost(tile, returns) {
                    out.push(Action::Upgrade { tile, returns });
                }
            }
        }
        if !p.recruited {
            let offered =
                self.zones.cards(Zone::Display).iter().copied().chain(self.top(Zone::Pile3));
            for card in offered {
                let cost = sk.get(card).and_then(cards::guest_def).map(|d| u16::from(d.cost));
                if cost.is_some_and(|c| p.beer >= c) {
                    out.push(Action::Recruit { card });
                }
            }
        }
        for count in 1..=3u8 {
            let cost = rules::noble_beer(count).unwrap_or(u16::MAX);
            if p.beer >= cost && self.zones.len(Zone::Nobles) >= usize::from(count) {
                out.push(Action::Nobles { count });
            }
        }
        if p.counter_guests > 0 {
            out.push(Action::Counter);
        }
        out.push(Action::Done);
        out
    }
}
