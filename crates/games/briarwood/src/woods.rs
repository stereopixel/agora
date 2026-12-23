//! The pieces on the board: who is where, who rules (R2.5), what may be placed (R2.2.3, R6.2.2),
//! and removing pieces with what that triggers (R3.2.1, R4.3.6, R6.2.3).

use crate::cards::Suit;
use crate::map::{Board, board};
use crate::{Briarwood, Event, Faction, Prompt, Zone};
use agora_core::Seat;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Building {
    Mill,
    Workshop,
    Lodge,
    Eyrie,
    Den,
    /// RV10: a Lizard Cult garden of the suit it was printed with.
    Garden(Suit),
    /// UW10: Underground Duchy buildings.
    Citadel,
    Market,
    /// Fills a slot from the start (R2.2.4); nobody's.
    Ruin,
}

impl Building {
    pub fn owner(self) -> Option<Faction> {
        match self {
            Building::Mill | Building::Workshop | Building::Lodge => Some(Faction::Marquise),
            Building::Eyrie => Some(Faction::Eyrie),
            Building::Den => Some(Faction::Alliance),
            Building::Garden(_) => Some(Faction::Cult),
            Building::Citadel | Building::Market => Some(Faction::Duchy),
            Building::Ruin => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Token {
    Timber,
    Dam,
    Unrest,
    /// RV11: a Riverfolk trade post of its suit.
    Trade(Suit),
    /// UW10: a Duchy tunnel.
    Tunnel,
    /// UW11: a Corvid plot token (its type is the slot in `Zone::Plot`).
    Plot,
}

impl Token {
    pub fn owner(self) -> Faction {
        match self {
            Token::Timber | Token::Dam => Faction::Marquise,
            Token::Unrest => Faction::Alliance,
            Token::Trade(_) => Faction::Company,
            Token::Tunnel => Faction::Duchy,
            Token::Plot => Faction::Corvid,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GladeState {
    pub suit: Suit,
    /// Warriors of the Marquise, the Eyrie and the Alliance.
    pub warriors: [u8; crate::NFACTIONS],
    /// Filled slots.
    pub buildings: Vec<Building>,
    pub tokens: Vec<Token>,
}

impl GladeState {
    pub fn warriors_of(&self, f: Faction) -> u8 {
        self.warriors.get(f.idx()).copied().unwrap_or(0)
    }
    pub fn buildings_of(&self, f: Faction) -> u8 {
        self.buildings.iter().filter(|b| b.owner() == Some(f)).count() as u8
    }
    pub fn tokens_of(&self, f: Faction) -> u8 {
        self.tokens.iter().filter(|t| t.owner() == f).count() as u8
    }
    /// Any of the faction's pieces (warriors, buildings, tokens; the pawn is counted elsewhere).
    pub fn has_pieces(&self, f: Faction) -> bool {
        self.warriors_of(f) + self.buildings_of(f) + self.tokens_of(f) > 0
    }
    pub fn count(&self, b: Building) -> u8 {
        self.buildings.iter().filter(|&&x| x == b).count() as u8
    }
}

/// What a removal did, for the battle (R7.8.4) and scoring.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Removed {
    pub warriors: u8,
    pub buildings_or_tokens: u8,
}

impl Briarwood {
    pub fn board(&self) -> &'static Board {
        board(self.cfg.board)
    }

    pub fn glade(&self, g: u8) -> &GladeState {
        &self.glades[g as usize]
    }

    pub fn open_slots(&self, g: u8) -> u8 {
        if self.sealed(g) {
            return 0;
        }
        // The Burrow has no slots (UW0.3).
        let Some(gl) = self.board().glades.get(g as usize) else { return 0 };
        gl.slots.saturating_sub(self.glades[g as usize].buildings.len() as u8)
    }

    /// V.6.2: a glade the Scoundrel burned takes no new pieces.
    /// UW11.7.2: a face-up snare stops enemy pieces being placed in or moved from `x`.
    pub fn snared(&self, x: u8, f: Faction) -> bool {
        f != Faction::Corvid && self.plot_at(x) == Some((crate::Plot::Snare, true))
    }

    pub fn sealed(&self, x: u8) -> bool {
        [&self.vagabond, &self.vagabond2]
            .iter()
            .any(|w| w.as_ref().is_some_and(|w| w.scorched.contains(&x)))
    }

    /// The faction whose turn it is while it has hired the mercenaries (RV11.2.7.III).
    pub fn hirer(&self) -> Option<Faction> {
        if !self.company.as_ref().is_some_and(|c| c.hired) {
            return None;
        }
        self.current().and_then(|s| self.faction_of(s))
    }

    /// R2.5, R7.2.2: who rules a glade.
    pub fn ruler(&self, g: u8) -> Option<Faction> {
        // UW10.2: the Duchy always rules the Burrow.
        if Some(g) == self.burrow() {
            return Some(Faction::Duchy);
        }
        let gs = &self.glades[g as usize];
        // RV10.2.4: Pilgrims, over every other way of ruling.
        if gs.buildings.iter().any(|b| matches!(b, Building::Garden(_))) {
            return Some(Faction::Cult);
        }
        let hirer = self.hirer();
        let merc = u16::from(gs.warriors_of(Faction::Company));
        let power = |f: Faction| {
            let own = u16::from(gs.warriors_of(f)) + u16::from(gs.buildings_of(f));
            // RV11.2.7.III: the buyer rules with the Riverfolk warriors as their own.
            if Some(f) == hirer {
                own + merc
            } else if f == Faction::Company && hirer.is_some() {
                0
            } else {
                own
            }
        };
        let best = crate::FACTIONS.iter().map(|&f| power(f)).max().unwrap_or(0);
        if best == 0 {
            return None;
        }
        let top: Vec<Faction> =
            crate::FACTIONS.iter().copied().filter(|&f| power(f) == best).collect();
        match top.as_slice() {
            [f] => Some(*f),
            // Old right: tied for most, with at least one piece there.
            t if t.contains(&Faction::Eyrie) => Some(Faction::Eyrie),
            _ => None,
        }
    }

    pub fn rules(&self, seat: Seat, g: u8) -> bool {
        self.faction_of(seat).is_some_and(|f| self.ruler(g) == Some(f))
    }

    /// Whether a faction may place pieces of any kind in a glade: only the Marquise in the dam's
    /// (R6.2.2), only the Duchy in the Burrow (UW0.3), no enemy at a face-up snare (UW11.7).
    pub fn may_place(&self, f: Faction, g: u8) -> bool {
        (f == Faction::Marquise || self.dam() != Some(g))
            && (f == Faction::Duchy || self.burrow() != Some(g))
            && !self.sealed(g)
            && !self.snared(g, f)
    }

    /// [`Self::may_place`], as a rule error.
    pub(crate) fn check_place(&self, f: Faction, g: u8) -> agora_core::RuleResult<()> {
        if self.may_place(f, g) {
            return Ok(());
        }
        Err(crate::err("no_place", "you can't place pieces there"))
    }

    pub fn dam(&self) -> Option<u8> {
        self.marquise.as_ref().and_then(|s| s.dam)
    }

    /// Warriors in a faction's supply.
    pub fn supply(&self, f: Faction) -> u8 {
        crate::faction::rules(f).supply(self)
    }

    pub(crate) fn supply_mut(&mut self, f: Faction) -> Option<&mut u8> {
        crate::faction::rules(f).supply_mut(self)
    }

    /// Places up to `n` warriors from supply (R1.5: as many as possible); returns how many.
    pub fn place_warriors(&mut self, f: Faction, g: u8, n: u8) -> u8 {
        // UW0.3: only the Duchy places pieces in the Burrow.
        if self.sealed(g) || self.snared(g, f) || (Some(g) == self.burrow() && f != Faction::Duchy)
        {
            return 0;
        }
        let Some(sup) = self.supply_mut(f) else { return 0 };
        let k = n.min(*sup);
        *sup -= k;
        self.glades[g as usize].warriors[f.idx()] += k;
        k
    }

    /// Moves warriors (no checks: the caller has validated the move).
    /// Takes one token of a kind off a glade; whether there was one.
    pub fn take_token(&mut self, x: u8, t: Token) -> bool {
        let toks = &mut self.glades[x as usize].tokens;
        toks.iter().position(|&k| k == t).map(|i| toks.remove(i)).is_some()
    }

    /// How many tokens of a kind lie on the map.
    pub fn tokens_on_map(&self, t: Token) -> u8 {
        self.glades.iter().map(|g| g.tokens.iter().filter(|&&k| k == t).count() as u8).sum()
    }

    /// Reveals a hand card to the table and sets it beside the board (the Duchy's, Exposure's).
    pub(crate) fn show_card(
        &mut self,
        seat: Seat,
        c: &crate::Played,
    ) -> agora_core::RuleResult<()> {
        self.learn(c.card, c.face);
        self.zones.move_card(c.card, Zone::Hand(seat), Zone::Shown)?;
        Ok(())
    }

    pub fn shift(&mut self, f: Faction, from: u8, to: u8, n: u8) {
        self.glades[from as usize].warriors[f.idx()] -= n;
        self.glades[to as usize].warriors[f.idx()] += n;
    }

    /// Glades reachable from `g` through glades `seat` rules (`g` included, if ruled).
    pub fn ruled_region(&self, seat: Seat, g: u8) -> Vec<u8> {
        if !self.rules(seat, g) {
            return vec![];
        }
        let mut seen = vec![false; self.glades.len()];
        let mut stack = vec![g];
        let mut out = vec![];
        while let Some(x) = stack.pop() {
            if std::mem::replace(&mut seen[x as usize], true) {
                continue;
            }
            out.push(x);
            for n in self.neighbours(x) {
                if !seen[n as usize] && self.rules(seat, n) {
                    stack.push(n);
                }
            }
        }
        out.sort_unstable();
        out
    }

    /// R4.2.1: a faction may move from `from` to `to` (adjacent, ruling one end).
    pub fn may_move(&self, seat: Seat, from: u8, to: u8) -> bool {
        let mover = self.faction_of(seat);
        if self.sealed(to) || mover.is_some_and(|f| self.snared(from, f)) {
            return false;
        }
        // UW11.2.3: Nimble.
        if mover == Some(Faction::Corvid) {
            return self.adjacent(from, to);
        }
        // UW10.2: the Burrow links to tunnels, and only the Duchy goes there.
        if Some(from) == self.burrow() || Some(to) == self.burrow() {
            return self.faction_of(seat) == Some(Faction::Duchy) && self.burrow_link(from, to);
        }
        if self.ferry_ok(seat, from, to) {
            return true;
        }
        let river = self.river_between(from, to);
        let f = self.faction_of(seat);
        // RV11.2.2: Swimmers move along a river whoever rules either end.
        if river && f == Some(Faction::Company) {
            return true;
        }
        // RV11.2.7.II: Riverboats make rivers paths for the buyer.
        let boats =
            river && self.company.as_ref().is_some_and(|c| c.boats) && self.current() == Some(seat);
        (self.adjacent(from, to) || boats) && (self.rules(seat, from) || self.rules(seat, to))
    }

    /// Removes pieces of `victim` from glade `g` (R4.3.6 order is the caller's job), scoring
    /// `by` a point per building or token (R3.2.1). Buildings go back to their tracks, tokens to
    /// supply, the dam for good. Queues mending (R6.2.3) when Marquise warriors go.
    pub fn remove(
        &mut self,
        g: u8,
        victim: Faction,
        warriors: u8,
        buildings: &[crate::Building],
        tokens: &[Token],
        by: Option<Seat>,
    ) -> Removed {
        let gi = g as usize;
        let w = warriors.min(self.glades[gi].warriors_of(victim));
        if w > 0 {
            self.glades[gi].warriors[victim.idx()] -= w;
            // RV10.2.3: removed while defending in battle, a Cult warrior becomes an acolyte.
            let defending = victim == Faction::Cult
                && self.battle.as_ref().is_some_and(|b| {
                    b.glade == g && self.faction_of(b.defender) == Some(Faction::Cult)
                });
            match (defending, self.cult.as_mut()) {
                (true, Some(c)) => c.acolytes += w,
                _ => {
                    if let Some(s) = self.supply_mut(victim) {
                        *s += w;
                    }
                }
            }
        }
        let mut gone_b = vec![];
        let mut paid = false;
        for &b in buildings {
            if b.owner() != Some(victim) {
                continue;
            }
            if let Some(i) = self.glades[gi].buildings.iter().position(|&x| x == b) {
                self.glades[gi].buildings.remove(i);
                gone_b.push(b);
                match b {
                    Building::Mill | Building::Workshop | Building::Lodge => {
                        if let Some(s) = self.marquise.as_mut() {
                            let k =
                                crate::WORKS.iter().position(|w| w.building() == b).unwrap_or(0);
                            s.built[k] = s.built[k].saturating_sub(1);
                        }
                    }
                    Building::Eyrie => {
                        if let Some(c) = self.eyrie.as_mut() {
                            c.eyries = c.eyries.saturating_sub(1);
                        }
                    }
                    // RV10.2.5: Fear of the Faithful.
                    Building::Garden(_) => {
                        if let Some(c) = self.cult.as_mut() {
                            c.fear += 1;
                        }
                    }
                    // UW10.2.3: the Price of Failure, once per removal.
                    Building::Citadel | Building::Market => {
                        if let Some(d) = self.duchy.as_mut() {
                            if b == Building::Citadel {
                                d.citadels += 1;
                            } else {
                                d.markets += 1;
                            }
                        }
                        if !paid {
                            paid = true;
                            crate::duchy::lost_buildings(self);
                        }
                    }
                    Building::Den | Building::Ruin => {}
                }
            }
        }
        let mut gone_t = vec![];
        for &t in tokens {
            if t.owner() != victim {
                continue;
            }
            if let Some(i) = self.glades[gi].tokens.iter().position(|&x| x == t) {
                self.glades[gi].tokens.remove(i);
                gone_t.push(t);
                match t {
                    Token::Timber => {
                        if let Some(s) = self.marquise.as_mut() {
                            s.timber += 1;
                        }
                    }
                    // R6.2.2: never placed again.
                    Token::Dam => {
                        if let Some(s) = self.marquise.as_mut() {
                            s.dam = None;
                        }
                    }
                    Token::Unrest => {
                        if let Some(r) = self.alliance.as_mut() {
                            r.unrest += 1;
                        }
                    }
                    // RV11.5.I: gone for the whole game, and half the funds with it.
                    Token::Trade(suit) => crate::company::disrupted(self, suit),
                    // UW11.2.2: back to the supply, face down, once it has been shown.
                    Token::Plot => crate::corvid::plot_removed(self, g),
                    // UW10.2.4: the tunnel goes back to the Duchy's supply.
                    Token::Tunnel => {
                        if let Some(d) = self.duchy.as_mut() {
                            d.tunnels += 1;
                        }
                    }
                }
            }
        }
        let bt = (gone_b.len() + gone_t.len()) as u8;
        if w + bt == 0 {
            return Removed::default();
        }
        let unrest_gone = gone_t.contains(&Token::Unrest);
        let den_gone = gone_b.contains(&Building::Den);
        self.event(Event::Removed {
            glade: g,
            faction: victim,
            warriors: w,
            buildings: gone_b,
            tokens: gone_t,
        });
        if let Some(by) = by
            && self.faction_of(by) != Some(victim)
        {
            self.score(by, i32::from(bt));
        }
        // V.4.2: the Vagrant scores what either side of the battle he forced removes.
        if bt > 0
            && let Some(i) = self.battle.as_ref().and_then(|b| b.instigator)
            && by != Some(i)
        {
            self.score(i, i32::from(bt));
        }
        if let Some(by) = by
            && self.faction_of(by).is_some_and(Faction::is_vagabond)
        {
            self.act_for(by);
            let battle = self.current() == Some(by) && self.battle.is_some();
            self.offend(victim, w, bt, battle); // R9.2.9.III
        }
        // What the removal triggers (R1.5: only once everything is off the board).
        if den_gone {
            self.lose_den(g); // R8.2.4
        }
        if victim == Faction::Marquise && w > 0 {
            self.queue_mend(g, w);
        }
        if let Some(by) = by
            && unrest_gone
        {
            self.queue_outcry(by, g); // R8.2.6
        }
        Removed { warriors: w, buildings_or_tokens: bt }
    }

    /// R6.2.3: offer to mend, if the dam stands and the Marquise holds a card.
    fn queue_mend(&mut self, g: u8, count: u8) {
        let Some(seat) = self.seat_of(Faction::Marquise) else { return };
        if self.dam().is_some() && !self.zones.is_empty(Zone::Hand(seat)) {
            self.queue_trigger(Prompt::Mend { seat, glade: g, count });
        }
    }

    /// Queues a prompt a removal or a move set off. A lost den is dealt with first (its owner
    /// orders its own losses, R4.3.6, and would not feed the pile before purging it). Between
    /// mending and outcry the player on turn decides (R1.1.3): on the Alliance's turn the outcry
    /// comes first; otherwise the mend, which may still be passed up.
    pub(crate) fn queue_trigger(&mut self, p: Prompt) {
        let alliance_turn =
            self.current().and_then(|s| self.faction_of(s)) == Some(Faction::Alliance);
        let rank = |p: &Prompt| match p {
            Prompt::Purge { .. } => Some(0),
            Prompt::Mend { .. } => Some(if alliance_turn { 2 } else { 1 }),
            Prompt::Outcry { .. } => Some(if alliance_turn { 1 } else { 2 }),
            _ => None,
        };
        let mine = rank(&p);
        let at = self
            .prompts
            .iter()
            .position(|q| matches!((rank(q), mine), (Some(a), Some(b)) if a > b))
            .unwrap_or(self.prompts.len());
        self.prompts.insert(at, p);
    }

    /// The buildings and tokens of `f` in `g`, in the order the board lists them.
    pub fn non_warriors(&self, g: u8, f: Faction) -> (Vec<Building>, Vec<Token>) {
        let gs = &self.glades[g as usize];
        (
            gs.buildings.iter().copied().filter(|b| b.owner() == Some(f)).collect(),
            gs.tokens.iter().copied().filter(|t| t.owner() == f).collect(),
        )
    }
}
