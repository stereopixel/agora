//! Test harness: a simulated table whose draw pile is stacked, so a test knows every tile drawn.
#![allow(dead_code)]

use agora_core::{CardId, Game, RuleError, Seat};
use agora_sim::{Bot, Sim};
use game_marchwall::{
    Action, Config, Kind, LAYOUTS, Marchwall, Piece, TILE_COUNT, Tile, layout_of,
};

/// The cards of the draw pile, in card order: every card but the start tile's (card 0).
fn pile() -> Vec<u16> {
    (1..TILE_COUNT as u16).collect()
}

/// Card ids for the draw pile: a card of each layout in `first`, in this order, then every other
/// land card in id order.
pub fn stack(first: &[u8]) -> Vec<CardId> {
    let mut pool = pile();
    let mut out = Vec::new();
    for &layout in first {
        let i = pool.iter().position(|&c| layout_of(CardId(c)) == layout).expect("tile left");
        out.push(CardId(pool.remove(i)));
    }
    out.extend(pool.into_iter().map(CardId));
    out
}

/// Sides as letters, clockwise from north: `c` town, `r` road, `f` meadow.
pub fn sig(t: &Tile) -> String {
    t.sides
        .iter()
        .map(|k| match k {
            Kind::Town => 'c',
            Kind::Road => 'r',
            Kind::Meadow => 'f',
        })
        .collect()
}

/// The smallest of the four turns of a sides string, so shapes match whatever the stored turn.
pub fn canon(s: &str) -> String {
    let c: Vec<char> = s.chars().collect();
    (0..4)
        .map(|r| (0..4).map(|i| c[(i + 4 - r) % 4]).collect::<String>())
        .min()
        .expect("four turns")
}

/// The layout with this name (`src/tiles.rs`).
pub fn id(name: &str) -> u8 {
    LAYOUTS.iter().position(|t| t.id == name).unwrap_or_else(|| panic!("no layout {name}")) as u8
}

/// The turn that puts the tile's first side of `kind` on board side `want` (0 N, 1 E, 2 S, 3 W).
pub fn turn_for(tile: u8, kind: Kind, want: usize) -> u8 {
    let k =
        LAYOUTS[tile as usize].sides.iter().position(|s| *s == kind).expect("a side of that kind");
    ((want + 4 - k) % 4) as u8
}

pub struct Table {
    pub sim: Sim<Marchwall>,
}

impl Table {
    pub fn new(seats: u8, seed: u64) -> Self {
        Self { sim: Sim::new(&Config::default(), seats, seed).expect("setup") }
    }

    /// The draw pile is dealt as `first`, then the rest. The first entry is the first tile drawn.
    pub fn stacked(seats: u8, first: &[u8]) -> Self {
        Self::stacked_with(&Config::default(), seats, first)
    }

    /// As `stacked`, with these settings.
    pub fn stacked_with(config: &Config, seats: u8, first: &[u8]) -> Self {
        Self { sim: Sim::stacked(config, seats, 1, vec![stack(first)]).expect("setup") }
    }

    pub fn game(&self) -> &Marchwall {
        self.sim.game()
    }

    /// Tile id of the tile now shown for placing.
    pub fn drawn(&self) -> u8 {
        self.game().public_view(self.sim.public()).drawn.expect("a tile is shown")
    }

    pub fn submit(&mut self, seat: Seat, a: Action) -> Result<(), RuleError> {
        self.sim.submit(seat, a).expect("no desync")
    }

    /// The whole turn: the drawn tile at `(x, y)` turned `rot`, and a follower on `deploy`.
    pub fn play(
        &mut self,
        seat: Seat,
        (x, y, rot): (i32, i32, u8),
        deploy: Option<Piece>,
    ) -> Result<(), RuleError> {
        self.submit(seat, Action::Play { x, y, rot, deploy })
    }

    /// The spots a follower could take if the drawn tile were placed at `(x, y)` turned `rot`.
    pub fn open(&self, (x, y, rot): (i32, i32, u8)) -> Vec<Piece> {
        let turn = self.game().public_view(self.sim.public()).turn;
        self.game()
            .private_view(&self.sim.peer(turn).private)
            .previews
            .iter()
            .find(|p| (p.x, p.y, p.rot) == (x, y, rot))
            .map(|p| p.spots.iter().filter(|s| s.open).map(|s| s.piece).collect())
            .unwrap_or_default()
    }

    /// The legal actions for `seat` right now.
    pub fn legal(&self, seat: Seat) -> Vec<Action> {
        self.game().legal_actions(&self.sim.peer(seat).private)
    }

    /// Bots for every seat.
    pub fn bots(
        seats: u8,
        bot: impl Fn(u8) -> Box<dyn Bot<Marchwall>>,
    ) -> Vec<Box<dyn Bot<Marchwall>>> {
        (0..seats).map(bot).collect()
    }
}
