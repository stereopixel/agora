//! Moves a seat may make, from what it knows. Where there are very many (which eggs go where), a
//! fair sample: the table works them out for itself, and bots choose their own.

use crate::cards::bird;
use crate::rules::{self, Food, Habitat, Purse};
use crate::{Action, Hedgerow, Job, Paid, Phase, Player, Spot, Step, Zone, bird_id};
use agora_core::{CardRef, SeatKnowledge};

/// Eggs to pay `n` with: from the birds with the most, so none is emptied early.
pub(crate) fn eggs_for(p: &Player, n: usize) -> Option<Vec<Spot>> {
    let mut left: Vec<(Spot, u8)> =
        p.perches().filter(|(_, b)| b.eggs > 0).map(|(at, b)| (at, b.eggs)).collect();
    let mut out = vec![];
    for _ in 0..n {
        let best = left.iter_mut().rev().max_by_key(|(_, n)| *n).filter(|(_, n)| *n > 0)?;
        best.1 -= 1;
        out.push(best.0);
    }
    Some(out)
}

/// `n` eggs over these rooms, filling from the `from`th bird on.
pub(crate) fn fill(room: &[(Spot, u8)], n: usize, from: usize, single: bool) -> Vec<Spot> {
    let order = (0..room.len()).map(|i| room[(from + i) % room.len()]);
    let each =
        |(at, n): (Spot, u8)| std::iter::repeat_n(at, if single { 1 } else { usize::from(n) });
    order.flat_map(each).take(n).collect()
}

impl Hedgerow {
    /// A seat's hand, with the birds it knows.
    pub(crate) fn hand(&self, sk: &SeatKnowledge) -> Vec<(CardRef, u8)> {
        let cards = self.zones.cards(Zone::Hand(sk.seat)).iter();
        cards.filter_map(|&c| sk.get(c).and_then(bird_id).map(|b| (c, b))).collect()
    }

    fn plays(&self, sk: &SeatKnowledge, only: Option<Habitat>) -> Vec<Action> {
        let p = self.player(sk.seat);
        let mut out = vec![];
        for (card, id) in self.hand(sk) {
            for habitat in Habitat::ALL.into_iter().filter(|h| only.is_none_or(|o| o == *h)) {
                let col = p.row(habitat).len();
                let Some(eggs) = eggs_for(p, rules::egg_cost(col.min(rules::SPACES))) else {
                    continue;
                };
                let Some(food) = bird(id).cost.payment(&p.food) else { continue };
                if self.may_play(sk.seat, id, habitat, &food, &eggs).is_ok() {
                    out.push(Action::Play { card, bird: id, habitat, food, eggs });
                }
            }
        }
        out
    }

    fn keeps(&self, sk: &SeatKnowledge) -> Vec<Action> {
        let hand = self.zones.cards(Zone::Hand(sk.seat));
        let mut out = vec![];
        for &study in self.zones.cards(Zone::Offered(sk.seat)) {
            for mask in 0..1usize << hand.len() {
                let on = |i: usize| mask & (1 << i) != 0;
                let birds: Vec<CardRef> =
                    (0..hand.len()).filter(|&i| on(i)).map(|i| hand[i]).collect();
                let mut food: Purse = [1; 5];
                // Give back a different set of foods for each set of birds.
                (0..birds.len()).for_each(|i| food[(mask + i) % 5] = 0);
                out.push(Action::Keep { birds, study, food });
            }
        }
        out
    }

    pub(crate) fn legal(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if self.phase == Phase::Keeping {
            return self.keeps(sk);
        }
        let Some(Job { step, .. }) = &self.ask else {
            let mut out: Vec<Action> =
                Habitat::ALL.into_iter().map(|habitat| Action::Use { habitat }).collect();
            out.extend(self.plays(sk, None));
            return out;
        };
        let p = self.player(sk.seat);
        let mut out = vec![];
        let eggs = |but: Option<Spot>| {
            let some = p.perches().filter(move |(at, b)| b.eggs > 0 && Some(*at) != but);
            some.map(|(at, _)| Action::Give { paid: Paid::Egg(at) })
        };
        let hand = || self.zones.cards(Zone::Hand(sk.seat)).iter().copied();
        let cards = || hand().map(|c| Action::Give { paid: Paid::Card(c) });
        let foods = || Food::ALL.into_iter().filter(|f| p.food[f.idx()] > 0);
        match step {
            Step::Dice { .. } => {
                let mut faces = self.tray.clone();
                faces.sort_unstable();
                faces.dedup();
                for face in faces {
                    out.extend(face.foods().map(|food| Action::Take { face, food }));
                }
            }
            Step::Any { .. } => {
                out.extend(Food::ALL.into_iter().map(|food| Action::Pick { food }));
            }
            Step::Lay { left, on, by, single, base } => {
                let room = p.room(*on, *by);
                let full: usize =
                    room.iter().map(|(_, n)| if *single { 1 } else { usize::from(*n) }).sum();
                let n = usize::from(*left).min(full);
                for i in 0..room.len() {
                    out.push(Action::Lay { spots: fill(&room, n, i, *single), pay: None });
                    let more = *base && rules::one_more(p.row(Habitat::Meadow).len()) && full > n;
                    if let Some(f) = foods().max_by_key(|f| p.food[f.idx()]).filter(|_| more) {
                        let spots = fill(&room, n + 1, i, *single);
                        out.push(Action::Lay { spots, pay: Some(f) });
                    }
                }
            }
            Step::Draw { .. } => {
                let slots = (0..self.path.len()).filter(|&i| self.path[i].is_some());
                out.extend(slots.map(|i| Action::DrawPath { slot: i as u8 }));
                if self.can_deal() {
                    out.push(Action::DrawDeck);
                }
            }
            Step::Extra { habitat: Habitat::Copse } => out.extend(cards()),
            Step::Extra { .. } => out.extend(eggs(None)),
            Step::Swap { spot, bird: id } => {
                use crate::cards::{Eff, Give};
                if let Eff::Swap(give, _) = bird(*id).eff() {
                    match give {
                        Give::Tuck => out.extend(cards()),
                        Give::Egg => out.extend(eggs(Some(*spot))),
                        Give::Any => {
                            out.extend(foods().map(|f| Action::Give { paid: Paid::Food(f) }));
                        }
                        Give::Food(f) => out.push(Action::Give { paid: Paid::Food(f) }),
                    }
                }
            }
            Step::Confirm { .. } => out.push(Action::Yes),
            Step::First => out.extend((0..self.seats).map(|seat| Action::First { seat })),
            Step::Copy { spot, hunts } => {
                let row = p.perches().filter(|(at, b)| {
                    at.habitat == spot.habitat && at != spot && bird(b.bird).copied(*hunts)
                });
                out.extend(row.map(|(spot, _)| Action::Copy { spot }));
            }
            Step::More { habitat } => out.extend(self.plays(sk, Some(*habitat))),
            Step::Study => {
                let offered = self.zones.cards(Zone::Offered(sk.seat));
                out.extend(offered.iter().map(|&card| Action::Choose { card }));
            }
            Step::Deal => {
                let table = self.zones.cards(Zone::Table);
                out.extend(table.iter().map(|&card| Action::Choose { card }));
            }
            Step::Drop { count } => {
                let all: Vec<CardRef> = hand().collect();
                let n = usize::from(*count);
                out.extend(
                    (0..=all.len() - n).map(|i| Action::Drop { cards: all[i..i + n].into() }),
                );
            }
            Step::Move { spot } => {
                let to = self.moves(sk.seat, *spot).into_iter();
                out.extend(to.map(|habitat| Action::Move { habitat }));
            }
            _ => {}
        }
        if matches!(step, Step::Dice { .. } | Step::From { .. }) && rules::alike(&self.tray) {
            out.push(Action::Reroll);
        }
        if !matches!(step, Step::Drop { .. } | Step::Study | Step::Deal) {
            out.push(Action::Skip);
        }
        out
    }
}
