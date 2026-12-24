//! The turn's phases A–E and G: bonuses, drawing, dice, the draft, planning, and the end of the
//! turn and game (T2, T9, T11).

use crate::cards::{self, Kind, NOBLE, Tile};
use crate::rules::{Die, WHITE_DICE, turn_choice};
use crate::{Action, DrawState, Phase, Player, Seated, Taproom, Zone};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, SeatSet, Standings,
    rule_error as err,
};

impl Taproom {
    /// After the first shuffles: show the Guest display (T1.4).
    pub(crate) fn open(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        for _ in 0..4 {
            self.deal_display(ctx)?;
        }
        self.phase = Phase::Opening;
        Ok(())
    }

    /// Turns the top of the Guest deck face up into the display (T6.1). Nothing if it is empty.
    pub(crate) fn deal_display(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        if let Some(c) = self.top(Zone::GuestDraw) {
            self.zones.move_card(c, Zone::GuestDraw, Zone::Display)?;
            ctx.reveal_public(vec![c]);
        }
        Ok(())
    }

    /// Moves the top card of `from` onto `seat`'s deck. False if `from` was empty.
    pub(crate) fn onto_deck(&mut self, seat: Seat, from: Zone) -> RuleResult<bool> {
        match self.top(from) {
            Some(c) => {
                self.zones.move_card(c, from, Zone::Deck(seat))?;
                if let Some(w) = self.tally.of(seat) {
                    match from {
                        Zone::Supply(kind) => w.staff += u16::from(kind.vp()),
                        Zone::Nobles => w.nobles += u16::from(cards::vp(NOBLE)),
                        // every card in this pile is the same 3-Beer Guest (T1.4)
                        Zone::Pile3 => w.guests += u16::from(cards::GUESTS[0].vp),
                        _ => {}
                    }
                }
                Ok(true)
            }
            None => Ok(false),
        }
    }

    /// A 3-Beer Guest to the top of `seat`'s deck; the last one pulls a fifth display card (T6.1).
    pub(crate) fn take_cheap_guest(&mut self, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        if self.onto_deck(seat, Zone::Pile3)? && self.zones.is_empty(Zone::Pile3) {
            self.deal_display(ctx)?;
        }
        Ok(())
    }

    /// A: the Moon moves and every seat gets the new space's bonus (T2.1, T9).
    pub(crate) fn begin_turn(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        self.turn += 1;
        self.chosen = SeatSet::EMPTY;
        for p in &mut self.players {
            p.extra_dice = 0;
        }
        match self.turn {
            1 | 4 | 6 => {
                for p in &mut self.players {
                    p.counter_guests += 1;
                }
                self.begin_draw(ctx)
            }
            t => {
                debug_assert!(turn_choice(t) || t == 8);
                self.phase = Phase::Bonus;
                if t == 8 {
                    for s in 0..self.seats {
                        if self.player(s).upgraded.iter().all(|&u| u) {
                            self.chosen.insert(s); // nothing left to flip
                        }
                    }
                }
                Ok(())
            }
        }
    }

    pub(crate) fn apply_bonus(
        &mut self,
        seat: Seat,
        action: &Action,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.chosen.contains(seat) {
            return Err(err("already_chosen", "you already chose"));
        }
        match (action, self.turn) {
            (Action::Choose { option }, t) if turn_choice(t) && *option < 2 => match (t, *option) {
                (2, 0) => self.take_cheap_guest(seat, ctx)?,
                (2, _) | (7, 1) => self.take_card(seat, Kind::Barback)?,
                (3, 0) | (7, 0) => self.pl(seat).extra_dice += 1,
                (3, _) => self.take_card(seat, Kind::Dishwasher)?,
                (5, 0) => self.take_card(seat, Kind::Table)?,
                _ => self.take_card(seat, Kind::Brewer)?,
            },
            (Action::FreeUpgrade { tile }, 8) => {
                if self.player(seat).is_up(*tile) {
                    return Err(err("already_upgraded", "that tile is already flipped"));
                }
                self.pl(seat).upgraded[tile.idx()] = true; // T9: no Noble
            }
            _ => return Err(err("no_such_choice", "that isn't this turn's bonus")),
        }
        self.chosen.insert(seat);
        Ok(())
    }

    /// A Tavern card from the supply onto the top of `seat`'s deck (T5.1, T10).
    pub(crate) fn take_card(&mut self, seat: Seat, kind: Kind) -> RuleResult<()> {
        self.onto_deck(seat, Zone::Supply(kind)).map(|_| ())
    }

    pub(crate) fn take_noble(&mut self, seat: Seat) -> RuleResult<()> {
        self.onto_deck(seat, Zone::Nobles).map(|_| ())
    }

    /// B: everyone starts drawing.
    pub(crate) fn begin_draw(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        self.phase = Phase::Draw;
        for p in &mut self.players {
            p.draw = DrawState::Drawing;
        }
        self.draw_step(ctx)
    }

    /// One round of reveals: every seat still drawing shows its top card, reshuffling its
    /// discard first if the deck ran dry (T2.2).
    pub(crate) fn draw_step(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let mut shown = Vec::new();
        for s in 0..self.seats {
            if self.player(s).draw != DrawState::Drawing {
                continue;
            }
            if self.player(s).occupied() >= self.player(s).table_capacity() {
                let held = self.player(s).counter_guests > 0;
                self.pl(s).draw = if held { DrawState::Deciding } else { DrawState::Done };
            } else if let Some(c) = self.top(Zone::Deck(s)) {
                self.pl(s).pending = Some(c);
                shown.push(c);
            } else if self.zones.is_empty(Zone::Discard(s)) {
                self.pl(s).draw = DrawState::Done; // nothing left to draw
            } else {
                self.zones.move_all(Zone::Discard(s), Zone::Deck(s));
                ctx.shuffle(self.zones.cards(Zone::Deck(s)).to_vec());
            }
        }
        if !shown.is_empty() {
            ctx.reveal_public(shown);
        }
        Ok(())
    }

    /// The shown cards arrive at their places (T2.2).
    pub(crate) fn place_drawn(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        for s in 0..self.seats {
            let Some(card) = self.pl(s).pending.take() else { continue };
            let face =
                pk.get(card).ok_or_else(|| err("not_face_up", "a drawn card wasn't shown"))?;
            self.zones.move_card(card, Zone::Deck(s), Zone::Play(s))?;
            let p = self.pl(s);
            if let Some(kind) = Kind::of_face(face) {
                p.drawn[kind.idx()] += 1;
            } else if face == NOBLE {
                // T2.2: Nobles share one table.
                match p.tables.iter_mut().flatten().find(|t| t.face == NOBLE) {
                    Some(stack) => stack.cards.push(card),
                    None => p.tables.push(Some(Seated { face, cards: vec![card] })),
                }
            } else if cards::table_card(face).is_some() {
                p.tables.push(Some(Seated { face, cards: vec![card] }));
            } else {
                return Err(err("unknown_card", "a drawn card has no place"));
            }
        }
        self.draw_step(ctx)
    }

    pub(crate) fn apply_draw(
        &mut self,
        seat: Seat,
        action: &Action,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.player(seat).draw != DrawState::Deciding {
            return Err(err("not_deciding", "you have nothing to decide"));
        }
        match action {
            Action::Keep => self.pl(seat).draw = DrawState::Done,
            Action::Redo => {
                // T7.1: discard everything drawn and start over.
                self.zones.move_all(Zone::Play(seat), Zone::Discard(seat));
                let p = self.pl(seat);
                p.counter_guests -= 1;
                p.tables.clear();
                p.drawn = [0; 5];
                p.draw = DrawState::Drawing;
                self.draw_step(ctx)?;
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }

    /// C and D: roll the coloured and white dice (T2.3, T2.4).
    pub(crate) fn begin_roll(&mut self, ctx: &mut Ctx) {
        self.phase = Phase::Roll;
        let coloured: u32 = self.players.iter().map(|p| u32::from(p.coloured_dice())).sum();
        if coloured > 0 {
            ctx.random(6, coloured);
        }
        ctx.random(6, (WHITE_DICE * self.seats as usize) as u32);
    }

    pub(crate) fn deal_dice(&mut self, results: &[Resolved]) -> RuleResult<()> {
        let mut rolls = results.iter().filter_map(|r| match r {
            Resolved::Random { values } => Some(values.iter().map(|v| (*v % 6 + 1) as u8)),
            _ => None,
        });
        let coloured: usize = self.players.iter().map(|p| usize::from(p.coloured_dice())).sum();
        let mut mine = if coloured > 0 { rolls.next() } else { None };
        let mut white =
            rolls.next().ok_or_else(|| err("bad_roll", "the white dice weren't rolled"))?;
        for p in &mut self.players {
            for _ in 0..p.coloured_dice() {
                let value = mine
                    .as_mut()
                    .and_then(Iterator::next)
                    .ok_or_else(|| err("bad_roll", "too few dice"))?;
                p.dice.push(Die { id: p.next_die, value, white: false, at: None });
                p.next_die += 1;
            }
        }
        for c in &mut self.coasters {
            *c = (&mut white).take(WHITE_DICE).collect();
        }
        self.phase = Phase::Draft;
        self.round = 0;
        self.picked = SeatSet::EMPTY;
        Ok(())
    }

    /// D: take a die from the coaster in front of you (T2.4).
    pub(crate) fn apply_pick(&mut self, seat: Seat, action: &Action) -> RuleResult<()> {
        let Action::Pick { index } = action else { return Err(RuleError::wrong_phase()) };
        let coaster = &mut self.coasters[seat as usize];
        if usize::from(*index) >= coaster.len() {
            return Err(err("no_such_die", "there is no die there"));
        }
        let value = coaster.remove(usize::from(*index));
        let p = self.pl(seat);
        p.dice.push(Die { id: p.next_die, value, white: true, at: None });
        p.next_die += 1;
        self.picked.insert(seat);
        Ok(())
    }

    /// E
    pub(crate) fn begin_plan(&mut self) {
        self.phase = Phase::Plan;
        self.ready = SeatSet::EMPTY;
        for p in &mut self.players {
            // T3.2: Dishwashers drawn plus the permanent one.
            p.dish_cap = p.drawn[Kind::Dishwasher.idx()] + u8::from(p.is_up(Tile::Dishwasher));
        }
    }

    pub(crate) fn apply_plan(&mut self, seat: Seat, action: &Action) -> RuleResult<()> {
        match action {
            Action::Ready => {
                self.ready.insert(seat);
                Ok(())
            }
            Action::Place { die, space } => self.place_die(seat, *die, Some(*space)),
            Action::Unplace { die } => self.place_die(seat, *die, None),
            _ => Err(RuleError::wrong_phase()),
        }
    }

    /// F begins with the start player (T2.6).
    pub(crate) fn begin_serve(&mut self) {
        self.phase = Phase::Serve;
        self.serving = self.start;
        self.begin_seat(self.start);
    }

    pub(crate) fn begin_seat(&mut self, seat: Seat) {
        let p = self.pl(seat);
        p.thalers = p.stored_thalers;
        // T4.4: a Barback drawn is exactly 1 Beer.
        let brought = u16::from(p.drawn[Kind::Barback.idx()]);
        p.beer = p.stored_beer + brought;
        p.bought = [false; 5];
        p.recruited = false;
        p.denied = 0;
        p.used.clear();
        self.tally.earn(seat, 0, brought);
    }

    /// The next seat serves, or the turn ends (T2.6).
    pub(crate) fn next_server(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        self.serving = (self.serving + 1) % self.seats;
        if self.serving == self.start {
            return self.end_turn(ctx);
        }
        self.begin_seat(self.serving);
        Ok(())
    }

    /// G: everything drawn this turn goes to the discard pile; after turn 8 the game is counted
    /// (T2.7, T11).
    fn end_turn(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        for s in 0..self.seats {
            self.zones.move_all(Zone::Play(s), Zone::Discard(s));
            let fresh = Player {
                upgraded: self.player(s).upgraded,
                stored_thalers: self.player(s).stored_thalers,
                stored_beer: self.player(s).stored_beer,
                monastery: self.player(s).monastery,
                counter_guests: self.player(s).counter_guests,
                ..Player::new()
            };
            self.players[s as usize] = fresh;
        }
        self.tally.close_evening();
        if self.turn == self.total_turns() {
            let shown: Vec<CardRef> = (0..self.seats)
                .flat_map(|s| {
                    let mut v = self.zones.cards(Zone::Deck(s)).to_vec();
                    v.extend_from_slice(self.zones.cards(Zone::Discard(s)));
                    v
                })
                .collect();
            ctx.reveal_public(shown);
            self.phase = Phase::Scoring;
            return Ok(());
        }
        self.start = (self.start + 1) % self.seats;
        self.begin_turn(ctx)
    }

    /// T11: victory points on every card in each deck and discard pile.
    pub(crate) fn score(&mut self, pk: &PublicKnowledge) -> RuleResult<()> {
        let mut held = Vec::with_capacity(self.seats as usize);
        for s in 0..self.seats {
            let mut total = 0u16;
            let mut faces = Vec::new();
            for &c in
                self.zones.cards(Zone::Deck(s)).iter().chain(self.zones.cards(Zone::Discard(s)))
            {
                let face = pk
                    .get(c)
                    .ok_or_else(|| err("not_face_up", "a card wasn't shown for the count"))?;
                total += u16::from(cards::vp(face));
                faces.push(face);
            }
            self.scores[s as usize] = total;
            faces.sort_unstable();
            held.push(faces);
        }
        self.tally.cards = held;
        self.outcome = Some(Standings::ranked_by((0..self.seats).map(|s| {
            let p = self.player(s);
            let vp = self.scores[s as usize];
            (s, (vp, p.stored_thalers + p.stored_beer), i64::from(vp))
        })));
        self.phase = Phase::Over;
        Ok(())
    }

    /// Moves the game on once the current phase has everything it was waiting for.
    pub(crate) fn settle_phase(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        if !ctx.is_empty() {
            return Ok(());
        }
        match self.phase {
            Phase::Bonus if self.chosen == self.all() => {
                self.begin_draw(ctx)?;
                self.settle_phase(ctx)
            }
            Phase::Draw => {
                let busy = self.players.iter().any(|p| p.draw != DrawState::Done);
                if !busy {
                    self.begin_roll(ctx);
                }
                Ok(())
            }
            Phase::Draft if self.picked == self.all() => {
                self.coasters.rotate_right(1); // T2.4: passed to the next seat
                self.round += 1;
                self.picked = SeatSet::EMPTY;
                if usize::from(self.round) == WHITE_DICE {
                    self.begin_plan();
                }
                Ok(())
            }
            Phase::Plan if self.ready == self.all() => {
                self.begin_serve();
                Ok(())
            }
            _ => Ok(()),
        }
    }
}
