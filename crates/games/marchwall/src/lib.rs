//! Marchwall: an original tile-laying game, the base rules and the Farmers option. Rules:
//! `RULES.md`; tests cite them as `R<n>`.

pub mod board;
pub mod bot;
pub mod rules;
mod tiles;
mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error as err,
};
use board::{Board, Feature, FeatureKind, Grid, Placed, placements};
use serde::{Deserialize, Serialize};

pub use tiles::{LAYOUTS, START};
pub use view::{Closing, Earned, FeatureView, Member, Preview, PrivateView, PublicView, Tally};

/// Tiles in the box: the start tile and 71 land tiles (R1.3).
pub const TILE_COUNT: usize = 72;
/// Followers per player (R1.2).
pub const FOLLOWERS: u8 = 7;
/// The latest events the view keeps (`seq` counts all of them).
const EVENTS: usize = 64;

/// The layout of a card (R2.4). Card 0 is the start tile; the others are the rest of each layout's
/// copies, in layout order.
pub fn layout_of(card: CardId) -> u8 {
    if card.0 == 0 {
        return START;
    }
    let mut n = card.0 - 1;
    for (i, t) in LAYOUTS.iter().enumerate() {
        let left = u16::from(t.copies) - u16::from(i == usize::from(START));
        if n < left {
            return i as u8;
        }
        n -= left;
    }
    START
}

/// What a side of a tile shows (R1.4).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Kind {
    Town,
    Road,
    Meadow,
}

/// One field area of a tile (R13.3): the edge thirds it reaches and the towns it touches.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Field {
    /// Bit `side * 3 + third`, thirds clockwise from the north-west corner.
    pub slots: u16,
    /// Bit `i` for town segment `i` of the same tile (R13.4).
    pub towns: u8,
}

/// One tile layout. The layouts are data: see `tiles.rs`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Tile {
    pub id: &'static str,
    /// How many tiles in the box have this layout.
    pub copies: u8,
    /// N, E, S, W.
    pub sides: [Kind; 4],
    /// Each town segment, as a side mask (bit `d` = side `d`).
    pub towns: &'static [u8],
    /// Each road segment, as a side mask; a one-side road ends on the tile.
    pub roads: &'static [u8],
    pub fields: &'static [Field],
    pub priory: bool,
    pub banner: bool,
}

/// Where a follower stands on a tile (R5.5). The index picks the segment on that tile.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Piece {
    /// A knight, on a town segment.
    Town(u8),
    /// A traveller, on a road segment.
    Road(u8),
    /// A monk, on the priory.
    Priory,
    /// A herder, on a field: index into the tile's meadow areas (R13.1).
    Meadow(u8),
}

/// The lobby's settings (`Config` in the web's `GAMES`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// The Farmers option (R13.6): herders and field scoring.
    pub farmers: bool,
    /// Optional draw-pile cap for short/tutorial games (default: all 71 land tiles).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pile_size: Option<u8>,
}

impl Default for Config {
    fn default() -> Self {
        Self { farmers: true, pile_size: None }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Zone {
    Pile,
    Drawn,
    Discard,
    Board,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    /// Waiting for the shuffled pile.
    Setup,
    /// Waiting for the next tile to be shown.
    Drawing,
    /// The seat to move must place the tile it drew.
    Placing,
    Finished,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Action {
    /// The whole turn in one move: place the drawn tile at `(x, y)` with `rot` clockwise
    /// quarter-turns (R4), and deploy one follower on a free feature of that tile, or nothing
    /// (R5.1). Sent once, so the table sees the tile and its follower together.
    Play { x: i32, y: i32, rot: u8, deploy: Option<Piece> },
}

/// What happened, for the table's log, beats and sounds. All of it is public.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Event {
    Placed {
        seat: Seat,
        x: i32,
        y: i32,
        tile: u8,
        rot: u8,
    },
    /// A tile with no legal place went back in the box (R4.2).
    Discarded {
        seat: Seat,
        tile: u8,
    },
    Deployed {
        seat: Seat,
        tile: usize,
        piece: Piece,
    },
    /// A feature scored: when it closed (R6), or at the end (`last`, R10). `seats` each took
    /// `points`; `returned` came home (R6.6).
    Scored {
        feature: FeatureKind,
        members: Vec<Member>,
        points: u32,
        seats: Vec<Seat>,
        returned: Vec<Follower>,
        last: bool,
    },
    Finished,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Follower {
    pub seat: Seat,
    /// Index into the board's tiles.
    pub tile: usize,
    pub piece: Piece,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Marchwall {
    seats: u8,
    /// The Farmers option (R13.6), fixed at setup.
    farmers: bool,
    /// Optional draw-pile cap applied right after the setup shuffle (tutorials).
    #[serde(skip)]
    pile_size: Option<u8>,
    zones: Zones<Zone>,
    phase: Phase,
    turn: Seat,
    drawn: Option<CardRef>,
    /// Index into `board.tiles` of the tile placed last.
    placed: Option<usize>,
    board: Board,
    followers: Vec<Follower>,
    supply: Vec<u8>,
    scores: Vec<u32>,
    events: Vec<Event>,
    /// Events logged ever: `events` keeps only the latest.
    seq: u32,
    outcome: Option<Standings>,
    /// R10.4: how the game went. Kept outside the state both sides sign: it follows from the log.
    #[serde(skip)]
    tally: Tally,
}

impl Marchwall {
    pub fn phase(&self) -> Phase {
        self.phase
    }

    pub fn turn(&self) -> Seat {
        self.turn
    }

    pub fn seats(&self) -> u8 {
        self.seats
    }

    pub fn farmers(&self) -> bool {
        self.farmers
    }

    pub fn zones(&self) -> &Zones<Zone> {
        &self.zones
    }

    pub fn board(&self) -> &Board {
        &self.board
    }

    pub fn followers(&self) -> &[Follower] {
        &self.followers
    }

    pub fn supply(&self) -> &[u8] {
        &self.supply
    }

    pub fn scores(&self) -> &[u32] {
        &self.scores
    }

    pub fn placed(&self) -> Option<usize> {
        self.placed
    }

    /// The latest events, oldest first.
    pub fn events(&self) -> &[Event] {
        &self.events
    }

    /// Layout of the tile being placed, if it has been shown.
    fn face(&self, pk: &PublicKnowledge) -> RuleResult<u8> {
        let card = self.drawn.ok_or_else(Self::wrong)?;
        pk.get(card).map(layout_of).ok_or_else(|| err("unrevealed", "the tile isn't shown yet"))
    }

    fn wrong() -> RuleError {
        RuleError::wrong_phase()
    }

    /// The drawn tile's layout from a seat's knowledge (legal moves and bots).
    pub(crate) fn face_of(&self, sk: &SeatKnowledge) -> Option<u8> {
        sk.get(self.drawn?).map(layout_of)
    }

    /// R5.1, R5.2: the pieces the seat to move could deploy if it placed the tile `layout` at
    /// `(x, y)` turned `rot`: a free feature on that tile, and none when its supply is empty.
    pub fn deploy_pieces(&self, layout: u8, x: i32, y: i32, rot: u8) -> Vec<Piece> {
        let mut board = self.board.clone();
        board.tiles.push(Placed { x, y, tile: layout, rot });
        self.deploy_options(&board, board.tiles.len() - 1)
    }

    /// Pieces the turn's seat may deploy on the tile at `idx` of `board` (R5.2).
    fn deploy_options(&self, board: &Board, idx: usize) -> Vec<Piece> {
        self.deploy_options_in(&rules::all_features(board, self.farmers), idx)
    }

    /// Pieces the turn's seat may deploy on the tile at `idx`, among `all` the board's features:
    /// a free feature on that tile, and none when its supply is empty (R5.2).
    pub(crate) fn deploy_options_in(&self, all: &[Feature], idx: usize) -> Vec<Piece> {
        if self.supply[self.turn as usize] == 0 {
            return Vec::new();
        }
        all.iter()
            .filter(|f| f.has_tile(idx) && rules::on(f, &self.followers).is_empty())
            .flat_map(|f| f.members.iter().filter(|(t, _)| *t == idx).map(|&(_, piece)| piece))
            .collect()
    }

    fn log(&mut self, e: Event) {
        self.seq += 1;
        self.events.push(e);
        if self.events.len() > EVENTS {
            self.events.remove(0);
        }
    }

    /// R3.1, R4.2: draws the next tile, or ends the game when the pile is empty (R9.1).
    fn draw(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        self.drawn = None;
        if self.zones.is_empty(Zone::Pile) {
            return self.finish();
        }
        let card = self.zones.deal(Zone::Pile, Zone::Drawn, 1)?[0];
        self.drawn = Some(card);
        ctx.reveal_public(vec![card]);
        self.phase = Phase::Drawing;
        Ok(())
    }

    /// R3.1 step 3 and R6: scores every feature the placement completed, returns followers from
    /// those features, then hands the turn on.
    fn end_turn(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let idx = self.placed.ok_or_else(Self::wrong)?;
        for f in rules::completed_by(&self.board, idx) {
            let points = rules::points(&f, &self.board);
            let seats = rules::winners(&f, &self.followers, self.seats);
            let returned = rules::on(&f, &self.followers);
            self.followers.retain(|fo| !returned.contains(fo));
            for fo in &returned {
                self.supply[fo.seat as usize] += 1; // R6.6
            }
            self.score(&f, points, seats, returned, false);
        }
        self.tally.turns.push(self.scores.clone());
        self.turn = (self.turn + 1) % self.seats;
        self.draw(ctx)
    }

    /// Pays `points` to each of `seats` and records it.
    fn score(
        &mut self,
        f: &Feature,
        points: u32,
        seats: Vec<Seat>,
        returned: Vec<Follower>,
        last: bool,
    ) {
        for &s in &seats {
            self.scores[s as usize] += points;
            let from = &mut self.tally.from[s as usize];
            match f.kind {
                FeatureKind::Road => from.road += points,
                FeatureKind::Town => from.town += points,
                FeatureKind::Priory => from.priory += points,
                FeatureKind::Field => from.field += points,
            }
        }
        let members = view::members(f);
        self.log(Event::Scored { feature: f.kind, members, points, seats, returned, last });
    }

    /// R10: incomplete features and fields score at the end, and nothing is returned.
    fn finish(&mut self) -> RuleResult<()> {
        self.phase = Phase::Finished;
        let owed = rules::final_scoring(&self.board, &self.followers, self.seats, self.farmers);
        for (f, points, seats) in owed {
            self.score(&f, points, seats, Vec::new(), true);
        }
        self.tally.turns.push(self.scores.clone());
        let scores = (0..self.seats).map(|s| (s, i64::from(self.scores[s as usize])));
        self.outcome = Some(Standings::highest_wins(scores));
        self.log(Event::Finished);
        Ok(())
    }
}

impl Game for Marchwall {
    const ID: &'static str = "marchwall";
    const SEATS: (u8, u8) = (2, 5);
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        (0..TILE_COUNT as u16).map(CardId).collect()
    }

    fn setup(config: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(Self::SEATS.0..=Self::SEATS.1).contains(&seats) {
            return Err(err("seats", "Marchwall is for 2 to 5 players"));
        }
        let mut zones = Zones::new(Zone::Pile, TILE_COUNT as u16);
        // R1.3, R2.3: the start tile (card 0) goes in the middle, face up, unshuffled.
        zones.move_card(CardRef(0), Zone::Pile, Zone::Board)?;
        ctx.shuffle(zones.cards(Zone::Pile).to_vec());
        Ok(Self {
            seats,
            farmers: config.farmers,
            pile_size: config.pile_size,
            zones,
            phase: Phase::Setup,
            turn: 0,
            drawn: None,
            placed: None,
            board: Board { tiles: vec![Placed { x: 0, y: 0, tile: START, rot: 0 }] },
            followers: Vec::new(),
            supply: vec![FOLLOWERS; seats as usize],
            scores: vec![0; seats as usize],
            events: Vec::new(),
            seq: 0,
            outcome: None,
            tally: Tally { turns: Vec::new(), from: vec![Earned::default(); seats as usize] },
        })
    }

    fn active_seats(&self) -> SeatSet {
        match self.phase {
            Phase::Placing => SeatSet::one(self.turn),
            _ => SeatSet::EMPTY,
        }
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        match (self.phase, action) {
            (Phase::Placing, Action::Play { x, y, rot, deploy }) => {
                let id = self.face(pk)?;
                let grid = Grid::new(&self.board);
                if *rot > 3 || !board::fits(&self.board, &grid, id, *x, *y, *rot) {
                    return Err(err("illegal_placement", "the tile doesn't match its neighbours")); // R4.1
                }
                if let Some(piece) = deploy
                    && !self.deploy_pieces(id, *x, *y, *rot).contains(piece)
                {
                    return Err(err("not_free", "that feature can't take a follower")); // R5.1, R5.2
                }
                Ok(Vec::new())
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
        let Action::Play { x, y, rot, deploy } = action;
        let id = self.face(pk)?;
        let card = self.drawn.ok_or_else(Self::wrong)?;
        self.zones.move_card(card, Zone::Drawn, Zone::Board)?;
        self.board.tiles.push(Placed { x: *x, y: *y, tile: id, rot: *rot });
        let idx = self.board.tiles.len() - 1;
        self.placed = Some(idx);
        self.drawn = None;
        self.log(Event::Placed { seat, x: *x, y: *y, tile: id, rot: *rot });
        if let Some(piece) = deploy {
            self.followers.push(Follower { seat, tile: idx, piece: *piece });
            self.supply[seat as usize] -= 1;
            self.log(Event::Deployed { seat, tile: idx, piece: *piece });
        }
        self.end_turn(ctx)
    }

    fn resolve(&mut self, _: &[Resolved], pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        match self.phase {
            Phase::Setup => {
                if let Some(limit) = self.pile_size {
                    let keep = usize::from(limit).clamp(1, TILE_COUNT - 1);
                    let tail: Vec<CardRef> =
                        self.zones.cards(Zone::Pile).iter().skip(keep).copied().collect();
                    for c in tail {
                        self.zones.move_card(c, Zone::Pile, Zone::Discard)?;
                    }
                }
                self.draw(ctx)
            }
            Phase::Drawing => {
                let card = self.drawn.ok_or_else(Self::wrong)?;
                let id = self.face(pk)?;
                let grid = Grid::new(&self.board);
                if placements(&self.board, &grid, id).is_empty() {
                    // R4.2: no legal place for this tile; it goes back in the box.
                    self.zones.move_card(card, Zone::Drawn, Zone::Discard)?;
                    self.drawn = None;
                    self.log(Event::Discarded { seat: self.turn, tile: id });
                    self.draw(ctx)
                } else {
                    self.phase = Phase::Placing;
                    Ok(())
                }
            }
            _ => Err(err("unexpected_resolution", "nothing was pending")),
        }
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        view::public(self, pk)
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        view::private(self, sk)
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return Vec::new();
        }
        match self.phase {
            Phase::Placing => {
                let Some(id) = self.face_of(sk) else { return Vec::new() };
                let grid = Grid::new(&self.board);
                // Each placement without a follower; the spots a follower could take there are
                // `deploy_pieces`, which the view lists per placement.
                placements(&self.board, &grid, id)
                    .into_iter()
                    .map(|(x, y, rot)| Action::Play { x, y, rot, deploy: None })
                    .collect()
            }
            _ => Vec::new(),
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }
}
