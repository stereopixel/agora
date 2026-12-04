//! Attack, combat, the Sleepers' turn, cards and the candidate moves (RULES.md R7–R10).

use super::*;
use agora_core::Knowledge;

/// How a fight stands, for the tests and the port defence loop.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum StepEnd {
    Go,
    Won,
    Defeated,
}

impl Dustreach {
    /// True if `seat` may take `action` now (a dry run on a copy).
    pub(crate) fn valid(&self, seat: Seat, action: &Action) -> bool {
        let mut g = self.clone();
        let mut ctx = Ctx::new();
        let pk = PublicKnowledge(Knowledge::unknown(0));
        g.reveals(seat, action, &pk).is_ok() && g.apply(seat, action, &pk, &mut ctx).is_ok()
    }

    // ---- attack (R9) ----

    /// Hexes a ground force may start from: the network cleared of Sleepers, plus the Sleeper
    /// hexes it touches by rail (R9.3).
    pub fn jump_offs(&self, seat: Seat) -> Vec<u8> {
        let conn = self.connected(seat);
        let mut v: Vec<u8> = (0..conn.len() as u8).filter(|&h| conn[h as usize]).collect();
        for t in self.tracks.iter().filter(|t| t.seat == seat) {
            if conn[t.a as usize] && !self.hexes[t.b as usize].tiles.is_empty() {
                v.push(t.b);
            }
            if conn[t.b as usize] && !self.hexes[t.a as usize].tiles.is_empty() {
                v.push(t.a);
            }
        }
        v.sort_unstable();
        v.dedup();
        v
    }

    pub(crate) fn attack(
        &mut self,
        seat: Seat,
        hex: u8,
        force: [u8; UNITS],
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let b = board();
        let h = hex as usize;
        if h >= b.cells.len() || self.hexes[h].tiles.is_empty() {
            return Err(err("target", "attack a hex with a Sleeper")); // R9.1
        }
        let me = &self.players[seat as usize];
        if force.iter().all(|&n| n == 0) || (0..UNITS).any(|u| force[u] > me.units[u]) {
            return Err(err("force", "bring units from your Barracks")); // R9.1
        }
        let bonus = me.has(REACH) as u8;
        let used: Vec<usize> = (0..UNITS).filter(|&u| force[u] > 0).collect();
        let ground: Vec<usize> = used.iter().copied().filter(|&u| u != AIRSHIP).collect();
        let (range, from) = if ground.is_empty() {
            // R9.3: Airships alone fly over Sleepers.
            (UNIT_INFO[AIRSHIP].range + bonus, self.network(seat))
        } else {
            (
                ground.iter().map(|&u| UNIT_INFO[u].range).min().unwrap_or(0) + bonus,
                self.jump_offs(seat),
            )
        };
        let near = from.iter().map(|&x| distance(&b.cells[x as usize], &b.cells[h])).min();
        match near {
            Some(d) if d <= range => {} // R9.3
            _ => return Err(err("range", "out of range of your network")),
        }
        let kinds =
            used.iter().filter(|&&u| matches!(u, INFANTRY | ARMOURED_CAR | ARTILLERY)).count()
                as u8;
        let tp = if me.has(TACTICIAN) { kinds.saturating_sub(1) } else { kinds }.max(1);
        self.take_cube(seat, 7)?;
        self.move_disc(seat, tp); // R9.2
        if self.guards.first() == Some(&(seat, hex)) {
            self.guards.remove(0);
            self.guard_hex = Some(hex);
        }
        for (have, sent) in self.players[seat as usize].units.iter_mut().zip(force) {
            *have -= sent;
        }
        let flips: Vec<(u8, u8)> = (0..self.hexes[h].tiles.len())
            .filter(|&i| self.hexes[h].tiles[i].face.is_none())
            .map(|i| (hex, i as u8))
            .collect();
        if flips.is_empty() {
            self.begin_combat(seat, hex, force);
        } else {
            self.start_flip(flips, Cont::Combat { seat, hex, force }, ctx);
        }
        Ok(())
    }

    fn new_combat(&self, seat: Seat, hex: u8, units: [u8; UNITS]) -> Combat {
        let steady = self.players[seat as usize].has(STEADY) as u8;
        Combat {
            seat,
            hex,
            units,
            cubes: [0; UNITS],
            steps: 0,
            sanity: SANITY + steady, // R10.1: every fight starts afresh
            used: vec![],
            owed: 0,
            drawn: None,
            broken: false,
            last: None,
        }
    }

    pub(crate) fn begin_combat(&mut self, seat: Seat, hex: u8, force: [u8; UNITS]) {
        self.combat = Some(self.new_combat(seat, hex, force));
        // Tiles with nothing to beat fall at once (R10.6).
        let mut i = self.hexes[hex as usize].tiles.len();
        while i > 0 {
            i -= 1;
            if self.hexes[hex as usize].tiles[i].info().is_some_and(|t| t.3 == 0) {
                self.claim(seat, hex, i);
            }
        }
        self.after();
    }

    /// Ends the fight if it is decided (R10.5); does nothing while cubes or a card wait.
    pub(crate) fn after(&mut self) -> StepEnd {
        let Some(c) = &self.combat else { return StepEnd::Won };
        if c.owed > 0 || c.drawn.is_some() {
            return StepEnd::Go;
        }
        let won = self.hexes[c.hex as usize].tiles.is_empty();
        let out = c.units.iter().all(|&n| n == 0);
        if won {
            let broken = c.broken || out;
            self.end_combat(broken);
            StepEnd::Won
        } else if c.broken || out {
            self.end_combat(true);
            StepEnd::Defeated
        } else {
            StepEnd::Go
        }
    }

    pub(crate) fn end_combat(&mut self, defeated: bool) {
        let Some(c) = self.combat.take() else { return };
        for k in 0..UNITS {
            if c.units[k] == 0 {
                continue;
            }
            let mut back = c.units[k];
            if defeated && c.cubes[k] > 0 {
                back -= 1; // R10.7: the damaged one is lost
                self.supply[k] += 1;
            }
            self.players[c.seat as usize].units[k] += back;
        }
        // R10.7: Risen shake off their wounds.
        for t in self.hexes[c.hex as usize].tiles.iter_mut() {
            if t.kind() == Some(RISEN) {
                t.damage = 0;
                t.by = [0; 4];
            }
        }
        if let Some(h) = self.guard_hex.take()
            && !self.hexes[h as usize].tiles.is_empty()
        {
            self.blight(h); // R7.4
        }
    }

    pub(crate) fn blight(&mut self, hex: u8) {
        if let Some(f) = self.hexes[hex as usize].farm.as_mut()
            && !f.blighted
        {
            f.blighted = true;
            self.event(Event::Blighted { hex });
        }
    }

    /// Removes tile `i` of `hex` as destroyed by `seat` and shares its points (R10.6).
    pub(crate) fn claim(&mut self, seat: Seat, hex: u8, i: usize) {
        let t = self.hexes[hex as usize].tiles.remove(i);
        let Some(face) = t.face else { return };
        let vp = TILE_POOL[face as usize].2 as i32;
        let total: i32 = t.by.iter().map(|&d| d as i32).sum();
        let alone = total == 0 || t.by[seat as usize] as i32 == total;
        if alone {
            let p = &mut self.players[seat as usize];
            p.claimed.push(face);
            p.alone += 1;
            p.claimed_vp += vp;
        } else {
            let mut given = 0;
            for s in 0..self.seats as usize {
                let share = vp * t.by[s] as i32 / total;
                self.players[s].claimed_vp += share;
                given += share;
            }
            let top = t.by.iter().copied().max().unwrap_or(0);
            let tops: Vec<usize> = (0..self.seats as usize).filter(|&s| t.by[s] == top).collect();
            if tops.len() == 1 {
                self.players[tops[0]].claimed_vp += vp - given;
            }
        }
        self.event(Event::Claimed { seat, face, vp });
    }

    /// `dmg` points on tile `i` of `hex` from `seat`; true if it fell.
    fn damage_tile(&mut self, seat: Seat, hex: u8, i: usize, dmg: u8) -> bool {
        let t = &mut self.hexes[hex as usize].tiles[i];
        t.damage += dmg;
        t.by[seat as usize] += dmg;
        if t.info().is_some_and(|f| t.damage >= f.3) {
            self.claim(seat, hex, i);
            true
        } else {
            false
        }
    }

    // ---- a fight, card by card (R10) ----

    pub(crate) fn combat_ready(&self) -> RuleResult<()> {
        match &self.combat {
            Some(c) if c.owed > 0 => Err(err("assign", "place your damage cubes first")),
            Some(c) if c.drawn.is_some() => Err(err("resolve", "count the drawn card first")),
            Some(_) => Ok(()),
            None => Err(err("no_combat", "you're not in a fight")),
        }
    }

    pub(crate) fn withdraw(&mut self, action: &Action) -> RuleResult<()> {
        self.combat_ready()?;
        let Some(c) = self.combat.as_mut() else { return Ok(()) };
        let seat = c.seat as usize;
        let range: Vec<usize> = match action {
            Action::WithdrawAir => vec![AIRSHIP],
            Action::WithdrawGround => (0..AIRSHIP).collect(),
            _ => (0..UNITS).collect(),
        };
        for u in range {
            // R10.9: damage cubes come off, the units go home.
            self.players[seat].units[u] += c.units[u];
            c.units[u] = 0;
            c.cubes[u] = 0;
        }
        if c.units.iter().all(|&n| n == 0) {
            self.end_combat(false);
        }
        Ok(())
    }

    pub(crate) fn assign(&mut self, unit: u8) -> RuleResult<()> {
        let u = unit as usize;
        let Some(c) = self.combat.as_ref() else {
            return Err(err("no_combat", "you're not in a fight"));
        };
        if c.owed == 0 {
            return Err(err("assign", "no cubes to place"));
        }
        if u >= AIRSHIP || c.units[u] == 0 {
            return Err(err("assign_unit", "put the cube on one of your stacks, never an Airship")); // R10.4
        }
        let mut c = self.combat.take().expect("combat");
        c.owed -= 1;
        self.add_cube(&mut c, u);
        self.settle_owed(&mut c, false);
        self.combat = Some(c);
        self.after();
        Ok(())
    }

    /// One cube on stack `u`; a unit with its capacity in cubes is lost (R10.4).
    fn add_cube(&mut self, c: &mut Combat, u: usize) {
        if c.units[u] == 0 {
            return;
        }
        c.cubes[u] += 1;
        if c.cubes[u] >= self.players[c.seat as usize].capacity(u) {
            c.cubes[u] = 0;
            c.units[u] -= 1;
            let pl = &mut self.players[c.seat as usize];
            if pl.has(SURGEON) && !c.used.contains(&SURGEON) {
                c.used.push(SURGEON);
                pl.units[u] += 1; // R7.3: saved, back in the Barracks
            } else {
                self.supply[u] += 1;
            }
            if let Some(r) = c.last.as_mut() {
                r.destroyed.push(u as u8);
            }
        }
    }

    /// Places owed cubes by itself where there is no choice, or everywhere if `all`.
    fn settle_owed(&mut self, c: &mut Combat, all: bool) {
        while c.owed > 0 {
            let stacks: Vec<usize> = (0..AIRSHIP).filter(|&u| c.units[u] > 0).collect();
            if stacks.is_empty() {
                c.owed = 0;
            } else if stacks.len() == 1 || all {
                c.owed -= 1;
                self.add_cube(c, stacks[0]);
            } else {
                break;
            }
        }
    }

    /// Counts `card` against the Sleepers on the hex (R10.2–R10.4), cubes pending.
    fn count_card(&mut self, c: &mut Combat, card: usize) {
        let hex = c.hex as usize;
        let mut rep = StepReport { card: card as u8, ..Default::default() };
        let (mut cubes, mut air, mut sanity) = (0u8, 0u8, 0u8);
        let mut dealt = vec![];
        for i in 0..self.hexes[hex].tiles.len() {
            let Some(kind) = self.hexes[hex].tiles[i].kind() else { continue };
            let r = row(card, kind);
            let dmg = (0..UNITS).filter(|&u| r.deal[u] && c.units[u] > 0).count() as u8;
            dealt.push((i, dmg));
            rep.dealt.push((i as u8, dmg));
            cubes += r.cubes;
            air += r.air;
            if kind != WARDEN {
                sanity += r.sanity;
            }
        }
        c.last = Some(rep);
        // Everything on the card lands together (R10.3).
        let seat = c.seat;
        let mut i = dealt.len();
        while i > 0 {
            i -= 1;
            let (ti, dmg) = dealt[i];
            if self.damage_tile(seat, c.hex, ti, dmg)
                && let Some(r) = c.last.as_mut()
            {
                r.killed.push(ti as u8);
            }
        }
        if c.units[AIRSHIP] > 0 && air > 0 {
            for _ in 0..air {
                self.add_cube(c, AIRSHIP);
                if let Some(r) = c.last.as_mut() {
                    r.air += 1;
                }
            }
        }
        for _ in 0..sanity {
            if c.sanity > 0 {
                c.sanity -= 1;
                if let Some(r) = c.last.as_mut() {
                    r.sanity += 1;
                }
            } else {
                c.broken = true; // R10.5
            }
        }
        if let Some(r) = c.last.as_mut() {
            r.cubes = cubes;
        }
        c.owed = cubes;
        c.steps += 1;
        c.drawn = None;
    }

    /// Draws a card for a fight the player is running (R10.2).
    pub fn manual_step(&mut self, v: u32) {
        let card = self.draw_card(v);
        let Some(mut c) = self.combat.take() else { return };
        let seat = c.seat as usize;
        if self.players[seat].has(ORDERLY) && !c.used.contains(&ORDERLY) {
            c.drawn = Some(card as u8); // R7.3: it may be answered before it counts
            c.last = Some(StepReport { card: card as u8, ..Default::default() });
        } else {
            self.count_card(&mut c, card);
            self.settle_owed(&mut c, false);
        }
        self.combat = Some(c);
        self.after();
    }

    pub(crate) fn resolve_drawn(&mut self) -> RuleResult<()> {
        let Some(mut c) = self.combat.take() else {
            return Err(err("no_combat", "you're not in a fight"));
        };
        let Some(card) = c.drawn.take() else {
            self.combat = Some(c);
            return Err(err("resolve", "no card is waiting"));
        };
        self.count_card(&mut c, card as usize);
        self.settle_owed(&mut c, false);
        self.combat = Some(c);
        self.after();
        Ok(())
    }

    /// A card of `seat` used in the fight (R7.3).
    pub(crate) fn use_card(
        &mut self,
        seat: Seat,
        card: u8,
        target: Option<u8>,
        unit: Option<u8>,
    ) -> RuleResult<()> {
        let Some(mut c) = self.combat.take() else {
            return Err(err("no_combat", "you're not in a fight"));
        };
        let r = self.use_inner(&mut c, seat, card, target, unit);
        self.combat = Some(c);
        r?;
        self.after();
        Ok(())
    }

    fn use_inner(
        &mut self,
        c: &mut Combat,
        seat: Seat,
        card: u8,
        target: Option<u8>,
        unit: Option<u8>,
    ) -> RuleResult<()> {
        if !self.players[seat as usize].has(card) || c.used.contains(&card) {
            return Err(err("no_card", "you can't use that card now"));
        }
        let waiting = c.drawn.is_some();
        if c.owed > 0 || (waiting && card != ORDERLY) {
            return Err(err("busy", "finish the card first"));
        }
        let tiles = self.hexes[c.hex as usize].tiles.len();
        let tile = match target {
            Some(t) if (t as usize) < tiles => t as usize,
            None if tiles == 1 => 0,
            None if card == ORDERLY || card == MEDIC => 0,
            _ => return Err(err("target", "pick a Sleeper in the fight")),
        };
        let u = unit.map(|u| u as usize);
        match card {
            GUNNER | COLONEL | AIRGUN | CARGUN => {
                let need = match card {
                    GUNNER => Some(ARTILLERY),
                    AIRGUN => Some(AIRSHIP),
                    CARGUN => Some(ARMOURED_CAR),
                    _ => None,
                };
                if need.is_some_and(|n| c.units[n] == 0) {
                    return Err(err("need_unit", "you need that unit in the fight"));
                }
                c.used.push(card);
                self.damage_tile(c.seat, c.hex, tile, 1);
            }
            SACRIFICE => {
                let Some(u) = u.filter(|&u| u < UNITS && c.units[u] > 0) else {
                    return Err(err("unit", "pick one of your units in the fight"));
                };
                c.used.push(card);
                c.units[u] -= 1;
                c.cubes[u] = 0;
                self.supply[u] += 1;
                self.damage_tile(c.seat, c.hex, tile, 2);
            }
            MEDIC => {
                let Some(u) = u.filter(|&u| u < UNITS && c.cubes[u] > 0) else {
                    return Err(err("unit", "pick a unit with a damage cube"));
                };
                if waiting {
                    return Err(err("busy", "use this after the card resolves"));
                }
                c.used.push(card);
                c.cubes[u] -= 1;
            }
            ORDERLY => {
                let Some(drawn) = c.drawn else {
                    return Err(err("busy", "use this on a drawn card"));
                };
                let which = unit.unwrap_or(2);
                c.used.push(card);
                for k in 0..UNITS {
                    let go = match which {
                        0 => k == AIRSHIP,
                        1 => k != AIRSHIP,
                        _ => true,
                    };
                    if go {
                        self.players[c.seat as usize].units[k] += c.units[k];
                        c.units[k] = 0;
                        c.cubes[k] = 0;
                    }
                }
                c.drawn = None;
                if c.units.iter().any(|&n| n > 0) {
                    self.count_card(c, drawn as usize);
                    self.settle_owed(c, false);
                }
            }
            _ => return Err(err("not_combat", "that card isn't used in a fight")),
        }
        Ok(())
    }

    // ---- port defence (R10.8) ----

    pub fn defend_port(&mut self, seat: Seat, values: &[u32]) {
        let Some(hex) = self.players[seat as usize].port else { return };
        let units = std::mem::take(&mut self.players[seat as usize].units);
        self.combat = Some(self.new_combat(seat, hex, units));
        if self.players[seat as usize].has(BATTERY) {
            // R7.2: each attacker takes two damage at once; a fall still counts as a fight.
            let mut i = self.hexes[hex as usize].tiles.len();
            while i > 0 {
                i -= 1;
                self.damage_tile(seat, hex, i, 2);
            }
        }
        self.after();
        for &v in values {
            if self.combat.is_none() {
                break;
            }
            let card = self.draw_card(v);
            let Some(mut c) = self.combat.take() else { break };
            self.count_card(&mut c, card);
            self.settle_owed(&mut c, true);
            self.combat = Some(c);
            self.after();
        }
        if self.combat.is_some() {
            self.end_combat(true);
        }
        if !self.hexes[hex as usize].tiles.is_empty() {
            self.lost = Some(seat); // R10.8
        }
    }

    // ---- one-use cards (R7.2) ----

    pub(crate) fn play(&mut self, seat: Seat, card: u8, t: &[u8], ctx: &mut Ctx) -> RuleResult<()> {
        let b = board();
        let n = b.cells.len();
        let Some(at) = self.players[seat as usize].cards.iter().position(|&c| c == card) else {
            return Err(err("no_card", "you don't hold that card"));
        };
        if PERSONALITIES[card as usize].kind != PKind::OneUse {
            return Err(err("not_playable", "that card isn't played"));
        }
        let take = |g: &mut Self, good: usize, k: u8| g.players[seat as usize].stock[good] += k;
        match card {
            DONALD => {
                take(self, COAL, 2);
                take(self, IRON, 2);
                take(self, GOLD, 2);
            }
            COALBARON => take(self, COAL, 4),
            IRONBARON => take(self, IRON, 4),
            GOLDBARON => take(self, GOLD, 4),
            QUARTER => {
                let u = t.first().map(|&u| u as usize).unwrap_or(UNITS);
                if u >= UNITS || self.supply[u] == 0 {
                    return Err(err("unit", "pick a unit that is left in the supply"));
                }
                self.supply[u] -= 1;
                self.players[seat as usize].units[u] += 1;
            }
            CHOOSE => {
                let d = t.first().map(|&d| d as usize).unwrap_or(usize::MAX);
                if d >= self.display.len() {
                    return Err(err("display", "pick a card on the display"));
                }
                let c = self.display.remove(d);
                let p = &mut self.players[seat as usize];
                p.cards.remove(at);
                p.cards.push(c);
                // R6.4: the display fills from the left, drawn by the table.
                self.pending = Some(Pending::Refresh { n: 1 });
                ctx.random(BOUND, 1);
                return Ok(());
            }
            DEMOLISH => {
                let h = t.first().map(|&h| h as usize).unwrap_or(n);
                let ok = h < n && self.hexes[h].tiles.iter().any(|x| x.kind() == Some(TEMPLE));
                if !ok {
                    return Err(err("target", "pick a revealed Temple"));
                }
                self.hexes[h].tiles.clear();
            }
            LONGRANGE => {
                let h = t.first().copied().unwrap_or(255) as usize;
                let i = t.get(1).copied().unwrap_or(255) as usize;
                if h >= n || i >= self.hexes[h].tiles.len() || self.hexes[h].tiles[i].face.is_none()
                {
                    return Err(err("target", "pick a revealed Sleeper"));
                }
                self.damage_tile(seat, h as u8, i, 2);
            }
            AGENT => {
                if t.is_empty() || t.len() > 4 || t.len() % 2 == 1 {
                    return Err(err("target", "pick one or two face-down tiles"));
                }
                let mut flips: Vec<(u8, u8)> = vec![];
                for p in t.chunks(2) {
                    let (h, i) = (p[0] as usize, p[1] as usize);
                    if h >= n
                        || i >= self.hexes[h].tiles.len()
                        || self.hexes[h].tiles[i].face.is_some()
                    {
                        return Err(err("target", "pick face-down tiles"));
                    }
                    if flips.contains(&(p[0], p[1])) {
                        return Err(err("target", "pick two different tiles"));
                    }
                    flips.push((p[0], p[1]));
                }
                let p = &mut self.players[seat as usize];
                p.claimed_vp += 2;
                p.cards.remove(at);
                self.start_flip(flips, Cont::Advance, ctx);
                return Ok(());
            }
            FERDI => {
                if t.is_empty() || t.len() > 4 || t.len() % 2 == 1 {
                    return Err(err("farm", "place one or two farms"));
                }
                let farms: Vec<FarmPlace> =
                    t.chunks(2).map(|p| FarmPlace { hex: p[0], kind: p[1] }).collect();
                self.place_farms(seat, &farms, false)?;
            }
            ORCHARD => {
                if t.is_empty() || t.len() > 2 || (t.len() == 2 && t[0] == t[1]) {
                    return Err(err("target", "pick one or two blighted farms"));
                }
                for &h in t {
                    let ok = self
                        .hexes
                        .get(h as usize)
                        .and_then(|x| x.farm.as_ref())
                        .is_some_and(|f| f.seat == seat && f.blighted);
                    if !ok {
                        return Err(err("target", "pick your blighted farms"));
                    }
                }
                for &h in t {
                    if let Some(f) = self.hexes[h as usize].farm.as_mut() {
                        f.blighted = false;
                    }
                }
            }
            BUILDER => {
                if t.is_empty() || t.len() > 4 || t.len() % 2 == 1 {
                    return Err(err("rail", "lay one or two tracks"));
                }
                self.pay(seat, COAL, 1)?;
                self.pay(seat, IRON, 1)?;
                let tracks: Vec<[u8; 2]> = t.chunks(2).map(|p| [p[0], p[1]]).collect();
                self.lay(seat, false, &tracks)?;
            }
            _ => return Err(err("not_playable", "that card isn't played")),
        }
        self.players[seat as usize].cards.remove(at);
        Ok(())
    }

    // ---- the Sleepers' turn (R8) ----

    /// One activation of the Sleeper disc, from the table's draws (R8.1–R8.5).
    pub(crate) fn activate(&mut self, v: &[u32]) {
        let mut shown = None;
        let mut hunt: Option<(u8, u8)> = None;
        let lit = data::lit(self.old);
        if lit
            && let Some(l) = (0..3).find(|&l| !self.rev_pool[l].is_empty())
            && let Some(id) = pick(&mut self.rev_pool[l], v[0])
        {
            shown = Some(id);
            match REVELATIONS[id as usize] {
                Revelation::Reveal | Revelation::RevealMove => {
                    if let Some((h, i)) = self.unflipped().into_iter().next() {
                        let level = self.hexes[h as usize].tiles[i as usize].level;
                        let face = self.draw_face(level, v[1]);
                        self.hexes[h as usize].tiles[i as usize].face = Some(face);
                        self.event(Event::Flipped { hex: h, face });
                        if TILE_POOL[face as usize].0 == EMPTY {
                            self.hexes[h as usize].tiles.remove(i as usize);
                        } else if REVELATIONS[id as usize] == Revelation::RevealMove {
                            hunt = Some((h, i));
                        }
                    }
                }
                Revelation::Assassinate => {
                    for _ in 0..2 {
                        self.display.pop();
                    }
                    for k in 0..2 {
                        if let Some(c) = self.draw_personality(v[10 + k]) {
                            self.display.insert(0, c);
                        }
                    }
                }
                Revelation::Spawn => {
                    let temples: Vec<u8> = (0..self.hexes.len() as u8)
                        .filter(|&h| {
                            self.hexes[h as usize].tiles.iter().any(|t| t.kind() == Some(TEMPLE))
                        })
                        .collect();
                    for (k, h) in temples.into_iter().take(8).enumerate() {
                        // R8.5: a level 3 tile, or level 2 if none are left; face up.
                        let face = pick(&mut self.tile_pool[2], v[12 + k])
                            .or_else(|| pick(&mut self.tile_pool[1], v[12 + k]));
                        if let Some(face) = face {
                            let level = TILE_POOL[face as usize].1;
                            self.hexes[h as usize].tiles.push(Tile {
                                level,
                                face: Some(face),
                                damage: 0,
                                late: false,
                                by: [0; 4],
                            });
                            self.event(Event::Flipped { hex: h, face });
                        }
                    }
                }
                Revelation::NoEvent => {}
                Revelation::Boon(c, i, g) => {
                    for p in self.players.iter_mut() {
                        p.stock[COAL] = p.stock[COAL].saturating_add(c);
                        p.stock[IRON] = p.stock[IRON].saturating_add(i);
                        p.stock[GOLD] = p.stock[GOLD].saturating_add(g);
                    }
                }
            }
        }
        self.event(Event::Activated { space: self.old, revelation: shown });
        // R8.5: six cards move only the tile just revealed.
        for k in 0..6 {
            let Some(at) = hunt else { break };
            let card = self.draw_card(v[2 + k]);
            hunt = self.sleepers_move(card, Some(at));
        }
        // R8.4: two cards for everyone.
        for k in 0..2 {
            let card = self.draw_card(v[8 + k]);
            self.sleepers_move(card, None);
        }
        for s in 0..self.seats {
            if self.port_in_danger(s) && !self.defend.contains(&s) {
                self.defend.push(s);
            }
        }
    }

    fn targets(&self) -> Vec<u8> {
        let mut t: Vec<u8> = self.players.iter().filter_map(|p| p.port).collect();
        for (h, st) in self.hexes.iter().enumerate() {
            if st.farm.as_ref().is_some_and(|f| !f.blighted) {
                t.push(h as u8);
            }
        }
        t.sort_unstable();
        t.dedup();
        t
    }

    /// The side a step from `from` to `to` points to, 1..=6 clockwise from north-east (R8.4).
    fn compass(from: u8, to: u8) -> u8 {
        let b = board();
        let (a, c) = (&b.cells[from as usize], &b.cells[to as usize]);
        let (dx, dy) = (c.x - a.x, c.y - a.y);
        if dy.abs() < 0.01 {
            if dx > 0.0 { 2 } else { 5 }
        } else if dy < 0.0 {
            if dx > 0.0 { 1 } else { 6 }
        } else if dx > 0.0 {
            3
        } else {
            4
        }
    }

    /// Where a Sleeper on `h` steps next under `card` (R8.4).
    fn step_of(&self, h: u8, card: usize, targets: &[u8]) -> Option<u8> {
        let b = board();
        let cur = &b.cells[h as usize];
        let dist = |a: u8, t: u8| distance(&b.cells[a as usize], &b.cells[t as usize]);
        let dmin = targets.iter().map(|&t| dist(h, t)).min()?;
        if dmin == 0 {
            return None; // already on a Port (R8.4)
        }
        let close: Vec<u8> = targets.iter().copied().filter(|&t| dist(h, t) == dmin).collect();
        let ways: Vec<(u8, u8)> = cur
            .neighbours
            .iter()
            .copied()
            .filter(|&n| close.iter().any(|&t| dist(n, t) < dmin))
            .map(|n| (Self::compass(h, n), n))
            .collect();
        let (dir, cw) = card_dir(card);
        for k in 0..DIRS {
            let d = if cw { (dir - 1 + k) % DIRS } else { (dir - 1 + DIRS - k) % DIRS } + 1;
            if let Some(&(_, n)) = ways.iter().find(|w| w.0 == d) {
                return Some(n);
            }
        }
        None
    }

    /// Every Sleeper circled on `card` steps once (R8.4); `only` limits it to one tile and
    /// returns where that tile is after.
    pub fn sleepers_move(&mut self, card: usize, only: Option<(u8, u8)>) -> Option<(u8, u8)> {
        let targets = self.targets();
        if targets.is_empty() {
            return only;
        }
        let frozen: Vec<u8> = self.guards.iter().map(|g| g.1).collect();
        let mut moves: Vec<(u8, usize, u8)> = vec![];
        for (h, st) in self.hexes.iter().enumerate() {
            if frozen.contains(&(h as u8)) {
                continue; // R7.4: they stopped on a defended farm
            }
            for (i, t) in st.tiles.iter().enumerate() {
                let Some(kind) = t.kind() else { continue };
                if !walks(kind) || !card_moves(card, kind) {
                    continue;
                }
                if only.is_some_and(|o| o != (h as u8, i as u8)) {
                    continue;
                }
                if let Some(to) = self.step_of(h as u8, card, &targets) {
                    moves.push((h as u8, i, to));
                }
            }
        }
        // Highest index first within a hex, so removals don't shift the rest.
        moves.sort_by_key(|&(h, i, _)| (h, std::cmp::Reverse(i)));
        let mut landed: Vec<u8> = vec![];
        let mut hunted = only;
        for (from, i, to) in moves {
            let tile = self.hexes[from as usize].tiles.remove(i);
            let face = tile.face.unwrap_or(0);
            if only == Some((from, i as u8)) {
                hunted = Some((to, self.hexes[to as usize].tiles.len() as u8));
            }
            self.hexes[to as usize].tiles.push(tile);
            self.event(Event::Moved { from, to, face });
            if !landed.contains(&to) {
                landed.push(to);
            }
        }
        // R8.4: a farm is blighted once everything arriving has arrived.
        for to in landed {
            let Some(f) = self.hexes[to as usize].farm.clone() else { continue };
            if f.blighted {
                continue;
            }
            if self.players[f.seat as usize].has(FARMGUARD) {
                // R7.2: each arrival takes two damage; a fall can save the farm.
                let mut i = self.hexes[to as usize].tiles.len();
                while i > 0 {
                    i -= 1;
                    if self.hexes[to as usize].tiles[i].info().is_some() {
                        self.damage_tile(f.seat, to, i, 2);
                    }
                }
                if self.hexes[to as usize].tiles.is_empty() {
                    continue;
                }
            }
            let guard =
                self.players[f.seat as usize].has(GUARD) && self.pos[f.seat as usize] < TRACK_END;
            if guard {
                if !self.guards.iter().any(|g| g.1 == to) {
                    self.guards.push((f.seat, to));
                }
            } else {
                self.blight(to);
            }
        }
        hunted
    }

    /// Attacks `seat` could launch at the farm on `hex` (R7.4).
    pub(crate) fn legal_guard_attacks(&self, seat: Seat, hex: u8) -> Vec<Action> {
        let me = &self.players[seat as usize];
        let mut v = vec![];
        let mut all = me.units;
        if all.iter().all(|&n| n == 0) {
            return v;
        }
        v.push(Action::Attack { hex, force: all });
        for u in 0..UNITS {
            if me.units[u] > 0 {
                let mut one = [0; UNITS];
                one[u] = me.units[u];
                v.push(Action::Attack { hex, force: one });
            }
        }
        all[AIRSHIP] = 0;
        v.push(Action::Attack { hex, force: all });
        v.into_iter().filter(|a| self.valid(seat, a)).collect()
    }
}

/// Moves worth trying; the engine's own checks decide which are legal.
pub(crate) fn candidates(g: &Dustreach, seat: Seat) -> Vec<Action> {
    let b = board();
    let mut v = vec![];
    let me = &g.players[seat as usize];
    if let Some(l) = &g.look {
        for keep in 0..l.cards.len() as u8 {
            v.push(Action::Keep { keep, swap: None });
            for d in 0..g.display.len() as u8 {
                v.push(Action::Keep { keep, swap: Some(d) });
            }
        }
        return v;
    }
    if let Some(c) = &g.combat {
        if c.owed > 0 {
            v.extend(
                (0..AIRSHIP as u8)
                    .filter(|&u| c.units[u as usize] > 0)
                    .map(|unit| Action::Assign { unit }),
            );
            return v;
        }
        if c.drawn.is_some() {
            v.push(Action::Resolve);
            for which in 0..3 {
                v.push(Action::Use { card: ORDERLY, target: None, unit: Some(which) });
            }
            return v;
        }
        v.extend([Action::Continue, Action::Withdraw, Action::WithdrawAir, Action::WithdrawGround]);
        for &card in &me.cards {
            if PERSONALITIES[card as usize].kind != PKind::Combat || c.used.contains(&card) {
                continue;
            }
            let tiles = g.hexes[c.hex as usize].tiles.len() as u8;
            for t in 0..tiles {
                match card {
                    SACRIFICE | MEDIC => {
                        for u in 0..UNITS as u8 {
                            v.push(Action::Use { card, target: Some(t), unit: Some(u) });
                        }
                    }
                    _ => v.push(Action::Use { card, target: Some(t), unit: None }),
                }
            }
        }
        return v;
    }
    if g.phase == Phase::Ports {
        v.extend(
            b.cells.iter().filter(|c| c.port_site).map(|c| Action::PlacePort { hex: c.index }),
        );
        return v;
    }
    if let Some(&(s, hex)) = g.guards.first() {
        if s == seat {
            v.push(Action::Decline);
            v.extend(g.legal_guard_attacks(seat, hex));
        }
        return v;
    }
    v.push(Action::Retrieve);
    let conn = g.connected(seat);
    // Railways: single tracks, then each valid one extended by a second.
    for slot in 0..2u8 {
        for f in (0..conn.len()).filter(|&f| conn[f]) {
            for &t in &b.cells[f].neighbours {
                let one = Action::Rail { slot, tracks: vec![[f as u8, t]] };
                if !g.valid(seat, &one) {
                    continue;
                }
                for &m in &b.cells[t as usize].neighbours {
                    v.push(Action::Rail { slot, tracks: vec![[f as u8, t], [t, m]] });
                }
                v.push(one);
            }
        }
    }
    for h in (0..conn.len()).filter(|&h| conn[h]) {
        for good in 0..GOODS as u8 {
            if g.hexes[h].resources[good as usize] > 0 {
                v.push(Action::Mine { hex: h as u8, good });
            }
        }
    }
    for unit in 0..UNITS as u8 {
        v.push(Action::Buy { unit, count: 1 });
    }
    v.push(Action::Buy { unit: INFANTRY as u8, count: 2 });
    // Farms: each kind on every connected hex, and all kinds at their first fit.
    let mut first: Vec<FarmPlace> = vec![];
    for kind in 0..FARMS as u8 {
        for h in (0..conn.len()).filter(|&h| conn[h]) {
            let f = FarmPlace { hex: h as u8, kind };
            if g.valid(seat, &Action::Farm { farms: vec![f.clone()] }) {
                if !first.iter().any(|x| x.kind == kind) {
                    first.push(f.clone());
                }
                v.push(Action::Farm { farms: vec![f] });
            }
        }
    }
    if first.len() > 1 {
        v.push(Action::Farm { farms: first });
    }
    for i in 0..g.display.len() as u8 {
        v.push(Action::Recruit { pick: Some(i) });
    }
    v.push(Action::Recruit { pick: None });
    if g.seats == 1 && !g.display.is_empty() {
        v.push(Action::Refresh { discard: (0..g.display.len() as u8).collect() });
    }
    let step = |export, good| TradeStep { export, good };
    for s in [
        vec![step(false, 0)],
        vec![step(false, 1)],
        vec![step(true, 0)],
        vec![step(true, 1)],
        vec![step(false, 0), step(false, 1)],
        vec![step(true, 0), step(true, 1)],
    ] {
        v.push(Action::Trade { steps: s });
    }
    for (h, st) in g.hexes.iter().enumerate() {
        if st.tiles.is_empty() {
            continue;
        }
        let mut all = me.units;
        if all.iter().all(|&n| n == 0) {
            continue;
        }
        v.push(Action::Attack { hex: h as u8, force: all });
        for u in 0..UNITS {
            if me.units[u] > 0 {
                let mut one = [0; UNITS];
                one[u] = me.units[u];
                v.push(Action::Attack { hex: h as u8, force: one });
            }
        }
        all[AIRSHIP] = 0;
        v.push(Action::Attack { hex: h as u8, force: all });
    }
    for &card in &me.cards {
        if PERSONALITIES[card as usize].kind != PKind::OneUse {
            continue;
        }
        let play = |targets: Vec<u8>| Action::Play { card, targets };
        match card {
            AGENT => {
                let tiles = g.unflipped();
                if let Some(&(h, i)) = tiles.first() {
                    let mut t = vec![h, i];
                    if let Some(&(h2, i2)) = tiles.get(1) {
                        t.extend([h2, i2]);
                    }
                    v.push(play(t));
                }
            }
            QUARTER => v.extend((0..UNITS as u8).map(|u| play(vec![u]))),
            CHOOSE => v.extend((0..g.display.len() as u8).map(|d| play(vec![d]))),
            DEMOLISH => {
                for (h, st) in g.hexes.iter().enumerate() {
                    if st.tiles.iter().any(|t| t.kind() == Some(TEMPLE)) {
                        v.push(play(vec![h as u8]));
                    }
                }
            }
            LONGRANGE => {
                for (h, st) in g.hexes.iter().enumerate() {
                    for (i, t) in st.tiles.iter().enumerate() {
                        if t.face.is_some() {
                            v.push(play(vec![h as u8, i as u8]));
                        }
                    }
                }
            }
            ORCHARD => {
                let hs: Vec<u8> = (0..g.hexes.len() as u8)
                    .filter(|&h| {
                        g.hexes[h as usize]
                            .farm
                            .as_ref()
                            .is_some_and(|f| f.seat == seat && f.blighted)
                    })
                    .collect();
                if let Some(&h) = hs.first() {
                    let mut t = vec![h];
                    t.extend(hs.get(1));
                    v.push(play(t));
                }
            }
            FERDI => {
                let mut kinds: Vec<(u8, u8)> = vec![];
                for kind in 0..FARMS as u8 {
                    for h in (0..conn.len()).filter(|&h| conn[h]) {
                        if g.valid(
                            seat,
                            &Action::Farm { farms: vec![FarmPlace { hex: h as u8, kind }] },
                        ) && !kinds.iter().any(|k| k.1 == kind)
                        {
                            kinds.push((h as u8, kind));
                        }
                    }
                }
                if let Some(&(h, k)) = kinds.first() {
                    let mut t = vec![h, k];
                    if let Some(&(h2, k2)) = kinds.get(1) {
                        t.extend([h2, k2]);
                    }
                    v.push(play(t));
                }
            }
            BUILDER => {
                for f in (0..conn.len()).filter(|&f| conn[f]) {
                    for &t in &b.cells[f].neighbours {
                        v.push(play(vec![f as u8, t]));
                        for &m in &b.cells[t as usize].neighbours {
                            v.push(play(vec![f as u8, t, t, m]));
                        }
                    }
                }
            }
            _ => v.push(play(vec![])),
        }
    }
    v
}
