//! The Marchwall bot: it tries every legal move (a placement with each deployment after it) and
//! keeps the one that most improves its standing: points now, what its features and its
//! opponents' features look likely to pay, and followers kept in reserve. Deterministic: on a tie
//! the first legal move wins.

use crate::board::FeatureKind;
use crate::{Action, Marchwall, Phase, Zone, rules};
use agora_core::{Ctx, Game, PublicKnowledge, Seat, SeatKnowledge};

/// Values are in hundredths of a point, so the comparison stays in integers.
const POINT: i64 = 100;

/// The bot's move for the seat, from its knowledge. `None` if it has no legal move.
pub fn choose(g: &Marchwall, sk: &SeatKnowledge) -> Option<Action> {
    let pk = PublicKnowledge(sk.known.clone());
    let mut best: Option<(i64, Action)> = None;
    for placement in g.legal_actions(sk) {
        let Action::Play { x, y, rot, .. } = placement;
        // Each placement with no follower, then with each follower the tile could take.
        let layout = g.face_of(sk)?;
        let deploys =
            std::iter::once(None).chain(g.deploy_pieces(layout, x, y, rot).into_iter().map(Some));
        for deploy in deploys {
            let a = Action::Play { x, y, rot, deploy };
            let v = value(g, &pk, sk.seat, &a);
            if best.as_ref().is_none_or(|(b, _)| v > *b) {
                best = Some((v, a));
            }
        }
    }
    best.map(|(_, a)| a)
}

/// What the board is worth to the seat after `a`.
fn value(g: &Marchwall, pk: &PublicKnowledge, seat: Seat, a: &Action) -> i64 {
    let mut next = g.clone();
    if next.apply(seat, a, pk, &mut Ctx::new()).is_err() {
        return i64::MIN;
    }
    standing(&next, seat)
}

/// The seat's lead over the strongest opponent.
fn standing(g: &Marchwall, seat: Seat) -> i64 {
    let totals = expected(g);
    let best_other =
        (0..g.seats()).filter(|&s| s != seat).map(|s| totals[s as usize]).max().unwrap_or(0);
    2 * totals[seat as usize] - best_other + reserve(g, seat)
}

/// Each seat's score plus what the features it leads look likely to pay.
fn expected(g: &Marchwall) -> Vec<i64> {
    let mut totals: Vec<i64> = g.scores().iter().map(|&s| i64::from(s) * POINT).collect();
    if g.phase() == Phase::Finished {
        return totals;
    }
    let board = g.board();
    let all = rules::all_features(board, g.farmers());
    for f in &all {
        let leaders = rules::winners(f, g.followers(), g.seats());
        if leaders.is_empty() {
            continue;
        }
        let now = i64::from(rules::worth(f, board, &all)) * POINT;
        let gaps = i64::from(f.gaps);
        let worth = match f.kind {
            // An unfinished town may still double: likelier the fewer openings it has.
            FeatureKind::Town => now + now * 2 / (2 + gaps),
            FeatureKind::Road => now + POINT / (1 + gaps),
            // Neighbours tend to fill in.
            FeatureKind::Priory => now + i64::from(f.gaps) * POINT / 2,
            // Towns beside it can still close.
            FeatureKind::Field => now + POINT,
        };
        for s in leaders {
            totals[s as usize] += worth;
        }
    }
    totals
}

/// What the followers still in supply are worth: each is worth more while many tiles remain, and
/// the last two most of all.
fn reserve(g: &Marchwall, seat: Seat) -> i64 {
    let left = g.zones().len(Zone::Pile) as i64;
    let supply = i64::from(g.supply()[seat as usize]);
    let each = left.min(40) * 4;
    each * supply + each * supply.min(2) * 2
}
