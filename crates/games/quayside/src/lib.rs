//! Quayside: an original trading game in a harbour town. Rules: `RULES.md`; tests cite them as
//! `R<n>`.

pub mod bot;
pub mod map;
pub mod rules;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, distinct, rule_error as err,
    trade::{self, Offer as _, Offers},
};
use map::LOTS;
use rules::{
    Business, CARDS, Kind, LotState, START_MONEY, YEARS, businesses, deeds, income, kind,
    tiles_drawn, trade_of,
};
use serde::{Deserialize, Serialize};

/// One tile from `hand` for each trade in `trades` (a multiset), or `None` if it lacks one.
pub fn pick_tiles(
    hand: &[CardRef],
    trades: &[u8],
    trade: impl Fn(CardRef) -> Option<u8>,
) -> Option<Vec<CardRef>> {
    let mut out: Vec<CardRef> = Vec::new();
    for &t in trades {
        let c = hand.iter().copied().find(|&c| trade(c) == Some(t) && !out.contains(&c))?;
        out.push(c);
    }
    Some(out)
}

/// R5.8
pub const MAX_OFFERS_PER_YEAR: u8 = 30;
pub const MAX_OPEN_OFFERS: usize = 6;
pub const MAX_BUNDLE: usize = 20;
/// R5.7
pub const MAX_SAY_PER_YEAR: u8 = 30;
pub const MAX_SAY_CHARS: usize = 200;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// Override the number of years (1..=`YEARS`, default `YEARS`). Used by the tutorial.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub years: Option<u8>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    DeedPile,
    /// Deeds dealt this year, not yet kept.
    Deeds(Seat),
    /// Kept deeds (R3.3): out of the game.
    DeedsUsed,
    TilePile,
    Tiles(Seat),
    Built,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    /// Waiting for the deed shuffle and private deal.
    Dealing,
    /// R3.2: sealed.
    Keeping {
        kept: SeatSet,
    },
    /// Waiting for the year's tiles to be shown.
    Drawing,
    Trading,
    Building,
    Finished,
}

/// One side of an offer.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bundle {
    pub lots: Vec<u8>,
    pub tiles: Vec<CardRef>,
    pub money: u32,
    /// Only in what an offer to anyone asks for: tiles of these trades, from whoever takes it.
    pub trades: Vec<u8>,
}

impl Bundle {
    pub fn is_empty(&self) -> bool {
        self.lots.is_empty() && self.tiles.is_empty() && self.money == 0 && self.trades.is_empty()
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    pub id: u32,
    pub from: Seat,
    /// `None`: anyone may take it, and `from` chooses among the takers (R5.2).
    pub to: Option<Seat>,
    /// What `from` gives.
    pub give: Bundle,
    /// What `from` wants from `to` (from anyone: only money and `trades`).
    pub take: Bundle,
    /// For an offer to anyone: who would take it, with the tiles they'd give.
    pub takers: Vec<Taker>,
    /// For an offer to anyone: who refused it.
    pub declined: Vec<Seat>,
}

/// Someone who'd take an offer to anyone, with the tiles they'd give.
pub type Taker = trade::Taker<Vec<CardRef>>;

impl trade::Offer for Offer {
    type Give = Vec<CardRef>;
    fn id(&self) -> u32 {
        self.id
    }
    fn from(&self) -> Seat {
        self.from
    }
    fn to(&self) -> Option<Seat> {
        self.to
    }
    fn takers(&self) -> &[Taker] {
        &self.takers
    }
    fn takers_mut(&mut self) -> &mut Vec<Taker> {
        &mut self.takers
    }
    fn declined(&self) -> &[Seat] {
        &self.declined
    }
    fn declined_mut(&mut self) -> &mut Vec<Seat> {
        &mut self.declined
    }
}

impl Offer {
    /// What `seat` gives if it takes this: the money asked, and `tiles` for the trades asked.
    pub fn ask(&self, tiles: &[CardRef]) -> Bundle {
        match self.to {
            Some(_) => self.take.clone(),
            None => Bundle { money: self.take.money, tiles: tiles.to_vec(), ..Bundle::default() },
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// R3.2
    Keep {
        deeds: Vec<CardRef>,
    },
    /// R5.2: `to` is one player, or anyone (`None`).
    Offer {
        to: Option<Seat>,
        give: Bundle,
        take: Bundle,
    },
    /// R5.2: trade, or for an offer to anyone, put your name down as a taker (`tiles`: yours,
    /// one for each trade it asks for).
    Accept {
        id: u32,
        tiles: Vec<CardRef>,
    },
    /// R5.2: turn it down (a taker of an offer to anyone backs out).
    Decline {
        id: u32,
    },
    /// R5.2: the sender of an offer to anyone trades with one of its takers.
    Choose {
        id: u32,
        seat: Seat,
    },
    Withdraw {
        id: u32,
    },
    /// R5.7
    Say {
        text: String,
    },
    /// R6.1: everything this seat builds this year, as one sealed choice (empty: nothing).
    Build {
        shops: Vec<Shop>,
    },
    /// R5.5
    Done,
}

/// One shop to build: a tile from hand on an empty lot this seat owns (R6.1).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Shop {
    pub lot: u8,
    pub tile: CardRef,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    pub year: u8,
    pub seat: Seat,
    pub text: String,
}

/// A deal that happened (for the log panel).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Deal {
    pub year: u8,
    pub offer: Offer,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Quayside {
    seats: u8,
    zones: Zones<Zone>,
    phase: Phase,
    /// 0-based; the game ends after year `YEARS - 1`.
    year: u8,
    lots: Vec<LotState>,
    money: Vec<u32>,
    done: SeatSet,
    offers: Offers<Offer>,
    next_offer: u32,
    offers_made: Vec<u8>,
    said: Vec<u8>,
    chat: Vec<Line>,
    deals: Vec<Deal>,
    /// Income paid to each seat, per year.
    history: Vec<Vec<u32>>,
    outcome: Option<Standings>,
    /// Optional shorter game length (excluded from state serialization so default replays match).
    #[serde(skip, default)]
    years_override: Option<u8>,
}

impl Quayside {
    pub fn years(&self) -> u8 {
        self.years_override.unwrap_or(YEARS)
    }
    pub fn phase(&self) -> &Phase {
        &self.phase
    }

    pub fn zones(&self) -> &Zones<Zone> {
        &self.zones
    }

    pub fn seats(&self) -> u8 {
        self.seats
    }

    pub fn year(&self) -> u8 {
        self.year
    }

    pub fn lots(&self) -> &[LotState] {
        &self.lots
    }

    pub fn money(&self) -> &[u32] {
        &self.money
    }

    pub fn offers(&self) -> &[Offer] {
        &self.offers
    }

    pub fn offers_made(&self, seat: Seat) -> u8 {
        self.offers_made.get(seat as usize).copied().unwrap_or(0)
    }

    pub fn is_done(&self, seat: Seat) -> bool {
        self.done.contains(seat)
    }

    pub fn history(&self) -> &[Vec<u32>] {
        &self.history
    }

    pub fn deals(&self) -> &[Deal] {
        &self.deals
    }

    /// Tile cards in a seat's hand.
    pub fn tiles(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Tiles(seat))
    }

    /// Deeds dealt to a seat this year and not yet kept.
    pub fn deeds(&self, seat: Seat) -> &[CardRef] {
        self.zones.cards(Zone::Deeds(seat))
    }

    /// (dealt, kept) this year: R3.1.
    pub fn deed_counts(&self) -> (usize, usize) {
        deeds(self.seats, self.year)
    }

    /// Empty lots this seat owns.
    pub fn empty_lots(&self, seat: Seat) -> Vec<u8> {
        (0..LOTS as u8)
            .filter(|&l| {
                let s = self.lots[l as usize];
                s.owner == Some(seat) && s.shop.is_none()
            })
            .collect()
    }

    /// Shops this seat has on the board (R8.2 tie-break).
    pub fn shops(&self, seat: Seat) -> u32 {
        self.lots.iter().filter(|l| l.owner == Some(seat) && l.shop.is_some()).count() as u32
    }

    /// R6.3: a seat with no tile or no empty lot can't build.
    fn can_build(&self, seat: Seat) -> bool {
        !self.tiles(seat).is_empty() && !self.empty_lots(seat).is_empty()
    }

    fn all(&self) -> SeatSet {
        SeatSet::all(self.seats)
    }

    /// R5.3: `seat` holds everything in `b` right now.
    pub fn holds(&self, seat: Seat, b: &Bundle) -> bool {
        b.money <= self.money.get(seat as usize).copied().unwrap_or(0)
            && b.lots
                .iter()
                .all(|&l| self.lots.get(l as usize).is_some_and(|s| s.owner == Some(seat)))
            && b.tiles.iter().all(|&t| self.zones.contains(Zone::Tiles(seat), t))
    }

    /// R3.1: shuffle the deed pile and deal this year's deeds privately.
    fn start_year(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let (dealt, _) = self.deed_counts();
        ctx.shuffle(self.zones.cards(Zone::DeedPile).to_vec());
        for s in 0..self.seats {
            let cards = self.zones.deal(Zone::DeedPile, Zone::Deeds(s), dealt)?;
            ctx.reveal_to(s, cards);
        }
        self.offers_made = vec![0; self.seats as usize];
        self.said = vec![0; self.seats as usize];
        self.phase = Phase::Dealing;
        Ok(())
    }

    fn apply_keep(
        &mut self,
        seat: Seat,
        cards: &[CardRef],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Phase::Keeping { mut kept } = self.phase else { return Err(RuleError::wrong_phase()) };
        for &c in cards {
            let lot = match pk.get(c).map(kind) {
                Some(Kind::Deed(lot)) => lot,
                _ => return Err(err("not_a_deed", "kept cards must be shown deeds")),
            };
            self.lots[lot as usize].owner = Some(seat); // R3.3
            self.zones.move_card(c, Zone::Deeds(seat), Zone::DeedsUsed)?;
        }
        kept.insert(seat);
        self.phase = Phase::Keeping { kept };
        if kept != self.all() {
            return Ok(());
        }
        // R3.4, R4.2
        let n = tiles_drawn(self.seats, self.year);
        let mut drawn = Vec::new();
        for s in 0..self.seats {
            self.zones.move_all(Zone::Deeds(s), Zone::DeedPile);
            let take = n.min(self.zones.len(Zone::TilePile));
            drawn.extend(self.zones.deal(Zone::TilePile, Zone::Tiles(s), take)?);
        }
        if drawn.is_empty() {
            self.phase = Phase::Trading;
            self.done = SeatSet::EMPTY;
        } else {
            ctx.reveal_public(drawn);
            self.phase = Phase::Drawing;
        }
        Ok(())
    }

    /// Checks everything about a trading action that doesn't change state.
    fn check_trade(&self, seat: Seat, action: &Action, pk: &PublicKnowledge) -> RuleResult<()> {
        match action {
            Action::Offer { to, give, take } => {
                if to.is_some_and(|to| to == seat || to >= self.seats) {
                    return Err(err("bad_partner", "offer to another player"));
                }
                if give.is_empty() && take.is_empty() {
                    return Err(err("empty_offer", "an offer must move something"));
                }
                let asks_anyone = take.lots.is_empty() && take.tiles.is_empty();
                if !give.trades.is_empty() || (to.is_some() && !take.trades.is_empty()) {
                    return Err(err("bad_ask", "ask for tiles by trade only from anyone"));
                }
                if to.is_none() && !asks_anyone {
                    return Err(err("bad_ask", "ask anyone only for money or tiles of a trade"));
                }
                if take.trades.iter().any(|&t| t as usize >= rules::TRADES) {
                    return Err(err("bad_trade", "no such trade"));
                }
                for b in [give, take] {
                    if b.lots.len() > MAX_BUNDLE
                        || b.tiles.len() > MAX_BUNDLE
                        || b.trades.len() > MAX_BUNDLE
                    {
                        return Err(err(
                            "too_large",
                            "an offer moves at most 20 lots and 20 tiles each way",
                        ));
                    }
                    if !distinct(&b.lots) || !distinct(&b.tiles) {
                        return Err(err("duplicate", "each lot and tile once"));
                    }
                }
                if !self.holds(seat, give) {
                    return Err(err("not_yours", "you can only offer what you own"));
                }
                if to.is_some_and(|to| !self.holds(to, take)) {
                    return Err(err("not_theirs", "you can only ask for what they own"));
                }
                if self.offers_made(seat) >= MAX_OFFERS_PER_YEAR {
                    return Err(err("offer_limit", "that's 30 offers this year"));
                }
                if self.offers.open_from(seat) >= MAX_OPEN_OFFERS {
                    return Err(err("open_limit", "withdraw an offer first (6 open at most)"));
                }
                Ok(())
            }
            Action::Accept { id, tiles } => {
                let o = self.offers.check_accept(seat, *id)?;
                if o.to.is_some() && !tiles.is_empty() {
                    return Err(err("wrong_tiles", "a direct offer names its tiles already"));
                }
                if o.to.is_none() {
                    let mut got: Vec<Option<u8>> =
                        tiles.iter().map(|&c| pk.get(c).and_then(trade_of)).collect();
                    let mut asked: Vec<Option<u8>> =
                        o.take.trades.iter().map(|&t| Some(t)).collect();
                    got.sort_unstable();
                    asked.sort_unstable();
                    if !distinct(tiles) || got != asked {
                        return Err(err("wrong_tiles", "give one tile of each trade asked for"));
                    }
                }
                // Unreachable for direct offers while stale offers are pruned after every deal
                // (R5.3); kept so a future change to that can't move what a player no longer owns.
                if !self.holds(o.from, &o.give) || !self.holds(seat, &o.ask(tiles)) {
                    return Err(err("stale_offer", "that offer can't be met any more"));
                }
                Ok(())
            }
            Action::Decline { id } => self.offers.check_decline(seat, *id),
            Action::Choose { id, seat: who } => {
                let (o, t) = self.offers.check_choose(seat, *id, *who)?;
                if !self.holds(o.from, &o.give) || !self.holds(*who, &o.ask(&t.give)) {
                    return Err(err("stale_offer", "that offer can't be met any more"));
                }
                Ok(())
            }
            Action::Withdraw { id } => self.offers.check_withdraw(seat, *id),
            Action::Say { text } => {
                let n = text.trim().chars().count();
                if n == 0 || n > MAX_SAY_CHARS {
                    return Err(err("bad_text", "say something, 200 characters at most"));
                }
                if self.said.get(seat as usize).copied().unwrap_or(0) >= MAX_SAY_PER_YEAR {
                    return Err(err("say_limit", "that's 30 messages this year"));
                }
                Ok(())
            }
            Action::Done if self.done.contains(seat) => Err(err("already_done", "already done")),
            Action::Done => Ok(()),
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn apply_trade(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.check_trade(seat, action, pk)?;
        match action {
            Action::Offer { to, give, take } => {
                self.offers.push(Offer {
                    id: self.next_offer,
                    from: seat,
                    to: *to,
                    give: give.clone(),
                    take: take.clone(),
                    takers: Vec::new(),
                    declined: Vec::new(),
                });
                self.next_offer += 1;
                self.offers_made[seat as usize] += 1;
                self.done.remove(seat); // R5.5
            }
            Action::Accept { id, tiles } => {
                let o = self.offers.find(*id)?;
                if o.to.is_none() {
                    let from = o.from;
                    self.offers.take(*id, Taker { seat, give: tiles.clone() });
                    self.done.remove(seat); // R5.5
                    self.done.remove(from);
                } else {
                    self.deal(*id, seat, &[])?;
                }
            }
            Action::Choose { id, seat: who } => {
                let tiles = self.offers.check_choose(seat, *id, *who)?.1.give.clone();
                self.deal(*id, *who, &tiles)?;
            }
            Action::Decline { id } => self.offers.decline(seat, *id),
            Action::Withdraw { id } => self.offers.withdraw(*id),
            Action::Say { text } => {
                self.said[seat as usize] += 1;
                self.chat.push(Line { year: self.year, seat, text: text.trim().to_string() });
            }
            Action::Done => {
                self.done.insert(seat);
                if self.done == self.all() {
                    return self.start_building(ctx); // R5.6
                }
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }

    /// Offer `id` goes through with `to` (who gives `tiles` for an offer to anyone).
    fn deal(&mut self, id: u32, to: Seat, tiles: &[CardRef]) -> RuleResult<()> {
        let o = self.offers.remove(id).ok_or_else(RuleError::wrong_phase)?;
        let take = o.ask(tiles);
        self.transfer(o.from, to, &o.give)?;
        self.transfer(to, o.from, &take)?;
        self.done.remove(o.from); // R5.5
        self.done.remove(to);
        // R5.3: drop offers (and takers) that can no longer be met.
        let mut offers = std::mem::take(&mut self.offers);
        offers.prune(
            |x| self.holds(x.from, &x.give) && x.to.is_none_or(|t| self.holds(t, &x.take)),
            |x, t| self.holds(t.seat, &x.ask(&t.give)),
        );
        self.offers = offers;
        let offer = Offer { to: Some(to), take, takers: Vec::new(), declined: Vec::new(), ..o };
        self.deals.push(Deal { year: self.year, offer });
        Ok(())
    }

    fn transfer(&mut self, from: Seat, to: Seat, b: &Bundle) -> RuleResult<()> {
        for &l in &b.lots {
            self.lots[l as usize].owner = Some(to); // R5.4
        }
        for &t in &b.tiles {
            self.zones.move_card(t, Zone::Tiles(from), Zone::Tiles(to))?;
        }
        self.money[from as usize] -= b.money;
        self.money[to as usize] += b.money;
        Ok(())
    }

    fn start_building(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        self.offers.clear(); // R5.6
        self.phase = Phase::Building;
        self.done = (0..self.seats).filter(|&s| !self.can_build(s)).collect(); // R6.3
        if self.done == self.all() {
            return self.end_year(ctx);
        }
        Ok(())
    }

    fn apply_build(
        &mut self,
        seat: Seat,
        shops: &[Shop],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.check_build(seat, shops, pk)?;
        for s in shops {
            let trade = self.check_place(seat, s.lot, s.tile, pk)?;
            self.lots[s.lot as usize].shop = Some(trade);
            self.zones.move_card(s.tile, Zone::Tiles(seat), Zone::Built)?;
        }
        self.apply_build_done(seat, ctx)
    }

    /// R6.1: every shop is checked on its own, and no lot or tile is named twice.
    fn check_build(&self, seat: Seat, shops: &[Shop], pk: &PublicKnowledge) -> RuleResult<()> {
        let lots: Vec<u8> = shops.iter().map(|s| s.lot).collect();
        let tiles: Vec<CardRef> = shops.iter().map(|s| s.tile).collect();
        if !distinct(&lots) || !distinct(&tiles) {
            return Err(err("twice", "a lot or tile is named twice"));
        }
        for s in shops {
            self.check_place(seat, s.lot, s.tile, pk)?;
        }
        Ok(())
    }

    fn check_place(
        &self,
        seat: Seat,
        lot: u8,
        tile: CardRef,
        pk: &PublicKnowledge,
    ) -> RuleResult<u8> {
        if self.done.contains(seat) {
            return Err(err("already_done", "you're done building"));
        }
        let state = self.lots.get(lot as usize).ok_or_else(|| err("no_lot", "no such lot"))?;
        if state.owner != Some(seat) {
            return Err(err("not_your_lot", "build only on lots you own"));
        }
        if state.shop.is_some() {
            return Err(err("built", "that lot already has a shop")); // R6.2
        }
        if !self.zones.contains(Zone::Tiles(seat), tile) {
            return Err(err("not_your_tile", "that tile isn't in your hand"));
        }
        pk.get(tile).and_then(trade_of).ok_or_else(|| err("not_a_tile", "that isn't a shown tile"))
    }

    fn apply_build_done(&mut self, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        self.done.insert(seat);
        if self.done == self.all() {
            return self.end_year(ctx);
        }
        Ok(())
    }

    /// R7, R8: pay income, then end the game or start the next year.
    fn end_year(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        let paid = income(&self.lots, self.seats);
        for (m, p) in self.money.iter_mut().zip(&paid) {
            *m += p;
        }
        self.history.push(paid);
        self.done = SeatSet::EMPTY;
        if self.year + 1 >= self.years() {
            self.outcome = Some(self.standings());
            self.phase = Phase::Finished;
            return Ok(());
        }
        self.year += 1;
        self.start_year(ctx)
    }

    /// R8.2
    pub fn standings(&self) -> Standings {
        let shops: Vec<u32> = (0..self.seats).map(|s| self.shops(s)).collect();
        rules::rank(&self.money, &shops)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TileCard {
    pub card: CardRef,
    pub trade: Option<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeedCard {
    pub card: CardRef,
    /// 0-based lot index.
    pub lot: Option<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: &'static str,
    pub seats: u8,
    /// 0-based.
    pub year: u8,
    pub years: u8,
    /// Deeds dealt and kept this year.
    pub deal: usize,
    pub keep: usize,
    pub kept: Vec<bool>,
    pub lots: Vec<LotState>,
    pub tiles: Vec<Vec<TileCard>>,
    /// R9.1: in the log anyway; the table shows only your own.
    pub money: Vec<u32>,
    /// What each seat would earn if the year ended now.
    pub income: Vec<u32>,
    pub businesses: Vec<Business>,
    pub shops: Vec<u32>,
    pub done: Vec<bool>,
    pub offers: Vec<Offer>,
    pub offers_left: Vec<u8>,
    /// The trade of every tile that has been shown (by card slot), so offers and past deals can
    /// name tiles wherever they are now.
    pub tile_trades: Vec<(CardRef, u8)>,
    pub says_left: Vec<u8>,
    pub chat: Vec<Line>,
    pub deals: Vec<Deal>,
    pub history: Vec<Vec<u32>>,
    pub deeds_left: usize,
    pub tiles_left: usize,
    pub outcome: Option<Standings>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    /// Deeds dealt this year and not kept yet.
    pub deeds: Vec<DeedCard>,
}

impl Game for Quayside {
    const ID: &'static str = "quayside";
    const SEATS: (u8, u8) = (3, 5);
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        (0..CARDS as u16).map(CardId).collect()
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(Self::SEATS.0..=Self::SEATS.1).contains(&seats) {
            return Err(err("seats", "Quayside is for 3 to 5 players")); // R1.1
        }
        if let Some(y) = cfg.years
            && !(1..=YEARS).contains(&y)
        {
            return Err(err("years", format!("years must be 1 to {YEARS}")));
        }
        let mut zones = Zones::new(Zone::DeedPile, CARDS as u16);
        for c in LOTS..CARDS {
            zones.move_card(CardRef(c as u16), Zone::DeedPile, Zone::TilePile)?;
        }
        ctx.shuffle(zones.cards(Zone::TilePile).to_vec()); // R4.1
        let mut game = Self {
            seats,
            zones,
            phase: Phase::Dealing,
            year: 0,
            lots: vec![LotState::default(); LOTS],
            money: vec![START_MONEY; seats as usize],
            done: SeatSet::EMPTY,
            offers: Offers::default(),
            next_offer: 0,
            offers_made: vec![0; seats as usize],
            said: vec![0; seats as usize],
            chat: Vec::new(),
            deals: Vec::new(),
            history: Vec::new(),
            outcome: None,
            years_override: cfg.years,
        };
        game.start_year(ctx)?;
        Ok(game)
    }

    fn active_seats(&self) -> SeatSet {
        match self.phase {
            Phase::Keeping { kept } => self.all().iter().filter(|&s| !kept.contains(s)).collect(),
            Phase::Trading => self.all(), // R5.1: anyone may deal, done or not
            Phase::Building => self.all().iter().filter(|&s| !self.done.contains(s)).collect(),
            Phase::Dealing | Phase::Drawing | Phase::Finished => SeatSet::EMPTY,
        }
    }

    fn waiting(&self) -> SeatSet {
        match self.phase {
            Phase::Trading => self.all().iter().filter(|&s| !self.done.contains(s)).collect(),
            _ => self.active_seats(),
        }
    }

    fn sealed(&self) -> bool {
        matches!(self.phase, Phase::Keeping { .. } | Phase::Building) // R3.2, R6.1
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        match (&self.phase, action) {
            (Phase::Keeping { .. }, Action::Keep { deeds }) => {
                let (_, keep) = self.deed_counts();
                if deeds.len() != keep || !distinct(deeds) {
                    return Err(err("keep_count", format!("keep exactly {keep} different deeds")));
                }
                if !deeds.iter().all(|&c| self.zones.contains(Zone::Deeds(seat), c)) {
                    return Err(err("not_your_deed", "keep only deeds dealt to you"));
                }
                Ok(deeds.clone())
            }
            (Phase::Trading, a) => self.check_trade(seat, a, pk).map(|()| vec![]),
            (Phase::Building, Action::Build { shops }) => {
                self.check_build(seat, shops, pk).map(|()| vec![])
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        match (&self.phase, action) {
            (Phase::Keeping { .. }, Action::Keep { deeds }) => {
                let deeds = deeds.clone();
                self.apply_keep(seat, &deeds, pk, ctx)
            }
            (Phase::Trading, a) => self.apply_trade(seat, a, pk, ctx),
            (Phase::Building, Action::Build { shops }) => {
                let shops = shops.clone();
                self.apply_build(seat, &shops, pk, ctx)
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn resolve(&mut self, _: &[Resolved], _: &PublicKnowledge, _: &mut Ctx) -> RuleResult<()> {
        match self.phase {
            Phase::Dealing => self.phase = Phase::Keeping { kept: SeatSet::EMPTY },
            Phase::Drawing => {
                self.phase = Phase::Trading;
                self.done = SeatSet::EMPTY;
            }
            _ => return Err(err("unexpected_resolution", "nothing was pending")),
        }
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        let n = self.seats as usize;
        let (deal, keep) = self.deed_counts();
        PublicView {
            phase: match self.phase {
                Phase::Dealing => "dealing",
                Phase::Keeping { .. } => "keeping",
                Phase::Drawing => "drawing",
                Phase::Trading => "trading",
                Phase::Building => "building",
                Phase::Finished => "finished",
            },
            seats: self.seats,
            year: self.year,
            years: self.years(),
            deal,
            keep,
            kept: (0..self.seats)
                .map(|s| matches!(self.phase, Phase::Keeping { kept } if kept.contains(s)))
                .collect(),
            lots: self.lots.clone(),
            tiles: (0..self.seats)
                .map(|s| {
                    let mut v: Vec<TileCard> = self
                        .tiles(s)
                        .iter()
                        .map(|&c| TileCard { card: c, trade: pk.get(c).and_then(trade_of) })
                        .collect();
                    v.sort_by_key(|t| (t.trade, t.card));
                    v
                })
                .collect(),
            money: self.money.clone(),
            income: income(&self.lots, self.seats),
            businesses: businesses(&self.lots),
            shops: (0..self.seats).map(|s| self.shops(s)).collect(),
            done: (0..self.seats).map(|s| self.done.contains(s)).collect(),
            offers: self.offers.to_vec(),
            tile_trades: (LOTS..CARDS)
                .map(|c| CardRef(c as u16))
                .filter_map(|c| pk.get(c).and_then(trade_of).map(|t| (c, t)))
                .collect(),
            offers_left: (0..n).map(|s| MAX_OFFERS_PER_YEAR - self.offers_made[s]).collect(),
            says_left: (0..n).map(|s| MAX_SAY_PER_YEAR - self.said[s]).collect(),
            chat: self.chat.clone(),
            deals: self.deals.clone(),
            history: self.history.clone(),
            deeds_left: self.zones.len(Zone::DeedPile),
            tiles_left: self.zones.len(Zone::TilePile),
            outcome: self.outcome.clone(),
        }
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        let mut deeds: Vec<DeedCard> = self
            .deeds(sk.seat)
            .iter()
            .map(|&c| DeedCard {
                card: c,
                lot: match sk.get(c).map(kind) {
                    Some(Kind::Deed(l)) => Some(l),
                    _ => None,
                },
            })
            .collect();
        deeds.sort_by_key(|d| (d.lot, d.card));
        PrivateView { seat: sk.seat, deeds }
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        let seat = sk.seat;
        if !self.active_seats().contains(seat) {
            return vec![];
        }
        match self.phase {
            Phase::Keeping { .. } => {
                let (_, keep) = self.deed_counts();
                combinations(self.deeds(seat), keep)
                    .into_iter()
                    .map(|deeds| Action::Keep { deeds })
                    .collect()
            }
            Phase::Trading => {
                let mut out = Vec::new();
                if !self.done.contains(seat) {
                    out.push(Action::Done);
                }
                for o in self.offers.iter().filter(|o| o.open_to(seat)) {
                    if o.taker(seat).is_some() {
                        out.push(Action::Decline { id: o.id });
                        continue;
                    }
                    let tiles = match o.to {
                        Some(_) => Some(Vec::new()),
                        None => pick_tiles(self.tiles(seat), &o.take.trades, |c| {
                            sk.get(c).and_then(trade_of)
                        }),
                    };
                    if let Some(tiles) = tiles
                        && self.holds(o.from, &o.give)
                        && self.holds(seat, &o.ask(&tiles))
                    {
                        out.push(Action::Accept { id: o.id, tiles });
                    }
                    if !o.declined.contains(&seat) {
                        out.push(Action::Decline { id: o.id });
                    }
                }
                for o in self.offers.iter().filter(|o| o.from == seat) {
                    out.extend(o.takers.iter().map(|t| Action::Choose { id: o.id, seat: t.seat }));
                }
                out
            }
            Phase::Building => {
                // A hint: building nothing, or one shop. Any set of these is legal together.
                let mut out = vec![Action::Build { shops: vec![] }];
                let mut seen = Vec::new();
                for &tile in self.tiles(seat) {
                    let Some(trade) = sk.get(tile).and_then(trade_of) else { continue };
                    if seen.contains(&trade) {
                        continue;
                    }
                    seen.push(trade);
                    for lot in self.empty_lots(seat) {
                        out.push(Action::Build { shops: vec![Shop { lot, tile }] });
                    }
                }
                out
            }
            _ => vec![],
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let Some(out) = &self.outcome else { return Vec::new() };
        let mut got = Vec::new();
        if out.winners().any(|s| s == seat) {
            got.push("quayside.win");
        }
        if businesses(&self.lots)
            .iter()
            .any(|b| b.owner == seat && b.lots.len() >= rules::full_size(b.trade) as usize)
        {
            got.push("quayside.full");
        }
        let partners = (0..self.seats).filter(|&o| {
            o != seat
                && self.deals.iter().any(|d| {
                    (d.offer.from == seat && d.offer.to == Some(o))
                        || (d.offer.from == o && d.offer.to == Some(seat))
                })
        });
        if self.seats > 1 && partners.count() == self.seats as usize - 1 {
            got.push("quayside.dealer");
        }
        let mine = self.shops(seat);
        if mine > 0 && (0..self.seats).all(|o| o == seat || self.shops(o) < mine) {
            got.push("quayside.shops");
        }
        got
    }
}

/// Every way to pick `k` of `items`, in order.
fn combinations(items: &[CardRef], k: usize) -> Vec<Vec<CardRef>> {
    let mut out = Vec::new();
    let mut pick = Vec::with_capacity(k);
    fn go(
        items: &[CardRef],
        k: usize,
        start: usize,
        pick: &mut Vec<CardRef>,
        out: &mut Vec<Vec<CardRef>>,
    ) {
        if pick.len() == k {
            out.push(pick.clone());
            return;
        }
        for i in start..items.len() {
            pick.push(items[i]);
            go(items, k, i + 1, pick, out);
            pick.pop();
        }
    }
    go(items, k, 0, &mut pick, &mut out);
    out
}
