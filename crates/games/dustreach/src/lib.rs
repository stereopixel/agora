//! Dustreach (see `RULES.md`): rail barons race the time track while the Sleepers wake.
//!
//! Nothing is hidden. Everything random (a flipped tile's face, a card, a Revelation, a Sleeper's
//! step) comes from the table's shared randomness (`Ctx::random`) at the moment it matters, so no
//! face exists before it is drawn. Every draw is `value % n` of [`data::BOUND`].

pub mod bot;
pub mod data;
pub mod map;
mod rules;

use agora_core::{
    CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleResult, Seat, SeatKnowledge, SeatSet,
    Standings, rule_error as err,
};
use data::*;
use map::{Terrain, board, distance};
use serde::{Deserialize, Serialize};

pub use rules::*;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// Only matters alone (R14.1).
    pub difficulty: Difficulty,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FarmPlace {
    pub hex: u8,
    pub kind: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeStep {
    pub export: bool,
    /// Coal (0) or iron (1).
    pub good: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    PlacePort {
        hex: u8,
    },
    /// `slot` 0 is Railway A, 1 is Railway B; each track is `[from, to]` hexes.
    Rail {
        slot: u8,
        tracks: Vec<[u8; 2]>,
    },
    Mine {
        hex: u8,
        good: u8,
    },
    Buy {
        unit: u8,
        count: u8,
    },
    Farm {
        farms: Vec<FarmPlace>,
    },
    /// Take display card `pick`, or pay 1 Gold to look at two cards from the pile (`None`, R6.4).
    Recruit {
        pick: Option<u8>,
    },
    /// After looking at two cards: keep one (`keep` 0 or 1), the other goes back on top; `swap`
    /// trades the kept card for display card `swap`.
    Keep {
        keep: u8,
        swap: Option<u8>,
    },
    /// Alone, pay 1 Gold to throw display cards away (by position) and draw new ones (R14.1).
    Refresh {
        discard: Vec<u8>,
    },
    Trade {
        steps: Vec<TradeStep>,
    },
    Attack {
        hex: u8,
        force: [u8; UNITS],
    },
    /// A one-use card; `targets` depend on the card (R7.2).
    Play {
        card: u8,
        targets: Vec<u8>,
    },
    /// A card used in a fight: `target` is a tile of the hex, `unit` a unit kind (R7.3).
    Use {
        card: u8,
        target: Option<u8>,
        unit: Option<u8>,
    },
    Retrieve,
    /// Draw the next Old One card.
    Continue,
    /// Withdraw everything / only the Airships / everything but the Airships (R10.9).
    Withdraw,
    WithdrawAir,
    WithdrawGround,
    /// Put one damage cube on a stack of units (R10.4).
    Assign {
        unit: u8,
    },
    /// Count the card just drawn (when a card could be answered, R7.3).
    Resolve,
    /// Don't defend a farm (R7.4).
    Decline,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tile {
    pub level: u8,
    /// Index into [`TILE_POOL`]; `None` until flipped (R11.1).
    pub face: Option<u8>,
    pub damage: u8,
    /// Flipped only by the final reveal, so it scores double for the Sleepers (R12.3).
    pub late: bool,
    /// Damage dealt by each seat (R10.6).
    pub by: [u8; 4],
}

impl Tile {
    pub fn info(&self) -> Option<TileType> {
        self.face.map(|f| TILE_POOL[f as usize])
    }
    pub fn kind(&self) -> Option<u8> {
        self.info().map(|i| i.0)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Farm {
    pub seat: Seat,
    pub kind: u8,
    pub blighted: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HexState {
    pub tiles: Vec<Tile>,
    pub resources: [u8; 4],
    pub farm: Option<Farm>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    pub a: u8,
    pub b: u8,
    pub seat: Seat,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub port: Option<u8>,
    /// Coal, iron, gold, phosphate.
    pub stock: [u8; 4],
    /// Units in the Barracks.
    pub units: [u8; UNITS],
    /// Cubes in each action box (the rest are in HQ).
    pub boxes: [u8; BOXES],
    pub cards: Vec<u8>,
    /// Faces of tiles this player destroyed.
    pub claimed: Vec<u8>,
    /// Of those, how many it destroyed alone.
    pub alone: u8,
    pub claimed_vp: i32,
}

impl Player {
    pub fn hq(&self) -> u8 {
        CUBES - self.boxes.iter().sum::<u8>()
    }
    pub fn has(&self, card: u8) -> bool {
        self.cards.contains(&card)
    }
    /// Damage a unit of kind `u` soaks (R10.4).
    pub fn capacity(&self, u: usize) -> u8 {
        let extra = match u {
            ARMOURED_CAR => self.has(CAR_ARMOUR),
            TRAIN => self.has(TRAIN_ARMOUR),
            AIRSHIP => self.has(AIR_ARMOUR),
            _ => false,
        };
        UNIT_INFO[u].capacity + extra as u8
    }
}

/// A fight in progress (R10): the force is out of the Barracks until it ends.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Combat {
    pub seat: Seat,
    pub hex: u8,
    pub units: [u8; UNITS],
    /// Cubes on the top unit of each stack (R10.4).
    pub cubes: [u8; UNITS],
    pub steps: u8,
    /// Sanity left for this fight (R10.1).
    pub sanity: u8,
    /// Cards already used in this fight.
    pub used: Vec<u8>,
    /// Cubes still to be put on a stack.
    pub owed: u8,
    /// A card drawn but not yet counted (waiting on Resolve or an answer).
    pub drawn: Option<u8>,
    /// Defeated by a lost Sanity, to be settled when the cubes are placed.
    pub broken: bool,
    /// What the last step did, for the UI: the card and who was hurt.
    pub last: Option<StepReport>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct StepReport {
    pub card: u8,
    pub dealt: Vec<(u8, u8)>,
    pub cubes: u8,
    pub air: u8,
    pub sanity: u8,
    pub destroyed: Vec<u8>,
    pub killed: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Pending {
    Display,
    Flip { tiles: Vec<(u8, u8)> },
    Recruit { seat: Seat, pick: Option<u8> },
    Refresh { n: u8 },
    Step,
    Defence { seat: Seat },
    Activate { lit: bool },
}

/// Two cards looked at after paying for Recruit (R6.4).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    pub seat: Seat,
    pub cards: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Cont {
    Advance,
    Combat { seat: Seat, hex: u8, force: [u8; UNITS] },
    Finish,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    Ports,
    Playing,
    Over,
}

/// What happened lately, for the UI's beats.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Event {
    Activated { space: u8, revelation: Option<u8> },
    Moved { from: u8, to: u8, face: u8 },
    Blighted { hex: u8 },
    Flipped { hex: u8, face: u8 },
    Claimed { seat: Seat, face: u8, vp: i32 },
    PortLost { seat: Seat },
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ending {
    pub sleepers: i64,
    pub sleepers_win: bool,
    pub port_lost: Option<Seat>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Dustreach {
    pub cfg: Config,
    pub seats: u8,
    pub phase: Phase,
    /// Seats still to place a Port, the next one last (R3.1).
    pub ports_left: Vec<Seat>,
    pub pos: Vec<u8>,
    /// Who arrived on a space later sits higher in the stack (R2.3).
    pub stamp: Vec<u32>,
    pub stamp_ctr: u32,
    pub old: u8,
    pub players: Vec<Player>,
    pub hexes: Vec<HexState>,
    pub tracks: Vec<Track>,
    pub supply: [u8; UNITS],
    pub display: Vec<u8>,
    pub deck: Vec<u8>,
    pub tile_pool: [Vec<u8>; 3],
    pub rev_pool: [Vec<u8>; 3],
    /// Old One cards not yet drawn; refilled when empty (R10.2).
    pub cards: Vec<u8>,
    /// Personality cards put back on top of the pile, drawn first (R6.4).
    pub top: Vec<u8>,
    pub look: Option<Look>,
    /// Farms a Sleeper walked onto whose owner may still attack (R7.4).
    pub guards: Vec<(Seat, u8)>,
    /// The hex of the guard attack in progress.
    pub guard_hex: Option<u8>,
    /// A seat whose Port fell: the game is over once the tiles are flipped (R12.1).
    pub lost: Option<Seat>,
    pub combat: Option<Combat>,
    pub pending: Option<Pending>,
    pub cont: Cont,
    /// Seats whose Port a Sleeper has reached, to defend in order (R10.8).
    pub defend: Vec<Seat>,
    pub events: Vec<Event>,
    pub seq: u32,
    outcome: Option<Standings>,
    /// How it ended, beside the standings (R12).
    pub ending: Option<Ending>,
}

const DEFENCE_STEPS: u32 = 40;
/// The hex a solo Insane game also surveys (R14.1).
const SURVEY_14: u8 = 14;
/// Values an activation asks for (R8): card, face, six hunt cards, two movement cards, two
/// replacements, up to eight spawns.
pub const ACTIVATE_DRAWS: u32 = 20;

fn pick(pool: &mut Vec<u8>, v: u32) -> Option<u8> {
    if pool.is_empty() { None } else { Some(pool.remove(v as usize % pool.len())) }
}

impl Dustreach {
    /// The seat whose disc is furthest back (R2.3).
    pub fn active_seats_has(&self, seat: Seat) -> bool {
        self.active_seats().contains(seat)
    }

    pub fn turn(&self) -> Option<Seat> {
        (0..self.seats)
            .filter(|&s| self.pos[s as usize] < TRACK_END)
            .min_by_key(|&s| (self.pos[s as usize], std::cmp::Reverse(self.stamp[s as usize])))
    }

    /// The next Old One card (R10.2): the pile is refilled once every card was drawn.
    pub(crate) fn draw_card(&mut self, v: u32) -> usize {
        if self.cards.is_empty() {
            self.cards = (0..CARDS as u8).collect();
        }
        pick(&mut self.cards, v).unwrap_or(0) as usize
    }

    /// The next Personality card: those put back come first (R6.4).
    fn draw_personality(&mut self, v: u32) -> Option<u8> {
        self.top.pop().or_else(|| pick(&mut self.deck, v))
    }

    fn move_disc(&mut self, seat: Seat, tp: u8) {
        let p = &mut self.pos[seat as usize];
        *p = (*p + tp).min(TRACK_END);
        self.stamp_ctr += 1;
        self.stamp[seat as usize] = self.stamp_ctr;
    }

    fn event(&mut self, e: Event) {
        self.events.push(e);
        if self.events.len() > 64 {
            self.events.remove(0);
        }
    }

    /// Runs the world until it needs a table draw or a player (R8.1, R10.8, R12.1).
    pub fn advance(&mut self, ctx: &mut Ctx) {
        loop {
            if self.pending.is_some() || self.combat.is_some() || self.phase != Phase::Playing {
                return;
            }
            if let Some(seat) = self.lost {
                let tiles = self.unflipped();
                if tiles.is_empty() {
                    self.finish(Some(seat));
                } else {
                    self.start_flip(tiles, Cont::Finish, ctx);
                }
                return;
            }
            if let Some(seat) = self.defend.first().copied() {
                self.defend.remove(0);
                if self.port_in_danger(seat) {
                    self.pending = Some(Pending::Defence { seat });
                    ctx.random(BOUND, DEFENCE_STEPS);
                    return;
                }
                continue;
            }
            if let Some(&(seat, hex)) = self.guards.first() {
                // R7.4: the owner may attack before the farm is blighted, if it can.
                if self.pos[seat as usize] < TRACK_END
                    && !self.legal_guard_attacks(seat, hex).is_empty()
                {
                    return;
                }
                self.guards.remove(0);
                self.blight(hex);
                continue;
            }
            let lowest = self.pos.iter().copied().min().unwrap_or(TRACK_END);
            if self.old < TRACK_END && lowest > self.old {
                self.old += 1;
                let lit = data::lit(self.old);
                self.pending = Some(Pending::Activate { lit });
                ctx.random(BOUND, ACTIVATE_DRAWS);
                return;
            }
            if self.old >= TRACK_END && lowest >= TRACK_END {
                let tiles = self.unflipped();
                if tiles.is_empty() {
                    self.finish(None);
                } else {
                    self.start_flip(tiles, Cont::Finish, ctx);
                }
            }
            return;
        }
    }

    fn unflipped(&self) -> Vec<(u8, u8)> {
        let mut v = Vec::new();
        for (h, st) in self.hexes.iter().enumerate() {
            for (i, t) in st.tiles.iter().enumerate() {
                if t.face.is_none() {
                    v.push((h as u8, i as u8));
                }
            }
        }
        v
    }

    fn start_flip(&mut self, tiles: Vec<(u8, u8)>, cont: Cont, ctx: &mut Ctx) {
        self.cont = cont;
        ctx.random(BOUND, tiles.len() as u32);
        self.pending = Some(Pending::Flip { tiles });
    }

    /// Draws a face for a tile of `level` (R11.1).
    fn draw_face(&mut self, level: u8, v: u32) -> u8 {
        for l in (level - 1) as usize..3 {
            if let Some(f) = pick(&mut self.tile_pool[l], v) {
                return f;
            }
        }
        // Everything is out: a blank.
        TILE_POOL.iter().position(|t| t.0 == EMPTY).unwrap_or(0) as u8
    }

    fn port_in_danger(&self, seat: Seat) -> bool {
        match self.players[seat as usize].port {
            Some(h) => !self.hexes[h as usize].tiles.is_empty(),
            None => false,
        }
    }

    /// Ends the game; scoring happens at once, as normal, after a lost Port (R12.1).
    fn finish(&mut self, port_lost: Option<Seat>) {
        let scores: Vec<i64> = (0..self.seats).map(|s| self.player_score(s)).collect();
        if let Some(p) = port_lost {
            self.event(Event::PortLost { seat: p });
        }
        let sleepers = self.sleeper_score();
        let best = scores.iter().copied().max().unwrap_or(0);
        let sleepers_win = sleepers >= best;
        self.outcome =
            Some(Standings::highest_wins(scores.iter().enumerate().map(|(s, &v)| (s as Seat, v))));
        self.ending = Some(Ending { sleepers, sleepers_win, port_lost });
        self.phase = Phase::Over;
        self.pending = None;
        self.combat = None;
        self.look = None;
        self.guards.clear();
    }

    // ---- scoring (R12) ----

    pub fn farms_of(&self, seat: Seat) -> impl Iterator<Item = &Farm> {
        self.hexes.iter().filter_map(move |h| h.farm.as_ref().filter(|f| f.seat == seat))
    }

    pub fn player_score(&self, seat: Seat) -> i64 {
        let p = &self.players[seat as usize];
        let farms: Vec<&Farm> = self.farms_of(seat).filter(|f| !f.blighted).collect();
        let mut v = 2 * farms.len() as i64 + 3 * p.stock[PHOSPHATE] as i64 + p.claimed_vp as i64;
        let kind = |k: u8| farms.iter().filter(|f| f.kind == k).count() as i64;
        if p.has(CORN) {
            v += kind(0);
        }
        if p.has(CATTLE) {
            v += kind(1);
        }
        if p.has(SHEEP) {
            v += kind(2);
        }
        if p.has(RAILS) {
            v += self.tracks.iter().filter(|t| t.seat == seat).count() as i64 / 3;
        }
        if p.has(SLAYER) {
            v += p.alone as i64;
        }
        v
    }

    pub fn sleeper_score(&self) -> i64 {
        let mut v = 0i64;
        for h in &self.hexes {
            for t in &h.tiles {
                v += match t.info() {
                    Some(i) => i.2 as i64 * if t.late { 2 } else { 1 },
                    None => 0,
                };
            }
            if h.farm.as_ref().is_some_and(|f| f.blighted) {
                v += 1;
            }
        }
        v
    }

    // ---- the network (R5.4) ----

    /// Hexes connected to `seat`'s Port by its tracks without entering a Sleeper's hex.
    pub fn connected(&self, seat: Seat) -> Vec<bool> {
        let b = board();
        let mut seen = vec![false; b.cells.len()];
        let Some(start) = self.players[seat as usize].port else { return seen };
        seen[start as usize] = true;
        let mut stack = vec![start];
        while let Some(h) = stack.pop() {
            for t in self.tracks.iter().filter(|t| t.seat == seat) {
                let next = if t.a == h {
                    t.b
                } else if t.b == h {
                    t.a
                } else {
                    continue;
                };
                if !seen[next as usize] && self.hexes[next as usize].tiles.is_empty() {
                    seen[next as usize] = true;
                    stack.push(next);
                }
            }
        }
        seen
    }

    /// Every hex of the network, even ones under a Sleeper (R9.3 measures from these).
    pub fn network(&self, seat: Seat) -> Vec<u8> {
        let mut v: Vec<u8> = self.players[seat as usize].port.into_iter().collect();
        for t in self.tracks.iter().filter(|t| t.seat == seat) {
            v.push(t.a);
            v.push(t.b);
        }
        v.sort_unstable();
        v.dedup();
        v
    }

    // ---- boxes (R4) ----

    pub fn box_gold(&self, seat: Seat, slot: usize) -> u8 {
        self.players[seat as usize].boxes[slot]
    }

    fn take_cube(&mut self, seat: Seat, slot: usize) -> RuleResult<()> {
        let p = &mut self.players[seat as usize];
        if p.hq() == 0 {
            return Err(err("no_cube", "no cube in HQ: retrieve your cubes first")); // R4.1
        }
        let fee = p.boxes[slot];
        if p.stock[GOLD] < fee {
            return Err(err("repeat_fee", format!("repeating this box costs {fee} Gold"))); // R4.2
        }
        p.stock[GOLD] -= fee;
        p.boxes[slot] += 1;
        Ok(())
    }

    fn pay(&mut self, seat: Seat, good: usize, n: u8) -> RuleResult<()> {
        let s = &mut self.players[seat as usize].stock[good];
        if *s < n {
            return Err(err("short", format!("you need {n} {}", GOOD_NAMES[good])));
        }
        *s -= n;
        Ok(())
    }

    fn unit_cost(&self, _: Seat, unit: usize) -> u8 {
        UNIT_INFO[unit].gold
    }

    pub fn hill_extra(&self, _: Seat) -> u8 {
        1
    }

    // ---- actions ----

    /// Lays `tracks` for `seat` (R5.2); true if any went into Hills. `coastal_only` is box A (R5.1).
    fn lay(&mut self, seat: Seat, box_a: bool, tracks: &[[u8; 2]]) -> RuleResult<bool> {
        let b = board();
        let n = b.cells.len();
        let mut hills = false;
        for &[from, to] in tracks {
            let (f, t) = (from as usize, to as usize);
            if f >= n || t >= n || !b.cells[f].neighbours.contains(&to) {
                return Err(err("rail_hexes", "a track joins two neighbouring hexes"));
            }
            if !self.connected(seat)[f] {
                return Err(err("rail_start", "a track must start at your network")); // R5.2
            }
            if !self.hexes[t].tiles.is_empty() {
                return Err(err("rail_blocked", "a Sleeper is in the way")); // R5.3
            }
            if self.tracks.iter().any(|k| (k.a == from && k.b == to) || (k.a == to && k.b == from))
            {
                return Err(err("rail_side", "that side already has a track")); // R5.2
            }
            let hill = b.cells[t].terrain == Terrain::Hills;
            if hill && box_a {
                return Err(err("rail_terrain", "box A can't build into hills")); // R5.1
            }
            hills |= hill;
            self.tracks.push(Track { a: from, b: to, seat });
        }
        Ok(hills)
    }

    /// Places farms for `seat` (R6.3); `twin` lets two of one kind go down (R7.2).
    fn place_farms(&mut self, seat: Seat, farms: &[FarmPlace], twin: bool) -> RuleResult<()> {
        let b = board();
        let n = b.cells.len();
        if farms.is_empty() || farms.len() > FARMS {
            return Err(err("farm", "place one to three farms")); // R6.3
        }
        let conn = self.connected(seat);
        let mut kinds: Vec<u8> = Vec::new();
        for f in farms {
            let h = f.hex as usize;
            let dup = kinds.iter().filter(|&&k| k == f.kind).count();
            if h >= n || f.kind as usize >= FARMS || dup >= if twin { 2 } else { 1 } {
                return Err(err("farm_kind", "one farm of each kind at most")); // R6.3
            }
            let want = [Terrain::Coastal, Terrain::Hills, Terrain::Outback][f.kind as usize];
            let st = &self.hexes[h];
            if b.cells[h].terrain != want
                || !conn[h]
                || st.resources.iter().any(|&r| r > 0)
                || st.farm.is_some()
                || !st.tiles.is_empty()
                || self.players.iter().any(|p| p.port == Some(f.hex))
            {
                return Err(err("farm_hex", "that farm can't go there")); // R6.3
            }
            kinds.push(f.kind);
            self.hexes[h].farm = Some(Farm { seat, kind: f.kind, blighted: false });
        }
        self.players[seat as usize].stock[GOLD] += farms.len() as u8;
        Ok(())
    }

    fn do_action(&mut self, seat: Seat, action: &Action, ctx: &mut Ctx) -> RuleResult<()> {
        let b = board();
        let n = b.cells.len();
        match action {
            Action::PlacePort { hex } => {
                let h = *hex as usize;
                if h >= n || !b.cells[h].port_site {
                    return Err(err("port_site", "a Port goes on a port site")); // R3.1
                }
                for (s, p) in self.players.iter().enumerate() {
                    if let Some(o) = p.port {
                        if s as Seat != seat
                            && distance(&b.cells[h], &b.cells[o as usize]) < MIN_PORT_GAP
                        {
                            return Err(err("port_near", "too close to another Port")); // R3.1
                        }
                        if s as Seat == seat {
                            return Err(err("port_placed", "you already have a Port"));
                        }
                    }
                }
                self.players[seat as usize].port = Some(*hex);
                self.ports_left.pop();
                if self.ports_left.is_empty() {
                    self.phase = Phase::Playing;
                }
                Ok(())
            }
            Action::Rail { slot, tracks } => {
                if *slot > 1 || tracks.is_empty() || tracks.len() > 2 {
                    return Err(err("rail", "build one or two tracks in box A or B")); // R5.2
                }
                self.take_cube(seat, *slot as usize)?;
                self.pay(seat, COAL, 1)?;
                self.pay(seat, IRON, 1)?;
                let hills = self.lay(seat, *slot == 0, tracks)?;
                let tp = 2 + (hills && *slot == 1) as u8 * self.hill_extra(seat);
                self.move_disc(seat, tp);
                Ok(())
            }
            Action::Mine { hex, good } => {
                let (h, g) = (*hex as usize, *good as usize);
                if h >= n || g >= GOODS || self.hexes[h].resources[g] == 0 {
                    return Err(err("mine", "nothing of that kind there")); // R6.1
                }
                if !self.connected(seat)[h] {
                    return Err(err("mine_far", "that hex isn't connected to your Port")); // R6.1
                }
                self.take_cube(seat, 2)?;
                let got = self.hexes[h].resources[g];
                self.hexes[h].resources[g] = 0;
                let p = &mut self.players[seat as usize];
                p.stock[g] += got;
                if g == PHOSPHATE {
                    p.stock[GOLD] += 1;
                } else if p.has(DIGGER) {
                    p.stock[g] += 1; // R7.2
                }
                self.move_disc(seat, 2);
                Ok(())
            }
            Action::Buy { unit, count } => {
                let u = *unit as usize;
                let max = if u == INFANTRY { 2 } else { 1 };
                if u >= UNITS || *count == 0 || *count > max {
                    return Err(err("buy", "buy one unit (two infantry)")); // R6.2
                }
                if self.supply[u] < *count {
                    return Err(err("supply", "no more of those units")); // R6.2
                }
                self.take_cube(seat, 3)?;
                let cost = self.unit_cost(seat, u) * count;
                self.pay(seat, GOLD, cost)?;
                self.supply[u] -= count;
                self.players[seat as usize].units[u] += count;
                self.move_disc(seat, 1);
                Ok(())
            }
            Action::Farm { farms } => {
                self.take_cube(seat, 4)?;
                let twin = self.players[seat as usize].has(TWINFARM);
                self.place_farms(seat, farms, twin)?;
                self.move_disc(seat, farms.len() as u8);
                Ok(())
            }
            Action::Recruit { pick } => {
                match pick {
                    Some(i) if (*i as usize) < self.display.len() => {}
                    None if self.deck.len() + self.top.len() >= 1 => {}
                    _ => return Err(err("recruit", "no such card")), // R6.4
                }
                self.take_cube(seat, 5)?;
                if pick.is_none() {
                    self.pay(seat, GOLD, 1)?;
                }
                self.move_disc(seat, 2);
                self.pending = Some(Pending::Recruit { seat, pick: *pick });
                ctx.random(BOUND, 2);
                Ok(())
            }
            Action::Keep { keep, swap } => {
                let Some(look) = self.look.take() else {
                    return Err(err("no_look", "you aren't choosing a card"));
                };
                if *keep as usize >= look.cards.len()
                    || swap.is_some_and(|d| d as usize >= self.display.len())
                {
                    self.look = Some(look);
                    return Err(err("keep", "keep one of the two cards"));
                }
                let mut take = look.cards[*keep as usize];
                for (i, &c) in look.cards.iter().enumerate() {
                    if i != *keep as usize {
                        self.top.push(c); // R6.4: back on top, face down
                    }
                }
                if let Some(d) = swap {
                    std::mem::swap(&mut take, &mut self.display[*d as usize]);
                }
                self.players[seat as usize].cards.push(take);
                Ok(())
            }
            Action::Refresh { discard } => {
                if self.seats != 1 {
                    return Err(err("refresh", "only a lone player refreshes the display")); // R14.1
                }
                let mut d = discard.clone();
                d.sort_unstable();
                d.dedup();
                if d.is_empty() || d.iter().any(|&i| i as usize >= self.display.len()) {
                    return Err(err("refresh", "pick display cards to throw away"));
                }
                self.pay(seat, GOLD, 1)?;
                for &i in d.iter().rev() {
                    self.display.remove(i as usize);
                }
                self.pending = Some(Pending::Refresh { n: d.len() as u8 });
                ctx.random(BOUND, d.len() as u32);
                Ok(())
            }
            Action::Trade { steps } => {
                if steps.is_empty() || steps.len() > 2 || steps.iter().any(|s| s.good > 1) {
                    return Err(err("trade", "one or two steps of coal or iron")); // R6.5
                }
                self.take_cube(seat, 6)?;
                for s in steps {
                    let p = &mut self.players[seat as usize];
                    if s.export {
                        if p.stock[s.good as usize] == 0 {
                            return Err(err("short", "nothing to export"));
                        }
                        p.stock[s.good as usize] -= 1;
                        p.stock[GOLD] += 1;
                    } else {
                        p.stock[s.good as usize] += 1;
                    }
                }
                self.move_disc(seat, steps.len() as u8);
                Ok(())
            }
            Action::Attack { hex, force } => self.attack(seat, *hex, *force, ctx),
            Action::Play { card, targets } => self.play(seat, *card, targets, ctx),
            Action::Retrieve => {
                let p = &mut self.players[seat as usize];
                let tp = if p.hq() == 0 { 2 } else { 1 }; // R4.3
                p.boxes = [0; BOXES];
                self.move_disc(seat, tp);
                Ok(())
            }
            Action::Use { .. }
            | Action::Continue
            | Action::Withdraw
            | Action::WithdrawAir
            | Action::WithdrawGround
            | Action::Assign { .. }
            | Action::Resolve
            | Action::Decline => Err(err("no_combat", "you're not in a fight")),
        }
    }

    pub fn is_blocked_by_combat(&self) -> bool {
        self.combat.is_some()
    }
}

impl Game for Dustreach {
    const ID: &'static str = "dustreach";
    const SEATS: (u8, u8) = (1, 4);
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = View;
    type PrivateView = Private;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<agora_core::CardId> {
        // Nothing is hidden (R13.1); the table needs at least one slot, and it is never used.
        vec![agora_core::CardId(0)]
    }

    fn random_draws(_: &Config, _: u8) -> usize {
        4000
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(Self::SEATS.0..=Self::SEATS.1).contains(&seats) {
            return Err(err("seats", "Dustreach is for 1 to 4 players")); // R1.1
        }
        let b = board();
        let [coal, iron, gold] = start_stock(cfg.difficulty, seats == 1);
        let hexes = b
            .cells
            .iter()
            .map(|c| HexState {
                tiles: if c.level > 0 {
                    vec![Tile { level: c.level, face: None, damage: 0, late: false, by: [0; 4] }]
                } else {
                    vec![]
                },
                resources: c.resources,
                farm: None,
            })
            .collect();
        let player = Player {
            port: None,
            stock: [coal, iron, gold, 0],
            units: [0; UNITS],
            boxes: [0; BOXES],
            cards: vec![],
            claimed: vec![],
            alone: 0,
            claimed_vp: if seats == 1 { start_vp(cfg.difficulty) } else { 0 },
        };
        let mut supply = [0; UNITS];
        for (u, i) in UNIT_INFO.iter().enumerate() {
            supply[u] = i.supply;
        }
        let g = Self {
            cfg: cfg.clone(),
            seats,
            phase: Phase::Ports,
            ports_left: (0..seats).collect(),
            // Alone, the disc starts on 1 (R14.1).
            pos: vec![(seats == 1) as u8; seats as usize],
            // Seat 0 starts on top of the stack (R2.1).
            stamp: (0..seats).map(|s| (seats - s) as u32).collect(),
            stamp_ctr: seats as u32,
            old: SLEEPER_START,
            players: vec![player; seats as usize],
            hexes,
            tracks: vec![],
            supply,
            display: vec![],
            deck: (0..PERSONALITIES.len() as u8).collect(),
            tile_pool: [pool_of(1), pool_of(2), pool_of(3)],
            rev_pool: [(0..5).collect(), (5..10).collect(), (10..15).collect()],
            cards: (0..CARDS as u8).collect(),
            top: vec![],
            look: None,
            guards: vec![],
            guard_hex: None,
            lost: None,
            combat: None,
            pending: Some(Pending::Display),
            cont: Cont::Advance,
            defend: vec![],
            events: vec![],
            seq: 0,
            outcome: None,
            ending: None,
        };
        let mut g = g;
        if seats == 1 && cfg.difficulty == Difficulty::Insane {
            // R14.1: hex 14 is surveyed.
            let h = &mut g.hexes[SURVEY_14 as usize];
            if h.tiles.is_empty() && h.farm.is_none() && h.resources.iter().all(|&r| r == 0) {
                h.tiles.push(Tile { level: 2, face: None, damage: 0, late: false, by: [0; 4] });
            }
        }
        ctx.random(BOUND, 5);
        Ok(g)
    }

    fn active_seats(&self) -> SeatSet {
        if self.pending.is_some() {
            return SeatSet::EMPTY;
        }
        match self.phase {
            Phase::Over => SeatSet::EMPTY,
            // R3.1: the last seat places first.
            Phase::Ports => self.ports_left.last().map_or(SeatSet::EMPTY, |&s| SeatSet::one(s)),
            Phase::Playing => match (&self.combat, &self.look) {
                (Some(c), _) => SeatSet::one(c.seat),
                (None, Some(l)) => SeatSet::one(l.seat),
                _ => match self.guards.first() {
                    Some(&(s, _)) => SeatSet::one(s),
                    None => self.turn().map_or(SeatSet::EMPTY, SeatSet::one),
                },
            },
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk.seat)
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
        let fight = |a: &Action| {
            matches!(
                a,
                Action::Continue
                    | Action::Withdraw
                    | Action::WithdrawAir
                    | Action::WithdrawGround
                    | Action::Assign { .. }
                    | Action::Resolve
                    | Action::Use { .. }
            )
        };
        let ok = match (&self.phase, &self.combat, &self.look, action) {
            (Phase::Ports, _, _, Action::PlacePort { .. }) => true,
            (Phase::Playing, Some(_), _, a) => fight(a),
            (Phase::Playing, None, Some(_), Action::Keep { .. }) => true,
            (Phase::Playing, None, Some(_), _) => false,
            (Phase::Playing, None, None, a) if !self.guards.is_empty() => {
                matches!(a, Action::Decline)
                    || matches!(a, Action::Attack { hex, .. } if Some(*hex) == self.guards.first().map(|g| g.1))
            }
            (Phase::Playing, None, None, a) => {
                !fight(a)
                    && !matches!(
                        a,
                        Action::PlacePort { .. } | Action::Keep { .. } | Action::Decline
                    )
            }
            _ => false,
        };
        if !ok {
            return Err(agora_core::RuleError::wrong_phase());
        }
        Ok(vec![])
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        _: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.seq += 1;
        match action {
            Action::Continue => {
                self.combat_ready()?;
                self.pending = Some(Pending::Step);
                ctx.random(BOUND, 1);
                return Ok(());
            }
            Action::Withdraw | Action::WithdrawAir | Action::WithdrawGround => {
                self.withdraw(action)?;
                self.advance(ctx);
                return Ok(());
            }
            Action::Assign { unit } => {
                self.assign(*unit)?;
                self.advance(ctx);
                return Ok(());
            }
            Action::Resolve => {
                self.resolve_drawn()?;
                self.advance(ctx);
                return Ok(());
            }
            Action::Use { card, target, unit } => {
                self.use_card(seat, *card, *target, *unit)?;
                self.advance(ctx);
                return Ok(());
            }
            Action::Decline => {
                let Some(&(_, hex)) = self.guards.first() else {
                    return Err(err("no_guard", "no farm to defend"));
                };
                self.guards.remove(0);
                self.blight(hex);
                self.advance(ctx);
                return Ok(());
            }
            _ => {}
        }
        self.do_action(seat, action, ctx)?;
        self.advance(ctx);
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        _: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Some(Resolved::Random { values }) = results.first() else {
            return Err(err("resolve", "expected random numbers"));
        };
        let Some(pending) = self.pending.take() else {
            return Err(err("resolve", "nothing was pending"));
        };
        match pending {
            Pending::Display => {
                for &v in values {
                    if let Some(c) = pick(&mut self.deck, v) {
                        self.display.push(c);
                    }
                }
            }
            Pending::Flip { tiles } => {
                let finish = matches!(self.cont, Cont::Finish);
                let mut empties = vec![];
                for (&(h, i), &v) in tiles.iter().zip(values) {
                    let level = self.hexes[h as usize].tiles[i as usize].level;
                    let face = self.draw_face(level, v);
                    let t = &mut self.hexes[h as usize].tiles[i as usize];
                    t.face = Some(face);
                    t.late = finish;
                    self.event(Event::Flipped { hex: h, face });
                    if TILE_POOL[face as usize].0 == EMPTY {
                        empties.push((h, i));
                    }
                }
                match std::mem::replace(&mut self.cont, Cont::Advance) {
                    Cont::Combat { seat, hex, force } => self.begin_combat(seat, hex, force),
                    Cont::Advance => {
                        // R8.5: an Empty tile that is revealed is removed from play.
                        empties.sort_unstable_by(|a, b| b.cmp(a));
                        for (h, i) in empties {
                            self.hexes[h as usize].tiles.remove(i as usize);
                        }
                    }
                    Cont::Finish => {}
                }
            }
            Pending::Recruit { seat, pick: p } => match p {
                Some(i) => {
                    let c = self.display.remove(i as usize);
                    if let Some(n) = self.draw_personality(values[0]) {
                        self.display.insert(0, n);
                    }
                    self.players[seat as usize].cards.push(c);
                }
                None => {
                    let mut cards = vec![];
                    for &v in values.iter().take(2) {
                        if let Some(c) = self.draw_personality(v) {
                            cards.push(c);
                        }
                    }
                    if !cards.is_empty() {
                        self.look = Some(Look { seat, cards });
                    }
                }
            },
            Pending::Refresh { .. } => {
                for &v in values {
                    if let Some(n) = self.draw_personality(v) {
                        self.display.insert(0, n);
                    }
                }
            }
            Pending::Step => self.manual_step(values[0]),
            Pending::Defence { seat } => self.defend_port(seat, values),
            Pending::Activate { .. } => self.activate(values),
        }
        if self.pending.is_none() {
            self.advance(ctx);
        }
        Ok(())
    }

    fn public_view(&self, _: &PublicKnowledge) -> View {
        View {
            turn: self.active_seats().iter().next(),
            scores: (0..self.seats).map(|s| self.player_score(s)).collect(),
            sleepers: self.sleeper_score(),
            game: self.clone(),
        }
    }

    fn private_view(&self, _: &SeatKnowledge) -> Private {
        Private {}
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        rules::candidates(self, sk.seat).into_iter().filter(|a| self.valid(sk.seat, a)).collect()
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let (Some(o), Some(e)) = (&self.outcome, &self.ending) else { return vec![] };
        let mut v = vec![];
        let mine = o.0.iter().find(|p| p.seat == seat);
        if !e.sleepers_win && mine.is_some_and(|p| p.rank == 1) {
            v.push("dustreach.survive");
        }
        if self.players[seat as usize].claimed.iter().any(|&f| TILE_POOL[f as usize].0 == CTHULHU) {
            v.push("dustreach.slayer");
        }
        if self.farms_of(seat).filter(|f| !f.blighted).count() >= 6 {
            v.push("dustreach.homestead");
        }
        v
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    pub turn: Option<Seat>,
    pub scores: Vec<i64>,
    pub sleepers: i64,
    #[serde(flatten)]
    pub game: Dustreach,
}

#[derive(Clone, Debug, Serialize)]
pub struct Private {}
