//! The Vagabond (R9): a lone pawn that acts by exhausting items, explores the ruins, completes
//! quests, aids and betrays the other factions, and may join one in a coalition.

use crate::cards::{self, Cost, Item, Kind};
use crate::claims::Claim;
use crate::flow;
use crate::rules::*;
use crate::woods::Token;
use crate::{
    Action, Briarwood, Building, Event, Faces, Faction, Pending, Played, Prompt, Stage, Zone, err,
};
use agora_core::{CardId, CardRef, Ctx, RuleError, RuleResult, Seat};
use serde::{Deserialize, Serialize};

/// R9.8: the three character cards.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Character {
    Pickpocket,
    Mender,
    Warden,
    /// V.4 (Riverfolk): Instigate.
    Vagrant,
    /// V.5 (Riverfolk): Protector.
    Arbiter,
    /// V.6 (Riverfolk): Scorched Earth.
    Scoundrel,
}

/// R9.8, then the Riverfolk's three (V.4–V.6).
pub const CHARACTERS: [Character; 6] = [
    Character::Pickpocket,
    Character::Mender,
    Character::Warden,
    Character::Vagrant,
    Character::Arbiter,
    Character::Scoundrel,
];

impl Character {
    /// R9.8: the items it starts with.
    pub fn items(self) -> &'static [Item] {
        use Item::{Bag, Boots, Coins, Crossbow, Hammer, Kettle, Sword, Torch};
        match self {
            Character::Pickpocket => &[Boots, Torch, Kettle, Sword],
            Character::Mender => &[Boots, Torch, Bag, Hammer],
            Character::Warden => &[Boots, Torch, Crossbow, Sword],
            Character::Vagrant => &[Coins, Torch, Boots],
            Character::Arbiter => &[Boots, Torch, Sword, Sword],
            Character::Scoundrel => &[Boots, Boots, Torch, Crossbow],
        }
    }

    /// Whether it needs the Riverfolk Expansion.
    pub fn riverfolk(self) -> bool {
        matches!(self, Character::Vagrant | Character::Arbiter | Character::Scoundrel)
    }
}

/// Where the pawn stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Place {
    Glade(u8),
    Forest(u8),
}

/// R9.2.9: how a faction regards the Vagabond.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Standing {
    Wary,
    FriendlyOne,
    FriendlyTwo,
    Allied,
    Hostile,
}

impl Standing {
    /// Steps up the track, while it is on it.
    fn step(self) -> Option<(usize, Standing)> {
        match self {
            Standing::Wary => Some((0, Standing::FriendlyOne)),
            Standing::FriendlyOne => Some((1, Standing::FriendlyTwo)),
            Standing::FriendlyTwo => Some((2, Standing::Allied)),
            Standing::Allied | Standing::Hostile => None,
        }
    }
}

/// One item the Vagabond owns (R9.2.5). A ready, undamaged kettle, coins or bag sits on its
/// track while there is room (three); everything else is in the pack or the damaged box.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WItem {
    pub item: Item,
    /// Face up (not exhausted).
    pub up: bool,
    pub damaged: bool,
    /// Taken from a ruin ("R" item, RV9.7.3).
    pub ruin: bool,
}

impl WItem {
    pub fn new(item: Item) -> Self {
        WItem { item, up: true, damaged: false, ruin: false }
    }
    pub fn ready(self) -> bool {
        self.up && !self.damaged
    }
}

/// R9.2.5.I.
pub const TRACK: usize = 3;
/// R9.6.4.
pub const ITEM_LIMIT: usize = 6;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Vagabond {
    pub character: Option<Character>,
    pub place: Option<Place>,
    pub items: Vec<WItem>,
    /// Toward the Marquise, the Eyrie and the Alliance.
    pub standing: [Standing; 3],
    /// Aids to each faction this turn that haven't yet moved its marker (R9.2.9.I).
    pub aided: [u8; 3],
    /// The player joined in a coalition (R9.2.8).
    pub coalition: Option<Seat>,
    /// Glades the Scoundrel burned (V.6.2); nobody places or moves a piece into them.
    pub scorched: Vec<u8>,
    /// Glades the Scoundrel has left after burning; he can't return.
    pub shunned: Vec<u8>,
}

impl Default for Vagabond {
    fn default() -> Self {
        Vagabond {
            character: None,
            place: None,
            items: vec![],
            standing: [Standing::Wary; 3],
            aided: [0; 3],
            coalition: None,
            scorched: vec![],
            shunned: vec![],
        }
    }
}

impl Vagabond {
    /// Ready, undamaged items of a kind.
    pub fn ready(&self, item: Item) -> usize {
        self.items.iter().filter(|i| i.item == item && i.ready()).count()
    }

    /// Items of a tracked kind on their track.
    pub fn track(&self, item: Item) -> usize {
        if item.tracked() { self.ready(item).min(TRACK) } else { 0 }
    }

    /// Items in the pack and the damaged box (R9.6.4).
    pub fn packed(&self) -> usize {
        self.items.len()
            - self.track(Item::Kettle)
            - self.track(Item::Coins)
            - self.track(Item::Bag)
    }

    pub fn limit(&self) -> usize {
        ITEM_LIMIT + 2 * self.track(Item::Bag)
    }

    /// R9.4.1: how many exhausted items the Refresh turns up.
    pub fn refresh(&self) -> usize {
        2 * self.track(Item::Kettle) + 3
    }

    pub fn exhausted(&self) -> usize {
        self.items.iter().filter(|i| !i.up).count()
    }

    pub fn undamaged(&self) -> usize {
        self.items.iter().filter(|i| !i.damaged).count()
    }

    /// R9.2.6: undamaged swords, face up or down.
    pub fn swords(&self) -> u8 {
        self.items.iter().filter(|i| i.item == Item::Sword && !i.damaged).count() as u8
    }

    /// Turns a ready item of a kind face down.
    pub fn exhaust(&mut self, item: Item) -> RuleResult<()> {
        let i = self
            .items
            .iter()
            .position(|i| i.item == item && i.ready())
            .ok_or_else(|| err("no_item", format!("you need a ready {}", item_name(item))))?;
        self.items[i].up = false;
        Ok(())
    }
}

pub fn item_name(item: Item) -> &'static str {
    match item {
        Item::Boots => "boots",
        Item::Sword => "sword",
        Item::Crossbow => "crossbow",
        Item::Hammer => "hammer",
        Item::Kettle => "kettle",
        Item::Coins => "coins",
        Item::Bag => "bag",
        Item::Torch => "torch",
    }
}

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// `list` names distinct items that all satisfy `ok`.
fn picked(w: &Vagabond, list: &[u8], ok: impl Fn(WItem) -> bool) -> bool {
    agora_core::distinct(list)
        && list.iter().all(|&i| w.items.get(i as usize).is_some_and(|&x| ok(x)))
}

/// R5.1.7: its supplies appear as its setup begins.
pub(crate) fn enter(g: &mut Briarwood, f: Faction) {
    *g.vag_slot(f) = Some(Vagabond::default());
}

/// R9.3.
pub(crate) fn setup_act(g: &mut Briarwood, a: &Action, ctx: &mut Ctx) -> RuleResult<()> {
    let forests = g.board().forests.len() as u8;
    let w = g.wv_mut().ok_or_else(wrong)?;
    match a {
        Action::Character { character } if w.character.is_none() => {
            if character.riverfolk() && !g.cfg.riverfolk {
                return Err(err("not_in_game", "that character needs the Riverfolk Expansion"));
            }
            let other = if g.vcx == Faction::Vagabond2 { &g.vagabond } else { &g.vagabond2 };
            if other.as_ref().is_some_and(|o| o.character == Some(*character)) {
                return Err(err("character", "the other Vagabond has that character"));
            }
            let w = g.wv_mut().ok_or_else(wrong)?;
            w.character = Some(*character);
            w.items = character.items().iter().map(|&i| WItem::new(i)).collect();
            Ok(())
        }
        Action::PlaceVagabond { forest } if w.character.is_some() && w.place.is_none() => {
            if *forest >= forests {
                return Err(err("no_forest", "no such forest"));
            }
            w.place = Some(Place::Forest(*forest));
            let first =
                g.vcx == Faction::Vagabond || g.vagabond.as_ref().is_none_or(|v| v.place.is_none());
            // R9.3.4: an item under each ruin, unseen; two each with both Vagabonds (RV9.7.1).
            if first {
                let per = if g.seat_of(Faction::Vagabond2).is_some()
                    && g.seat_of(Faction::Vagabond).is_some()
                {
                    2
                } else {
                    1
                };
                let ruins: Vec<u8> =
                    g.board().glades.iter().filter(|x| x.ruin).map(|x| x.index).collect();
                for x in ruins {
                    for _ in 0..per {
                        let Some(&c) = g.zones.cards(Zone::RuinItems).first() else { break };
                        g.zones.move_card(c, Zone::RuinItems, Zone::Ruin(x))?;
                    }
                }
                deal_quests(g, 3, ctx); // R9.3.3, RV9.7.2: no extra quests
            }
            let f = g.vcx;
            flow::faction_done(g, f);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// Turns up to `n` quests face up.
fn deal_quests(g: &mut Briarwood, n: usize, ctx: &mut Ctx) {
    let mut got = vec![];
    for _ in 0..n {
        let Some(&c) = g.zones.cards(Zone::Quests).first() else { break };
        if g.zones.move_card(c, Zone::Quests, Zone::QuestsOpen).is_ok() {
            got.push(c);
        }
    }
    if !got.is_empty() {
        ctx.reveal_public(got);
        g.pending = Some(Pending::Quests);
    }
}

impl Briarwood {
    /// The Vagabond the rules are acting for (see [`Briarwood::vcx`]).
    pub fn wv(&self) -> Option<&Vagabond> {
        self.vag(self.vcx)
    }

    pub(crate) fn wv_mut(&mut self) -> Option<&mut Vagabond> {
        let f = self.vcx;
        self.vag_mut(f)
    }

    pub(crate) fn wv_slot(&mut self) -> &mut Option<Vagabond> {
        let f = self.vcx;
        self.vag_slot(f)
    }

    pub fn vag(&self, f: Faction) -> Option<&Vagabond> {
        match f {
            Faction::Vagabond2 => self.vagabond2.as_ref(),
            _ => self.vagabond.as_ref(),
        }
    }

    pub fn vag_mut(&mut self, f: Faction) -> Option<&mut Vagabond> {
        self.vag_slot(f).as_mut()
    }

    pub(crate) fn vag_slot(&mut self, f: Faction) -> &mut Option<Vagabond> {
        match f {
            Faction::Vagabond2 => &mut self.vagabond2,
            _ => &mut self.vagabond,
        }
    }

    /// Acts for `seat`'s Vagabond, if it is one.
    pub fn act_for(&mut self, seat: Seat) {
        if let Some(f) = self.faction_of(seat).filter(|f| f.is_vagabond()) {
            self.vcx = f;
        }
    }

    pub fn vagabond_seat(&self) -> Option<Seat> {
        self.seat_of(self.vcx)
    }

    /// Where the pawn of Vagabond `f` stands.
    pub fn pawn_of(&self, f: Faction) -> Option<u8> {
        match self.vag(f)?.place? {
            Place::Glade(x) => Some(x),
            Place::Forest(_) => None,
        }
    }

    pub fn pawn(&self) -> Option<u8> {
        self.pawn_of(self.vcx)
    }

    /// Any of `f`'s pieces in glade `x`, the pawn among them.
    pub fn has_pieces(&self, x: u8, f: Faction) -> bool {
        if f.is_vagabond() {
            return self.pawn_of(f) == Some(x);
        }
        self.glades.get(x as usize).is_some_and(|g| g.has_pieces(f))
    }

    /// R9.2.8: whether two seats are partners.
    pub fn coalition(&self, a: Seat, b: Seat) -> bool {
        [Faction::Vagabond, Faction::Vagabond2].into_iter().any(|f| {
            let (Some(w), Some(p)) = (self.seat_of(f), self.vag(f).and_then(|x| x.coalition))
            else {
                return false;
            };
            (a == w && b == p) || (a == p && b == w)
        })
    }

    pub fn standing(&self, f: Faction) -> Option<Standing> {
        self.wv()?.standing.get(f.idx()).copied()
    }

    fn set_standing(&mut self, f: Faction, s: Standing) {
        let Some(w) = self.wv_mut() else { return };
        let Some(slot) = w.standing.get_mut(f.idx()) else { return };
        if *slot == s {
            return;
        }
        *slot = s;
        w.aided[f.idx()] = 0;
        self.event(Event::Regard { faction: f, standing: s });
    }

    /// R9.2.9.II.d: an ally turns Hostile.
    pub(crate) fn betray(&mut self, f: Faction) {
        self.set_standing(f, Standing::Hostile);
    }

    /// R9.2.9.III: what the Vagabond's removing pieces of `victim` does. `battle` is a battle on
    /// his turn.
    pub(crate) fn offend(&mut self, victim: Faction, warriors: u8, others: u8, battle: bool) {
        let Some(seat) = self.vagabond_seat() else { return };
        let Some(s) = self.standing(victim) else { return };
        let mut infamy = warriors + others;
        if s != Standing::Hostile {
            if warriors == 0 {
                return;
            }
            self.set_standing(victim, Standing::Hostile);
            infamy -= 1; // not the one that made it hostile
        }
        if battle {
            self.score(seat, i32::from(infamy));
        }
    }

    /// Whether any faction hostile to the Vagabond has warriors in `x` (R9.2.9.III.b).
    pub fn hostile_ground(&self, x: u8) -> bool {
        self.wv().is_some_and(|w| {
            [Faction::Marquise, Faction::Eyrie, Faction::Alliance].iter().any(|&f| {
                w.standing[f.idx()] == Standing::Hostile
                    && self.glades[x as usize].warriors_of(f) > 0
            })
        })
    }

    /// An effect that removes every enemy piece in `x` damages three items instead (R9.2.2.I).
    pub(crate) fn full_removal(&mut self, x: u8, victim: Seat, by: Seat) {
        let Some(f) = self.faction_of(victim) else { return };
        if f.is_vagabond() {
            if self.pawn_of(f) == Some(x) {
                let keep = self.vcx;
                self.vcx = f;
                self.damage(3);
                self.vcx = keep;
            }
            return;
        }
        let (bs, ts) = self.non_warriors(x, f);
        let w = self.glades[x as usize].warriors_of(f);
        self.remove(x, f, w, &bs, &ts, Some(by));
    }

    /// The items `count` hits would damage, when there is nothing to choose (R9.2.7).
    pub(crate) fn forced_damage(&self, count: u8) -> Option<Vec<u8>> {
        let w = self.wv()?;
        let open: Vec<u8> =
            (0..w.items.len() as u8).filter(|&i| !w.items[i as usize].damaged).collect();
        if usize::from(count) >= open.len() {
            return Some(open);
        }
        let first = w.items.get(*open.first()? as usize)?;
        (count == 0 || open.iter().all(|&i| w.items[i as usize] == *first))
            .then(|| open[..usize::from(count)].to_vec())
    }

    pub(crate) fn apply_damage(&mut self, list: &[u8]) {
        let Some(w) = self.wv_mut() else { return };
        for &i in list {
            if let Some(x) = w.items.get_mut(i as usize) {
                x.damaged = true;
            }
        }
        if !list.is_empty() {
            self.event(Event::Damaged { count: list.len() as u8 });
        }
    }

    /// `count` items to damage outside battle: asks when there is a choice.
    fn damage(&mut self, count: u8) {
        let Some(seat) = self.vagabond_seat() else { return };
        match self.forced_damage(count) {
            Some(list) => self.apply_damage(&list),
            None => self.queue_trigger(Prompt::Damage { seat, count }),
        }
    }

    /// R9.2.8: who a coalition may be formed with.
    pub fn coalition_partners(&self, seat: Seat) -> Vec<Seat> {
        if self.seats < 4 {
            return vec![];
        }
        let others: Vec<Seat> = (0..self.seats)
            .filter(|&s| s != seat && self.players[s as usize].dominance.is_none())
            .collect();
        let low = others.iter().map(|&s| self.players[s as usize].score).min();
        others.into_iter().filter(|&s| Some(self.players[s as usize].score) == low).collect()
    }

    /// Glades or forests Slink reaches from the pawn (R9.4.2).
    pub fn slink_places(&self) -> Vec<Place> {
        let b = self.board();
        match self.wv().and_then(|w| w.place) {
            Some(Place::Glade(x)) => {
                let g = &b.glades[x as usize];
                self.neighbours(x)
                    .into_iter()
                    .map(Place::Glade)
                    .chain(g.forests.iter().map(|&f| Place::Forest(f)))
                    .collect()
            }
            Some(Place::Forest(f)) => {
                let f = &b.forests[f as usize];
                f.glades
                    .iter()
                    .map(|&y| Place::Glade(y))
                    .chain(f.neighbours.iter().map(|&y| Place::Forest(y)))
                    .collect()
            }
            None => vec![],
        }
    }

    /// Glades a Move reaches from the pawn (R9.2.10, R9.5.1).
    pub fn travel_glades(&self) -> Vec<u8> {
        self.slink_places()
            .into_iter()
            .filter_map(|p| match p {
                Place::Glade(x) => Some(x),
                Place::Forest(_) => None,
            })
            .collect()
    }

    /// Moves the pawn, bringing allied warriors along (R9.2.9.II.b).
    fn walk(&mut self, seat: Seat, to: Place, allies: Option<Allies>) -> RuleResult<()> {
        if let Some(a) = allies {
            let (Some(from), Place::Glade(to)) = (self.pawn(), to) else {
                return Err(err("allies", "allies only walk from glade to glade"));
            };
            if self.standing(a.faction) != Some(Standing::Allied) {
                return Err(err("allies", "only allies walk with you"));
            }
            if a.count == 0 || self.glades[from as usize].warriors_of(a.faction) < a.count {
                return Err(err("allies", "not that many allies there"));
            }
            self.shift(a.faction, from, to, a.count);
            if let Some(owner) = self.seat_of(a.faction) {
                self.event(Event::Moved { seat: owner, from, to, count: a.count });
                if self.restless(to) {
                    self.queue_outcry(owner, to); // R8.2.6, R1.5.5
                }
            }
        }
        let from = self.pawn();
        if let Some(w) = self.wv_mut() {
            // V.6.2: once he moves out of a glade he burned, he cannot move back in.
            if let Some(x) = from.filter(|x| w.scorched.contains(x)) {
                w.shunned.push(x);
            }
            w.place = Some(to);
        }
        self.event(Event::Wandered { seat, to });
        Ok(())
    }

    /// R9.5.1, and Bootmaker's move (`free`): boots, another into hostile ground.
    fn travel(&mut self, seat: Seat, to: u8, allies: Option<Allies>, free: bool) -> RuleResult<()> {
        if !self.travel_glades().contains(&to) {
            return Err(err("move", "no way there from here"));
        }
        if self.sealed(to) || self.wv().is_some_and(|w| w.shunned.contains(&to)) {
            return Err(err("scorched", "that glade was burned"));
        }
        // Allies who walk in don't make the ground hostile.
        let boots = usize::from(!free) + usize::from(self.hostile_ground(to));
        let w = self.wv_mut().ok_or_else(wrong)?;
        if w.ready(Item::Boots) < boots {
            return Err(err("no_item", "you need more ready boots"));
        }
        for _ in 0..boots {
            w.exhaust(Item::Boots)?;
        }
        self.walk(seat, Place::Glade(to), allies)
    }

    fn here(&self) -> RuleResult<u8> {
        self.pawn().ok_or_else(|| err("in_forest", "you are in a forest"))
    }

    /// R9.5.4.
    fn aid(
        &mut self,
        seat: Seat,
        target: Seat,
        item: u8,
        card: CardRef,
        take: Option<Item>,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let x = self.here()?;
        let f = self.faction_of(target).filter(|_| target != seat).ok_or_else(wrong)?;
        if !self.has_pieces(x, f) {
            return Err(err("aid_who", "they have nothing in your glade"));
        }
        if !self.zones.contains(Zone::Hand(seat), card) {
            return Err(err("not_in_hand", "that card isn't in your hand"));
        }
        let suit = self.glades[x as usize].suit;
        if self.face(card).is_some_and(|c| !crate::battle::matches_glade(c, suit)) {
            return Err(err("aid_suit", "give a card matching your glade"));
        }
        let w = self.wv().ok_or_else(wrong)?;
        if !w.items.get(item as usize).is_some_and(|i| i.ready()) {
            return Err(err("no_item", "exhaust a ready item"));
        }
        if let Some(t) = take
            && !self.players[target as usize].crafted.contains(&t)
        {
            return Err(err("aid_take", "they have no such item"));
        }
        if let Some(w) = self.wv_mut() {
            w.items[item as usize].up = false;
        }
        if self.is_mech(target) {
            // MM Poor Manual Dexterity: the card is discarded, and it scores a point.
            let pile = self.pile();
            self.zones.move_card(card, Zone::Hand(seat), pile)?;
            // R12.1: its suit is still the giver's word.
            self.claim(Claim::matches(seat, card, suit));
            self.score(target, 1);
        } else {
            self.zones.move_card(card, Zone::Hand(seat), Zone::Hand(target))?;
            // R12.1: given face down on the giver's word.
            self.claim(Claim::matches(seat, card, suit));
            ctx.reveal_to(target, vec![card]);
            self.pending = Some(Pending::Dealt);
        }
        self.event(Event::Aided { seat, target });
        if let Some(t) = take {
            let crafted = &mut self.players[target as usize].crafted;
            if let Some(i) = crafted.iter().position(|&c| c == t) {
                crafted.remove(i);
            }
            if let Some(w) = self.wv_mut() {
                w.items.push(WItem::new(t));
            }
        }
        match self.standing(f) {
            Some(Standing::Allied) => self.score(seat, ALLY_AID_POINTS),
            Some(s) => {
                if let Some((i, next)) = s.step() {
                    let w = self.wv_mut().ok_or_else(wrong)?;
                    w.aided[f.idx()] += 1;
                    if w.aided[f.idx()] >= AID_COST[i] {
                        self.set_standing(f, next);
                        self.score(seat, i32::from(AID_POINTS[i]));
                    }
                }
            }
            None => {}
        }
        Ok(())
    }

    /// R9.5.5.
    fn quest(&mut self, seat: Seat, card: CardRef, draw: bool, ctx: &mut Ctx) -> RuleResult<()> {
        let x = self.here()?;
        if !self.zones.contains(Zone::QuestsOpen, card) {
            return Err(err("quest", "that quest isn't open"));
        }
        let face = self.face(card).ok_or_else(wrong)?;
        let q = cards::quest_def(face).ok_or_else(wrong)?;
        if q.suit != self.glades[x as usize].suit {
            return Err(err("quest_suit", "that quest is for another suit of glade"));
        }
        let mut w = self.wv().cloned().ok_or_else(wrong)?;
        for item in q.items {
            w.exhaust(item)?;
        }
        *self.wv_slot() = Some(w);
        self.zones.move_card(card, Zone::QuestsOpen, Zone::QuestsDone)?;
        self.event(Event::Quest { seat, face: face.0 });
        if draw {
            flow::draw(self, seat, 2, ctx);
        } else {
            let n = self.quests_done(q.suit);
            self.score(seat, i32::from(n));
        }
        deal_quests(self, 1, ctx);
        Ok(())
    }

    /// Completed quests of a suit.
    pub fn quests_done(&self, suit: cards::Suit) -> u8 {
        self.zones
            .cards(Zone::QuestsDone)
            .iter()
            .filter(|&&c| self.face(c).and_then(cards::quest_def).is_some_and(|q| q.suit == suit))
            .count() as u8
    }

    /// R9.5.3.
    fn explore(&mut self, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        let x = self.here()?;
        let cards = self.zones.cards(Zone::Ruin(x)).to_vec();
        if cards.is_empty() {
            return Err(err("no_ruin", "there is no ruin to explore here"));
        }
        self.wv_mut().ok_or_else(wrong)?.exhaust(Item::Torch)?;
        let unseen: Vec<CardRef> =
            cards.iter().copied().filter(|&c| self.face(c).is_none()).collect();
        if unseen.is_empty() {
            let faces: Vec<Option<CardId>> = cards.iter().map(|&c| self.face(c)).collect();
            return self.explored(seat, x, &cards, &faces);
        }
        ctx.reveal_public(unseen);
        self.pending = Some(Pending::Explore { seat, glade: x, cards });
        Ok(())
    }

    /// The ruin's items are face up: take the one there is to take, ask when there are two.
    pub(crate) fn explored(
        &mut self,
        seat: Seat,
        x: u8,
        cards: &[CardRef],
        faces: &[Option<CardId>],
    ) -> RuleResult<()> {
        let mut items = vec![];
        for (&c, &f) in cards.iter().zip(faces) {
            let face = f
                .or_else(|| self.face(c))
                .ok_or_else(|| err("resolve", "the ruin's item wasn't shown"))?;
            let item = cards::ruin_item(face)
                .ok_or_else(|| err("resolve", "the ruin's item wasn't shown"))?;
            self.learn(c, face.0);
            items.push((c, item));
        }
        // RV9.7.3: not a type of "R" item he already holds.
        let both = self.vagabond.is_some() && self.vagabond2.is_some();
        let held: Vec<Item> = self
            .wv()
            .map(|w| w.items.iter().filter(|i| i.ruin).map(|i| i.item).collect())
            .unwrap_or_default();
        let ok: Vec<CardRef> =
            items.iter().filter(|(_, i)| !both || !held.contains(i)).map(|&(c, _)| c).collect();
        match ok.as_slice() {
            [] => {
                self.event(Event::Explored { seat, glade: x, item: None });
                Ok(())
            }
            [c] => self.take_loot(seat, x, *c),
            _ => {
                self.prompts.push(Prompt::Loot { seat, glade: x, cards: ok });
                Ok(())
            }
        }
    }

    /// RV9.7.3: the item taken.
    pub(crate) fn choose_loot(&mut self, card: Option<CardRef>) -> RuleResult<()> {
        let Some(Prompt::Loot { seat, glade, cards }) = self.prompts.first().cloned() else {
            return Err(wrong());
        };
        let card = card
            .filter(|c| cards.contains(c))
            .ok_or_else(|| err("loot", "take one of the items"))?;
        self.prompts.remove(0);
        self.take_loot(seat, glade, card)
    }

    fn take_loot(&mut self, seat: Seat, x: u8, card: CardRef) -> RuleResult<()> {
        let item = self.face(card).and_then(cards::ruin_item).ok_or_else(wrong)?;
        self.zones.move_card(card, Zone::Ruin(x), Zone::RuinItems)?;
        if let Some(w) = self.wv_mut() {
            let mut it = WItem::new(item);
            it.ruin = true;
            w.items.push(it);
        }
        self.event(Event::Explored { seat, glade: x, item: Some(item) });
        self.score(seat, 1);
        if self.zones.is_empty(Zone::Ruin(x)) {
            let b = &mut self.glades[x as usize].buildings;
            if let Some(i) = b.iter().position(|&b| b == Building::Ruin) {
                b.remove(i);
            }
        }
        Ok(())
    }

    /// V.4.2.
    fn instigate(&mut self, seat: Seat, aggressor: Seat, defender: Seat) -> RuleResult<()> {
        let x = self.here()?;
        let (Some(af), Some(df)) = (self.faction_of(aggressor), self.faction_of(defender)) else {
            return Err(wrong());
        };
        if aggressor == defender
            || !self.has_pieces(x, af)
            || !self.has_pieces(x, df)
            || !self.enemies(aggressor).any(|s| s == defender)
        {
            return Err(err("instigate", "both must have pieces in your glade, and be enemies"));
        }
        self.wv_mut().ok_or_else(wrong)?.exhaust(Item::Torch)?;
        self.event(Event::Instigated { seat, aggressor, defender });
        self.start_battle(aggressor, x, defender)?;
        if let Some(b) = self.battle.as_mut() {
            b.instigator = Some(seat);
        }
        Ok(())
    }

    /// V.6.2.
    fn scorch(&mut self, seat: Seat) -> RuleResult<()> {
        let x = self.here()?;
        let w = self.wv_mut().ok_or_else(wrong)?;
        let i = w
            .items
            .iter()
            .position(|i| i.item == Item::Torch && i.ready())
            .ok_or_else(|| err("no_item", "you need a ready torch"))?;
        w.items.remove(i);
        w.scorched.push(x);
        self.event(Event::Scorched { seat, glade: x });
        let victims: Vec<Seat> = self.enemies(seat).collect();
        for v in victims {
            self.full_removal(x, v, seat);
        }
        Ok(())
    }

    /// R9.5.6.
    fn strike(
        &mut self,
        seat: Seat,
        target: Seat,
        building: Option<Building>,
        token: Option<Token>,
    ) -> RuleResult<()> {
        let x = self.here()?;
        let f = self
            .faction_of(target)
            .filter(|_| self.enemies(seat).any(|e| e == target))
            .ok_or_else(|| err("not_enemy", "choose an enemy"))?;
        let warriors = self.glades[x as usize].warriors_of(f);
        let (bs, ts) = self.non_warriors(x, f);
        let (w, b, t) = match (building, token) {
            (None, None) if warriors > 0 => (1, vec![], vec![]),
            (Some(b), None) if warriors == 0 && bs.contains(&b) => (0, vec![b], vec![]),
            (None, Some(t)) if warriors == 0 && ts.contains(&t) => (0, vec![], vec![t]),
            _ => return Err(err("strike", "strike a warrior, or another piece if none stand")),
        };
        self.wv_mut().ok_or_else(wrong)?.exhaust(Item::Crossbow)?;
        self.remove(x, f, w, &b, &t, Some(seat));
        Ok(())
    }

    /// R9.5.7.
    fn mend_item(&mut self, i: u8) -> RuleResult<()> {
        let w = self.wv_mut().ok_or_else(wrong)?;
        if !w.items.get(i as usize).is_some_and(|x| x.damaged) {
            return Err(err("repair", "choose a damaged item"));
        }
        w.exhaust(Item::Hammer)?;
        w.items[i as usize].damaged = false;
        Ok(())
    }

    fn character_is(&self, c: Character) -> RuleResult<()> {
        if self.wv().and_then(|w| w.character) == Some(c) {
            Ok(())
        } else {
            Err(err("character", "that isn't your character's action"))
        }
    }

    /// R9.2.8.
    fn join(&mut self, seat: Seat, p: &Played, partner: Seat, faces: Faces) -> RuleResult<()> {
        let def = self.check_played(seat, p, faces)?;
        if def.kind != Kind::Dominance {
            return Err(err("not_dominance", "that isn't a dominance card"));
        }
        if self.players[seat as usize].dominance.is_some()
            || self.players[seat as usize].score < DOMINANCE_POINTS
        {
            return Err(err("dominance", "you need 10 points to play a dominance card"));
        }
        if !self.coalition_partners(seat).contains(&partner) {
            return Err(err("coalition", "join the player with the fewest points, at four seats"));
        }
        self.learn(p.card, p.face);
        self.zones.move_card(p.card, Zone::Hand(seat), Zone::Area(seat))?;
        self.players[seat as usize].dominance = Some(p.face);
        if let Some(w) = self.wv_mut() {
            w.coalition = Some(partner);
        }
        self.event(Event::Coalition { seat, partner });
        if let Some(f) = self.faction_of(partner)
            && self.standing(f) == Some(Standing::Hostile)
        {
            self.set_standing(f, Standing::Wary); // R9.2.9.III.d
        }
        Ok(())
    }
}

/// Allied warriors walking with the pawn (R9.2.9.II.b).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Allies {
    pub faction: Faction,
    pub count: u8,
}

/// R9.4.1: the exhausted items turned up.
fn turn_up(g: &mut Briarwood, list: &[u8]) {
    if let Some(w) = g.wv_mut() {
        for &i in list {
            if let Some(x) = w.items.get_mut(i as usize) {
                x.up = true;
            }
        }
    }
}

/// Dawn steps: 0 Refresh (asks only when there is a choice), 1 Slink.
pub(crate) fn dawn(g: &mut Briarwood, step: u8) -> bool {
    if step > 0 {
        return false;
    }
    let Some(w) = g.wv() else { return false };
    if w.exhausted() > w.refresh() {
        return false;
    }
    let all: Vec<u8> = (0..w.items.len() as u8).filter(|&i| !w.items[i as usize].up).collect();
    turn_up(g, &all);
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::Dawn { step: 1 };
    }
    true
}

/// R9.6.1.
pub(crate) fn rest(g: &mut Briarwood) {
    let Some(w) = g.wv_mut() else { return };
    if !matches!(w.place, Some(Place::Forest(_))) {
        return;
    }
    for i in w.items.iter_mut().filter(|i| i.damaged) {
        i.damaged = false;
        i.up = true;
    }
}

pub(crate) fn turn_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (st, a) {
        (Stage::Dawn { step: 0 }, Action::Refresh { items }) => {
            let w = g.wv().ok_or_else(wrong)?;
            if items.len() != w.refresh().min(w.exhausted()) || !picked(w, items, |i| !i.up) {
                return Err(err("refresh", format!("turn up {} exhausted items", w.refresh())));
            }
            turn_up(g, items);
            if let Some(t) = g.turn.as_mut() {
                t.stage = Stage::Dawn { step: 1 };
            }
            Ok(())
        }
        (Stage::Dawn { step: 1 }, Action::Slink { to, allies }) => {
            if !g.slink_places().contains(to) {
                return Err(err("slink", "slink next door"));
            }
            if let Place::Glade(x) = to
                && (g.sealed(*x) || g.wv().is_some_and(|w| w.shunned.contains(x)))
            {
                return Err(err("scorched", "that glade was burned"));
            }
            g.walk(seat, *to, *allies)?;
            if let Some(t) = g.turn.as_mut() {
                t.stage = Stage::DawnFree;
            }
            Ok(())
        }
        (Stage::Day, Action::Travel { to, allies }) => g.travel(seat, *to, *allies, false),
        (Stage::Day, Action::Battle { glade, defender }) => {
            if g.pawn() != Some(*glade) {
                return Err(err("no_warriors", "you aren't there"));
            }
            g.wv_mut().ok_or_else(wrong)?.exhaust(Item::Sword)?;
            g.start_battle(seat, *glade, *defender)
        }
        (Stage::Day, Action::Explore) => g.explore(seat, ctx),
        (Stage::Day, Action::Instigate { aggressor, defender }) => {
            g.character_is(Character::Vagrant)?;
            g.instigate(seat, *aggressor, *defender)
        }
        (Stage::Day, Action::Scorch) => {
            g.character_is(Character::Scoundrel)?;
            g.scorch(seat)
        }
        (Stage::Day, Action::Aid { target, item, card, take }) => {
            g.aid(seat, *target, *item, *card, *take, ctx)
        }
        (Stage::Day, Action::Quest { card, draw }) => g.quest(seat, *card, *draw, ctx),
        (Stage::Day, Action::Strike { target, building, token }) => {
            g.strike(seat, *target, *building, *token)
        }
        (Stage::Day, Action::Repair { item }) => g.mend_item(*item),
        (Stage::Day, Action::Lift { target }) => {
            g.character_is(Character::Pickpocket)?;
            let x = g.here()?;
            let ok = *target != seat
                && g.faction_of(*target).is_some_and(|f| g.has_pieces(x, f))
                && (!g.hand(*target).is_empty() || g.is_mech(*target)); // MM: it has no hand
            if !ok {
                return Err(err("lift", "choose a player in your glade holding cards"));
            }
            g.wv_mut().ok_or_else(wrong)?.exhaust(Item::Torch)?;
            flow::rob(g, seat, *target, ctx)
        }
        (Stage::Day, Action::OddJobs { card }) => {
            g.character_is(Character::Mender)?;
            let x = g.here()?;
            let face = g
                .face(*card)
                .filter(|_| g.zones.contains(Zone::Discard, *card))
                .ok_or_else(|| err("odd_jobs", "take a card from the discard pile"))?;
            if !crate::battle::matches_glade(face, g.glades[x as usize].suit) {
                return Err(err("odd_jobs", "it must match your glade"));
            }
            g.wv_mut().ok_or_else(wrong)?.exhaust(Item::Torch)?;
            g.zones.move_card(*card, Zone::Discard, Zone::Hand(seat))?;
            g.event(Event::Took { seat, face: face.0 });
            Ok(())
        }
        (Stage::Day, Action::LieLow { items }) => {
            g.character_is(Character::Warden)?;
            let w = g.wv_mut().ok_or_else(wrong)?;
            let broken = w.items.iter().filter(|i| i.damaged).count();
            if items.len() != broken.min(3) || !picked(w, items, |i| i.damaged) {
                return Err(err("lie_low", "repair three damaged items"));
            }
            w.exhaust(Item::Torch)?;
            for &i in items {
                w.items[i as usize].damaged = false;
            }
            if let Some(t) = g.turn.as_mut() {
                t.stage = Stage::DuskStart;
            }
            Ok(())
        }
        (Stage::Day, Action::Coalition { card, face, partner }) => {
            g.join(seat, &Played { card: *card, face: *face }, *partner, faces)
        }
        _ => Err(wrong()),
    }
}

/// Bootmaker's move for the pawn.
pub(crate) fn boot_move(
    g: &mut Briarwood,
    seat: Seat,
    to: u8,
    allies: Option<Allies>,
) -> RuleResult<()> {
    g.travel(seat, to, allies, true)
}

/// R4.1, R9.2.1: hammers, all in the pawn's glade.
pub(crate) fn pay_craft(g: &mut Briarwood, cost: &[Cost], glades: &[u8]) -> RuleResult<()> {
    let x = g.here()?;
    let suit = g.glades[x as usize].suit;
    if glades.iter().any(|&y| y != x)
        || cost.iter().any(|c| matches!(c, Cost::Suit(s) if *s != suit))
    {
        return Err(err("craft_suit", "your glade must match every icon"));
    }
    let w = g.wv_mut().ok_or_else(wrong)?;
    if w.ready(Item::Hammer) < cost.len() {
        return Err(err("craft_pieces", "a ready hammer for each icon"));
    }
    for _ in cost {
        w.exhaust(Item::Hammer)?;
    }
    Ok(())
}

/// The Vagabond's reactions: damaging items and the item limit.
pub(crate) fn prompt_act(g: &mut Briarwood, p: &Prompt, a: &Action) -> RuleResult<()> {
    match (p, a) {
        (Prompt::Damage { count, .. }, Action::Damage { items, allies }) => {
            if g.battle.is_some() {
                return g.choose_damage(items, *allies);
            }
            let w = g.wv().ok_or_else(wrong)?;
            if *allies != 0
                || items.len() != usize::from(*count).min(w.undamaged())
                || !picked(w, items, |i| !i.damaged)
            {
                return Err(err("damage", format!("damage {count} items")));
            }
            g.prompts.remove(0);
            g.apply_damage(items);
            Ok(())
        }
        // R9.6.4.
        (Prompt::Capacity { count, .. }, Action::Capacity { items }) => {
            let w = g.wv().ok_or_else(wrong)?;
            if items.len() != usize::from(*count) || !picked(w, items, |_| true) {
                return Err(err("capacity", format!("remove {count} items from your pack")));
            }
            let mut after = w.clone();
            let mut keep = 0u8;
            after.items.retain(|_| {
                keep += 1;
                !items.contains(&(keep - 1))
            });
            if after.packed() != w.limit()
                || [Item::Kettle, Item::Coins, Item::Bag]
                    .iter()
                    .any(|&i| after.track(i) != w.track(i))
            {
                return Err(err("capacity", "remove items from the pack, not the tracks"));
            }
            *g.wv_slot() = Some(after);
            g.prompts.remove(0);
            Ok(())
        }
        _ => Err(wrong()),
    }
}
