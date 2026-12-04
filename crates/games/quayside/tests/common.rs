//! Test harness: a simulated table with stacked deeds and tiles. Lots are named by the number
//! players see (1–85), trades by index (0 = Chandler … 11 = Brewery).
#![allow(dead_code)]

use agora_core::{CardId, CardRef, Game, RuleError, Seat, SeatKnowledge};
use agora_sim::{Bot, Sim};
use game_quayside::map::LOTS;
use game_quayside::rules::{CARDS, Kind, kind};
use game_quayside::{Action, Bundle, Config, Phase, Quayside, Shop};

/// Tile card ids: `first` in this order, then every other tile.
pub fn tile_stack(first: &[u8]) -> Vec<CardId> {
    let mut pool: Vec<CardId> = (LOTS..CARDS).map(|i| CardId(i as u16)).collect();
    let mut out = Vec::new();
    for &t in first {
        let i = pool.iter().position(|&c| kind(c) == Kind::Tile(t)).expect("tile left");
        out.push(pool.remove(i));
    }
    out.extend(pool);
    out
}

/// Deed card ids for lots (1-based) in this order, then every other deed.
pub fn deed_stack(first: &[u8]) -> Vec<CardId> {
    let mut pool: Vec<CardId> = (0..LOTS).map(|i| CardId(i as u16)).collect();
    let mut out = Vec::new();
    for &lot in first {
        let i = pool.iter().position(|&c| c.0 == (lot - 1) as u16).expect("deed left");
        out.push(pool.remove(i));
    }
    out.extend(pool);
    out
}

pub struct Table {
    pub sim: Sim<Quayside>,
}

impl Table {
    pub fn new(seats: u8, seed: u64) -> Self {
        Self { sim: Sim::new(&Config::default(), seats, seed).expect("setup") }
    }

    /// Year 1 deals `deeds` (lot numbers) seat by seat and draws `tiles` (trades) seat by seat.
    pub fn stacked(seats: u8, tiles: &[u8], deeds: &[u8]) -> Self {
        let stacks = vec![tile_stack(tiles), deed_stack(deeds)];
        Self { sim: Sim::stacked(&Config::default(), seats, 1, stacks).expect("setup") }
    }

    pub fn game(&self) -> &Quayside {
        self.sim.game()
    }

    pub fn submit(&mut self, seat: Seat, a: Action) -> Result<(), RuleError> {
        self.sim.submit(seat, a).expect("no desync")
    }

    /// The deed card for a lot (1-based) dealt to `seat`.
    pub fn deed(&self, seat: Seat, lot: u8) -> CardRef {
        *self
            .game()
            .deeds(seat)
            .iter()
            .find(|&&c| self.sim.table().face(c).0 == (lot - 1) as u16)
            .unwrap_or_else(|| panic!("seat {seat} wasn't dealt lot {lot}"))
    }

    /// Lots (1-based) dealt to `seat` this year.
    pub fn dealt(&self, seat: Seat) -> Vec<u8> {
        let mut v: Vec<u8> =
            self.game().deeds(seat).iter().map(|&c| self.sim.table().face(c).0 as u8 + 1).collect();
        v.sort_unstable();
        v
    }

    pub fn keep(&mut self, seat: Seat, lots: &[u8]) -> Result<(), RuleError> {
        let deeds = lots.iter().map(|&l| self.deed(seat, l)).collect();
        self.submit(seat, Action::Keep { deeds })
    }

    /// Everyone keeps their first deeds (lowest card slots).
    pub fn keep_first(&mut self) {
        let (_, k) = self.game().deed_counts();
        for s in 0..self.game().seats() {
            let deeds = self.game().deeds(s)[..k].to_vec();
            self.submit(s, Action::Keep { deeds }).expect("keep");
        }
    }

    /// A tile of `trade` in `seat`'s hand.
    pub fn tile(&self, seat: Seat, trade: u8) -> CardRef {
        *self
            .game()
            .tiles(seat)
            .iter()
            .find(|&&c| kind(self.sim.table().face(c)) == Kind::Tile(trade))
            .unwrap_or_else(|| panic!("seat {seat} holds no tile of trade {trade}"))
    }

    pub fn trades(&self, seat: Seat) -> Vec<u8> {
        let mut v: Vec<u8> = self
            .game()
            .tiles(seat)
            .iter()
            .map(|&c| match kind(self.sim.table().face(c)) {
                Kind::Tile(t) => t,
                Kind::Deed(_) => panic!("a deed in hand"),
            })
            .collect();
        v.sort_unstable();
        v
    }

    /// `seat`'s sealed building for the year: `(lot, trade)` pairs, lots 1-based.
    pub fn build(&mut self, seat: Seat, shops: &[(u8, u8)]) -> Result<(), RuleError> {
        let mut shops_out: Vec<Shop> = Vec::new();
        for &(lot, trade) in shops {
            let tile = *self
                .game()
                .tiles(seat)
                .iter()
                .find(|&&c| {
                    kind(self.sim.table().face(c)) == Kind::Tile(trade)
                        && !shops_out.iter().any(|s| s.tile == c)
                })
                .unwrap_or_else(|| panic!("seat {seat} holds no spare tile of trade {trade}"));
            shops_out.push(Shop { lot: lot - 1, tile });
        }
        self.submit(seat, Action::Build { shops: shops_out })
    }

    pub fn done(&mut self, seat: Seat) -> Result<(), RuleError> {
        self.submit(seat, Action::Done)
    }

    /// Everyone who still may says done (ends trading), or builds nothing (ends building).
    pub fn all_done(&mut self) {
        let building = self.phase() == Phase::Building;
        for s in 0..self.game().seats() {
            if self.game().active_seats().contains(s) && !self.game().is_done(s) {
                if building {
                    self.build(s, &[]).expect("build nothing");
                } else {
                    self.done(s).expect("done");
                }
            }
        }
    }

    pub fn offer(
        &mut self,
        from: Seat,
        to: Seat,
        give: Bundle,
        take: Bundle,
    ) -> Result<(), RuleError> {
        self.submit(from, Action::Offer { to: Some(to), give, take })
    }

    /// The id of the newest offer.
    pub fn last_offer(&self) -> u32 {
        self.game().offers().last().expect("an offer").id
    }

    pub fn owner(&self, lot: u8) -> Option<Seat> {
        self.game().lots()[lot as usize - 1].owner
    }

    pub fn phase(&self) -> Phase {
        self.game().phase().clone()
    }

    pub fn sk(&self, seat: Seat) -> &SeatKnowledge {
        &self.sim.peer(seat).private
    }
}

pub fn lots(l: &[u8]) -> Bundle {
    Bundle { lots: l.iter().map(|&x| x - 1).collect(), ..Bundle::default() }
}

pub fn money(m: u32) -> Bundle {
    Bundle { money: m, ..Bundle::default() }
}

/// The game's own bot.
pub struct Merchant;

impl Bot<Quayside> for Merchant {
    fn choose(&mut self, game: &Quayside, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        game.bot(sk).unwrap_or_else(|| legal[0].clone())
    }
}
