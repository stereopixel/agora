//! Battle (R4.3): ambush and foil, the roll, after-roll effects, counting and dealing hits.

use crate::cards::{self, Effect, Kind};
use crate::woods::Token;
use crate::{Briarwood, Building, Event, Faces, Faction, Lord, Pending, Played, Prompt, Zone, err};
use agora_core::{CardId, CardRef, Ctx, RuleResult, Seat};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BattleStage {
    /// Waiting on the defender's ambush (R4.3.1); first, perhaps, on the Vagabond's allies.
    Ambush,
    /// Waiting on the attacker's foil (R4.3.1.I).
    Foil,
    /// The ambush's hits are being taken; then check anyone is left (R4.3.1.II).
    Ambushed,
    Roll,
    /// After-roll effects (R4.3.4).
    Effects,
    /// Hits counted; waiting on loss choices (R4.3.6).
    Losses,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Battle {
    pub glade: u8,
    pub attacker: Seat,
    pub defender: Seat,
    pub stage: BattleStage,
    /// The defender's ambush card, while it waits on a foil.
    pub ambush: Option<CardRef>,
    pub dice: Option<[u8; 2]>,
    /// Rolled hits each side will deal, capped (R4.3.3.I).
    pub rolled: [u8; 2],
    /// Extra hits each side will deal (R4.3.5.I).
    pub extra: [u8; 2],
    /// Each side ignores the rolled hits it takes (Bark Armour).
    pub armour: [bool; 2],
    /// Hits each side deals, once counted.
    pub hits: [u8; 2],
    /// Chosen buildings and tokens each side loses, once chosen.
    pub losses: [Option<(Vec<Building>, Vec<Token>)>; 2],
    /// R9.2.9.II.c: the faction fighting as the attacking Vagabond's own.
    pub allies: Option<Faction>,
    /// The items the Vagabond's side damages and the allies it loses, once chosen.
    pub wounds: [Option<(Vec<u8>, u8)>; 2],
    /// Over the whole battle: allies lost and items damaged (R9.2.9.II.d).
    pub tally: [u8; 2],
    /// Hired Riverfolk warriors each side loses with its hits (RV11.2.7.III).
    pub merc: [u8; 2],
    /// V.5.2: the Arbiter the defender enlisted.
    pub protector: Option<Faction>,
    /// V.4.2: the Vagrant who forced this battle.
    pub instigator: Option<Seat>,
}

const ATK: usize = 0;
const DEF: usize = 1;

impl Briarwood {
    /// R4.3: start a battle. The caller has checked whose turn and what allowed it.
    pub(crate) fn start_battle(
        &mut self,
        attacker: Seat,
        glade: u8,
        defender: Seat,
    ) -> RuleResult<()> {
        let af = self.faction_of(attacker).ok_or_else(|| err("no_faction", "no faction"))?;
        let df = self.faction_of(defender).ok_or_else(|| err("no_faction", "no faction"))?;
        if attacker == defender || !self.enemies(attacker).any(|s| s == defender) {
            return Err(err("not_enemy", "you can only battle an enemy"));
        }
        let gs = self.glades.get(glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
        let hired = self.hired_in(attacker, defender, glade);
        let there = if af.is_vagabond() {
            self.pawn_of(af) == Some(glade)
        } else {
            gs.warriors_of(af) > 0 || hired > 0
        };
        if !there {
            return Err(err("no_warriors", "you have no warriors there"));
        }
        if !self.has_pieces(glade, df) {
            return Err(err("no_defender", "they have nothing there"));
        }
        self.event(Event::Battle { glade, attacker, defender });
        let mut b = Battle {
            glade,
            attacker,
            defender,
            stage: BattleStage::Roll,
            ambush: None,
            dice: None,
            rolled: [0; 2],
            extra: [0; 2],
            armour: [false; 2],
            hits: [0; 2],
            losses: [None, None],
            allies: None,
            wounds: [None, None],
            tally: [0; 2],
            merc: [0; 2],
            protector: None,
            instigator: None,
        };
        // Pathfinders: the attacker isn't affected by ambushes; an empty hand has none.
        // MM Hates Surprises: no ambush against the automaton.
        if self.has_effect(attacker, Effect::Pathfinders).is_none()
            && !self.is_mech(attacker)
            && !self.hand(defender).is_empty()
        {
            b.stage = BattleStage::Ambush;
            self.prompts.push(Prompt::Ambush { seat: defender });
        }
        self.battle = Some(b);
        if self.arbiter_for(attacker, defender, glade).is_some() {
            self.prompts.insert(0, Prompt::Protector { seat: defender });
        }
        if af.is_vagabond() && !self.allies_here(glade, defender).is_empty() {
            self.prompts.insert(0, Prompt::Allies { seat: attacker });
        }
        Ok(())
    }

    /// V.5.2: an Arbiter with swords in `glade` who is neither side of the battle.
    pub fn arbiter_for(&self, attacker: Seat, defender: Seat, glade: u8) -> Option<Faction> {
        [Faction::Vagabond, Faction::Vagabond2].into_iter().find(|&f| {
            self.seat_of(f).is_some_and(|s| s != attacker && s != defender)
                && self.pawn_of(f) == Some(glade)
                && self.vag(f).is_some_and(|w| {
                    w.character == Some(crate::Character::Arbiter) && w.swords() > 0
                })
        })
    }

    /// V.5.2: the swords the enlisted Arbiter adds to `side`'s hits (the defender's).
    pub fn protection(&self, side: usize) -> u8 {
        let Some(b) = self.battle.as_ref() else { return 0 };
        match b.protector {
            Some(f) if side == DEF => self.vag(f).map_or(0, |w| w.swords()),
            _ => 0,
        }
    }

    pub(crate) fn choose_protector(&mut self, enlist: bool) -> RuleResult<()> {
        let b = self.battle.clone().ok_or_else(crate::RuleError::wrong_phase)?;
        self.prompts.remove(0);
        if enlist && let Some(a) = self.arbiter_for(b.attacker, b.defender, b.glade) {
            if let Some(bm) = self.battle.as_mut() {
                bm.protector = Some(a);
            }
            if let Some(seat) = self.seat_of(a) {
                self.score(seat, 1);
                self.event(Event::Enlisted { seat });
            }
        }
        Ok(())
    }

    /// R9.2.9.II.c: the allied factions the Vagabond could fight beside against `defender`.
    pub fn allies_here(&self, glade: u8, defender: Seat) -> Vec<Faction> {
        let theirs = self.faction_of(defender);
        [Faction::Marquise, Faction::Eyrie, Faction::Alliance]
            .into_iter()
            .filter(|&f| {
                Some(f) != theirs
                    && self.standing(f) == Some(crate::Standing::Allied)
                    && self.glades[glade as usize].warriors_of(f) > 0
            })
            .collect()
    }

    pub(crate) fn choose_allies(&mut self, faction: Option<Faction>) -> RuleResult<()> {
        let b = self.battle.clone().ok_or_else(crate::RuleError::wrong_phase)?;
        if let Some(f) = faction
            && !self.allies_here(b.glade, b.defender).contains(&f)
        {
            return Err(err("allies", "they aren't your allies here"));
        }
        self.prompts.remove(0);
        if let Some(bm) = self.battle.as_mut() {
            bm.allies = faction;
        }
        Ok(())
    }

    /// Allied warriors fighting for `side` of the battle in progress.
    pub fn allied_warriors(&self, side: usize) -> u8 {
        let Some(b) = self.battle.as_ref() else { return 0 };
        match b.allies {
            Some(f) if side == ATK => self.glades[b.glade as usize].warriors_of(f),
            _ => 0,
        }
    }

    /// R4.3.3.I, R9.2.6: the most rolled hits `side`, of faction `f`, can deal.
    fn hit_cap(&self, f: Faction, side: usize) -> u8 {
        let Some(b) = self.battle.as_ref() else { return 0 };
        if f.is_vagabond() {
            let swords = self.vag(f).map_or(0, |w| w.swords());
            // V.5.2: the Arbiter's undamaged swords join the defender's hits.
            swords + self.allied_warriors(side) + self.protection(side)
        } else {
            self.glades[b.glade as usize].warriors_of(f)
                + self.hired_in(b.attacker, b.defender, b.glade).min(
                    if self.hirer_side(b.attacker, b.defender) == Some(side) { 255 } else { 0 },
                )
        }
    }

    /// RV11.2.7.III: Riverfolk warriors that fight for the hirer in a battle between these seats
    /// (none when the Riverfolk themselves are in it, or when the hirer is the Vagabond).
    pub(crate) fn hired_in(&self, attacker: Seat, defender: Seat, glade: u8) -> u8 {
        let Some(h) = self.hirer() else { return 0 };
        let fa = self.faction_of(attacker);
        let fd = self.faction_of(defender);
        if fa == Some(Faction::Company) || fd == Some(Faction::Company) || h.is_vagabond() {
            return 0;
        }
        if fa != Some(h) && fd != Some(h) {
            return 0;
        }
        self.glades[glade as usize].warriors_of(Faction::Company)
    }

    /// Which side (0 attacker, 1 defender) the hirer fights on.
    fn hirer_side(&self, attacker: Seat, defender: Seat) -> Option<usize> {
        let h = self.hirer()?;
        if self.faction_of(attacker) == Some(h) {
            Some(ATK)
        } else if self.faction_of(defender) == Some(h) {
            Some(DEF)
        } else {
            None
        }
    }

    fn battle_side(&self, seat: Seat) -> Option<usize> {
        let b = self.battle.as_ref()?;
        if seat == b.attacker {
            Some(ATK)
        } else if seat == b.defender {
            Some(DEF)
        } else {
            None
        }
    }

    /// R4.3.1: an ambush card, played by the defender or (to foil) by the attacker.
    pub(crate) fn play_ambush(&mut self, seat: Seat, p: &Played, faces: Faces) -> RuleResult<()> {
        let def = self.check_played(seat, p, faces)?;
        let b = self.battle.clone().ok_or_else(crate::RuleError::wrong_phase)?;
        if def.kind != Kind::Ambush {
            return Err(err("not_ambush", "that isn't an ambush card"));
        }
        let suit = self.glades[b.glade as usize].suit;
        if !def.suit.serves(suit) {
            return Err(err("ambush_suit", "that ambush doesn't match this glade"));
        }
        match (self.prompts.first(), b.stage) {
            (Some(Prompt::Ambush { .. }), BattleStage::Ambush) => {
                self.prompts.remove(0);
                self.learn(p.card, p.face);
                // Shown, waiting beside the battle until it hits or is foiled.
                self.zones.move_card(p.card, Zone::Hand(seat), self.pile())?;
                let attacker = b.attacker;
                let b = self.battle.as_mut().ok_or_else(crate::RuleError::wrong_phase)?;
                b.ambush = Some(p.card);
                if self.hand(attacker).is_empty() {
                    self.ambush_hits();
                } else {
                    if let Some(b) = self.battle.as_mut() {
                        b.stage = BattleStage::Foil;
                    }
                    self.prompts.insert(0, Prompt::Foil { seat: attacker });
                }
            }
            (Some(Prompt::Foil { .. }), BattleStage::Foil) => {
                self.prompts.remove(0);
                self.discard_card(Zone::Hand(seat), p.card, p.face)?;
                let defender = b.defender;
                self.event(Event::Ambushed { seat: defender, foiled: true });
                if let Some(b) = self.battle.as_mut() {
                    b.ambush = None;
                    b.stage = BattleStage::Roll;
                }
            }
            _ => return Err(crate::RuleError::wrong_phase()),
        }
        Ok(())
    }

    /// A pass on the ambush or foil prompt.
    pub(crate) fn decline_ambush(&mut self) -> RuleResult<()> {
        match self.prompts.first() {
            Some(Prompt::Ambush { .. }) => {
                self.prompts.remove(0);
                if let Some(b) = self.battle.as_mut() {
                    b.stage = BattleStage::Roll;
                }
            }
            Some(Prompt::Foil { .. }) => {
                self.prompts.remove(0);
                self.ambush_hits();
            }
            _ => return Err(crate::RuleError::wrong_phase()),
        }
        Ok(())
    }

    /// R4.3.1.II: the defender deals two hits at once.
    fn ambush_hits(&mut self) {
        let Some(b) = self.battle.as_mut() else { return };
        b.stage = BattleStage::Ambushed;
        b.hits = [0, 2];
        let defender = b.defender;
        self.event(Event::Ambushed { seat: defender, foiled: false });
        self.take_hits(&[ATK]);
    }

    /// Decides each listed side's losses where there is no choice, prompts where there is.
    fn take_hits(&mut self, sides: &[usize]) {
        let Some(b) = self.battle.clone() else { return };
        for &side in sides {
            let (taker, hits) =
                if side == ATK { (b.attacker, b.hits[DEF]) } else { (b.defender, b.hits[ATK]) };
            let Some(f) = self.faction_of(taker) else { continue };
            if f.is_vagabond() {
                self.vcx = f;
                // R9.2.7: items, or beside allies, their warriors.
                let forced = (self.allied_warriors(side) == 0 || hits == 0)
                    .then(|| self.forced_damage(hits))
                    .flatten();
                match forced {
                    Some(items) => {
                        if let Some(bm) = self.battle.as_mut() {
                            bm.losses[side] = Some((vec![], vec![]));
                            bm.wounds[side] = Some((items, 0));
                        }
                    }
                    None => self.prompts.push(Prompt::Damage { seat: taker, count: hits }),
                }
                continue;
            }
            let w = self.glades[b.glade as usize].warriors_of(f);
            // RV11.2.7.III.a: the hirer splits hits with the Riverfolk, own warriors taking the
            // odd ones; what one side can't absorb falls to the other.
            let hired = self.hired_in(b.attacker, b.defender, b.glade);
            let (hits, merc) = if hired > 0 && self.hirer_side(b.attacker, b.defender) == Some(side)
            {
                let own_share = hits.div_ceil(2);
                let merc_share = hits / 2;
                let over = own_share.saturating_sub(w);
                let m = hired.min(merc_share + over);
                (hits - m, m)
            } else {
                (hits, 0)
            };
            if let Some(bm) = self.battle.as_mut() {
                bm.merc[side] = merc;
            }
            // Own buildings and tokens are safe while any Riverfolk warrior is left beside them.
            let hits = if hired > merc { hits.min(w) } else { hits };
            let rest = hits.saturating_sub(w);
            let (bs, ts) = self.non_warriors(b.glade, f);
            let total = (bs.len() + ts.len()) as u8;
            let same = bs.iter().all(|&x| Some(&x) == bs.first())
                && ts.iter().all(|&x| Some(&x) == ts.first())
                && (bs.is_empty() || ts.is_empty());
            let chosen = if rest == 0 {
                Some((vec![], vec![]))
            } else if rest >= total {
                Some((bs, ts))
            } else if same {
                Some((
                    bs.into_iter().take(rest as usize).collect(),
                    ts.into_iter().take(rest as usize).collect(),
                ))
            } else {
                None
            };
            match chosen {
                Some(c) => {
                    if let Some(bm) = self.battle.as_mut() {
                        bm.losses[side] = Some(c);
                    }
                }
                None => {
                    self.prompts.push(Prompt::Losses { seat: taker, glade: b.glade, count: rest })
                }
            }
        }
        self.deal_if_chosen(sides);
    }

    /// R4.3.6: a side's choice of buildings and tokens to lose.
    pub(crate) fn choose_losses(
        &mut self,
        seat: Seat,
        bs: &[Building],
        ts: &[Token],
    ) -> RuleResult<()> {
        let Some(Prompt::Losses { seat: s, glade, count }) = self.prompts.first().cloned() else {
            return Err(crate::RuleError::wrong_phase());
        };
        if s != seat {
            return Err(crate::RuleError::wrong_phase());
        }
        let f = self.faction_of(seat).ok_or_else(|| err("no_faction", "no faction"))?;
        if bs.len() + ts.len() != count as usize {
            return Err(err("losses_count", format!("choose {count} pieces to lose")));
        }
        let (have_b, have_t) = self.non_warriors(glade, f);
        fn fits<T: PartialEq + Copy>(want: &[T], have: &[T]) -> bool {
            let mut h = have.to_vec();
            want.iter().all(|w| h.iter().position(|x| x == w).map(|i| h.remove(i)).is_some())
        }
        if !fits(bs, &have_b) || !fits(ts, &have_t) {
            return Err(err("losses_pieces", "you don't have those pieces there"));
        }
        self.prompts.remove(0);
        let side = self.battle_side(seat).ok_or_else(crate::RuleError::wrong_phase)?;
        if let Some(b) = self.battle.as_mut() {
            b.losses[side] = Some((bs.to_vec(), ts.to_vec()));
        }
        self.deal_if_chosen(&self.sides_hit());
        Ok(())
    }

    fn sides_hit(&self) -> Vec<usize> {
        match self.battle.as_ref().map(|b| b.stage) {
            Some(BattleStage::Ambushed) => vec![ATK],
            _ => vec![ATK, DEF],
        }
    }

    /// R9.2.7, R9.2.9.II.d: the Vagabond's choice of what its hits fall on.
    pub(crate) fn choose_damage(&mut self, items: &[u8], allies: u8) -> RuleResult<()> {
        let Some(Prompt::Damage { seat, count }) = self.prompts.first().cloned() else {
            return Err(crate::RuleError::wrong_phase());
        };
        let side = self.battle_side(seat).ok_or_else(crate::RuleError::wrong_phase)?;
        self.act_for(seat);
        let w = self.wv().ok_or_else(crate::RuleError::wrong_phase)?;
        if allies > self.allied_warriors(side).min(count) {
            return Err(err("allies", "not that many allies to take hits"));
        }
        // Every hit the allies don't take damages an item, while there are any.
        if items.len() != usize::from(count - allies).min(w.undamaged())
            || !agora_core::distinct(items)
            || items.iter().any(|&i| w.items.get(i as usize).is_none_or(|x| x.damaged))
        {
            return Err(err("damage", format!("take {count} hits")));
        }
        self.prompts.remove(0);
        if let Some(b) = self.battle.as_mut() {
            b.losses[side] = Some((vec![], vec![]));
            b.wounds[side] = Some((items.to_vec(), allies));
        }
        self.deal_if_chosen(&self.sides_hit());
        Ok(())
    }

    /// Once every listed side has chosen, removes all their pieces together (R1.5), scoring and
    /// queueing what that triggers.
    fn deal_if_chosen(&mut self, sides: &[usize]) {
        let Some(b) = self.battle.clone() else { return };
        if sides.iter().any(|&s| b.losses[s].is_none()) {
            return;
        }
        let mut removed_by = [0u8; 2];
        for &side in sides {
            let (taker, dealer, hits) = if side == ATK {
                (b.attacker, b.defender, b.hits[DEF])
            } else {
                (b.defender, b.attacker, b.hits[ATK])
            };
            let Some(f) = self.faction_of(taker) else { continue };
            if f.is_vagabond() {
                self.vcx = f;
                let (items, lost) = b.wounds[side].clone().unwrap_or_default();
                self.apply_damage(&items);
                if let Some(bm) = self.battle.as_mut() {
                    bm.tally[0] += lost;
                    bm.tally[1] += items.len() as u8;
                }
                if lost > 0
                    && let Some(a) = b.allies
                {
                    self.remove(b.glade, a, lost, &[], &[], Some(dealer));
                }
                continue;
            }
            let (bs, ts) = b.losses[side].clone().unwrap_or_default();
            if b.merc[side] > 0 {
                self.remove(b.glade, Faction::Company, b.merc[side], &[], &[], Some(dealer));
            }
            let hits = hits.saturating_sub(b.merc[side]);
            let r = self.remove(b.glade, f, hits, &bs, &ts, Some(dealer));
            removed_by[1 - side] += r.buildings_or_tokens;
        }
        // R7.8.4: the Tyrant scores one more for removing any building or token in a battle.
        for (side, seat) in [(ATK, b.attacker), (DEF, b.defender)] {
            if removed_by[side] > 0
                && self.faction_of(seat) == Some(Faction::Eyrie)
                && self.eyrie.as_ref().and_then(|c| c.lord) == Some(Lord::Tyrant)
            {
                self.score(seat, 1);
            }
        }
        if let Some(bm) = self.battle.as_mut() {
            bm.losses = [None, None];
            bm.wounds = [None, None];
            bm.merc = [0; 2];
            if bm.stage == BattleStage::Losses {
                // Done once the triggered prompts are answered.
                bm.hits = [0, 0];
            }
        }
    }

    /// R4.3.3: the roll, once resolved.
    pub(crate) fn rolled(&mut self, values: &[u32]) -> RuleResult<()> {
        let [a, d] =
            [values.first().copied().unwrap_or(0) as u8, values.get(1).copied().unwrap_or(0) as u8];
        let b = self.battle.clone().ok_or_else(crate::RuleError::wrong_phase)?;
        let (hi, lo) = (a.max(d), a.min(d));
        let af = self.faction_of(b.attacker).unwrap_or(Faction::Marquise);
        let df = self.faction_of(b.defender).unwrap_or(Faction::Marquise);
        // R8.2.2: the Alliance defending takes the higher roll.
        let (ar, dr) = if df == Faction::Alliance { (lo, hi) } else { (hi, lo) };
        let rolled = [ar.min(self.hit_cap(af, ATK)), dr.min(self.hit_cap(df, DEF))];
        self.event(Event::Rolled { dice: [a, d], attacker: rolled[ATK], defender: rolled[DEF] });
        let mut extra = [0u8; 2];
        if af == Faction::Eyrie && self.eyrie.as_ref().and_then(|c| c.lord) == Some(Lord::Marshal) {
            extra[ATK] += 1; // R7.8.3
        }
        // UW11.2.5: Embedded Agents.
        if df == Faction::Corvid && self.plot_at(b.glade).is_some_and(|(_, up)| !up) {
            extra[DEF] += 1;
        }
        let attacker_has = self.after_roll_effects(b.attacker, ATK);
        let bm = self.battle.as_mut().ok_or_else(crate::RuleError::wrong_phase)?;
        bm.dice = Some([a, d]);
        bm.rolled = rolled;
        bm.extra = extra;
        bm.stage = BattleStage::Effects;
        if attacker_has {
            self.prompts.push(Prompt::Effects { seat: b.attacker });
        } else if self.after_roll_effects(b.defender, DEF) {
            self.prompts.push(Prompt::Effects { seat: b.defender });
        }
        Ok(())
    }

    /// Persistent cards a side could use after the roll.
    fn after_roll_effects(&self, seat: Seat, side: usize) -> bool {
        let mut list = vec![Effect::BarkArmour];
        list.push(if side == ATK { Effect::NoQuarter } else { Effect::Tunnellers });
        list.iter().any(|&e| self.has_effect(seat, e).is_some())
    }

    /// R4.3.4: the side's after-roll effects (possibly none).
    pub(crate) fn use_effects(&mut self, seat: Seat, list: &[CardRef]) -> RuleResult<()> {
        let Some(Prompt::Effects { seat: s }) = self.prompts.first().cloned() else {
            return Err(crate::RuleError::wrong_phase());
        };
        if s != seat || !agora_core::distinct(&list.iter().map(|c| c.0).collect::<Vec<_>>()) {
            return Err(crate::RuleError::wrong_phase());
        }
        let side = self.battle_side(seat).ok_or_else(crate::RuleError::wrong_phase)?;
        let b = self.battle.clone().ok_or_else(crate::RuleError::wrong_phase)?;
        for &c in list {
            if !self.zones.contains(Zone::Area(seat), c) {
                return Err(err("not_in_play", "that card isn't in your play area"));
            }
            let face = self.face(c).ok_or_else(|| err("hidden_card", "unknown card"))?;
            let Some(Kind::Persistent { effect }) = cards::card(face).map(|d| d.kind) else {
                return Err(err("not_effect", "that card has no battle effect"));
            };
            match (effect, side) {
                (Effect::BarkArmour, _) => {
                    if let Some(bm) = self.battle.as_mut() {
                        bm.armour[side] = true;
                    }
                    self.discard_card(Zone::Area(seat), c, face.0)?;
                }
                (Effect::NoQuarter, ATK) => {
                    if let Some(bm) = self.battle.as_mut() {
                        bm.extra[ATK] += 1;
                    }
                    self.score(b.defender, 1);
                }
                (Effect::Tunnellers, DEF) => {
                    if let Some(bm) = self.battle.as_mut() {
                        bm.extra[DEF] += 1;
                    }
                    self.discard_card(Zone::Area(seat), c, face.0)?;
                }
                _ => return Err(err("not_effect", "that effect isn't for this side")),
            }
        }
        self.prompts.remove(0);
        if side == ATK && self.after_roll_effects(b.defender, DEF) {
            self.prompts.insert(0, Prompt::Effects { seat: b.defender });
        }
        Ok(())
    }

    /// Moves the battle on when nobody is being asked anything.
    pub(crate) fn advance_battle(&mut self, ctx: &mut Ctx) {
        let Some(b) = self.battle.clone() else { return };
        match b.stage {
            BattleStage::Ambush | BattleStage::Foil => {}
            BattleStage::Ambushed => {
                if let Some(card) = b.ambush {
                    // The hits are dealt; the ambush is already in the discard pile.
                    let _ = card;
                    if let Some(bm) = self.battle.as_mut() {
                        bm.ambush = None;
                    }
                }
                let af = self.faction_of(b.attacker);
                // R4.3.1.II: the pawn is never removed.
                let left = af.map_or(0, |f| match f {
                    f if f.is_vagabond() => 1,
                    _ => self.glades[b.glade as usize].warriors_of(f),
                });
                if left == 0 {
                    self.end_battle();
                } else {
                    if let Some(bm) = self.battle.as_mut() {
                        bm.stage = BattleStage::Roll;
                        bm.hits = [0, 0];
                    }
                }
            }
            BattleStage::Roll => {
                self.pending = Some(Pending::Dice);
                ctx.random(4, 2);
            }
            BattleStage::Effects => {
                // R4.3.5: count.
                let af = self.faction_of(b.attacker);
                let df = self.faction_of(b.defender);
                let gs = &self.glades[b.glade as usize];
                let defenceless = df.is_none_or(|f| match f {
                    // R9.2.4.
                    f if f.is_vagabond() => self.vag(f).is_none_or(|w| w.swords() == 0),
                    _ => gs.warriors_of(f) == 0,
                });
                let atk = if b.armour[DEF] { 0 } else { b.rolled[ATK] }
                    + b.extra[ATK]
                    + u8::from(defenceless);
                let def = if b.armour[ATK] { 0 } else { b.rolled[DEF] } + b.extra[DEF];
                let _ = af;
                if let Some(bm) = self.battle.as_mut() {
                    bm.hits = [atk, def];
                    bm.stage = BattleStage::Losses;
                }
                self.take_hits(&[ATK, DEF]);
            }
            BattleStage::Losses => {
                if b.losses.iter().all(Option::is_none) {
                    self.end_battle();
                }
            }
        }
    }

    fn end_battle(&mut self) {
        let Some(b) = self.battle.take() else { return };
        // R9.2.9.II.d: allies that bore the brunt turn on him.
        if let Some(f) = b.allies
            && b.tally[0] > b.tally[1]
        {
            self.betray(f);
        }
    }
}

/// Glade suit check for an ambush or a card of a suit: Bird serves any glade.
pub fn matches_glade(face: CardId, glade_suit: crate::cards::Suit) -> bool {
    cards::card(face).is_some_and(|d| d.suit.serves(glade_suit))
}
