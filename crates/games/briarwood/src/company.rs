//! The Riverfolk Company (RV11, Riverfolk Expansion).

use crate::cards::{Cost, GLADE_SUITS, Suit};
use crate::flow::{draw, faction_done, move_warriors};
use crate::{
    Action, Briarwood, Deed, Event, Faces, Faction, Move, Played, Prompt, Stage, Token, Zone, err,
};
use agora_core::{Ctx, RuleError, RuleResult, Seat};
use serde::{Deserialize, Serialize};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// RV11.3.1.
pub const WARRIORS: u8 = 15;
/// RV11 board: trade posts per suit, and the points each scores.
pub const POSTS_PER_SUIT: u8 = 3;
pub const POST_POINTS: i32 = 2;
/// RV11 board: the cheapest and dearest a service may cost.
pub const PRICES: std::ops::RangeInclusive<u8> = 1..=4;
/// RV11.3.4: warriors in Payments at setup.
pub const START_PAYMENTS: u8 = 3;
/// RV11.4.1: warriors placed in an empty Payments box.
pub const PROTECTIONISM: u8 = 2;
/// RV11.3.2: warriors placed on the map at setup.
pub const START_WARRIORS: u8 = 4;

/// The services (RV11.2.7), in the order of the Services tracks.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Service {
    HandCard,
    Riverboats,
    Mercenaries,
}

pub const SERVICES: [Service; 3] = [Service::HandCard, Service::Riverboats, Service::Mercenaries];

/// The Company's boxes and markers. Warrior boxes are counted by the faction that owns the
/// warriors (index = [`Faction::idx`]): a service is paid with the buyer's own warriors, which
/// stay theirs (RV11.2.4).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Company {
    /// The Company's own supply.
    pub warriors: u8,
    pub payments: [u8; crate::NFACTIONS],
    pub funds: [u8; crate::NFACTIONS],
    pub committed: [u8; crate::NFACTIONS],
    /// Funds on the uncovered spaces of each suit's Trade Posts track (RV11.1).
    pub tracks: [[u8; crate::NFACTIONS]; 3],
    /// Trade posts still on each suit's track: a placed post uncovers a space for good.
    pub posts: [u8; 3],
    /// What each service costs, by [`SERVICES`].
    pub prices: [u8; 3],
    /// Setup: the first warriors are on the map.
    pub placed: bool,
    /// Services bought this turn, by the buyer (RV11.2.6.II).
    pub bought: u8,
    /// This turn's buyer treats rivers as paths (RV11.2.7.II).
    pub boats: bool,
    /// This turn's buyer has the mercenaries (RV11.2.7.III).
    pub hired: bool,
}

impl Company {
    pub fn new() -> Self {
        let mut payments = [0; crate::NFACTIONS];
        payments[Faction::Company.idx()] = START_PAYMENTS;
        Self {
            warriors: WARRIORS - START_PAYMENTS,
            payments,
            funds: [0; crate::NFACTIONS],
            committed: [0; crate::NFACTIONS],
            tracks: [[0; crate::NFACTIONS]; 3],
            posts: [POSTS_PER_SUIT; 3],
            prices: [1; 3],
            placed: false,
            bought: 0,
            boats: false,
            hired: false,
        }
    }

    pub fn total(boxes: &[u8; crate::NFACTIONS]) -> u8 {
        boxes.iter().sum()
    }

    /// Empty spaces of a suit's Trade Posts track (RV11.1).
    pub fn open_spaces(&self, suit: usize) -> u8 {
        (POSTS_PER_SUIT - self.posts[suit]).saturating_sub(Self::total(&self.tracks[suit]))
    }
}

impl Default for Company {
    fn default() -> Self {
        Self::new()
    }
}

fn suit_ix(s: Suit) -> Option<usize> {
    GLADE_SUITS.iter().position(|&x| x == s)
}

impl Briarwood {
    /// RV11.2.2: a river links `a` and `b`.
    pub fn river_between(&self, a: u8, b: u8) -> bool {
        self.board().rivers.iter().any(|&[x, y]| (x, y) == (a, b) || (x, y) == (b, a))
    }

    /// RV11.5.5: a river touches the glade.
    pub fn on_river(&self, x: u8) -> bool {
        self.board().rivers.iter().any(|r| r.contains(&x))
    }

    /// Trade posts of a suit on the map.
    pub fn posts_on_map(&self, suit: Suit) -> u8 {
        self.glades
            .iter()
            .map(|gl| gl.tokens.iter().filter(|&&t| t == Token::Trade(suit)).count() as u8)
            .sum()
    }

    pub fn has_post(&self, x: u8) -> bool {
        self.glades[x as usize].tokens.iter().any(|t| matches!(t, Token::Trade(_)))
    }

    /// RV11.2.6.II: services `seat` could buy this turn: one plus one per glade with a trade
    /// post and any of their pieces.
    pub fn services_allowed(&self, seat: Seat) -> u8 {
        let Some(f) = self.faction_of(seat) else { return 0 };
        let n = (0..self.glades.len() as u8)
            .filter(|&x| self.has_post(x) && self.has_pieces(x, f))
            .count() as u8;
        1 + n
    }
}

// ---- setup (RV11.3) ---------------------------------------------------------------------------

pub(crate) fn setup_act(g: &mut Briarwood, seat: Seat, a: &Action) -> RuleResult<()> {
    let placed = g.company.as_ref().is_some_and(|c| c.placed);
    match (a, placed) {
        // RV11.3.2: four warriors in glades touching a river.
        (Action::PlaceCompany { glades }, false) => {
            if glades.len() != usize::from(START_WARRIORS)
                || glades.iter().any(|&x| x as usize >= g.glades.len() || !g.on_river(x))
            {
                return Err(err("company_start", "place four warriors in glades touching a river"));
            }
            for &x in glades {
                let n = g.place_warriors(Faction::Company, x, 1);
                g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
            }
            if let Some(c) = g.company.as_mut() {
                c.placed = true;
            }
            Ok(())
        }
        // RV11.3.5.
        (Action::SetPrices { prices }, true) => {
            set_prices(g, prices)?;
            faction_done(g, Faction::Company);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

fn set_prices(g: &mut Briarwood, prices: &[u8; 3]) -> RuleResult<()> {
    if prices.iter().any(|p| !PRICES.contains(p)) {
        return Err(err("prices", "a service costs one to four"));
    }
    let c = g.company.as_mut().ok_or_else(wrong)?;
    c.prices = *prices;
    let seat = g.seat_of(Faction::Company).unwrap_or(0);
    g.event(Event::Priced { seat, prices: *prices });
    Ok(())
}

// ---- Buying services (RV11.2.6) -------------------------------------------------------------------

impl Briarwood {
    /// Whether `seat` could buy something now, so that its Dawn waits on the choice.
    pub fn may_buy(&self, seat: Seat) -> bool {
        let Some(f) = self.faction_of(seat) else { return false };
        let Some(c) = self.company.as_ref() else { return false };
        if f == Faction::Company || self.is_mech(seat) || c.bought >= self.services_allowed(seat) {
            return false;
        }
        let cheapest = SERVICES
            .iter()
            .enumerate()
            .filter(|&(_, &s)| s != Service::HandCard || !self.company_hand().is_empty())
            .filter(|&(_, &s)| !(f.is_vagabond() && s == Service::Mercenaries))
            .map(|(i, _)| c.prices[i])
            .min();
        let Some(cheapest) = cheapest else { return false };
        match self.vag(f) {
            Some(w) => w.items.iter().filter(|i| i.ready()).count() >= usize::from(cheapest),
            None => self.supply(f) >= cheapest,
        }
    }

    /// The Company's hand, face up (RV11.2.3).
    pub fn company_hand(&self) -> Vec<crate::CardRef> {
        self.seat_of(Faction::Company).map(|s| self.hand(s).to_vec()).unwrap_or_default()
    }
}

pub(crate) fn buy(
    g: &mut Briarwood,
    seat: Seat,
    service: Service,
    items: &[u8],
    take: Option<crate::CardRef>,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let f = g.faction_of(seat).ok_or_else(wrong)?;
    if f == Faction::Company {
        return Err(wrong());
    }
    let c = g.company.as_ref().ok_or_else(wrong)?;
    if c.bought >= g.services_allowed(seat) {
        return Err(err("services", "you have bought all the services you may"));
    }
    let ix = SERVICES.iter().position(|&s| s == service).unwrap_or(0);
    let cost = c.prices[ix];
    let company_seat = g.seat_of(Faction::Company).ok_or_else(wrong)?;
    if service == Service::Mercenaries && f.is_vagabond() {
        return Err(err("mercenaries", "the Vagabond can't hire mercenaries"));
    }
    if service == Service::HandCard {
        let card = take.ok_or_else(|| err("take", "choose a card from their hand"))?;
        if !g.zones.contains(Zone::Hand(company_seat), card) {
            return Err(err("take", "that card isn't for sale"));
        }
    } else if take.is_some() {
        return Err(err("take", "only a hand card takes a card"));
    }
    // Payment.
    if f.is_vagabond() {
        let w = g.vag(f).ok_or_else(wrong)?;
        if items.len() != usize::from(cost)
            || !agora_core::distinct(items)
            || items.iter().any(|&i| w.items.get(i as usize).is_none_or(|x| !x.ready()))
        {
            return Err(err("pay", format!("exhaust {cost} ready items")));
        }
        let comp = g.company.as_ref().ok_or_else(wrong)?;
        if comp.warriors < cost {
            return Err(err("pay", "the Company has no warriors to place"));
        }
        if let Some(w) = g.vag_mut(f) {
            for &i in items {
                w.items[i as usize].up = false;
            }
        }
        if let Some(c) = g.company.as_mut() {
            c.warriors -= cost;
            c.payments[Faction::Company.idx()] += cost;
        }
    } else {
        if !items.is_empty() {
            return Err(err("pay", "only a Vagabond pays with items"));
        }
        if g.supply(f) < cost {
            return Err(err("pay", "you don't have the warriors to pay"));
        }
        if let Some(s) = g.supply_mut(f) {
            *s -= cost;
        }
        if let Some(c) = g.company.as_mut() {
            c.payments[f.idx()] += cost;
        }
    }
    if let Some(c) = g.company.as_mut() {
        c.bought += 1;
        match service {
            Service::Riverboats => c.boats = true,
            Service::Mercenaries => c.hired = true,
            Service::HandCard => {}
        }
    }
    g.event(Event::Bought { seat, service });
    if let (Service::HandCard, Some(card)) = (service, take) {
        g.faces.remove(&card.0);
        for cl in &mut g.claims {
            cl.shuffled(&[card]);
        }
        g.claims.retain(|c| !c.settled());
        ctx.shuffle(vec![card]);
        g.zones.move_card(card, Zone::Hand(company_seat), Zone::Hand(seat))?;
        ctx.reveal_to(seat, vec![card]);
        g.pending = Some(crate::Pending::Dealt);
    }
    Ok(())
}

// ---- Dawn (RV11.4) -------------------------------------------------------------------------------

pub(crate) fn dawn(g: &mut Briarwood, _step: u8) -> bool {
    let Some(seat) = g.current() else { return false };
    let Some(c) = g.company.as_mut() else { return false };
    // RV11.4.1: Protectionism.
    if Company::total(&c.payments) == 0 {
        let n = PROTECTIONISM.min(c.warriors);
        c.warriors -= n;
        c.payments[Faction::Company.idx()] += n;
    }
    // RV11.4.2: Dividends, one point per two funds, while a trade post stands.
    let posts = GLADE_SUITS.iter().map(|&s| g.posts_on_map(s)).sum::<u8>();
    let c = g.company.as_mut().expect("company");
    let pts = i32::from(Company::total(&c.funds) / 2);
    // RV11.4.3: Gather Funds.
    for i in 0..crate::NFACTIONS {
        c.funds[i] += c.payments[i] + c.committed[i] + c.tracks.iter().map(|t| t[i]).sum::<u8>();
        c.payments[i] = 0;
        c.committed[i] = 0;
        for t in &mut c.tracks {
            t[i] = 0;
        }
    }
    // The score counts only the funds the Company had before gathering.
    let before_gather = pts;
    if posts > 0 {
        g.score(seat, before_gather);
    }
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::DawnFree;
    }
    true
}

// ---- Day (RV11.5) --------------------------------------------------------------------------------

/// Spends or commits one fund of `owner` (RV11.5): `spend` returns the warrior to its owner's
/// supply, otherwise it goes to Commitments.
fn take_fund(g: &mut Briarwood, owner: Faction, spend: bool) -> RuleResult<()> {
    let c = g.company.as_mut().ok_or_else(wrong)?;
    if c.funds[owner.idx()] == 0 {
        return Err(err("funds", "you don't have that fund"));
    }
    c.funds[owner.idx()] -= 1;
    if spend {
        give_back(g, owner, 1);
    } else if let Some(c) = g.company.as_mut() {
        c.committed[owner.idx()] += 1;
    }
    Ok(())
}

/// A warrior goes back to its owner's supply.
pub(crate) fn give_back(g: &mut Briarwood, owner: Faction, n: u8) {
    if let Some(sup) = g.supply_mut(owner) {
        *sup += n;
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
        (Stage::Dusk { step: 0 }, Action::SetPrices { prices }) => set_prices(g, prices),
        (Stage::Day, Action::Fund { funds, deed }) => deed_act(g, seat, funds, deed, faces, ctx),
        _ => Err(wrong()),
    }
}

fn deed_act(
    g: &mut Briarwood,
    seat: Seat,
    funds: &[Faction],
    deed: &Deed,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let me = Faction::Company;
    let need = |n: usize| -> RuleResult<()> {
        if funds.len() == n { Ok(()) } else { Err(err("funds", format!("name {n} fund(s)"))) }
    };
    match deed {
        Deed::Move { step } => {
            need(1)?;
            check_funds(g, funds)?;
            move_warriors(g, seat, me, step)?;
            take_fund(g, funds[0], false)
        }
        Deed::Battle { glade, defender } => {
            need(1)?;
            check_funds(g, funds)?;
            g.start_battle(seat, *glade, *defender)?;
            take_fund(g, funds[0], false)
        }
        Deed::Draw => {
            need(1)?;
            check_funds(g, funds)?;
            take_fund(g, funds[0], false)?;
            draw(g, seat, 1, ctx);
            Ok(())
        }
        // RV11.5.5.
        Deed::Recruit { glade } => {
            need(1)?;
            check_funds(g, funds)?;
            if *glade as usize >= g.glades.len() || !g.on_river(*glade) {
                return Err(err("recruit", "recruit where a river runs"));
            }
            if g.supply(me) == 0 {
                return Err(err("recruit", "no warrior left to place"));
            }
            g.check_place(me, *glade)?;
            take_fund(g, funds[0], true)?;
            let n = g.place_warriors(me, *glade, 1);
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: None,
                token: None,
                warriors: n,
            });
            Ok(())
        }
        // RV11.5.6.
        Deed::Post { glade } => {
            need(2)?;
            let gl =
                g.glades.get(*glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
            let suit = gl.suit;
            let i = suit_ix(suit).ok_or_else(|| err("post", "no trade post for that glade"))?;
            if g.has_post(*glade) {
                return Err(err("post", "that glade has a trade post"));
            }
            let ruler =
                g.ruler(*glade).ok_or_else(|| err("post", "someone must rule the glade"))?;
            if funds.iter().any(|&f| f != ruler) {
                return Err(err("post", "spend two funds of the faction that rules the glade"));
            }
            if g.company.as_ref().is_none_or(|c| c.posts[i] == 0) {
                return Err(err("post", "no trade post of that suit is left"));
            }
            if g.supply(me) == 0 {
                return Err(err("post", "no warrior left to place"));
            }
            g.check_place(me, *glade)?;
            check_funds(g, funds)?;
            take_fund(g, funds[0], true)?;
            take_fund(g, funds[1], true)?;
            if let Some(c) = g.company.as_mut() {
                c.posts[i] -= 1;
            }
            g.glades[*glade as usize].tokens.push(Token::Trade(suit));
            let n = g.place_warriors(me, *glade, 1);
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: None,
                token: Some(Token::Trade(suit)),
                warriors: n,
            });
            g.score(seat, POST_POINTS);
            Ok(())
        }
        // RV11.5.3.
        Deed::Craft { card, export } => craft(g, seat, funds, card, *export, faces),
    }
}

fn check_funds(g: &Briarwood, funds: &[Faction]) -> RuleResult<()> {
    let c = g.company.as_ref().ok_or_else(wrong)?;
    for &f in funds {
        let n = funds.iter().filter(|&&x| x == f).count() as u8;
        if c.funds[f.idx()] < n {
            return Err(err("funds", "you don't have those funds"));
        }
    }
    Ok(())
}

/// RV11.5.3: funds go on empty spaces of the suits the cost lists.
fn craft(
    g: &mut Briarwood,
    seat: Seat,
    funds: &[Faction],
    p: &Played,
    export: bool,
    faces: Faces,
) -> RuleResult<()> {
    let def = g.check_played(seat, p, faces)?;
    if !def.craftable() {
        return Err(err("not_craftable", "that card can't be crafted"));
    }
    if funds.len() != def.cost.len() {
        return Err(err("craft_cost", "one fund per cost icon"));
    }
    check_funds(g, funds)?;
    if !export {
        if let crate::cards::Kind::Persistent { effect } = def.kind
            && g.has_effect(seat, effect).is_some()
        {
            return Err(err("craft_duplicate", "you already have that card in play"));
        }
        if let crate::cards::Kind::Item { item, .. } = def.kind
            && g.items[crate::flow::item_idx(item)] == 0
        {
            return Err(err("craft_item", "that item isn't in the supply"));
        }
    }
    // Fit the specific suits first so `?` icons don't take a space a suit needs.
    let c = g.company.as_ref().ok_or_else(wrong)?;
    let mut open = [c.open_spaces(0), c.open_spaces(1), c.open_spaces(2)];
    let mut placed: Vec<(usize, Faction)> = vec![];
    let mut icons: Vec<(usize, Cost)> = def.cost.iter().copied().enumerate().collect();
    icons.sort_by_key(|(_, c)| matches!(c, Cost::Any));
    for (i, icon) in icons {
        let slot = match icon {
            Cost::Suit(s) => suit_ix(s).filter(|&k| open[k] > 0),
            Cost::Any => (0..3).max_by_key(|&k| open[k]).filter(|&k| open[k] > 0),
        };
        let Some(k) = slot else {
            return Err(err("craft_spaces", "no empty trade post space for that cost"));
        };
        open[k] -= 1;
        placed.push((k, funds[i]));
    }
    for &(k, owner) in &placed {
        if let Some(c) = g.company.as_mut() {
            c.funds[owner.idx()] -= 1;
            c.tracks[k][owner.idx()] += 1;
        }
    }
    if export {
        // RV11.5.3.I: the card is discarded for a warrior in Payments.
        g.learn(p.card, p.face);
        g.discard_card(Zone::Hand(seat), p.card, p.face)?;
        if let Some(c) = g.company.as_mut()
            && c.warriors > 0
        {
            c.warriors -= 1;
            c.payments[Faction::Company.idx()] += 1;
        }
        g.event(Event::Exported { seat, face: p.face });
        Ok(())
    } else {
        g.finish_craft_pub(seat, Faction::Company, p, def)
    }
}

// ---- Trade Disruption (RV11.2.5.I) -----------------------------------------------------------------

/// A trade post was removed: half the funds (rounded up) go too, as the Company chooses.
pub(crate) fn disrupted(g: &mut Briarwood, _suit: Suit) {
    let Some(seat) = g.seat_of(Faction::Company) else { return };
    let Some(c) = g.company.as_ref() else { return };
    let total = Company::total(&c.funds);
    let count = total.div_ceil(2);
    if count == 0 {
        return;
    }
    let owners = c.funds.iter().filter(|&&n| n > 0).count();
    if owners == 1 || count == total {
        // No choice: take them in owner order.
        let mut left = count;
        for owner in crate::FACTIONS {
            let n = g.company.as_ref().map_or(0, |c| c.funds[owner.idx()]).min(left);
            lose_funds(g, owner, n);
            left -= n;
        }
        return;
    }
    g.prompts.push(Prompt::Trade { seat, count });
}

pub(crate) fn funds_total(g: &Briarwood) -> u8 {
    g.company.as_ref().map_or(0, |c| Company::total(&c.funds))
}

pub(crate) fn lose_all(g: &mut Briarwood) {
    for owner in crate::FACTIONS {
        let n = g.company.as_ref().map_or(0, |c| c.funds[owner.idx()]);
        lose_funds(g, owner, n);
    }
}

fn lose_funds(g: &mut Briarwood, owner: Faction, n: u8) {
    if n == 0 {
        return;
    }
    if let Some(c) = g.company.as_mut() {
        c.funds[owner.idx()] -= n;
    }
    give_back(g, owner, n);
}

/// The Company's answer to [`Prompt::Trade`]: which funds go.
pub(crate) fn lose(g: &mut Briarwood, funds: &[Faction]) -> RuleResult<()> {
    let Some(Prompt::Trade { count, .. }) = g.prompts.first().cloned() else { return Err(wrong()) };
    if funds.len() != usize::from(count) {
        return Err(err("funds", format!("choose {count} funds to lose")));
    }
    check_funds(g, funds)?;
    g.prompts.remove(0);
    for &f in funds {
        lose_funds(g, f, 1);
    }
    Ok(())
}

// ---- Evening ------------------------------------------------------------------------------------

#[allow(dead_code)]
fn _unused(_: Move) {}
