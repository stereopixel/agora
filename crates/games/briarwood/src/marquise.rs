//! The Marquise de Cat (R6).

use crate::cards::Suit;
use crate::flow::{faction_done, move_warriors};
use crate::rules::*;
use crate::woods::Token;
use crate::{Action, Briarwood, Building, Event, Faces, Faction, Stage, WORKS, Works, Zone, err};
use agora_core::{Ctx, RuleError, RuleResult, Seat};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

impl Briarwood {
    /// The glade of each building of a kind, in glade order.
    pub(crate) fn each(&self, b: Building) -> Vec<u8> {
        (0..self.glades.len() as u8)
            .flat_map(|x| std::iter::repeat_n(x, usize::from(self.glades[x as usize].count(b))))
            .collect()
    }

    /// The buildings of a kind that can put a piece in their glade now (no snare: UW11.7).
    fn placing(&self, b: Building) -> Vec<u8> {
        self.each(b).into_iter().filter(|&x| self.may_place(Faction::Marquise, x)).collect()
    }

    pub(crate) fn mills(&self) -> Vec<u8> {
        self.placing(Building::Mill)
    }

    pub(crate) fn lodges(&self) -> Vec<u8> {
        self.placing(Building::Lodge)
    }
}

pub(crate) fn setup_act(g: &mut Briarwood, seat: Seat, a: &Action) -> RuleResult<()> {
    let dam = g.dam();
    match (a, dam) {
        // R6.3.2–R6.3.3.
        (Action::PlaceDam { glade }, None) => {
            if !g.board().is_corner(*glade) {
                return Err(err("dam_corner", "the dam goes in a corner glade"));
            }
            let opposite = g.board().opposite(*glade);
            g.glades[*glade as usize].tokens.push(Token::Dam);
            if let Some(s) = g.marquise.as_mut() {
                s.dam = Some(*glade);
            }
            for x in 0..g.glades.len() as u8 {
                if Some(x) != opposite {
                    g.place_warriors(Faction::Marquise, x, 1);
                }
            }
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: None,
                token: Some(Token::Dam),
                warriors: 0,
            });
            Ok(())
        }
        // R6.3.4.
        (Action::PlaceWorks { works, glade }, Some(dam)) => {
            let left = g.marquise.as_ref().map(|s| s.to_place.clone()).unwrap_or_default();
            let Some(i) = left.iter().position(|w| w == works) else {
                return Err(err("works_placed", "that building is already placed"));
            };
            if *glade != dam && !g.adjacent(dam, *glade) {
                return Err(err("works_where", "starting buildings go at or next to the dam"));
            }
            if g.open_slots(*glade) == 0 {
                return Err(err("no_slot", "no open slot there"));
            }
            g.glades[*glade as usize].buildings.push(works.building());
            if let Some(s) = g.marquise.as_mut() {
                s.to_place.remove(i);
                s.built[*works as usize] += 1;
            }
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: Some(works.building()),
                token: None,
                warriors: 0,
            });
            if g.marquise.as_ref().is_some_and(|s| s.to_place.is_empty()) {
                faction_done(g, Faction::Marquise);
            }
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// R6.4: a timber at each mill. With fewer in the supply than mills, the player says which.
pub(crate) fn dawn(g: &mut Briarwood, _: u8) -> bool {
    let mills = g.mills();
    let supply = g.marquise.as_ref().map_or(0, |s| usize::from(s.timber));
    if supply > 0 && supply < mills.len() {
        return false;
    }
    let seat = g.current().unwrap_or(0);
    for &x in mills.iter().take(supply) {
        place_timber(g, seat, x);
    }
    end_dawn(g);
    true
}

/// R6.4, R1.5.4: the player's choice of the mills that get the timber there is.
fn choose_timber(g: &mut Briarwood, seat: Seat, glades: &[u8]) -> RuleResult<()> {
    let supply = g.marquise.as_ref().map_or(0, |s| usize::from(s.timber));
    if glades.len() != supply || !within(glades, g.mills()) {
        return Err(err("timber", "place all your timber, one at each mill you choose"));
    }
    for &x in glades {
        place_timber(g, seat, x);
    }
    end_dawn(g);
    Ok(())
}

fn place_timber(g: &mut Briarwood, seat: Seat, x: u8) {
    let Some(s) = g.marquise.as_mut() else { return };
    s.timber -= 1;
    g.glades[x as usize].tokens.push(Token::Timber);
    g.event(Event::Placed {
        seat,
        glade: x,
        building: None,
        token: Some(Token::Timber),
        warriors: 0,
    });
}

fn end_dawn(g: &mut Briarwood) {
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::DawnFree;
    }
}

/// Whether each of `chosen` takes a different one of `pool`.
fn within(chosen: &[u8], mut pool: Vec<u8>) -> bool {
    chosen.iter().all(|x| pool.iter().position(|y| y == x).map(|i| pool.remove(i)).is_some())
}

/// Spends one of the Day's actions (R6.5), closing the crafting window.
fn spend_action(g: &mut Briarwood) -> RuleResult<()> {
    let t = g.turn.as_mut().ok_or_else(wrong)?;
    if t.actions == 0 {
        return Err(err("no_actions", "no actions left"));
    }
    t.actions -= 1;
    t.crafting = false;
    Ok(())
}

pub(crate) fn day_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
    _: &mut Ctx,
) -> RuleResult<()> {
    if let (Stage::Dawn { .. }, Action::Timber { glades }) = (st, a) {
        return choose_timber(g, seat, glades);
    }
    if st != Stage::Day {
        return Err(wrong());
    }
    match a {
        Action::Battle { glade, defender } => {
            spend_action(g)?;
            g.start_battle(seat, *glade, *defender)
        }
        // R6.5.2: up to two moves.
        Action::March { moves } => {
            if moves.is_empty() || moves.len() > 2 {
                return Err(err("march", "a march is one or two moves"));
            }
            spend_action(g)?;
            for m in moves {
                move_warriors(g, seat, Faction::Marquise, m)?;
            }
            Ok(())
        }
        // R6.5.3.
        Action::Recruit { glades } => {
            if g.turn.as_ref().is_some_and(|t| t.recruited) {
                return Err(err("recruited", "you recruit only once a turn"));
            }
            let lodges = g.lodges();
            let supply = g.supply(Faction::Marquise) as usize;
            let want = lodges.len().min(supply);
            if glades.len() != want || !within(glades, lodges) {
                return Err(err("recruit", "one warrior at each lodge (or as many as you have)"));
            }
            spend_action(g)?;
            if let Some(t) = g.turn.as_mut() {
                t.recruited = true;
            }
            for &x in glades {
                g.place_warriors(Faction::Marquise, x, 1);
                g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: 1 });
            }
            Ok(())
        }
        // R6.5.4.
        Action::Build { works, glade, timber } => {
            build(g, seat, *works, *glade, timber)?;
            spend_action(g)
        }
        // R6.5.5.
        Action::Overtime { card, glade } => {
            let def = g.check_played(seat, card, faces)?;
            let gs =
                g.glades.get(*glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
            if gs.count(Building::Mill) == 0 {
                return Err(err("overtime", "choose a glade with a mill"));
            }
            if !def.suit.serves(gs.suit) {
                return Err(err("overtime_suit", "the card must match the mill's glade"));
            }
            g.check_place(Faction::Marquise, *glade)?;
            spend_action(g)?;
            g.discard_card(Zone::Hand(seat), card.card, card.face)?;
            if let Some(s) = g.marquise.as_mut()
                && s.timber > 0
            {
                s.timber -= 1;
                g.glades[*glade as usize].tokens.push(Token::Timber);
            }
            Ok(())
        }
        // Spend a Bird card for an extra action (R6.5).
        Action::Hawk { card } => {
            let def = g.check_played(seat, card, faces)?;
            if def.suit != Suit::Bird {
                return Err(err("hawk", "spend a Bird card for an extra action"));
            }
            g.discard_card(Zone::Hand(seat), card.card, card.face)?;
            if let Some(t) = g.turn.as_mut() {
                t.actions += 1;
                t.crafting = false;
            }
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// R6.5.4: build the next building of a kind in a glade it rules, paying timber from glades
/// connected to it through glades it rules.
fn build(g: &mut Briarwood, seat: Seat, works: Works, glade: u8, timber: &[u8]) -> RuleResult<()> {
    if glade as usize >= g.glades.len() || !g.rules(seat, glade) {
        return Err(err("build_rule", "build in a glade you rule"));
    }
    g.check_place(Faction::Marquise, glade)?;
    if g.open_slots(glade) == 0 {
        return Err(err("no_slot", "no open slot there"));
    }
    let k = WORKS.iter().position(|&w| w == works).unwrap_or(0);
    let built = g.marquise.as_ref().map_or(6, |s| s.built[k]);
    if built >= 6 {
        return Err(err("build_none", "none of those left to build"));
    }
    let cost = WORKS_COST[built as usize] as usize;
    if timber.len() != cost {
        return Err(err("build_cost", format!("that costs {cost} timber")));
    }
    let region = g.ruled_region(seat, glade);
    let mut need = vec![0u8; g.glades.len()];
    for &x in timber {
        if !region.contains(&x) {
            return Err(err(
                "build_timber",
                "timber must come from glades connected through glades you rule",
            ));
        }
        need[x as usize] += 1;
    }
    for (x, &n) in need.iter().enumerate() {
        if g.glades[x].tokens.iter().filter(|&&t| t == Token::Timber).count() < n as usize {
            return Err(err("build_timber", "not that much timber there"));
        }
    }
    for &x in timber {
        let toks = &mut g.glades[x as usize].tokens;
        if let Some(i) = toks.iter().position(|&t| t == Token::Timber) {
            toks.remove(i);
        }
        if let Some(s) = g.marquise.as_mut() {
            s.timber += 1;
        }
    }
    g.glades[glade as usize].buildings.push(works.building());
    if let Some(s) = g.marquise.as_mut() {
        s.built[k] += 1;
    }
    g.event(Event::Placed {
        seat,
        glade,
        building: Some(works.building()),
        token: None,
        warriors: 0,
    });
    g.score(seat, i32::from(WORKS_POINTS[k][built as usize]));
    Ok(())
}
