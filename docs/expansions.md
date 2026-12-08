# Adding an expansion to a game

Board games grow in three ways, and Agora models each on its own axis:

| Axis           | Who picks it                                | Where it lives                                       | Example                                                               |
| -------------- | ------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------- |
| **Edition**    | the table size, derived                     | `rules::edition(seats)` → an `Edition` table of data | Emberholm 3–4 (standard island) vs 5–6 (large island, paired turns)   |
| **Expansions** | the host, **any set that works together**   | one `Config` field per expansion → a `Module`        | Emberholm with **Ashfleet** (raiders, guards, cities, progress cards) |
| **Scenario**   | the host, inside an expansion that has them | that expansion's config value → a table of data      | a seafaring expansion's maps and goals                                |

An expansion is **not a new game**: it keeps the game id, the wasm module, the table component and
the lobby entry. Every screen that names a table names each expansion on (`ModeTag`).

The axes compose. An expansion whose counts change with the table size keeps its own per-edition
table, picked by one function from the edition: Ashfleet's `AshEdition` (`ash_edition(ed)`: 12 of
each commodity and 6 Shields at 3–4, 18 and 8 at 5–6). Two expansions on together each keep
their own rules; what only applies when both are on is written once, by the later one (see
[Composing expansions](#composing-expansions)).

Emberholm's Ashfleet (`crates/games/emberholm/ASHFLEET.md`, rules A1–A12) is the worked example
for everything below.

## 1. Spec first

Write `crates/games/<game>/<EXPANSION>.md`, numbered `A1…`, in our own words and names (no
publisher names, components, maps or art; rulebook PDFs stay out of git). Open it with "uses
every rule in RULES.md except where noted", and write only what changes, the way a printed
expansion rulebook does. Tests cite the numbers. Record where you had to make a ruling the source
leaves open.

## 2. Engine

### Config: one field per expansion

```rust
#[derive(Default, Serialize, Deserialize)]
pub struct Config {
    pub ashfleet: bool,
    // an expansion with scenarios: `Option<ScenarioId>`
}
```

Every field is always sent: a base table's config is `{"ashfleet":false,"tidewild":null}` (the
web's `defaultConfig`, and `withExpansions` sets `false`/`null` for each expansion that's off).
The **state** doesn't store which expansions are on: each one's state is
`ash: Option<Box<Ashfleet>>`, and `modules()` is derived from which are present.

### Each expansion is a `Module`

`src/modules.rs` defines the trait the base engine talks to. Its methods are the **seams**, each
with a default that leaves the base game as it is:

| Kind    | How the base engine combines them                | Seams                                                                          |
| ------- | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| numbers | `Modules::rules()`: `BASE`, then each module's   | `rules(&mut Rules)`: win points, opening city, dev deck, dice                  |
| setup   | in module order                                  | `deck` (card slots after the base ones), `setup`, `goods`                      |
| folds   | each adjusts the answer so far                   | `yields`, `hand_limit`, `ratio`                                                |
| vetoes  | any one can forbid                               | `occupied`, `blocks` (routes and the longest road), `thief_locked`, `can_end` |
| any     | one module saying yes is enough                  | `reaches`, `free_route`, `holds` (its piece is on a corner), `afloat` (a guard may stand there) |
| thieves | the robber takes land; a module may add one       | `thief_for`, `check_thief`, `move_thief` (base: `thief_from`, `check_thief`, `move_thief`) |
| routes  | the module whose route it is                     | `lift_route`, `put_route` (Envoy)                                              |
| sums    | added up                                         | `points`                                                                       |
| hooks   | in module order; the first `Some` takes over     | `start_turn`, `roll`, `produced`, `opened` (the second opening settlement), `built`, `after_apply` |
| the end | the base game's only in base games; each its own | `achievements`                                                                 |
| the bot | listed and asked in module order                 | `bot_legal`, `bot_before_roll`, `bot_main`                                     |

`MODULES` lists every module in a fixed order, which is the order every seam asks them in, so
play is deterministic. `Modules` is a `Copy` set that holds no borrow of the game, so a hook that
changes the game can run while iterating it. **The base engine never names an expansion** outside
the wrapper variants and the view fields below: if you find yourself writing `if self.ash`
in a base function, add a seam instead.

```
src/modules.rs           Config, Rules, the Module trait, MODULES, Modules
src/ashfleet/module.rs   impl Module for Ashfleet: every seam it changes
src/ashfleet/mod.rs      state, the wrapper enums' inner types, helpers, views
src/ashfleet/rules.rs    pure rule functions and constants, AshEdition
src/ashfleet/actions.rs  check/apply for AshAction, answers, resolve
src/ashfleet/progress.rs one card effect per kind
src/ashfleet/fleet.rs    the attack, pure and unit-tested
src/ashfleet/bot.rs      bot extension
```

`Rules` fields have **one owner** each: the base game sets them and at most one module overrides
a field. When two modules would both set one (a scenario's points to win with and without
another expansion), the later module owns the field and reads whether the other is on.

### Wrapper variants

The expansion has its own enums, each wrapped in **one** variant of the base enum, so the base
code matches on one arm and hands it off:

```rust
Action::Ash { act: AshAction }
Phase::Ash(AshPhase)
Pending::Ash(AshPending)
Event::Ash { event: AshEvent }   // struct variant: both enums are tagged by `type`
```

A game without the expansion refuses `Action::Ash` with `not_in_game`. The views carry one
optional field per expansion (`PublicView.ashfleet`, `PrivateView.ashfleet`) and
`PublicView.expansions`, the ids on.

### Keep the base game byte-identical

Widened shared types must not change how base states serialize. Emberholm's `Counts` grew from 5
to 8 goods with a custom serde: JSON always writes 8, postcard (the state hash) writes 5 while
the extra goods are zero, and both read either form. Check it with the base golden replays,
which must not change (`golden.txt`, `golden-large.txt`), and with the base design views. A
refactor of the seams themselves must leave **every** golden unchanged, the expansions' too.

### One "others answer" phase per module

Attacks and interactive cards ask other seats to do something (lose a city, give cards, retreat a
guard). Ashfleet funnels them all through one phase,
`AshPhase::Answer { ask, owed, next }`: `owed` names exactly the seats still holding the table up
(so stall votes and "waiting for" work), and `next` says where play resumes. Add an `Ask` kind
rather than a new phase. Each module keeps its own such phase (Tidewild's vein picks are
`TidePhase::Pick { owed, then }`), behind its `Phase::<Module>` wrapper: a shared base phase would
have to know every module's asks, and the shape is three lines.

### Hidden information

Use the existing `Ctx` requests. Drawn cards go to a seat's zone with `reveal_to`; cards that
must be shown at once are proved with `ctx.matching`. When a card lets one seat look at another's
hand, the looked-at cards are rekeyed to the viewer, so afterwards shuffle the rest and deal them
back to their owner (`AshPending::Rehand`), or the owner can't play them. A "gave fewer than
owed" claim is checked with match rounds on the rest of the hand, after every seat has answered.
Something drawn face down that everyone sees at once (a map tile) is a public random draw
(`ctx.random`), not a card.

## Composing expansions

Two expansions on together play both rule sets. Keep that cheap:

1. **Make base concepts generic before adding an expansion-specific branch.** If a second
   expansion needs "a route" where the base game has "a road", or "a thief" where it has "the
   robber", generalise the base concept behind a seam; then a card from the first expansion that
   builds roads builds the second's ships with no extra code.
2. **The later expansion owns the combination.** A module never names a module after it in
   `MODULES`. Rules that only apply when both are on go in the later module's own marked file
   (`src/<later>/with_<earlier>.rs`) and in its spec's own numbered section (`TA1…`: each rule
   cites the rules of both it adjusts). Nothing else in either module knows about the other.
3. **Say which combinations exist.** A scenario or expansion that can't be played with another
   says so in its data (Tidewild's `ScenarioRules.ashfleet_ok`, written to `rules.json`); `setup`
   refuses the combination, the test matrix (`combos()`) leaves it out, and on the web the
   choice's `without: ['ashfleet']` makes the host sheet disable it with the reason
   (`choicesWith`) and `withExpansions` fall back to the first choice that fits.
4. **Scenarios are data.** A scenario that is only a map (and its numbers) is an entry in a
   table, with no code. Goal scenarios share one file (`tidewild/goals.rs`): every goal is
   *spots* on the map, what each still holds and what each seat gained (`GoalState`), so only
   how a tally grows and what it scores differ. A goal scenario plays on another's board
   (`ScenarioRules.shares`) and adds only its spots, so no map file is written twice.

Tidewild is the worked example of a second module (`TIDEWILD.md`, `src/tidewild/`):

- **Its config is a choice, not a switch:** `tidewild: Option<Scenario>`. The scenario picks the
  map, win points and landfall points; the edition (from the seats) picks which of its two maps.
- **Boards from data** (`tidewild/scenarios.rs`): each `MapSpec` is rows of cell codes (`~` sea,
  `M` mist, `?`/`!` the two terrain pools, `X` desert, a fixed terrain letter with its token),
  terrain pools, token pools, landings on explicit sides and the corsair's start. `agora_hex`
  builds the map (`Map::from_axial`, `offset_axial`, `place_landings`); the layout is one public
  draw like the base island's, through the module's `layout_draws`/`layout` seams.
  `web_maps_match` writes `maps/<scenario>-<edition>.json` and the view names the map, so the web
  never picks a board itself. A test checks every map adds up (pools, mist, landings, at most
  255 sides).
- **Generic base concepts it needed:** terrains that aren't land (`Terrain::is_land`), a route
  that switches between roads and ships only at its owner's buildings (`longest_route` takes the
  module's `ships`), free routes that may be ships (`free_route`), and vetoes on where roads and
  settlements go (`no_road`, `no_opening`, `reaches`).
- **Randomness after the start** (mist): a public `ctx.random` draw, asked from the
  `after_apply` seam once nothing else is pending (`TidePending::Reveal`).
- **Goals** (T14–T17: Weavers' Isles, Lost Kin, Great Works, Wolf Keeps): cloth paid in the
  `produced` seam, kin rescued where a ship is placed or sails, and two paid actions
  (`TideAction::Work`, `Raid`). A map test checks each spot suits its goal (land or sea, clear of
  harbours, the works on a shore ships can reach). The bot learns them through three seams
  every module may use: `bot_target` (what to save for), `bot_corner` (what a corner is worth)
  and `bot_main`.

Tidewild with Ashfleet is the worked example of a combination (`TIDEWILD.md` TA1–TA7,
`src/tidewild/with_ash.rs`). Almost every ruling fell out of seams the base game already had or
gained for the purpose, so `with_ash.rs` holds only the numbers (win points from the scenario's
`win_with_ashfleet`) and a map of where each other ruling lives:

- Ashfleet's roll ends in the base game's `after_production`, so the veins' picks happen inside
  it with no Ashfleet code knowing about veins.
- Guards follow `route_of` (a road, or a module's other kind of route), are raised where
  nothing is `occupied` and may sail to corners a module calls `afloat`, so they ride ships out
  to open water without naming Tidewild. A guard `holds` its corner, so the ship under it can't
  sail off.
- A guard chases whichever thief `thief_from` names for its target hex: the robber for land, the
  corsair (Tidewild's `thief_for`) for sea. Envoy lifts and puts back routes of either kind
  through `lift_route`/`put_route`.
- Shared checks live once in the base game (`check_robber_move`, `robber_moves`): two copies, one
  in the base game and one in an expansion, drift apart as soon as a third module adds a rule
  (here: the robber stays on land).

When two modules disagree on a number, the later one composes it (`random_draws` takes the
larger and adds what both need).

## 3. Tests per expansion set × edition

- **Rules:** `tests/<expansion>.rs` with stacked deals citing `A<n>`, one or more per rule; a
  combination gets its own file citing its `TA<n>`.
- **Invariants:** `tests/common.rs` checks the base invariants and each expansion's own every
  step (card partition over the game's deck, limits, one metropolis per track…).
- **Sims:** bots finish games at every table size for every valid set of expansions, random
  players keep every rule, and the bot beats random players.
- **NetSim:** games end `Clean`; one golden replay per expansion set × edition
  (`golden-ashfleet.txt`, `golden-ashfleet-large.txt`, `golden-tidewild*.txt`,
  `golden-tidewild-ash*.txt`).
- **Web:** a session test where every client agrees (`protocol/emberholm.test.ts`), the
  expansion helpers (`engine/expansions.test.ts`), and e2e plans (`e2e:ashfleet`,
  `e2e:ashfleet6`, `e2e:tidewild` on New Shores, `e2e:tidewild6` on Fogbound's large map,
  `e2e:tidewild-ash` and `e2e:tidewild-ash6` for both together).
- **The matrix:** `tests/common.rs` has `combos()` (every valid set of expansions) and
  `check_invariants` runs each module's own invariants whenever it is on, so a sim of any
  combination checks every rule set in play.

## 4. Web

### Data

`web_rules_match` writes the expansion's numbers into the game's `rules.json`
(`UPDATE_RULES=1`; each expansion's own `Rules` under `expansions`); the TS module
(`engine/ashfleet.ts`) reads them and adds only names and card texts. Never retype a number.

### Platform

`GameInfo.expansions: GameExpansion[]`, in the engine's module order: `id` (its config key),
`name`, `blurb`, `seats?`, and `choices?` for an expansion played as one of several scenarios
(the host sheet then shows a radio picker under it, the config stores the choice's id instead of
`true`, and `expansionLabel` reads "Tidewild: New Shores"). Helpers in `engine/index.ts`: `isOn`,
`expansionsOf`, `tableTitle` ("Emberholm · Ashfleet", several joined with " + "),
`withExpansions`, `seatRange` (the sizes every expansion on allows). Each expansion travels in the
URL like any option (`&ashfleet=true`), so host
links, practice links and e2e plans just carry it. `describe(config, seats)` reads it too.

An expansion may also **widen** the table (`widens: true` with `seats`: Briarwood's Riverfolk takes
up to seven seats where the base game takes four); `seatRange` and `seatsOf(info, config)` then give
the sizes a config allows, and the room, invite and join pages all read `seatsOf`, never `info.seats`.
A `GameOption` with `needs: '<expansion id>'` shows only while that expansion is on and is left at
its default otherwise (the Mechanical Marquise). Briarwood's Riverfolk Expansion is the one
expansion that adds factions (the Lizard Cult, the Riverfolk Company, a second Vagabond) instead of
a module with its own phases: its spec is `crates/games/briarwood/RIVERFOLK.md`.

Briarwood's Underworld Expansion (`UNDERWORLD.md`) adds two more factions (the Underground Duchy and
the Corvid Conspiracy) and two boards. A single `choices` entry may carry `needs` too: the Lake and
Mountain board choices show only with the Underworld on (the host sheet falls back to the default
board if it is switched off). Adding a faction is now a `FactionRules` impl in `faction.rs`, a new
`Faction` variant (the arrays sized by `NFACTIONS`), and its web side: a tiles file under
`games/briarwood/tiles/`, a board and a mat, entries in the exhaustive records (`WORDS`, `BOXED`,
`FACTION_ZONE`, the crest and cloth maps) which `bun run check` lists. Adjacency is one layer,
`adjacency.rs` (closed paths, tunnels and the Burrow, rivers, the lake and the Ferry); the web's
`model.ts` mirrors only the plain rule, so a move the web can't foresee is offered from the engine's
legal list. A table seats at most eight (`agora_core::MAX_SEATS`), so with both expansions one
faction always sits out, and the Company is not offered on the river-less Mountain.

Rules to keep when adding a faction: every per-faction array runs to `NFACTIONS` (loop over it, never a
literal count: the Company's Gather Funds once stopped at six); anything keyed on "the Vagabond"
asks `is_vagabond()` and reads through `vag(f)`, so the second Vagabond is never forgotten; rules read
`Briarwood::neighbours`, never `Glade::neighbours`; a reshuffled hand loosens pending claims
(`Claim::shuffled`, `corvid::loosen`); an action that shows a hand card gets a `may_show` arm in
`flow.rs`, so public preconditions fail before the card is revealed. A web `seatCap` counts the
playable factions (the Mechanical Marquise takes the Marquise's seat, a cooperative game seats five).
The Exposure guess is in the legal list (`bot::turn_candidates`), so bots and sims play it.

### Where expansions show

- **Host sheet:** expansion cards under the game picker (toggles with an EXPANSION tag and one
  line; "None on: the base game"); the sizes are what every expansion on allows.
- **Practice sheet:** the same sheet with `purpose="practice"` (game, expansions, size, settings;
  no name or privacy). Home's Practice buttons open it whenever a game has something to choose.
- **Lobby, table header, history, achievements, home shelf:** one `ModeTag` chip per expansion
  next to the game's name (`compact` in the table header on phones, where several become one
  "+2" chip with a `label`).
- **Rules page:** tabs "Base game | <Expansion> | … | Together" (`?expansion=`); each
  expansion's tab shows only what it changes, and each entry of `GameInfo.combos` (expansions
  played together, `{ id, ids, name, blurb }`) gets a "Together" tab with only what changes when
  they meet (`EXPANSION_RULES`, keyed by expansion or combo id). Hosting from a tab turns on its
  expansions (`/?host=<game>&expansion=a&expansion=b`). The in-game reader stacks the combo's
  rules, then each expansion's, then the base game's.
- **Profile:** `HistoryEntry.expansions` (read through `played()`) and
  `Achievement.expansion` (a base-only achievement is judged only in base games).
- **Colours:** `--expansion`, `--expansion-soft`, `--expansion-ink` for the chip; the
  expansion's own pieces get their own `--<prefix>-*` tokens in `app.css`.

### The table

The game's table component stays one component. Put the expansion's UI in a folder
(`games/emberholm/ashfleet/`, `tidewild/`): a controller class for its board picks and choices, a
board layer, a panel for its new resources (City), its choosers, and its `HowToPlay`.

- **Controllers implement `TableUi`** (`games/emberholm/table-ui.ts`): a `target`, the corners,
  sides and hexes it offers, tap handlers, its prompt and labels, and `clear()`. The table keeps
  them in one list; whichever has a target gets the board's taps, and starting one clears the
  others (`only(ui)`), so two expansions on at once never fight over a tap.
- **Board layers:** `Board.svelte` draws the base pieces and takes `under`/`over` snippets with
  its `Geometry`; each expansion draws its own pieces there (`AshLayer`, `SeaLayer`) and adds a
  screen-reader note per corner (`cornerNote`). The board takes the `map` the view names
  (`mapOf(pub)`), so a scenario's sea and islands need nothing from the table.

The table routes board taps to the
controller while it has a target, swaps or adds buttons in the build bar (disabled, not hidden),
and keeps the board's size fixed (the e2e plans check it): Ashfleet's dice and fleet sit on their
own row that is there from the first frame. Make what the expansion adds to the roll legible:
Ashfleet colours the production dice yellow and red (`Die.svelte`), because the red one opens
gates. Add `/design` states for the expansion from seeded sims (`DUMP_VIEWS=1`) and audit them at
390 and 1280, light and dark.

## Checklist

1. `<EXPANSION>.md` spec, numbered; a section for each combination it allows.
2. A `Config` field; bump `PROTOCOL_VERSION`.
3. Expansion module: state, wrapper variants, `impl Module`; per-edition table if counts change
   with size; combination rules in their own file.
4. Base goldens and design views unchanged.
5. Rules tests, invariants, sims, NetSim, new goldens per expansion set × edition.
6. `rules.json` block; TS types and names.
7. `GameInfo.expansions`; host sheet, tag, rules tab, profile fields, achievements.
8. Table UI in its own folder; `/design` states; e2e plans; screenshot audit.
