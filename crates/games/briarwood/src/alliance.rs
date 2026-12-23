//! The Woodland Alliance (R8): unrest, supporters, uprisings, captains and night raids.

use crate::cards::{self, GLADE_SUITS, Suit};
use crate::claims::Claim;
use crate::flow::move_warriors;
use crate::rules::*;
use crate::woods::Token;
use crate::{
    Action, Alliance, Briarwood, Building, Event, Faces, Faction, Pending, Played, Prompt, Stage,
    Zone, err,
};
use agora_core::{CardRef, Ctx, RuleError, RuleResult, Seat};

pub const WARRIORS: u8 = 10;
pub const UNREST: u8 = 10;
/// R8.2.3.I: what the pile holds with no den out.
pub const SUPPORTERS: usize = 5;
/// R8.3.4.
const STARTING_SUPPORTERS: u8 = 3;

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// R8.3: nothing to choose. The starting supporters are dealt after everyone's hand.
pub(crate) fn setup(g: &mut Briarwood, ctx: &mut Ctx) {
    let Some(seat) = g.seat_of(Faction::Alliance) else { return };
    g.alliance = Some(Alliance { warriors: WARRIORS, unrest: UNREST, captains: 0 });
    let mut got = vec![];
    for _ in 0..STARTING_SUPPORTERS {
        if let Ok(c) = g.zones.deal(Zone::Deck, Zone::Supporters, 1) {
            got.extend(c);
        }
    }
    ctx.reveal_to(seat, got);
    g.pending = Some(Pending::Dealt);
}

impl Briarwood {
    pub fn supporters(&self) -> &[CardRef] {
        self.zones.cards(Zone::Supporters)
    }

    /// Dens on the board (R8.3.5: each uncovers a draw bonus).
    pub fn dens(&self) -> u8 {
        self.glades.iter().map(|gs| gs.count(Building::Den)).sum()
    }

    /// Suits whose den is still in the box.
    pub fn dens_in_box(&self) -> Vec<Suit> {
        GLADE_SUITS
            .iter()
            .copied()
            .filter(|&s| !self.glades.iter().any(|gs| gs.suit == s && gs.count(Building::Den) > 0))
            .collect()
    }

    pub fn restless(&self, x: u8) -> bool {
        self.glades[x as usize].tokens.contains(&Token::Unrest)
    }

    /// R8.2.3.I: whether another supporter wouldn't fit.
    pub fn supporters_full(&self) -> bool {
        self.dens() == 0 && self.supporters().len() >= SUPPORTERS
    }

    /// R8.4.1.I: a glade an uprising could happen in, given supporters. The den needs a slot once
    /// the enemy's buildings are gone.
    pub fn uprising_spot(&self, x: u8) -> bool {
        let Some(gs) = self.glades.get(x as usize) else { return false };
        let stay = gs
            .buildings
            .iter()
            .filter(|b| matches!(b.owner(), None | Some(Faction::Alliance)))
            .count();
        self.restless(x)
            && gs.count(Building::Den) == 0
            && self.dens_in_box().contains(&gs.suit)
            && stay < usize::from(self.board().glades[x as usize].slots)
    }

    /// R8.4.2.I: where unrest may be stirred.
    pub fn stir_spot(&self, x: u8) -> bool {
        if x as usize >= self.glades.len()
            || self.restless(x)
            || !self.may_place(Faction::Alliance, x)
        {
            return false;
        }
        let any = (0..self.glades.len() as u8).any(|y| self.restless(y));
        !any || self.neighbours(x).iter().any(|&y| self.restless(y))
    }

    /// R8.4.2.II: supporters unrest in `x` costs now (the track, and a crackdown).
    pub fn stir_cost(&self, x: u8) -> Option<u8> {
        let r = self.alliance.as_ref()?;
        if r.unrest == 0 {
            return None;
        }
        let base = UNREST_COST[usize::from(UNREST - r.unrest)];
        let own = self.seat_of(Faction::Alliance)?;
        let crackdown = self
            .enemies(own)
            .filter_map(|s| self.faction_of(s))
            .any(|f| self.glades[x as usize].warriors_of(f) >= 3);
        Some(base + u8::from(crackdown))
    }

    /// Puts unrest in `x` and scores the space it uncovers.
    fn place_unrest(&mut self, seat: Seat, x: u8) {
        let Some(r) = self.alliance.as_mut() else { return };
        if r.unrest == 0 {
            return;
        }
        let space = usize::from(UNREST - r.unrest);
        r.unrest -= 1;
        self.glades[x as usize].tokens.push(Token::Unrest);
        self.event(Event::Placed {
            seat,
            glade: x,
            building: None,
            token: Some(Token::Unrest),
            warriors: 0,
        });
        self.score(seat, i32::from(UNREST_POINTS[space]));
    }

    /// R8.2.4: a den in glade `x` has been removed.
    pub(crate) fn lose_den(&mut self, x: u8) {
        let Some(seat) = self.seat_of(Faction::Alliance) else { return };
        if let Some(r) = self.alliance.as_mut() {
            let lost = r.captains.div_ceil(2);
            r.captains -= lost;
            r.warriors += lost;
        }
        self.queue_trigger(Prompt::Purge { seat, glade: x });
    }

    /// R8.2.6: `offender` has removed unrest in, or moved warriors into, glade `x`.
    pub(crate) fn queue_outcry(&mut self, offender: Seat, x: u8) {
        if self.faction_of(offender) == Some(Faction::Alliance)
            || self.seat_of(Faction::Alliance).is_none()
            || self.is_mech(offender)
        {
            return;
        }
        self.queue_trigger(Prompt::Outcry { seat: offender, glade: x });
    }

    /// Answers the front prompt when there is nothing to choose; true if it did.
    pub(crate) fn auto_prompt(&mut self, ctx: &mut Ctx) -> bool {
        match self.prompts.first().cloned() {
            // An empty hand has nothing to give and nothing to show.
            Some(Prompt::Outcry { seat, glade }) if self.hand(seat).is_empty() => {
                self.prompts.remove(0);
                self.no_match(seat, glade, ctx);
                true
            }
            Some(Prompt::Purge { .. }) if self.supporters().is_empty() => {
                self.prompts.remove(0);
                true
            }
            // A second trade post lost with fewer funds left than it takes: they all go.
            Some(Prompt::Trade { count, .. }) if crate::company::funds_total(self) <= count => {
                self.prompts.remove(0);
                crate::company::lose_all(self);
                true
            }
            Some(Prompt::Trim { .. }) if !self.over_cap() => {
                self.prompts.remove(0);
                true
            }
            _ => false,
        }
    }

    fn over_cap(&self) -> bool {
        self.dens() == 0 && self.supporters().len() > SUPPORTERS
    }

    /// A card arrives at the supporters from `from`: kept if it fits, discarded face up if not.
    fn enlist(&mut self, from: Zone, card: CardRef, face: Option<u16>) -> RuleResult<()> {
        if self.supporters_full() {
            let face = face.ok_or_else(|| err("supporters_full", "show the card: it won't fit"))?;
            self.discard_card(from, card, face)?;
            self.event(Event::Discarded {
                seat: self.seat_of(Faction::Alliance).unwrap_or(0),
                faces: vec![face],
            });
        } else {
            if face.is_some() {
                return Err(err("supporters_secret", "supporters go in face down"));
            }
            self.zones.move_card(card, from, Zone::Supporters)?;
            let seat = self.seat_of(Faction::Alliance).unwrap_or(0);
            self.event(Event::Supporter { seat });
        }
        Ok(())
    }

    /// R8.2.6, the second half: the offender shows their hand and the Alliance draws.
    fn no_match(&mut self, offender: Seat, glade: u8, ctx: &mut Ctx) {
        let Some(alliance) = self.seat_of(Faction::Alliance) else { return };
        let suit = self.glades[glade as usize].suit;
        let hand = self.hand(offender).to_vec();
        self.event(Event::NoMatch { seat: offender, glade });
        if !hand.is_empty() {
            self.claim(Claim::none(offender, hand.clone(), suit));
            crate::flow::show_hand(ctx, alliance, offender, hand);
            self.pending = Some(Pending::Dealt);
        }
        crate::flow::refill(self, ctx);
        let Some(&card) = self.zones.cards(Zone::Deck).first() else { return };
        if self.supporters_full() {
            if self.zones.move_card(card, Zone::Deck, self.pile()).is_ok() {
                ctx.reveal_public(vec![card]);
                self.pending = Some(Pending::Spill { card });
            }
        } else if self.zones.move_card(card, Zone::Deck, Zone::Supporters).is_ok() {
            self.event(Event::Supporter { seat: alliance });
            ctx.reveal_to(alliance, vec![card]);
            self.pending = Some(Pending::Dealt);
        }
        crate::flow::refill(self, ctx);
    }

    /// Checks the cards come from the supporters, are the faces said and all serve `suit`.
    fn check_supporters(&self, list: &[Played], suit: Suit, faces: Faces) -> RuleResult<()> {
        if !agora_core::distinct(&list.iter().map(|p| p.card.0).collect::<Vec<_>>()) {
            return Err(err("supporters", "a card twice"));
        }
        for p in list {
            let def = self.check_card(Zone::Supporters, p, faces)?;
            if !def.suit.serves(suit) {
                return Err(err("supporter_suit", "spend supporters of that glade's suit"));
            }
        }
        Ok(())
    }

    fn spend_supporters(&mut self, list: &[Played]) -> RuleResult<()> {
        for p in list {
            self.discard_card(Zone::Supporters, p.card, p.face)?;
        }
        Ok(())
    }

    /// R8.4.1.
    fn uprising(&mut self, seat: Seat, x: u8, with: &[Played], faces: Faces) -> RuleResult<()> {
        if !self.uprising_spot(x) {
            return Err(err(
                "uprising_where",
                "rise in a restless glade with a den of its suit left",
            ));
        }
        let suit = self.glades[x as usize].suit;
        if with.len() != 2 {
            return Err(err("uprising_cost", "an uprising spends two supporters"));
        }
        self.check_supporters(with, suit, faces)?;
        self.spend_supporters(with)?;
        self.event(Event::Uprising { seat, glade: x });
        for e in self.enemies(seat).collect::<Vec<_>>() {
            self.full_removal(x, e, seat);
        }
        self.glades[x as usize].buildings.push(Building::Den);
        let restless = (0..self.glades.len() as u8)
            .filter(|&y| self.glades[y as usize].suit == suit && self.restless(y))
            .count() as u8;
        let n = self.place_warriors(Faction::Alliance, x, restless);
        if let Some(r) = self.alliance.as_mut()
            && r.warriors > 0
        {
            r.warriors -= 1;
            r.captains += 1;
        }
        self.event(Event::Placed {
            seat,
            glade: x,
            building: Some(Building::Den),
            token: None,
            warriors: n,
        });
        Ok(())
    }

    /// R8.4.2.
    fn stir(&mut self, seat: Seat, x: u8, with: &[Played], faces: Faces) -> RuleResult<()> {
        if !self.stir_spot(x) {
            return Err(err("stir_where", "stir a calm glade next to a restless one"));
        }
        let Some(cost) = self.stir_cost(x) else {
            return Err(err("stir_none", "no unrest left to place"));
        };
        if with.len() != usize::from(cost) {
            return Err(err("stir_cost", format!("that takes {cost} supporters")));
        }
        self.check_supporters(with, self.glades[x as usize].suit, faces)?;
        self.spend_supporters(with)?;
        self.place_unrest(seat, x);
        Ok(())
    }
}

/// Whether any uprising could be made, by public knowledge alone.
fn can_rise(g: &Briarwood) -> bool {
    g.supporters().len() >= 2 && (0..g.glades.len() as u8).any(|x| g.uprising_spot(x))
}

fn can_stir(g: &Briarwood) -> bool {
    (0..g.glades.len() as u8).any(|x| {
        g.stir_spot(x) && g.stir_cost(x).is_some_and(|c| usize::from(c) <= g.supporters().len())
    })
}

/// Dawn steps: 0 uprisings, 1 stirring unrest; each waits while one could be done.
pub(crate) fn dawn(g: &mut Briarwood, step: u8) -> bool {
    let open = match step {
        0 => can_rise(g),
        _ => can_stir(g),
    };
    if open {
        return false;
    }
    if let Some(t) = g.turn.as_mut() {
        t.stage = if step == 0 { Stage::Dawn { step: 1 } } else { Stage::DawnFree };
    }
    true
}

/// Night raids left this Dusk (R8.6.1).
pub fn raids_left(g: &Briarwood) -> u8 {
    let used = g.turn.as_ref().map_or(0, |t| t.actions);
    g.alliance.as_ref().map_or(0, |r| r.captains.saturating_sub(used))
}

fn spend_raid(g: &mut Briarwood) -> RuleResult<()> {
    if raids_left(g) == 0 {
        return Err(err("no_raids", "one night raid per captain"));
    }
    if let Some(t) = g.turn.as_mut() {
        t.actions += 1;
    }
    Ok(())
}

pub(crate) fn turn_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
) -> RuleResult<()> {
    let f = Faction::Alliance;
    match (st, a) {
        (Stage::Dawn { step: 0 }, Action::Uprising { glade, supporters }) => {
            g.uprising(seat, *glade, supporters, faces)
        }
        (Stage::Dawn { step: 1 }, Action::Stir { glade, supporters }) => {
            g.stir(seat, *glade, supporters, faces)
        }
        // R8.5.2.
        (Stage::Day, Action::Rally { card, face }) => {
            if !g.zones.contains(Zone::Hand(seat), *card) {
                return Err(err("not_in_hand", "that card isn't in your hand"));
            }
            if let Some(face) = face {
                g.check_played(seat, &Played { card: *card, face: *face }, faces)?;
            }
            g.enlist(Zone::Hand(seat), *card, *face)
        }
        // R8.5.3.
        (Stage::Day, Action::Drill { card }) => {
            let def = g.check_played(seat, card, faces)?;
            if !g.glades.iter().any(|gs| gs.count(Building::Den) > 0 && def.suit.serves(gs.suit)) {
                return Err(err("drill_suit", "the card must match a glade with a den"));
            }
            if g.supply(f) == 0 {
                return Err(err("no_warriors", "no warrior left to make a captain"));
            }
            g.discard_card(Zone::Hand(seat), card.card, card.face)?;
            if let Some(r) = g.alliance.as_mut() {
                r.warriors -= 1;
                r.captains += 1;
            }
            g.event(Event::Captain { seat });
            Ok(())
        }
        // R8.6.1.I.
        (Stage::Dusk { step: 0 }, Action::RaidMove { step }) => {
            spend_raid(g)?;
            move_warriors(g, seat, f, step)
        }
        // R8.6.1.II.
        (Stage::Dusk { step: 0 }, Action::Battle { glade, defender }) => {
            spend_raid(g)?;
            g.start_battle(seat, *glade, *defender)
        }
        // R8.6.1.III.
        (Stage::Dusk { step: 0 }, Action::RaidRecruit { glade }) => {
            let x = *glade;
            if g.glades.get(x as usize).is_none_or(|gs| gs.count(Building::Den) == 0)
                || !g.may_place(f, x)
            {
                return Err(err("raid_recruit", "recruit where you have a den"));
            }
            spend_raid(g)?;
            if g.place_warriors(f, x, 1) == 0 {
                return Err(err("no_warriors", "no warriors left"));
            }
            g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: 1 });
            Ok(())
        }
        // R8.6.1.IV.
        (Stage::Dusk { step: 0 }, Action::Organise { glade }) => {
            let x = *glade;
            if x as usize >= g.glades.len()
                || g.glades[x as usize].warriors_of(f) == 0
                || g.restless(x)
                || !g.may_place(f, x)
            {
                return Err(err("organise", "organise with a warrior in a calm glade"));
            }
            if g.alliance.as_ref().is_none_or(|r| r.unrest == 0) {
                return Err(err("stir_none", "no unrest left to place"));
            }
            spend_raid(g)?;
            g.remove(x, f, 1, &[], &[], None);
            g.place_unrest(seat, x);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// Outcry, den losses and the pile's limit: the reactions the Alliance brings.
pub(crate) fn prompt_act(
    g: &mut Briarwood,
    seat: Seat,
    p: &Prompt,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (p, a) {
        // R8.2.6: the card goes in face down on the offender's word (R12.1).
        (Prompt::Outcry { glade, .. }, Action::Outcry { card, face }) => {
            if !g.zones.contains(Zone::Hand(seat), *card) {
                return Err(err("not_in_hand", "that card isn't in your hand"));
            }
            let suit = g.glades[*glade as usize].suit;
            if g.face(*card).is_some_and(|c| !crate::battle::matches_glade(c, suit)) {
                return Err(err("outcry_suit", "give a card matching that glade"));
            }
            if let Some(face) = face {
                let def = g.check_played(seat, &Played { card: *card, face: *face }, faces)?;
                if !def.suit.serves(suit) {
                    return Err(err("outcry_suit", "give a card matching that glade"));
                }
            }
            g.prompts.remove(0);
            let kept = !g.supporters_full();
            g.enlist(Zone::Hand(seat), *card, *face)?;
            if kept {
                g.claim(Claim::matches(seat, *card, suit));
                let alliance = g.seat_of(Faction::Alliance).ok_or_else(wrong)?;
                ctx.reveal_to(alliance, vec![*card]);
                g.pending = Some(Pending::Dealt);
            }
            Ok(())
        }
        (Prompt::Outcry { glade, .. }, Action::NoMatch) => {
            let glade = *glade;
            g.prompts.remove(0);
            g.no_match(seat, glade, ctx);
            Ok(())
        }
        // R8.2.4: every supporter matching the lost den goes; the rest are said not to.
        (Prompt::Purge { glade, .. }, Action::Purge { cards: list }) => {
            let suit = g.glades[*glade as usize].suit;
            g.check_supporters(list, suit, faces)?;
            g.spend_supporters(list)?;
            if !list.is_empty() {
                g.event(Event::Discarded { seat, faces: list.iter().map(|p| p.face).collect() });
            }
            let rest = g.supporters().to_vec();
            if !rest.is_empty() {
                g.claim(Claim::none(seat, rest, suit));
            }
            g.prompts.remove(0);
            if g.over_cap() && !g.prompts.iter().any(|p| matches!(p, Prompt::Trim { .. })) {
                g.prompts.insert(0, Prompt::Trim { seat });
            }
            Ok(())
        }
        (Prompt::Trim { .. }, Action::Trim { cards: list }) => {
            if g.supporters().len().saturating_sub(list.len()) != SUPPORTERS
                || !agora_core::distinct(&list.iter().map(|p| p.card.0).collect::<Vec<_>>())
            {
                return Err(err("trim", format!("discard down to {SUPPORTERS} supporters")));
            }
            for p in list {
                g.check_card(Zone::Supporters, p, faces)?;
            }
            g.spend_supporters(list)?;
            g.event(Event::Discarded { seat, faces: list.iter().map(|p| p.face).collect() });
            g.prompts.remove(0);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// A resolved spill (R8.2.3.I): the drawn card that didn't fit, now face up.
pub fn spilled(g: &mut Briarwood, card: CardRef, face: Option<u16>) -> RuleResult<()> {
    let face = face.ok_or_else(|| err("resolve", "the spilled card wasn't shown"))?;
    g.learn(card, face);
    // RV0.5: with the Cult in play it stays in the Lost Souls, as every card does.
    if g.cult.is_none()
        && cards::card(agora_core::CardId(face)).is_some_and(|d| d.kind == cards::Kind::Dominance)
    {
        g.zones.move_card(card, Zone::Discard, Zone::Available)?;
    }
    let seat = g.seat_of(Faction::Alliance).unwrap_or(0);
    g.event(Event::Discarded { seat, faces: vec![face] });
    Ok(())
}
