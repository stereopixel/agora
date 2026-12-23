//! Taproom: tavern keepers placing dice and building decks over eight turns. Rules: `RULES.md`;
//! tests cite them as `T<n>`.
//!
//! Hidden information is only each seat's draw deck. Cards a seat draws, buys or recruits are
//! revealed publicly as they come into play, so the engine only ever branches on faces in
//! [`PublicKnowledge`]. A deck's top is the *end* of its zone: buying puts a card on top by
//! appending it.

pub mod bot;
pub mod cards;
mod flow;
pub mod rules;
mod serve;
pub mod tally;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error as err,
};
use cards::{Kind, REGULAR_START, REGULARS_PER_SEAT, TAVERN_COPIES, TAVERN_SLOTS, Tile};
use rules::{Die, SEATS, Space};
use serde::{Deserialize, Serialize};
use view::{PrivateView, PublicView};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Config {
    /// Optional turn count override (1..=8) for short tutorial games.
    #[serde(default)]
    pub turns: Option<u8>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Supply(Kind),
    Nobles,
    /// The face-up pile of 3-Beer Guests (T1.4).
    Pile3,
    GuestDraw,
    Display,
    /// A seat's draw deck; the top is the last card.
    Deck(Seat),
    Discard(Seat),
    /// Cards drawn into the tavern this turn (T2.2).
    Play(Seat),
    /// Out of the game.
    Box,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Phase {
    /// Waiting for the first shuffles.
    Setup,
    /// Waiting for the Guest display to be shown.
    Opening,
    /// A: this turn's bonus is a choice (T9).
    Bonus,
    /// B: drawing, and deciding on a Counter Guest redo (T7).
    Draw,
    /// C and D: waiting for the dice.
    Roll,
    /// D: the coaster draft.
    Draft,
    /// E
    Plan,
    /// F, one seat at a time.
    Serve,
    /// Waiting for every deck to be shown for the count (T11).
    Scoring,
    Over,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DrawState {
    Drawing,
    /// Tables full, holding a Counter Guest: redo or keep (T7.1).
    Deciding,
    Done,
}

/// The card at a table: a Regular or Guest, or a stack of Nobles (T2.2).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Seated {
    pub face: CardId,
    pub cards: Vec<CardRef>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Player {
    /// Flipped tiles, by `Tile::idx`.
    pub upgraded: [bool; 9],
    pub stored_thalers: u16,
    pub stored_beer: u16,
    pub monastery: u8,
    pub counter_guests: u8,
    /// Occupied tables in draw order; `None` once Service Denied emptied one.
    pub tables: Vec<Option<Seated>>,
    /// Tavern cards of each kind drawn this turn.
    pub drawn: [u8; 5],
    pub draw: DrawState,
    /// The card revealed and not yet placed (B).
    pub pending: Option<CardRef>,
    /// Coloured dice owed by Turn Track choices (T9).
    pub extra_dice: u8,
    pub dice: Vec<Die>,
    pub next_die: u8,
    pub dish_cap: u8,
    /// "1x" spaces already used this turn (T3.4).
    pub used: Vec<Space>,
    pub thalers: u16,
    pub beer: u16,
    pub bought: [bool; 5],
    pub recruited: bool,
    /// Service Denied removals waiting for a choice (T10).
    pub denied: u8,
}

impl Player {
    fn new() -> Self {
        Self {
            upgraded: [false; 9],
            stored_thalers: 0,
            stored_beer: 0,
            monastery: 0,
            counter_guests: 0,
            tables: Vec::new(),
            drawn: [0; 5],
            draw: DrawState::Done,
            pending: None,
            extra_dice: 0,
            dice: Vec::new(),
            next_die: 0,
            dish_cap: 0,
            used: Vec::new(),
            thalers: 0,
            beer: 0,
            bought: [false; 5],
            recruited: false,
            denied: 0,
        }
    }

    pub fn is_up(&self, tile: Tile) -> bool {
        self.upgraded[tile.idx()]
    }

    /// Tables a seat has (T1.1, T5.5): three, a permanent fourth, one per Table card drawn.
    pub fn table_capacity(&self) -> usize {
        rules::BASE_TABLES
            + usize::from(self.is_up(Tile::Tables))
            + self.drawn[Kind::Table.idx()] as usize
    }

    pub fn occupied(&self) -> usize {
        self.tables.iter().flatten().count()
    }

    /// Coloured dice this turn (T2.3).
    pub fn coloured_dice(&self) -> u8 {
        let n = self.drawn[Kind::Server.idx()]
            .saturating_add(u8::from(self.is_up(Tile::Server)))
            .saturating_add(self.extra_dice);
        n.min(rules::MAX_COLOURED)
    }

    pub fn dice_at(&self, space: Space) -> impl Iterator<Item = &Die> {
        self.dice.iter().filter(move |d| d.at == Some(space))
    }

    pub fn keep_thalers(&self) -> u16 {
        if self.is_up(Tile::Safe) { rules::KEEP_UPGRADED } else { rules::KEEP_BASE }
    }

    pub fn keep_beer(&self) -> u16 {
        if self.is_up(Tile::Storage) { rules::KEEP_UPGRADED } else { rules::KEEP_BASE }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// A: option 0 or 1 of this turn's Turn Track bonus (T9, turns 2, 3, 5, 7).
    Choose {
        option: u8,
    },
    /// A, turn 8: flip a tile for free (T9).
    FreeUpgrade {
        tile: Tile,
    },
    /// B: restart the draw with a Counter Guest (T7.1).
    Redo,
    /// B: keep what was drawn.
    Keep,
    /// D: take the die at `index` of the coaster in front of you.
    Pick {
        index: u8,
    },
    /// E, F: put a die on a space, or move it (T3).
    Place {
        die: u8,
        space: Space,
    },
    Unplace {
        die: u8,
    },
    /// E: done planning.
    Ready,
    /// F: take a die off its space and collect (T4).
    Remove {
        die: u8,
    },
    Buy {
        kind: Kind,
    },
    Upgrade {
        tile: Tile,
        returns: u8,
    },
    Recruit {
        card: CardRef,
    },
    Nobles {
        count: u8,
    },
    /// F: spend a Counter Guest to move 1 Monastery space (T7.1).
    Counter,
    /// F: remove the Regular or Guest at table `table` (T10).
    Deny {
        table: u8,
    },
    Skip,
    /// F: end your turn (T8).
    Done,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Taproom {
    pub seats: u8,
    pub zones: Zones<Zone>,
    pub phase: Phase,
    /// Requests are outstanding: nobody may act.
    pub wait: bool,
    /// 1..=8; 0 before the first turn.
    pub turn: u8,
    pub start: Seat,
    pub players: Vec<Player>,
    /// The coaster in front of each seat (D); passed to the next seat each round.
    pub coasters: Vec<Vec<u8>>,
    pub round: u8,
    pub picked: SeatSet,
    pub ready: SeatSet,
    /// Seats done with this turn's bonus choice (A).
    pub chosen: SeatSet,
    pub serving: Seat,
    pub scores: Vec<u16>,
    pub outcome: Option<Standings>,
    /// Optional turn-count override from `Config::turns` (skipped in serialization to preserve state hashes).
    #[serde(skip, default)]
    pub(crate) turns_override: Option<u8>,
    /// How it is going, for the table only (T11.2).
    #[serde(skip, default)]
    pub(crate) tally: tally::Tally,
}

impl Taproom {
    pub fn total_turns(&self) -> u8 {
        self.turns_override.unwrap_or(cards::TURNS)
    }

    /// `seat`'s points so far, by kind of card (T11.2).
    pub fn worth(&self, seat: Seat) -> tally::Worth {
        self.tally.worth[seat as usize]
    }

    /// Thalers and Beer `seat` has earned this evening.
    pub fn earned(&self, seat: Seat) -> (u16, u16) {
        self.tally.earned[seat as usize]
    }

    pub fn top(&self, z: Zone) -> Option<CardRef> {
        self.zones.cards(z).last().copied()
    }

    pub fn player(&self, seat: Seat) -> &Player {
        &self.players[seat as usize]
    }

    pub(crate) fn pl(&mut self, seat: Seat) -> &mut Player {
        &mut self.players[seat as usize]
    }

    pub fn all(&self) -> SeatSet {
        SeatSet::all(self.seats)
    }
}

impl Game for Taproom {
    const ID: &'static str = "taproom";
    const SEATS: (u8, u8) = SEATS;
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, seats: u8) -> Vec<CardId> {
        cards::deck(seats)
    }

    /// Per turn each seat rolls at most 3 coloured and 4 white dice.
    fn random_draws(_: &Config, seats: u8) -> usize {
        usize::from(cards::TURNS) * usize::from(seats) * 7 + 64
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(SEATS.0..=SEATS.1).contains(&seats) {
            return Err(err("seats", "Taproom is for 2 to 4 players")); // T1.1
        }
        if let Some(t) = cfg.turns
            && !(1..=cards::TURNS).contains(&t)
        {
            return Err(err("turns", "turns must be between 1 and 8"));
        }
        let total = cards::deck(seats).len();
        let mut zones = Zones::new(Zone::Box, total as u16);
        let mv = |zones: &mut Zones<Zone>, i: usize, to: Zone| {
            zones.move_card(CardRef(i as u16), Zone::Box, to)
        };
        for (k, kind) in Kind::ALL.iter().enumerate() {
            for i in 0..TAVERN_COPIES {
                mv(&mut zones, k * TAVERN_COPIES + i, Zone::Supply(*kind))?;
            }
        }
        for (i, face) in cards::guest_faces().into_iter().enumerate() {
            let cheap = cards::guest_def(face).is_some_and(|d| d.cost == 3);
            mv(&mut zones, TAVERN_SLOTS + i, if cheap { Zone::Pile3 } else { Zone::GuestDraw })?;
        }
        for i in cards::NOBLE_START..REGULAR_START {
            mv(&mut zones, i, Zone::Nobles)?;
        }
        for s in 0..seats {
            let from = REGULAR_START + usize::from(s) * REGULARS_PER_SEAT;
            for i in from..from + REGULARS_PER_SEAT {
                mv(&mut zones, i, Zone::Deck(s))?;
            }
            // T1.3: a Server, a Table and a Brewer from the supply.
            for kind in [Kind::Server, Kind::Table, Kind::Brewer] {
                let c = zones
                    .cards(Zone::Supply(kind))
                    .last()
                    .copied()
                    .ok_or_else(|| err("supply", "empty"))?;
                zones.move_card(c, Zone::Supply(kind), Zone::Deck(s))?;
            }
        }
        ctx.shuffle(zones.cards(Zone::GuestDraw).to_vec()); // T1.4
        for s in 0..seats {
            ctx.shuffle(zones.cards(Zone::Deck(s)).to_vec()); // T1.3
        }
        Ok(Self {
            seats,
            zones,
            phase: Phase::Setup,
            wait: true,
            turn: 0,
            start: 0,
            players: (0..seats).map(|_| Player::new()).collect(),
            coasters: vec![Vec::new(); seats as usize],
            round: 0,
            picked: SeatSet::EMPTY,
            ready: SeatSet::EMPTY,
            chosen: SeatSet::EMPTY,
            serving: 0,
            scores: vec![0; seats as usize],
            outcome: None,
            turns_override: cfg.turns,
            tally: tally::Tally::new(seats),
        })
    }

    fn active_seats(&self) -> SeatSet {
        if self.wait {
            return SeatSet::EMPTY;
        }
        match self.phase {
            Phase::Bonus => self.all().iter().filter(|&s| !self.chosen.contains(s)).collect(),
            Phase::Draw => {
                self.all().iter().filter(|&s| self.player(s).draw == DrawState::Deciding).collect()
            }
            Phase::Draft => self.all().iter().filter(|&s| !self.picked.contains(s)).collect(),
            Phase::Plan => self.all().iter().filter(|&s| !self.ready.contains(s)).collect(),
            Phase::Serve => SeatSet::one(self.serving),
            _ => SeatSet::EMPTY,
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        _: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        let ok = matches!(
            (action, self.phase),
            (Action::Choose { .. } | Action::FreeUpgrade { .. }, Phase::Bonus)
                | (Action::Redo | Action::Keep, Phase::Draw)
                | (Action::Pick { .. }, Phase::Draft)
                | (Action::Ready, Phase::Plan)
                | (Action::Place { .. } | Action::Unplace { .. }, Phase::Plan | Phase::Serve)
                | (
                    Action::Remove { .. }
                        | Action::Buy { .. }
                        | Action::Upgrade { .. }
                        | Action::Recruit { .. }
                        | Action::Nobles { .. }
                        | Action::Counter
                        | Action::Deny { .. }
                        | Action::Skip
                        | Action::Done,
                    Phase::Serve
                )
        );
        if ok { Ok(vec![]) } else { Err(RuleError::wrong_phase()) }
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        match self.phase {
            Phase::Bonus => self.apply_bonus(seat, action, ctx)?,
            Phase::Draw => self.apply_draw(seat, action, ctx)?,
            Phase::Draft => self.apply_pick(seat, action)?,
            Phase::Plan => self.apply_plan(seat, action)?,
            Phase::Serve => self.apply_serve(seat, action, pk, ctx)?,
            _ => return Err(RuleError::wrong_phase()),
        }
        self.settle_phase(ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.wait = false;
        match self.phase {
            Phase::Setup => self.open(ctx)?,
            Phase::Opening => self.begin_turn(ctx)?,
            Phase::Draw => self.place_drawn(pk, ctx)?,
            Phase::Roll => self.deal_dice(results)?,
            Phase::Scoring => self.score(pk)?,
            Phase::Bonus | Phase::Serve => {}
            _ => return Err(err("unexpected_resolution", "nothing was pending")),
        }
        self.settle_phase(ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        view::public(self, pk)
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        PrivateView { seat: sk.seat }
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        self.legal(sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let Some(out) = &self.outcome else { return Vec::new() };
        let p = self.player(seat);
        let mut got = Vec::new();
        if out.winners().any(|s| s == seat) {
            got.push("taproom.win");
        }
        if p.upgraded.iter().all(|&u| u) {
            got.push("taproom.renovated");
        }
        if self.scores[seat as usize] >= 100 {
            got.push("taproom.century");
        }
        got
    }
}
