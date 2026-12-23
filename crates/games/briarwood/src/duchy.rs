//! The Underground Duchy (UW10, Underworld Expansion).

use crate::cards::{GLADE_SUITS, Suit};
use crate::flow::{faction_done, move_warriors};
use crate::{Action, Briarwood, Building, Event, Faces, Faction, Played, Stage, Token, Zone, err};
use agora_core::{Ctx, RuleError, RuleResult, Seat};
use serde::{Deserialize, Serialize};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// UW10.1: a minister's rank (and the crown it takes).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Rank {
    Squire,
    Noble,
    Lord,
}

impl Rank {
    /// Cards revealed to sway a minister of this rank (UW10.5.3).
    pub fn reveals(self) -> usize {
        2 + self as usize
    }
    /// Victory points the crown's space gives (UW10.1).
    pub fn points(self) -> i32 {
        1 + self as i32
    }
}

/// UW10.5.2.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Minister {
    Foremole,
    Captain,
    Marshal,
    Brigadier,
    Banker,
    Mayor,
    DuchessOfMud,
    BaronOfDirt,
    EarlOfStone,
}

pub const MINISTERS: [Minister; 9] = [
    Minister::Foremole,
    Minister::Captain,
    Minister::Marshal,
    Minister::Brigadier,
    Minister::Banker,
    Minister::Mayor,
    Minister::DuchessOfMud,
    Minister::BaronOfDirt,
    Minister::EarlOfStone,
];

impl Minister {
    pub fn rank(self) -> Rank {
        match self {
            Minister::Foremole | Minister::Captain | Minister::Marshal => Rank::Squire,
            Minister::Brigadier | Minister::Banker | Minister::Mayor => Rank::Noble,
            _ => Rank::Lord,
        }
    }
}

/// UW10.4: warrior icons showing, by the citadels on the map (the track's spaces show 1, 2, 2).
pub const CITADEL_ICONS: [u8; 3] = [1, 2, 2];

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Duchy {
    pub warriors: u8,
    /// Still on the Buildings tracks.
    pub citadels: u8,
    pub markets: u8,
    /// Tunnel tokens in the supply.
    pub tunnels: u8,
    pub unswayed: Vec<Minister>,
    pub swayed: Vec<Minister>,
    /// Crowns left on the faction board, by rank.
    pub crowns: [u8; 3],
    pub start: Option<u8>,
    /// Daylight: 0 Assembly, 1 Parliament, 2 Sway (UW10.5).
    pub step: u8,
    /// Assembly actions taken this turn (at most two).
    pub assembly: u8,
    /// Parliament actions taken this turn.
    pub used: Vec<Minister>,
    /// The Brigadier's two moves or two battles: how many, and whether they were battles.
    pub brigade: (u8, bool),
    /// Whether the Duchy has swayed this turn.
    pub swayed_now: bool,
    /// Buildings lost whose Price of Failure is still to be paid (UW10.2.3).
    pub price: u8,
}

impl Duchy {
    pub fn new() -> Self {
        Self {
            warriors: 20,
            citadels: 3,
            markets: 3,
            tunnels: 3,
            unswayed: MINISTERS.to_vec(),
            swayed: vec![],
            crowns: [3; 3],
            start: None,
            step: 0,
            assembly: 0,
            used: vec![],
            brigade: (0, false),
            swayed_now: false,
            price: 0,
        }
    }
}

impl Default for Duchy {
    fn default() -> Self {
        Self::new()
    }
}

impl Briarwood {
    /// UW0.3: the Burrow's glade index, with the Underworld Expansion.
    pub fn burrow(&self) -> Option<u8> {
        self.cfg.underworld.then(|| self.board().glades.len() as u8)
    }

    pub fn citadels_on_map(&self) -> u8 {
        self.glades.iter().map(|g| g.count(Building::Citadel)).sum()
    }

    pub fn markets_on_map(&self) -> u8 {
        self.glades.iter().map(|g| g.count(Building::Market)).sum()
    }

    pub fn tunnels_on_map(&self) -> u8 {
        self.tokens_on_map(Token::Tunnel)
    }

    /// UW10.2: a tunnel in `x` links it to the Burrow.
    pub fn has_tunnel(&self, x: u8) -> bool {
        self.glades.get(x as usize).is_some_and(|g| g.tokens.contains(&Token::Tunnel))
    }
}

// ---- setup (UW10.3) ---------------------------------------------------------------------------

pub(crate) fn auto_corner(g: &mut Briarwood) {
    if let [only] = crate::cult::start_corners(g).as_slice() {
        place_start(g, *only);
    }
}

fn place_start(g: &mut Briarwood, corner: u8) {
    let seat = g.seat_of(Faction::Duchy).unwrap_or(0);
    if let Some(d) = g.duchy.as_mut() {
        d.tunnels -= 1;
        d.start = Some(corner);
    }
    g.glades[corner as usize].tokens.push(Token::Tunnel);
    let n = g.place_warriors(Faction::Duchy, corner, 2);
    g.event(Event::Placed {
        seat,
        glade: corner,
        building: None,
        token: Some(Token::Tunnel),
        warriors: n,
    });
    for x in g.neighbours(corner) {
        let n = g.place_warriors(Faction::Duchy, x, 2);
        g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
    }
    faction_done(g, Faction::Duchy);
}

pub(crate) fn setup_act(g: &mut Briarwood, _seat: Seat, a: &Action) -> RuleResult<()> {
    match a {
        Action::PlaceDuchy { glade } => {
            if !crate::cult::start_corners(g).contains(glade) {
                return Err(err("start_corner", "start in a corner no one else started in"));
            }
            place_start(g, *glade);
            Ok(())
        }
        _ => Err(wrong()),
    }
}

// ---- Birdsong, Daylight, Evening --------------------------------------------------------------

/// UW10.4: one warrior in the Burrow, plus one per icon showing.
pub(crate) fn dawn(g: &mut Briarwood) -> bool {
    let n = 1 + CITADEL_ICONS[..usize::from(g.citadels_on_map().min(3))].iter().sum::<u8>();
    if let Some(burrow) = g.burrow() {
        let seat = g.current().unwrap_or(0);
        let k = g.place_warriors(Faction::Duchy, burrow, n);
        g.event(Event::Placed { seat, glade: burrow, building: None, token: None, warriors: k });
    }
    if let Some(d) = g.duchy.as_mut() {
        d.step = 0;
        d.assembly = 0;
        d.used.clear();
        d.brigade = (0, false);
        d.swayed_now = false;
    }
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::DawnFree;
    }
    true
}

/// UW10.6: revealed cards go back (birds to the discard pile), then crafting may be done.
pub(crate) fn dusk(g: &mut Briarwood) -> bool {
    let Some(seat) = g.current() else { return false };
    for card in g.zones.cards(Zone::Shown).to_vec() {
        match g.face(card) {
            Some(face) if crate::cards::card(face).is_some_and(|d| d.suit == Suit::Bird) => {
                let _ = g.discard_card(Zone::Shown, card, face.0);
            }
            _ => {
                let _ = g.zones.move_card(card, Zone::Shown, Zone::Hand(seat));
            }
        }
    }
    if can_craft(g, seat) {
        if let Some(t) = g.turn.as_mut() {
            t.crafting = true;
        }
        return false;
    }
    if let Some(t) = g.turn.as_mut() {
        t.stage = Stage::Dusk { step: 1 };
    }
    true
}

fn can_craft(g: &Briarwood, seat: Seat) -> bool {
    !g.hand(seat).is_empty()
        && g.glades.iter().any(|gl| gl.count(Building::Citadel) + gl.count(Building::Market) > 0)
}

/// UW10.6.3: cards drawn beyond the first: one per market on the map.
pub fn dusk_draw(g: &Briarwood) -> u8 {
    g.markets_on_map().min(3)
}

/// UW10.2.1: citadels and markets craft alike.
pub fn crafting_pieces(g: &Briarwood, x: u8) -> u8 {
    let gl = &g.glades[x as usize];
    gl.count(Building::Citadel) + gl.count(Building::Market)
}

/// `Next` in Daylight: on to the next step; true when it did (UW10.5).
pub(crate) fn day_next(g: &mut Briarwood) -> bool {
    let Some(d) = g.duchy.as_mut() else { return false };
    if d.step >= 2 {
        return false;
    }
    d.step += 1;
    // Nothing to do in Parliament without a swayed minister.
    if d.step == 1 && d.swayed.is_empty() {
        d.step = 2;
    }
    true
}

// ---- actions ----------------------------------------------------------------------------------

fn kind(a: &Action) -> Option<&'static str> {
    Some(match a {
        Action::Raise { .. } => "raise",
        Action::Burrow => "burrow",
        Action::March { .. } => "move",
        Action::Battle { .. } => "battle",
        Action::Dig { .. } => "dig",
        _ => return None,
    })
}

pub(crate) fn day_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
    _: &mut Ctx,
) -> RuleResult<()> {
    if st != Stage::Day {
        return Err(wrong());
    }
    let step = g.duchy.as_ref().ok_or_else(wrong)?.step;
    match a {
        Action::Sway { minister, cards } => {
            if step != 2 {
                return Err(err("sway_when", "sway at the end of your Daylight"));
            }
            sway(g, seat, *minister, cards, faces)
        }
        Action::Minister { minister, copy, act } => {
            if step != 1 {
                return Err(err("parliament_when", "Parliament comes after the Assembly"));
            }
            parliament(g, seat, *minister, *copy, act.as_deref(), faces)
        }
        _ if kind(a).is_some() => {
            if step != 0 {
                return Err(err("assembly_over", "the Assembly is over"));
            }
            if g.duchy.as_ref().is_some_and(|d| d.assembly >= 2) {
                return Err(err("no_actions", "no actions left"));
            }
            act(g, seat, a, faces, false)?;
            if let Some(d) = g.duchy.as_mut() {
                d.assembly += 1;
            }
            if let Some(t) = g.turn.as_mut() {
                t.crafting = false;
            }
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// One of the basic actions, by the Assembly or by a minister. `any` lets a card match any clearing
/// (the Foremole).
fn act(g: &mut Briarwood, seat: Seat, a: &Action, faces: Faces, any: bool) -> RuleResult<()> {
    match a {
        Action::Raise { card, glade, building } => {
            raise(g, seat, card, *glade, *building, faces, any)
        }
        Action::Burrow => {
            let burrow = g.burrow().ok_or_else(wrong)?;
            if g.supply(Faction::Duchy) == 0 {
                return Err(err("recruit", "no warrior left to place"));
            }
            let n = g.place_warriors(Faction::Duchy, burrow, 1);
            g.event(Event::Placed {
                seat,
                glade: burrow,
                building: None,
                token: None,
                warriors: n,
            });
            Ok(())
        }
        Action::March { moves } => {
            if moves.len() != 1 {
                return Err(err("march", "one move at a time"));
            }
            move_warriors(g, seat, Faction::Duchy, &moves[0])
        }
        Action::Battle { glade, defender } => g.start_battle(seat, *glade, *defender),
        Action::Dig { card, glade, warriors, remove } => {
            dig(g, seat, card, *glade, *warriors, *remove, faces)
        }
        _ => Err(wrong()),
    }
}

/// UW10.5.1.I and the Foremole: a citadel or market in a clearing the Duchy rules.
fn raise(
    g: &mut Briarwood,
    seat: Seat,
    card: &Played,
    glade: u8,
    building: Building,
    faces: Faces,
    any: bool,
) -> RuleResult<()> {
    let def = g.check_played(seat, card, faces)?;
    let burrow = g.burrow();
    let gs = g.glades.get(glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
    if Some(glade) == burrow || !g.rules(seat, glade) {
        return Err(err("raise_rule", "build in a clearing you rule"));
    }
    g.check_place(Faction::Duchy, glade)?;
    if !any && !def.suit.serves(gs.suit) {
        return Err(err("raise_suit", "the card must match the clearing"));
    }
    if g.open_slots(glade) == 0 {
        return Err(err("no_slot", "no open slot there"));
    }
    let d = g.duchy.as_mut().ok_or_else(wrong)?;
    match building {
        Building::Citadel if d.citadels > 0 => d.citadels -= 1,
        Building::Market if d.markets > 0 => d.markets -= 1,
        _ => return Err(err("raise_none", "none of those left to build")),
    }
    g.show_card(seat, card)?;
    g.glades[glade as usize].buildings.push(building);
    g.event(Event::Placed { seat, glade, building: Some(building), token: None, warriors: 0 });
    Ok(())
}

/// UW10.5.1.V.
fn dig(
    g: &mut Briarwood,
    seat: Seat,
    card: &Played,
    glade: u8,
    warriors: u8,
    remove: Option<u8>,
    faces: Faces,
) -> RuleResult<()> {
    let def = g.check_played(seat, card, faces)?;
    let burrow = g.burrow().ok_or_else(wrong)?;
    let gs = g.glades.get(glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
    if glade == burrow || !def.suit.serves(gs.suit) || gs.tokens.contains(&Token::Tunnel) {
        return Err(err("dig_where", "dig in a matching clearing without a tunnel"));
    }
    g.check_place(Faction::Duchy, glade)?;
    let in_burrow = g.glades[burrow as usize].warriors_of(Faction::Duchy);
    if warriors == 0 || warriors > 4 || warriors > in_burrow {
        return Err(err("dig_warriors", "move one to four warriors from the Burrow"));
    }
    let supply = g.duchy.as_ref().ok_or_else(wrong)?.tunnels;
    match (supply, remove) {
        (0, Some(x)) if g.has_tunnel(x) => {
            g.take_token(x, Token::Tunnel);
            if let Some(d) = g.duchy.as_mut() {
                d.tunnels += 1;
            }
        }
        (0, _) => return Err(err("dig_tunnel", "take a tunnel off the map first")),
        (_, Some(_)) => return Err(err("dig_tunnel", "you have a tunnel to place")),
        (_, None) => {}
    }
    g.discard_card(Zone::Hand(seat), card.card, card.face)?;
    if let Some(d) = g.duchy.as_mut() {
        d.tunnels -= 1;
    }
    g.glades[glade as usize].tokens.push(Token::Tunnel);
    g.shift(Faction::Duchy, burrow, glade, warriors);
    g.event(Event::Placed { seat, glade, building: None, token: Some(Token::Tunnel), warriors });
    Ok(())
}

/// UW10.5.2: the action of a swayed minister, once.
fn parliament(
    g: &mut Briarwood,
    seat: Seat,
    minister: Minister,
    copy: Option<Minister>,
    inner: Option<&Action>,
    faces: Faces,
) -> RuleResult<()> {
    let d = g.duchy.as_ref().ok_or_else(wrong)?;
    if !d.swayed.contains(&minister) {
        return Err(err("minister", "that minister isn't swayed"));
    }
    // The Mayor takes the action of any swayed noble or squire.
    let does = match (minister, copy) {
        (Minister::Mayor, Some(c))
            if c != Minister::Mayor && c.rank() != Rank::Lord && d.swayed.contains(&c) =>
        {
            c
        }
        (Minister::Mayor, _) => return Err(err("mayor", "copy a swayed noble or squire")),
        (m, None) => m,
        _ => return Err(err("minister", "only the Mayor copies")),
    };
    let times = if minister == Minister::Brigadier { 2 } else { 1 };
    let spent = d.used.iter().filter(|&&m| m == minister).count();
    if spent >= times && minister != Minister::Brigadier {
        return Err(err("minister_used", "that minister has acted"));
    }
    match does {
        Minister::Foremole => {
            let Some(Action::Raise { .. }) = inner else { return Err(wrong()) };
            act(g, seat, inner.ok_or_else(wrong)?, faces, true)?;
        }
        Minister::Captain => {
            let Some(Action::Battle { .. }) = inner else { return Err(wrong()) };
            act(g, seat, inner.ok_or_else(wrong)?, faces, false)?;
        }
        Minister::Marshal => {
            let Some(Action::March { .. }) = inner else { return Err(wrong()) };
            act(g, seat, inner.ok_or_else(wrong)?, faces, false)?;
        }
        Minister::Brigadier => {
            let battle = matches!(inner, Some(Action::Battle { .. }));
            if !battle && !matches!(inner, Some(Action::March { .. })) {
                return Err(wrong());
            }
            let (n, was) = g.duchy.as_ref().map_or((0, false), |d| d.brigade);
            if n >= 2 || (n == 1 && was != battle) {
                return Err(err("brigadier", "two moves or two battles"));
            }
            act(g, seat, inner.ok_or_else(wrong)?, faces, false)?;
            if let Some(d) = g.duchy.as_mut() {
                d.brigade = (n + 1, battle);
            }
            if n + 1 < 2 {
                // Not used up yet: it may act once more.
                return Ok(());
            }
        }
        Minister::Banker => {
            let Some(Action::Bank { cards }) = inner else { return Err(wrong()) };
            bank(g, seat, cards, faces)?;
        }
        Minister::DuchessOfMud => {
            if g.tunnels_on_map() == 3 {
                g.score(seat, 2);
            }
        }
        Minister::BaronOfDirt => g.score(seat, i32::from(g.markets_on_map())),
        Minister::EarlOfStone => g.score(seat, i32::from(g.citadels_on_map())),
        Minister::Mayor => return Err(wrong()),
    }
    if let Some(d) = g.duchy.as_mut() {
        d.used.push(minister);
    }
    Ok(())
}

/// The Banker: spend cards of one suit for as many points.
fn bank(g: &mut Briarwood, seat: Seat, cards: &[Played], faces: Faces) -> RuleResult<()> {
    if cards.is_empty() {
        return Err(err("bank", "spend at least one card"));
    }
    let mut suit = None;
    for p in cards {
        let def = g.check_played(seat, p, faces)?;
        if suit.is_some_and(|s| s != def.suit) {
            return Err(err("bank_suit", "spend cards of one suit"));
        }
        suit = Some(def.suit);
    }
    for p in cards {
        g.discard_card(Zone::Hand(seat), p.card, p.face)?;
    }
    g.score(seat, cards.len() as i32);
    Ok(())
}

/// UW10.5.3: reveal the minister's cards, each in a clearing with a Duchy piece of its suit.
fn sway(
    g: &mut Briarwood,
    seat: Seat,
    minister: Minister,
    cards: &[Played],
    faces: Faces,
) -> RuleResult<()> {
    let d = g.duchy.as_ref().ok_or_else(wrong)?;
    if d.swayed_now {
        return Err(err("sway_once", "you sway once a turn"));
    }
    if !d.unswayed.contains(&minister) {
        return Err(err("minister", "that minister is already swayed"));
    }
    let rank = minister.rank();
    if d.crowns[rank as usize] == 0 {
        return Err(err("crown", "no crown of that rank is left"));
    }
    if cards.len() != rank.reveals() {
        return Err(err("sway_cards", format!("reveal {} cards", rank.reveals())));
    }
    // One clearing per card, matching its suit (a bird card fits any).
    let burrow = g.burrow();
    let mut per_suit = [0usize; 3];
    let mut total = 0usize;
    for (x, gs) in g.glades.iter().enumerate() {
        if Some(x as u8) == burrow || !g.has_pieces(x as u8, Faction::Duchy) {
            continue;
        }
        total += 1;
        if let Some(i) = GLADE_SUITS.iter().position(|&s| s == gs.suit) {
            per_suit[i] += 1;
        }
    }
    let mut need = [0usize; 3];
    let mut birds = 0usize;
    let mut seen = vec![];
    for p in cards {
        if seen.contains(&p.card) {
            return Err(err("sway_cards", "each card once"));
        }
        seen.push(p.card);
        let def = g.check_played(seat, p, faces)?;
        match GLADE_SUITS.iter().position(|&s| s == def.suit) {
            Some(i) => need[i] += 1,
            None => birds += 1,
        }
    }
    let spare = total - per_suit.iter().zip(need).map(|(&c, n)| c.min(n)).sum::<usize>();
    if need.iter().zip(per_suit).any(|(&n, c)| n > c) || birds > spare {
        return Err(err("sway_clearings", "each card needs its own clearing with your pieces"));
    }
    for p in cards {
        g.show_card(seat, p)?;
    }
    if let Some(d) = g.duchy.as_mut() {
        d.unswayed.retain(|&m| m != minister);
        d.swayed.push(minister);
        d.crowns[rank as usize] -= 1;
        d.swayed_now = true;
    }
    g.event(Event::Swayed { seat, minister });
    g.score(seat, rank.points());
    Ok(())
}

// ---- Price of Failure (UW10.2.3) --------------------------------------------------------------

/// Pays one owed Price of Failure: the minister of highest rank goes back, its crown leaves the
/// game, and a random card is discarded. Returns whether the table has to work now.
pub(crate) fn pay_price(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    let Some(seat) = g.seat_of(Faction::Duchy) else { return false };
    if g.duchy.as_ref().is_none_or(|d| d.price == 0) {
        return false;
    }
    let Some(d) = g.duchy.as_mut() else { return false };
    d.price -= 1;
    if let Some(&m) = d.swayed.iter().max_by_key(|m| (m.rank(), std::cmp::Reverse(**m))) {
        d.swayed.retain(|&x| x != m);
        d.unswayed.push(m);
        // The crown is gone for good: nothing returns to the board.
        g.event(Event::Failed { seat, minister: m });
    }
    crate::flow::discard_random(g, seat, ctx)
}

/// What a removal of Duchy buildings sets off (called from `remove`).
pub(crate) fn lost_buildings(g: &mut Briarwood) {
    if let Some(d) = g.duchy.as_mut() {
        d.price += 1;
    }
}

/// Setup choices a bot tries.
pub(crate) fn setup_candidates(g: &Briarwood, v: &mut Vec<Action>) {
    v.extend(crate::cult::start_corners(g).into_iter().map(|glade| Action::PlaceDuchy { glade }));
}
