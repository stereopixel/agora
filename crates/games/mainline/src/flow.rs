//! What an action does and what follows it: dealing, the row, tunnels, the end of a turn and the
//! final count.

use crate::map::ROUTES;
use crate::rules::{self, Card, Colour};
use crate::{Action, Dig, Event, Final, Mainline, Phase, Zone};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, SeatKnowledge, Standings,
    rule_error as err,
};
use std::cmp::Reverse;

impl Mainline {
    /// L2.1, L2.2
    pub(crate) fn deal(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        for s in 0..self.seats {
            self.zones.deal(Zone::Deck, Zone::Hand(s), rules::HAND)?;
            self.zones.deal(Zone::LongTickets, Zone::Offered(s), 1)?;
            self.zones.deal(Zone::Tickets, Zone::Offered(s), rules::TICKETS_DEALT)?;
            // L2.3: which of the four is the long one stays unknown to the others.
            ctx.shuffle(self.zones.cards(Zone::Offered(s)).to_vec());
        }
        self.zones.move_all(Zone::LongTickets, Zone::Box);
        ctx.random(u32::from(self.seats), 1); // L2.4
        self.phase = Phase::Mixing;
        Ok(())
    }

    pub(crate) fn show_hands(&mut self, results: &[Resolved], ctx: &mut Ctx) -> RuleResult<()> {
        let start = results.iter().find_map(|r| match r {
            Resolved::Random { values } => values.first().copied(),
            _ => None,
        });
        self.start = start.ok_or_else(|| err("no_start", "nobody was drawn to start"))? as Seat;
        self.current = self.start;
        for s in 0..self.seats {
            let mut cards = self.zones.cards(Zone::Hand(s)).to_vec();
            cards.extend(self.zones.cards(Zone::Offered(s)));
            ctx.reveal_to(s, cards);
        }
        self.phase = Phase::Dealing;
        Ok(())
    }

    pub(crate) fn act(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if !matches!(action, Action::Pass | Action::KeepTickets { .. }) {
            self.passes = 0;
        }
        match action {
            Action::KeepTickets { cards } => {
                for &c in cards {
                    self.zones.move_card(c, Zone::Offered(seat), Zone::Held(seat))?;
                }
                let first = self.phase == Phase::FirstTickets;
                // L2.3, L8.1
                let to = if first { Zone::Box } else { Zone::Tickets };
                self.zones.move_all(Zone::Offered(seat), to);
                self.events.push(Event::KeptTickets { seat, count: cards.len() as u8 });
                if first {
                    self.chosen.insert(seat);
                    if self.chosen.len() == usize::from(self.seats) {
                        self.phase = Phase::Turn;
                    }
                } else {
                    self.end_turn(ctx)?;
                }
            }
            Action::TakeRow { slot } => {
                let at = usize::from(*slot);
                let card = self.row[at].take().ok_or_else(RuleError::wrong_phase)?;
                let face = self.face(card, pk)?;
                self.zones.move_card(card, Zone::Row, Zone::Hand(seat))?;
                self.events.push(Event::TookRow { seat, slot: *slot, card: face });
                // L4.2
                if self.drawn || face.is_none() {
                    self.end_turn(ctx)?;
                } else {
                    self.drawn = true;
                }
            }
            Action::TakeDeck => {
                let card = self.zones.deal(Zone::Deck, Zone::Hand(seat), 1)?;
                ctx.reveal_to(seat, card);
                self.events.push(Event::TookDeck { seat });
                if self.drawn {
                    self.end_turn(ctx)?;
                } else {
                    self.drawn = true;
                }
            }
            Action::Claim { route, cards } => {
                let r = &ROUTES[usize::from(*route)];
                let faces = self.faces(cards, pk)?;
                let colour = rules::check_payment(r, &faces)?;
                if r.tunnel {
                    for &c in cards {
                        self.zones.move_card(c, Zone::Hand(seat), Zone::Laid)?;
                    }
                    let turning = rules::TURNED as u8;
                    self.dig = Some(Dig { route: *route, colour, turning, extra: 0 });
                    self.phase = Phase::Tunnel;
                } else {
                    self.spend(seat, cards)?;
                    self.take_route(seat, *route, faces);
                    self.end_turn(ctx)?;
                }
            }
            Action::PayTunnel { cards } => {
                let dig = self.dig.clone().ok_or_else(RuleError::wrong_phase)?;
                let faces = self.faces(cards, pk)?;
                rules::check_extra(dig.colour, usize::from(dig.extra), &faces)?;
                self.spend(seat, cards)?;
                self.open_tunnel(seat, dig.route, faces, pk)?;
                self.end_turn(ctx)?;
            }
            Action::LeaveTunnel => {
                let dig = self.dig.clone().ok_or_else(RuleError::wrong_phase)?;
                self.zones.move_all(Zone::Laid, Zone::Hand(seat));
                self.events.push(Event::LeftTunnel { seat, route: dig.route });
                self.end_turn(ctx)?;
            }
            Action::DrawTickets => {
                let n = rules::TICKETS_DEALT.min(self.zones.len(Zone::Tickets));
                let cards = self.zones.deal(Zone::Tickets, Zone::Offered(seat), n)?;
                ctx.reveal_to(seat, cards);
                self.events.push(Event::DrewTickets { seat, count: n as u8 });
                self.phase = Phase::Tickets;
            }
            Action::Build { city, cards } => {
                let faces = self.faces(cards, pk)?;
                rules::set_colour(&faces)?;
                self.spend(seat, cards)?;
                self.pl(seat).stations.push(*city);
                self.events.push(Event::Built { seat, city: *city, cards: faces });
                self.end_turn(ctx)?;
            }
            Action::Pass => {
                self.passes += 1;
                self.events.push(Event::Passed { seat });
                self.end_turn(ctx)?;
            }
        }
        Ok(())
    }

    fn spend(&mut self, seat: Seat, cards: &[CardRef]) -> RuleResult<()> {
        cards.iter().try_for_each(|&c| self.zones.move_card(c, Zone::Hand(seat), Zone::Discard))
    }

    fn take_route(&mut self, seat: Seat, route: u8, cards: Vec<Card>) {
        let len = ROUTES[usize::from(route)].len;
        let points = rules::points(len);
        self.owners[usize::from(route)] = Some(seat);
        let mine: Vec<u8> = (0..ROUTES.len() as u8)
            .filter(|&r| self.owners[usize::from(r)] == Some(seat))
            .collect();
        let (longest, line) = rules::longest(&mine);
        let p = self.pl(seat);
        p.trains -= len;
        p.points += points;
        p.longest = longest;
        p.line = line;
        self.events.push(Event::Claimed { seat, route, cards, points });
    }

    fn open_tunnel(
        &mut self,
        seat: Seat,
        route: u8,
        extra: Vec<Card>,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let mut cards = self.faces(self.zones.cards(Zone::Laid), pk)?;
        cards.extend(extra);
        self.zones.move_all(Zone::Laid, Zone::Discard);
        self.take_route(seat, route, cards);
        Ok(())
    }

    fn end_turn(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let seat = self.current;
        self.zones.move_all(Zone::Turned, Zone::Discard); // L7.5
        self.dig = None;
        self.drawn = false;
        self.phase = Phase::Turn;
        self.current = (seat + 1) % self.seats;
        if self.current == self.start {
            self.history.push(self.players.iter().map(|p| p.points).collect());
        }
        // L10.1
        if let Some(n) = &mut self.last {
            *n -= 1;
        } else if self.player(seat).trains <= rules::LAST_TRAINS {
            self.last = Some(self.seats);
            self.events.push(Event::LastRound { seat });
        }
        if self.last == Some(0) || self.passes == self.seats {
            if self.current != self.start {
                self.history.push(self.players.iter().map(|p| p.points).collect());
            }
            self.phase = Phase::Scoring;
            let held: Vec<CardRef> =
                (0..self.seats).flat_map(|s| self.zones.cards(Zone::Held(s)).to_vec()).collect();
            ctx.reveal_public(held);
        }
        Ok(())
    }

    /// Everything that happens by itself, until someone must act or cards must be shown.
    pub(crate) fn run(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        loop {
            if matches!(self.phase, Phase::Scoring | Phase::Over) || !self.tidy(pk, ctx)? {
                return Ok(());
            }
            match self.phase {
                Phase::Dealing => self.phase = Phase::FirstTickets,
                Phase::Tunnel if self.dig.as_ref().is_some_and(|d| d.extra == 0) => {
                    if !self.turned_over(pk)? {
                        return Ok(());
                    }
                    self.end_turn(ctx)?;
                }
                // L4.6
                Phase::Turn if self.drawn && !self.can_take_any(pk) => self.end_turn(ctx)?,
                _ => return Ok(()),
            }
        }
    }

    /// The deck, the turned cards and the row. False while cards are being shuffled or shown.
    fn tidy(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<bool> {
        loop {
            // L4.5
            if self.zones.is_empty(Zone::Deck) && !self.zones.is_empty(Zone::Discard) {
                self.zones.move_all(Zone::Discard, Zone::Deck);
                ctx.shuffle(self.zones.cards(Zone::Deck).to_vec());
                return Ok(false);
            }
            let deck = self.zones.len(Zone::Deck);
            // L7.1, L7.6
            if let Some(dig) = &mut self.dig
                && dig.turning > 0
            {
                let n = usize::from(dig.turning).min(deck);
                dig.turning = if n == 0 { 0 } else { dig.turning - n as u8 };
                if n > 0 {
                    ctx.reveal_public(self.zones.deal(Zone::Deck, Zone::Turned, n)?);
                    return Ok(false);
                }
            }
            let gaps: Vec<usize> = (0..self.row.len()).filter(|&i| self.row[i].is_none()).collect();
            if !gaps.is_empty() && deck > 0 {
                let cards = self.zones.deal(Zone::Deck, Zone::Row, gaps.len().min(deck))?;
                for (&i, &c) in gaps.iter().zip(&cards) {
                    self.row[i] = Some(c);
                }
                ctx.reveal_public(cards);
                return Ok(false);
            }
            // L4.4
            let row = self.zones.cards(Zone::Row).to_vec();
            let faces = self.faces(&row, pk)?;
            let more = deck + self.zones.len(Zone::Discard) > 0;
            if rules::locos(&faces) >= 3 && more && self.cleared < rules::MOST_CLEARED {
                self.cleared += 1;
                self.zones.move_all(Zone::Row, Zone::Discard);
                self.row.fill(None);
                self.events.push(Event::RowCleared { cards: faces });
                continue;
            }
            self.cleared = 0;
            return Ok(ctx.is_empty());
        }
    }

    /// L7.2: what the turned cards cost. True when the tunnel is open at once.
    fn turned_over(&mut self, pk: &PublicKnowledge) -> RuleResult<bool> {
        let seat = self.current;
        let laid = self.faces(self.zones.cards(Zone::Laid), pk)?;
        let turned = self.faces(self.zones.cards(Zone::Turned), pk)?;
        let dig = self.dig.as_mut().ok_or_else(RuleError::wrong_phase)?;
        let hits = turned.iter().filter(|&&c| rules::tunnel_hit(dig.colour, c)).count() as u8;
        dig.extra = hits;
        let route = dig.route;
        self.events.push(Event::Dug { seat, route, cards: laid, turned, extra: hits });
        if hits == 0 {
            self.open_tunnel(seat, route, vec![], pk)?;
        }
        Ok(hits == 0)
    }

    /// L11
    pub(crate) fn count(&mut self, pk: &PublicKnowledge) -> RuleResult<()> {
        let longest = self.players.iter().map(|p| p.longest).max().unwrap_or(0);
        for s in 0..self.seats {
            let held: Vec<u8> = self
                .zones
                .cards(Zone::Held(s))
                .iter()
                .map(|&c| pk.get(c).and_then(rules::ticket_id))
                .collect::<Option<_>>()
                .ok_or_else(|| err("hidden_ticket", "a ticket wasn't shown"))?;
            let p = self.player(s);
            let tickets = rules::score_tickets(&self.owners, s, &p.stations, &held);
            let left = i32::from(rules::STATIONS) - p.stations.len() as i32;
            let stations = left * rules::STATION_POINTS;
            let express =
                if longest > 0 && p.longest == longest { rules::EXPRESS_POINTS } else { 0 };
            let total = p.points + tickets.total + stations + express;
            self.finals.push(Final { routes: p.points, tickets, stations, express, total });
        }
        // L11.5
        self.outcome = Some(Standings::ranked_by(self.finals.iter().enumerate().map(|(s, f)| {
            let built = self.players[s].stations.len();
            let key = (f.total, f.tickets.done.len(), Reverse(built), f.express > 0);
            (s as Seat, key, i64::from(f.total))
        })));
        self.phase = Phase::Over;
        Ok(())
    }

    /// The moves this seat may make, with one way to pay for each colour: the fewest locomotives.
    pub(crate) fn legal(&self, sk: &SeatKnowledge) -> Vec<Action> {
        let seat = sk.seat;
        let mut out = vec![];
        match self.phase {
            Phase::FirstTickets | Phase::Tickets => {
                let cards = self.zones.cards(Zone::Offered(seat));
                let least = if self.phase == Phase::FirstTickets { rules::KEEP_FIRST } else { 1 };
                for m in (1u32..1 << cards.len()).filter(|m| m.count_ones() as usize >= least) {
                    let pick = cards.iter().enumerate().filter(|(i, _)| m >> i & 1 == 1);
                    out.push(Action::KeepTickets { cards: pick.map(|(_, &c)| c).collect() });
                }
            }
            Phase::Tunnel => {
                if let Some(dig) = &self.dig {
                    let hand = Hand::of(self, sk);
                    if let Some(cards) = hand.pay(dig.colour, usize::from(dig.extra), 0) {
                        out.push(Action::PayTunnel { cards });
                    }
                }
                out.push(Action::LeaveTunnel);
            }
            Phase::Turn => self.legal_turn(sk, &mut out),
            _ => {}
        }
        out
    }

    fn legal_turn(&self, sk: &SeatKnowledge, out: &mut Vec<Action>) {
        let seat = sk.seat;
        if !self.zones.is_empty(Zone::Deck) {
            out.push(Action::TakeDeck);
        }
        for (i, c) in self.row.iter().enumerate() {
            let face = c.and_then(|c| sk.get(c)).and_then(rules::card);
            if face.is_some_and(|f| !(self.drawn && f.is_none())) {
                out.push(Action::TakeRow { slot: i as u8 });
            }
        }
        if self.drawn {
            return;
        }
        let nothing = out.is_empty();
        if !self.zones.is_empty(Zone::Tickets) {
            out.push(Action::DrawTickets);
        } else if nothing {
            out.push(Action::Pass); // L3.1
        }
        let hand = Hand::of(self, sk);
        for (i, r) in ROUTES.iter().enumerate() {
            let route = i as u8;
            if self.may_claim(seat, route).is_ok() {
                let (n, f) = (usize::from(r.len), usize::from(r.ferry));
                out.extend(
                    hand.ways(r.colour, n, f)
                        .into_iter()
                        .map(|cards| Action::Claim { route, cards }),
                );
            }
        }
        for city in 0..crate::map::CITIES.len() as u8 {
            if let Ok(cost) = self.may_build(seat, city) {
                out.extend(
                    hand.ways(None, cost, 0).into_iter().map(|cards| Action::Build { city, cards }),
                );
            }
        }
    }
}

/// A seat's cards by kind.
pub(crate) struct Hand {
    pub colours: [Vec<CardRef>; 8],
    pub locos: Vec<CardRef>,
}

impl Hand {
    pub fn of(g: &Mainline, sk: &SeatKnowledge) -> Self {
        let mut h = Self { colours: Default::default(), locos: vec![] };
        for &c in g.zones.cards(Zone::Hand(sk.seat)) {
            match sk.get(c).and_then(rules::card) {
                Some(Some(k)) => h.colours[k.idx()].push(c),
                Some(None) => h.locos.push(c),
                None => {}
            }
        }
        h
    }

    /// `n` cards in `colour` (`None`: locomotives only) with the fewest locomotives, at least `ferry`.
    pub fn pay(&self, colour: Option<Colour>, n: usize, ferry: usize) -> Option<Vec<CardRef>> {
        let own: &[CardRef] = colour.map_or(&[], |c| &self.colours[c.idx()]);
        let plain = own.len().min(n.checked_sub(ferry)?);
        let wild = self.locos.get(..n - plain)?;
        Some(own[..plain].iter().chain(wild).copied().collect())
    }

    /// One payment for each colour that works, or locomotives alone if none does.
    pub fn ways(&self, colour: Option<Colour>, n: usize, ferry: usize) -> Vec<Vec<CardRef>> {
        let fits = |c: &Colour| colour.is_none_or(|want| want == *c);
        let ways: Vec<_> = Colour::ALL
            .iter()
            .filter(|c| fits(c) && !self.colours[c.idx()].is_empty())
            .filter_map(|&c| self.pay(Some(c), n, ferry))
            .collect();
        if ways.is_empty() { self.pay(None, n, ferry).into_iter().collect() } else { ways }
    }
}
