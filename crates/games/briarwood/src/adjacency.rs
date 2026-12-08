//! Which glades touch which, right now. The board's printed paths are the start of it; what the
//! game adds (closed paths, tunnels and the Burrow) layers on here, so no rule reads
//! `Glade::neighbours` directly.

use crate::Briarwood;
use agora_core::Seat;

impl Briarwood {
    /// The glades linked to `x` by an open path (R2.2.1).
    pub fn neighbours(&self, x: u8) -> Vec<u8> {
        let Some(gl) = self.board().glades.get(x as usize) else { return vec![] };
        gl.neighbours.iter().copied().filter(|&y| !self.is_closed(x, y)).collect()
    }

    /// UW12.2: a closed path joins `a` and `b`.
    pub fn is_closed(&self, a: u8, b: u8) -> bool {
        self.closed.iter().any(|&[x, y]| (x, y) == (a, b) || (x, y) == (b, a))
    }

    /// UW12.1: coastal clearings the Ferry can reach from `x` this turn, paths aside.
    pub fn ferry_reach(&self, seat: Seat, x: u8) -> Vec<u8> {
        self.board().lake.iter().copied().filter(|&y| self.ferry_ok(seat, x, y)).collect()
    }

    /// UW12.1 (M.3.5): once a turn, from the Ferry's clearing to another coastal one, ruling an end.
    pub fn ferry_ok(&self, seat: Seat, from: u8, to: u8) -> bool {
        let lake = &self.board().lake;
        self.ferry == Some(from)
            && from != to
            && lake.contains(&from)
            && lake.contains(&to)
            && !self.adjacent(from, to)
            && self.turn.as_ref().is_some_and(|t| t.seat == seat && !t.ferried)
            && (self.rules(seat, from) || self.rules(seat, to))
    }

    /// Whether this move carries the Ferry (a crossing, not a path).
    pub fn ferry_move(&self, seat: Seat, from: u8, to: u8) -> bool {
        self.ferry_ok(seat, from, to)
    }

    /// The Burrow and a clearing with a tunnel (UW10.2).
    pub fn burrow_link(&self, a: u8, b: u8) -> bool {
        match self.burrow() {
            Some(x) if x == a => self.has_tunnel(b),
            Some(x) if x == b => self.has_tunnel(a),
            _ => false,
        }
    }

    /// `a` and `b` are linked by an open path.
    pub fn adjacent(&self, a: u8, b: u8) -> bool {
        self.board().adjacent(a, b) && !self.is_closed(a, b)
    }
}
