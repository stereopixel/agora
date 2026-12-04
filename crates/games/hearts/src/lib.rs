//! Hearts (public domain). Rules: `RULES.md`; tests cite them as `R<n>`.

pub mod cards;
pub mod rules;

use agora_core::{
    AbsenceClaims, CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult,
    Seat, SeatKnowledge, SeatSet, Standings, Zones, distinct, rule_error as err,
};
use cards::{DECK_SIZE, Face, Suit, TWO_OF_CLUBS, all_cards, points, suit_of};
use rules::{HandResult, PassDirection, SEATS, is_heart, revoke_result, score_hand};
use serde::{Deserialize, Serialize};

pub const HAND_SIZE: usize = 13;
pub const PASS_COUNT: usize = 3;
pub const TRICKS: u8 = 13;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// R6.1
    pub target_score: u32,
}

impl Default for Config {
    fn default() -> Self {
        Self { target_score: 100 }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck,
    Hand(Seat),
    /// Cards on the table, in play order.
    Trick,
    Taken(Seat),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    /// Waiting for the shuffle and private deal.
    Dealing,
    Passing {
        chosen: [Option<[CardRef; PASS_COUNT]>; 4],
    },
    /// Waiting for passed cards to be revealed to their receivers.
    Receiving,
    /// R8: finding the 2♣. `declined[s]` once seat s has said it doesn't hold it.
    FirstLead {
        declined: [bool; 4],
    },
    Playing {
        leader: Seat,
    },
    /// R8.3: every seat denied holding the 2♣; all hands are being shown to find who lied.
    Exposing,
    Finished,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    Pass {
        cards: [CardRef; PASS_COUNT],
    },
    Play {
        card: CardRef,
    },
    /// R8.2: "I don't hold the 2♣".
    NoTwoOfClubs,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompletedTrick {
    pub leader: Seat,
    pub cards: Vec<CardId>,
    pub winner: Seat,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Hearts {
    cfg: Config,
    zones: Zones<Zone>,
    phase: Phase,
    /// Counts from 0.
    hand_number: u32,
    tricks_done: u8,
    hearts_broken: bool,
    claims: AbsenceClaims,
    scores: [u32; 4],
    history: Vec<HandResult>,
    last_trick: Option<CompletedTrick>,
    outcome: Option<Standings>,
}

impl Hearts {
    pub fn phase(&self) -> &Phase {
        &self.phase
    }

    pub fn zones(&self) -> &Zones<Zone> {
        &self.zones
    }

    pub fn hand(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Hand(seat))
    }

    pub fn scores(&self) -> [u32; 4] {
        self.scores
    }

    pub fn history(&self) -> &[HandResult] {
        &self.history
    }

    pub fn hand_number(&self) -> u32 {
        self.hand_number
    }

    pub fn hearts_broken(&self) -> bool {
        self.hearts_broken
    }

    pub fn tricks_done(&self) -> u8 {
        self.tricks_done
    }

    pub fn claims(&self) -> &AbsenceClaims {
        &self.claims
    }

    pub fn pass_direction(&self) -> PassDirection {
        PassDirection::for_hand(self.hand_number)
    }

    /// Whose turn it is: the next player in a trick, or the only seat left that can hold the
    /// 2♣ (R8.2). None while it isn't one seat's turn.
    pub fn turn(&self) -> Option<Seat> {
        match self.phase {
            Phase::Playing { leader } => {
                Some((leader + self.zones.len(Zone::Trick) as Seat) % SEATS)
            }
            Phase::FirstLead { declined } => {
                let mut left = (0..SEATS).filter(|&s| !declined[s as usize]);
                match (left.next(), left.next()) {
                    (Some(s), None) => Some(s),
                    _ => None,
                }
            }
            _ => None,
        }
    }

    /// R8.2, R8.3
    fn apply_decline(&mut self, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        let Phase::FirstLead { declined } = &mut self.phase else {
            return Err(RuleError::wrong_phase());
        };
        declined[seat as usize] = true;
        self.claims.claim(seat, [TWO_OF_CLUBS]);
        if declined.iter().all(|&d| d) {
            let hands: Vec<CardRef> = (0..SEATS).flat_map(|s| self.hand(s).to_vec()).collect();
            ctx.reveal_public(hands);
            self.phase = Phase::Exposing;
        }
        Ok(())
    }

    /// R2.1: shuffle everything and deal 13 to each seat, privately.
    fn deal(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        ctx.shuffle(self.zones.cards(Zone::Deck).to_vec());
        for s in 0..SEATS {
            let dealt = self.zones.deal(Zone::Deck, Zone::Hand(s), HAND_SIZE)?;
            ctx.reveal_to(s, dealt);
        }
        self.phase = Phase::Dealing;
        Ok(())
    }

    fn apply_pass(
        &mut self,
        seat: Seat,
        cards: [CardRef; PASS_COUNT],
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Phase::Passing { chosen } = &mut self.phase else {
            return Err(RuleError::wrong_phase());
        };
        chosen[seat as usize] = Some(cards);
        if chosen.iter().any(Option::is_none) {
            return Ok(());
        }
        // R3.3: everyone has chosen; move the cards and show each receiver theirs.
        let chosen = *chosen;
        let dir = self.pass_direction();
        for (s, cards) in (0..SEATS).zip(chosen) {
            let (Some(to), Some(cards)) = (dir.receiver(s), cards) else {
                return Err(RuleError::wrong_phase());
            };
            for c in cards {
                self.zones.move_card(c, Zone::Hand(s), Zone::Hand(to))?;
            }
            ctx.reveal_to(to, cards.to_vec());
        }
        self.phase = Phase::Receiving;
        Ok(())
    }

    fn apply_play(
        &mut self,
        seat: Seat,
        card: CardRef,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let id = pk.get(card).ok_or_else(|| err("not_face_up", "played card was not revealed"))?;
        match self.phase {
            Phase::FirstLead { .. } => {
                // R4.1, R8.4
                if id != TWO_OF_CLUBS {
                    return Err(err("must_lead_two_of_clubs", "the first lead is the 2♣"));
                }
                self.phase = Phase::Playing { leader: seat };
            }
            Phase::Playing { .. } => {}
            _ => return Err(RuleError::wrong_phase()),
        }

        // R7.2: showing a card you said you didn't hold.
        if self.claims.contradicts(seat, id) {
            return self.end_hand(revoke_result(seat), ctx);
        }

        // R7.1: record what this play asserts about the rest of the hand.
        let trick: Vec<CardId> = self.trick_faces(pk)?;
        match trick.first() {
            None => {
                if self.tricks_done > 0 && is_heart(id) && !self.hearts_broken {
                    self.claims.claim(seat, all_cards().filter(|&c| !is_heart(c))); // R4.4
                }
            }
            Some(&lead) => {
                let led = suit_of(lead);
                if suit_of(id) != led {
                    self.claims.claim(seat, all_cards().filter(|&c| suit_of(c) == led)); // R4.2
                    if self.tricks_done == 0 && points(id) > 0 {
                        self.claims.claim(seat, all_cards().filter(|&c| points(c) == 0)); // R4.3
                    }
                }
            }
        }
        // A claim contradicted by a card this seat has already shown and still holds.
        let shown_in_hand = self.hand(seat).iter().filter_map(|&c| pk.get(c)).filter(|&c| c != id);
        if shown_in_hand.into_iter().any(|c| self.claims.contradicts(seat, c)) {
            return self.end_hand(revoke_result(seat), ctx);
        }

        self.zones.move_card(card, Zone::Hand(seat), Zone::Trick)?;
        if is_heart(id) {
            self.hearts_broken = true;
        }
        if self.zones.len(Zone::Trick) < SEATS as usize {
            return Ok(());
        }

        // R4.5
        let cards = self.trick_faces(pk)?;
        let Phase::Playing { leader } = self.phase else {
            return Err(RuleError::wrong_phase());
        };
        let winner = (leader + rules::trick_winner_index(&cards) as Seat) % SEATS;
        self.zones.move_all(Zone::Trick, Zone::Taken(winner));
        self.last_trick = Some(CompletedTrick { leader, cards, winner });
        self.tricks_done += 1;
        self.phase = Phase::Playing { leader: winner };

        if self.tricks_done == TRICKS {
            let taken: [Vec<CardId>; 4] = std::array::from_fn(|s| {
                self.zones.cards(Zone::Taken(s as Seat)).iter().filter_map(|&c| pk.get(c)).collect()
            });
            if taken.iter().map(Vec::len).sum::<usize>() != DECK_SIZE as usize {
                return Err(err("hidden_taken_card", "a taken card is not face up"));
            }
            return self.end_hand(score_hand(&taken), ctx);
        }
        Ok(())
    }

    fn trick_faces(&self, pk: &PublicKnowledge) -> RuleResult<Vec<CardId>> {
        self.zones
            .cards(Zone::Trick)
            .iter()
            .map(|&c| pk.get(c).ok_or_else(|| err("hidden_trick_card", "trick card not face up")))
            .collect()
    }

    /// R5.3, R6.1: score the hand, then end the game or deal the next one.
    fn end_hand(&mut self, result: HandResult, ctx: &mut Ctx) -> RuleResult<()> {
        for (score, p) in self.scores.iter_mut().zip(result.points) {
            *score += p;
        }
        self.history.push(result);
        if self.scores.iter().any(|&s| s >= self.cfg.target_score) {
            // R6.2
            self.outcome = Some(Standings::lowest_wins(
                (0..SEATS).map(|s| (s, self.scores[s as usize] as i64)),
            ));
            self.phase = Phase::Finished;
            return Ok(());
        }
        self.hand_number += 1;
        self.tricks_done = 0;
        self.hearts_broken = false;
        self.claims.clear();
        for s in 0..SEATS {
            self.zones.move_all(Zone::Hand(s), Zone::Deck);
            self.zones.move_all(Zone::Taken(s), Zone::Deck);
        }
        self.zones.move_all(Zone::Trick, Zone::Deck);
        self.deal(ctx)
    }

    /// Cards this seat could legally play, by what it knows of its own hand.
    fn legal_plays(&self, sk: &SeatKnowledge) -> Vec<CardRef> {
        let hand: Vec<(CardRef, CardId)> =
            self.hand(sk.seat).iter().filter_map(|&c| sk.get(c).map(|id| (c, id))).collect();
        let pick = |f: &dyn Fn(CardId) -> bool| -> Vec<CardRef> {
            hand.iter().filter(|(_, id)| f(*id)).map(|(c, _)| *c).collect()
        };
        match self.phase {
            Phase::FirstLead { .. } => return pick(&|id| id == TWO_OF_CLUBS), // R4.1
            Phase::Playing { .. } => {}
            _ => return vec![],
        }
        let lead = self.zones.cards(Zone::Trick).first().and_then(|&c| sk.get(c));
        match lead {
            None => {
                let non_hearts = pick(&|id| !is_heart(id));
                if self.hearts_broken || non_hearts.is_empty() {
                    pick(&|_| true)
                } else {
                    non_hearts
                } // R4.4
            }
            Some(lead) => {
                let follow = pick(&|id| suit_of(id) == suit_of(lead));
                if !follow.is_empty() {
                    return follow; // R4.2
                }
                if self.tricks_done == 0 {
                    let safe = pick(&|id| points(id) == 0);
                    if !safe.is_empty() {
                        return safe; // R4.3
                    }
                }
                pick(&|_| true)
            }
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrickCard {
    pub seat: Seat,
    pub face: Option<Face>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: &'static str,
    /// R8.2: seats that said they don't hold the 2♣ (first lead only).
    pub declined: [bool; 4],
    pub hand_number: u32,
    pub pass_direction: PassDirection,
    pub hand_sizes: [usize; 4],
    pub passed: [bool; 4],
    pub turn: Option<Seat>,
    pub trick: Vec<TrickCard>,
    pub tricks_done: u8,
    pub hearts_broken: bool,
    /// Points taken so far this hand (before moon adjustment).
    pub hand_points: [u32; 4],
    pub scores: [u32; 4],
    pub last_trick: Option<CompletedTrick>,
    pub history: Vec<HandResult>,
    pub outcome: Option<Standings>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandCard {
    pub card: CardRef,
    pub face: Option<Face>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    /// Sorted by suit, then rank.
    pub hand: Vec<HandCard>,
    pub passing: Option<[CardRef; PASS_COUNT]>,
}

impl Game for Hearts {
    const ID: &'static str = "hearts";
    const SEATS: (u8, u8) = (4, 4);

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        all_cards().collect()
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if seats != SEATS {
            return Err(err("seats", "Hearts is for exactly 4 players")); // R1.1
        }
        if cfg.target_score == 0 {
            return Err(err("config", "target score must be positive"));
        }
        let mut game = Self {
            cfg: cfg.clone(),
            zones: Zones::new(Zone::Deck, DECK_SIZE),
            phase: Phase::Dealing,
            hand_number: 0,
            tricks_done: 0,
            hearts_broken: false,
            claims: AbsenceClaims::default(),
            scores: [0; 4],
            history: Vec::new(),
            last_trick: None,
            outcome: None,
        };
        game.deal(ctx)?;
        Ok(game)
    }

    fn active_seats(&self) -> SeatSet {
        match &self.phase {
            Phase::Passing { chosen } => {
                (0..SEATS).filter(|&s| chosen[s as usize].is_none()).collect()
            }
            // R8.1, R8.2
            Phase::FirstLead { declined } => match self.turn() {
                Some(s) => SeatSet::one(s),
                None => (0..SEATS).filter(|&s| !declined[s as usize]).collect(),
            },
            Phase::Playing { .. } => self.turn().map_or(SeatSet::EMPTY, SeatSet::one),
            Phase::Dealing | Phase::Receiving | Phase::Exposing | Phase::Finished => SeatSet::EMPTY,
        }
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        _: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        let in_hand = |c: &CardRef| self.zones.contains(Zone::Hand(seat), *c);
        match (action, &self.phase) {
            (Action::Pass { cards }, Phase::Passing { .. }) => {
                // R3.2
                if !cards.iter().all(in_hand) {
                    return Err(err("not_your_card", "you can only pass your own cards"));
                }
                if !distinct(cards) {
                    return Err(err("duplicate_card", "pass three different cards"));
                }
                Ok(vec![])
            }
            (Action::NoTwoOfClubs, Phase::FirstLead { .. }) => Ok(vec![]),
            (Action::Play { card }, Phase::FirstLead { .. } | Phase::Playing { .. }) => {
                if !in_hand(card) {
                    return Err(err("not_your_card", "that card isn't in your hand"));
                }
                Ok(vec![*card])
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        match *action {
            Action::Pass { cards } => self.apply_pass(seat, cards, ctx),
            Action::Play { card } => self.apply_play(seat, card, pk, ctx),
            Action::NoTwoOfClubs => self.apply_decline(seat, ctx),
        }
    }

    fn resolve(&mut self, _: &[Resolved], pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        let first_lead = Phase::FirstLead { declined: [false; 4] };
        self.phase = match self.phase {
            Phase::Dealing if self.pass_direction() == PassDirection::Hold => first_lead,
            Phase::Dealing => Phase::Passing { chosen: [None; 4] },
            Phase::Receiving => first_lead,
            Phase::Exposing => {
                // R8.3: whoever holds the 2♣ denied it.
                let holder = (0..SEATS)
                    .find(|&s| self.hand(s).iter().any(|&c| pk.get(c) == Some(TWO_OF_CLUBS)));
                let holder =
                    holder.ok_or_else(|| err("no_two_of_clubs", "the 2♣ isn't in any hand"))?;
                return self.end_hand(revoke_result(holder), ctx);
            }
            _ => return Err(err("unexpected_resolution", "nothing was pending")),
        };
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        let leader = match self.phase {
            Phase::Playing { leader } => leader,
            _ => 0,
        };
        PublicView {
            phase: match self.phase {
                Phase::Dealing => "dealing",
                Phase::Passing { .. } => "passing",
                Phase::Receiving => "receiving",
                Phase::FirstLead { .. } => "firstLead",
                Phase::Playing { .. } => "playing",
                Phase::Exposing => "exposing",
                Phase::Finished => "finished",
            },
            declined: match self.phase {
                Phase::FirstLead { declined } => declined,
                _ => [false; 4],
            },
            hand_number: self.hand_number,
            pass_direction: self.pass_direction(),
            hand_sizes: std::array::from_fn(|s| self.hand(s as Seat).len()),
            passed: match &self.phase {
                Phase::Passing { chosen } => std::array::from_fn(|s| chosen[s].is_some()),
                _ => [false; 4],
            },
            turn: self.turn(),
            trick: self
                .zones
                .cards(Zone::Trick)
                .iter()
                .enumerate()
                .map(|(i, &c)| TrickCard {
                    seat: (leader + i as Seat) % SEATS,
                    face: pk.get(c).map(Face::from),
                })
                .collect(),
            tricks_done: self.tricks_done,
            hearts_broken: self.hearts_broken,
            hand_points: std::array::from_fn(|s| {
                self.zones
                    .cards(Zone::Taken(s as Seat))
                    .iter()
                    .filter_map(|&c| pk.get(c))
                    .map(points)
                    .sum()
            }),
            scores: self.scores,
            last_trick: self.last_trick.clone(),
            history: self.history.clone(),
            outcome: self.outcome.clone(),
        }
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        let mut hand: Vec<HandCard> = self
            .hand(sk.seat)
            .iter()
            .map(|&c| HandCard { card: c, face: sk.get(c).map(Face::from) })
            .collect();
        hand.sort_by_key(|h| h.face.map_or((Suit::Hearts, u8::MAX), |f| (f.suit, f.rank)));
        PrivateView {
            seat: sk.seat,
            hand,
            passing: match &self.phase {
                Phase::Passing { chosen } => chosen[sk.seat as usize],
                _ => None,
            },
        }
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        match self.phase {
            Phase::Passing { .. } => {
                let h = self.hand(sk.seat);
                let mut out = Vec::new();
                for i in 0..h.len() {
                    for j in i + 1..h.len() {
                        for k in j + 1..h.len() {
                            out.push(Action::Pass { cards: [h[i], h[j], h[k]] });
                        }
                    }
                }
                out
            }
            Phase::FirstLead { .. } => match self.legal_plays(sk).first() {
                Some(&card) => vec![Action::Play { card }],
                None => vec![Action::NoTwoOfClubs], // R8.2
            },
            Phase::Playing { .. } => {
                self.legal_plays(sk).into_iter().map(|card| Action::Play { card }).collect()
            }
            _ => vec![],
        }
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let Some(out) = &self.outcome else { return Vec::new() };
        let me = seat as usize;
        let won = out.winners().any(|s| s == seat);
        let h = &self.history;
        let mut got = Vec::new();
        if won {
            got.push("hearts.win");
        }
        if h.iter().any(|r| r.moon == Some(seat)) {
            got.push("hearts.moon");
        }
        if h.iter().any(|r| r.moon.is_none() && r.revoke.is_none() && r.points[me] == 0) {
            got.push("hearts.clean");
        }
        if won && h.iter().all(|r| r.queen != Some(seat)) {
            got.push("hearts.dodge");
        }
        // Alone at the bottom (most points) after some hand before the last.
        let mut totals = [0u32; 4];
        let behind = h[..h.len().saturating_sub(1)].iter().any(|r| {
            for (t, p) in totals.iter_mut().zip(r.points) {
                *t += p;
            }
            (0..4).all(|s| s == me || totals[s] < totals[me])
        });
        if won && behind {
            got.push("hearts.comeback");
        }
        got
    }
}
