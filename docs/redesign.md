# M10.8: Player spaces, clear actions and real assets (plan)

## Progress (2026-12-01)

- **Done, no Blender needed:**
  - **Shared pieces.** `design/table/` (`PlayerMat`, `OpponentMat` full/mini, `Pile`, `Stat`, `Mat`), `Prompt` (headline, hint, steps; one height per breakpoint), `PromptAction` (replaces the copied `pill` snippets; `PromptBar` removed), `ActionBar` (blocked actions dashed with a lock and a reason on tap; when full, ready actions first and the rest behind "More").
  - **Shell.** `GameShell` `side` (opponents in the rail, panels below) and labelled header buttons.
  - **Board.** `games/board-hit.ts` snaps near-miss taps.
  - **Emberholm.** On the new layout, with the board snapping taps and pulsing others' new pieces. Its mat model is `games/emberholm/mat.ts`, and the piece limits are now generated into `rules.json` (`PIECES`).
  - **Quayside** (others' money stays hidden; their tiles and offers sit on their mats) and **Hearts** (positional plates kept; your mat below).
- **Art pipeline, ready for the look board:**
  - `art/render.py` (headless; owns cameras and light), `art/emberholm/manifest.json` (the six look-board assets), `art/README.md` (conventions) and `just art <game>`.
  - `games/Sprite.svelte` (seat tint by alpha mask and multiply; checked in Chrome on a stand-in render, light and dark) and `games/art.test.ts` (budget, index ⇔ files).
- **Look board, waiting for sign-off** (`/design?s=art-emberholm`):
  - Modelled over the Blender MCP on a separate render machine (Blender 5.3, Cycles on CPU): settlement, city (a hall with a spired tower), road, forest hex, forest card (papercraft relief), die. Source `art/emberholm/emberholm.blend` (171 KB, compressed); 12 WebPs, 27 KB in all.
  - The board draws the forest hexes, roads, settlements and cities from them (`renders.svelte.ts` `ART`: a render replaces its glyph once its image has loaded; the SVG stays otherwise), tinted per seat, with a contact shadow and the seat's shape mark. Cities draw 15% larger.
  - Audit clean on `art-emberholm`, `eh-main`, `eh-large` at 390 and 1280, light and dark.
  - The piece camera is 45° from straight down (30° showed only the roof), and the light softer (sky 0.5), so the shaded sides still carry the seat colour.
- **Round 2, from playing with the expansions (see the plan file's "round 2"):**
  - **All of your state is on your mat.** In Ashfleet your city sits in the mat's `aside` on ≥1024px (`ashfleet/CityCompact.svelte`: three track tiles, guard chips with their actions, palisade, progress cards, no scroll); on phones it stays in the City sheet, opened from the mat header. The rail no longer has "Your cities". The dice and the fleet moved into gutters beside the board (overlaying its top corners on phones), and the board's cap went from 52rem to 60rem.
  - **What just happened** (`games/emberholm/events.svelte.ts`, `YieldChips.svelte`, `design/table/Delta.svelte`): a roll's production shows over each hex that paid, one chip per seat in its colour; hands that grow or shrink pulse "+n"/"−n" on their mat; your own resource tiles badge "+n". This needed the engine's `Produced.from` (per hex and seat) and `PublicView.seq` (the event count, to tell new events apart); no protocol change.
  - **Tooltips** (`design/Tip.svelte`, text in `games/emberholm/explain.ts`): the score's points breakdown (`pointsOf`), the hand count against the hand limit, mat stats, the fleet, city tracks and guards.
  - **Guards** have their own row on your mat (or the City sheet's `Guards.svelte`): raise, then per guard activate, promote, move and chase, each blocked button saying why (`ashfleet/reasons.ts`). The board's guard chooser is gone.
  - **Terrain art:** all six land terrains and Tidewild's vein, as pop-up dioramas (`art/README.md`); 26 WebPs, 164 KB. Sea and mist stay SVG (themed).
  - **Not done:** a raise still sends at once (not staged); opponents' mats have no points tooltip (it would be a button inside a button); `ActionBar` keeps its own reason bubble rather than `Tip`; your gains get a "+n" badge rather than flying from the hex.
- **After sign-off:** the full Emberholm set (other terrains, sea, robber, ships, guards, cards, dice), then Quayside and Hearts.
- **No Git LFS** (it isn't installed): `.blend` files are compressed and small enough for plain git for now.
- **Changes from the plan below:**
  - Expansion stats come from `matFor` reading the expansions' views, not a `TableUi.stats` seam: simpler, and testable on the design views.
  - Whose turn shows as the ring and "Turn" tag on the mats, in turn order from you, rather than a separate `TurnTrack`.
  - Ending your turn stays one tap (`PromptAction`); `StagedActions` is kept for plans and staged board moves.

## Context

Playing a game today is hard to follow:
- **Unclear actions.** The prompt is one truncated line with room for one button. Other "now" controls are scattered across tray rows, the float slot and panels. A disabled button is the same pill at 45% opacity, and the reason it is off sits only in `title`/sr-only text, so phones never see it. Board targets are tiny: an Emberholm corner hit is about 12px on a 390px phone and smaller on the 30-hex island. Cost dots are 8px.
- **Unclear state.**
  - Your state is split between a top strip (points, money) and the dock (hand, build row).
  - In Quayside and Emberholm, opponents exist only in the rail's "Table" panel. Below 1024px that panel is a sheet, so on a phone you cannot see anyone's cards, points or who is on turn without opening it.
- **No assets.** Everything is procedural SVG/CSS. `web/static` has no images, and there are no 3D dependencies.

The goal is a physical-table model:
- your **player mat** below the board, holding everything that is yours;
- **opponent mats** on the right on desktop, a compact strip above the board on phones;
- one **action bar** that lists every action with its cost and, when it is unavailable, a visible reason;
- **Blender-made pieces and tiles**, pre-rendered to 2D images, so the table looks tactile at no GPU cost.

**Decisions taken (from your answers):**
- Assets: Blender → pre-rendered 2D.
- Phones: a compact opponent strip above the board.
- Pilot game: Emberholm.
- Look: keep the quiet chrome and make the tables rich. This matches the original "game night tabletop" intent in `docs/plan.md` §3b.

**History to respect:** two visual directions were rejected before (the first M3.5 look and M10's "game box"). So both the layout and the art go through a `/design` prototype with your sign-off **before** any game is rebuilt.

**No engine or wire change is expected.**
- Every number the mats need is already in the public view; the current `playerRow` snippets render it.
- If something is missing, it is added to the view, and design views and goldens are regenerated. No `PROTOCOL_VERSION` bump unless the wire changes.

---

## Phase 0: Layout and action prototype in `/design` (sign-off gate)

Build the new shell and components with **today's SVG art**, fed by `design/emberholm-views.json` states:
- your turn
- opening
- discard on a 7
- the robber
- an offer to you
- waiting on others
- 6 seats on the large island
- Ashfleet with its many buttons

Screenshots at 390 / 820 / 1280 / 1440, light and dark. **You sign off before Phase 1.**

### Layout (`web/src/lib/design/table/`, new)

- **`TableLayout.svelte`:** a CSS grid with named areas, replacing the stage/rail split inside `GameShell`.
  - **≥1024px:** `board | opponents` over `mine | opponents`.
    - The right column is the opponent mats stacked. They compact automatically above 4 opponents.
    - Under them sits a small tab strip for Log / Talk / Players / Summary, the panels `GameShell` has today.
  - **<1024px:** `strip` (opponent mini mats, horizontally scrollable, current player first in turn order) / `board` / `mine`.
    - Tapping a mini mat opens that opponent's full mat in the existing `Sheet`.
    - The log, players and summary panels stay behind header buttons.
    - Header buttons get text labels where there is room, and the "more" button becomes a labelled menu.
  - **Board size:** every area has a fixed size for the whole game, so the board never resizes. The mat height is the per-game maximum over phases, the same rule `Dock` enforces now. `data-board` and the e2e size sampling stay unchanged.
- **`PlayerMat.svelte`:** your space.
  - A header: chip, name, score against the goal, and a turn-state badge.
  - A **hand zone**: cards and resources. It reuses `Hand` and `Resource`.
  - A **supply zone**: pieces left, shown as a row of pieces, not just a number.
  - The **ActionBar** (below).
  - It absorbs today's top strip and Dock tray. `Dock`'s never-shrink logic moves into it.
- **`OpponentMat.svelte`:** `full` and `mini` variants.
  - Content: avatar, name, score, hidden-card count as a small fan of backs, key public counts, badges, and status (on turn / done / away / bot / thinking).
  - Offers from or to that player attach to their mat, like a note on their side of the table.
  - It uses the same data shape as your mat, so "theirs" and "yours" read alike.
- **`TurnTrack.svelte`:** seat order around the table with a ring on whoever is acting. It answers "whose turn is it" without reading the prompt. It sits in the opponents column or strip.

### Mat data model (per game, pure TS, unit-tested)

- `games/<g>/mat.ts`: `matFor(pub, seat, priv?) → Mat`, where `Mat = { score, goal, hidden: { count, kind }, counts: Stat[], badges, status }` and `Stat = { icon, label, value, max? }`.
- Built from the engine view and the TS rule tables (`EDITIONS`, `COSTS`…), never retyped numbers.
- Replaces Emberholm's and Quayside's `playerRow` snippets.
- Expansions add stats through their `TableUi` controller (a new `stats(seat)` seam), so Ashfleet levels and Tidewild tallies plug in without forking.

### Actions (`design/ActionBar.svelte`, `design/Prompt.svelte`)

- **Prompt, two lines that wrap, never truncate:**
  - a headline: what is happening ("Your turn: build or trade");
  - a hint: how to do it ("Tap a glowing corner to place a settlement"; "Pick 2 cards to discard").
  - Phase steps show as a small stepper, e.g. *Roll → Trade & build → End turn*, so the turn structure is visible.
- **ActionBar:** every action of the phase as a labelled button (icon, name, cost in real-size resource chips), in three visibly different states:
  - **ready**: solid;
  - **blocked**: outlined with a lock, and the reason **shown inline on tap** ("Need 1 brick", "Roll first") via a small popover, not `title`;
  - **not this phase**: hidden only if it never applies in this game mode, else blocked.
  - One **primary** action (Roll, End turn, Done, Pass) is pinned at the end.
  - Everything that ends your turn or seals a choice uses `StagedActions`, including Quayside's `Done` and Emberholm's `End turn`, which are plain pills today.
  - It overflows into a labelled "More" popover instead of wrapping. Ashfleet + Tidewild reach 8+ buttons.
  - Today's duplicated `pill` snippets (Quayside ~815, Emberholm ~1377) go.
- **Board targets:**
  - Legal targets get a soft pulsing glow (static under `prefers-reduced-motion`).
  - Taps **snap to the nearest legal target** within about 28 CSS px, so hit size no longer depends on board scale. This lives in a shared `boardHit(svg, targets, event)` helper.
  - The ghost-then-confirm flow (`Staged`) stays.
- **What just happened:** opponent moves briefly highlight on the board, with a seat-coloured pulse on the new piece or road, and post a one-line event on the actor's mat ("built a settlement"). The data comes from diffing successive snapshots in the table controller; `TableWatch` already sees every snapshot.

---

## Phase 1: Emberholm on the new layout

- Split `games/emberholm/EmberholmTable.svelte` (2158 lines) into `Mat.svelte` / `Opponents.svelte` / `actions.ts`, so `actions(...)` returns the ActionBar model from `legal` plus `whyNot*()`. The table becomes mostly wiring.
- Move the Ashfleet `City` panel and the trade composer into your mat on desktop (a tab in the hand zone). On phones they stay in sheets, opened from labelled buttons.
- Update the `eh-*` `/design` states; `shots.ts AUDIT=1` must be clean.

## Phase 2: Asset pipeline and Emberholm art (look-board gate)

**Pipeline (repo root `art/`):**
- `art/<game>/*.blend` sources live in **Git LFS**. They are authored with you over the Blender MCP.
- `art/render.py` is run headless: `blender -b <file> -P art/render.py -- --out web/static/art/<game>`. Renders are reproducible from the CLI, not from MCP state.
- A `just art` recipe and an `art/manifest.json`. The manifest lists each asset's id, camera, sizes and passes.
- **Camera:** one fixed orthographic camera per asset class, with a slight tilt (about 30°) for pieces and straight down for tiles. One key light from the top left. Ambient occlusion is baked in. Transparent background.
- **Outputs:** WebP at 1× and 2×, plus a separate soft contact-shadow image.
- **Budget:** ≤ 400 KB per game, checked by a test that fails over budget. Assets are fetched only when that game's table loads, like its wasm.
- **Seat colours stay tokens:** pieces are rendered as a **neutral shading layer** plus an alpha mask.
  - In SVG: `<mask>` from the alpha, a rect filled `var(--seat-N)`, then the shading image with `mix-blend-mode: multiply`.
  - So any seat colour or skin tints them, and no hex enters components.
  - Seat *shapes* stay readable: the shape mark sits on each piece's base.
- **Terrain:** top-down hex textures clipped by the existing polygons.
  - The `--eh-*` colours remain the fallback and the dark-mode tint.
  - Skins can swap texture sets through a new slot var, an allowed `url()` in `SLOT_VARS`.
- **Fallback:** the current SVG glyphs stay as fallback while images load and if they fail.
  - So `data-board` geometry, tap targets and aria-labels are unchanged; images are purely visual.
- **Licensing:** only original models. Textures are our own or CC0 (e.g. Poly Haven), recorded in `art/LICENSES.md`.

**Gate:** a **look board** of 6 renders (settlement, city, road, one terrain hex, a resource card, a die face) shown in `/design` on the real board at phone and desktop sizes. You approve it before the full set is made.

**Full Emberholm set:** pieces (settlement, city, road, robber, ship, guard, metropolis, palisade), 6 terrains + sea + mist, tokens, landings, resource and dev card art, dice.

Also check the CSP: `img-src 'self'` must hold, and `shots.ts` reports any violation.

## Phase 3: Quayside

- Your mat: money, income, deeds or tiles, and the business summary. Opponent mats: lots, shops, income, tiles. **Money stays hidden for others in the UI**, as today (R9.1).
- Offers attach to the partner's mat. The offer composer opens from an opponent mat ("Trade with Ana") or the ActionBar ("Offer to anyone").
- Art: rendered shop tiles (12 trades), lot markers, boat and harbour, landmarks.

## Phase 4: Hearts

- Opponent plates stay **positional** (left, across, right), because trick direction matters. They become `OpponentMat` minis on the table surface, with real-size card-back fans.
- Your mat: the hand, points and "pass to …".
- Art: a rendered card-back set (still skinnable) and paper texture. Faces stay vector for crispness and accessibility.

## Phase 5: Polish and docs

- Phase steppers and hints reviewed for every phase of every game and expansion.
- `GameCover` scenes may reuse renders.
- `CLAUDE.md`: replace the "Table layout" bullet with the mat/strip/ActionBar rules, the asset pipeline and the tinting rule.
- `docs/plan.md`: add the M10.8 row after "Review 4", keeping the milestone table current.

---

## Critical files

- **New:**
  - `web/src/lib/design/table/{TableLayout,PlayerMat,OpponentMat,TurnTrack}.svelte`
  - `design/{ActionBar,Prompt}.svelte`
  - `games/board-hit.ts`
  - `games/<g>/mat.ts`
  - `art/`
  - `web/static/art/`
- **Changed:**
  - `screens/GameShell.svelte`: the rail becomes the opponents column, and panels move to tabs and labelled header buttons.
  - `design/Dock.svelte`: its never-shrink logic is absorbed into `PlayerMat`.
  - `design/PromptBar.svelte`: replaced by `Prompt`.
  - `design/StagedActions.svelte`.
  - `games/{emberholm,quayside,hearts}/*Table.svelte`, the boards, `emberholm/table-ui.ts` (`stats` seam).
  - `games/watch.svelte.ts`: the snapshot diff for "what just happened".
  - `design/mock.ts`, `app.css`: mat, glow and blocked tokens.
  - `lib/skins/catalog.ts`: the texture slot var.
- **Reused as is:** `Staged`/`StagedActions`, `Hand`, `Card`, `Resource`, `SeatChip`/`SeatMark`, `Sheet`, `Trading`, `PartnerPicker`/`Takers`, `whyNot*()`, the `TableUi` layers, the views JSON.

## Verification

- **Unit:** `bun test src` covers `mat.ts` per game (against the views JSON states), the ActionBar model (ready / blocked-with-reason for each `whyNot` case), the `boardHit` snapping, and the asset budget and manifest test.
- **`just check`:** svelte-check, lint, cargo; Rust is untouched unless a view field is added.
- **Visual:** `CHROME=… bun scripts/shots.ts` on every `/design` state at 390 / 820 / 1280 / 1440, light and dark, `REDUCED=1`, with `AUDIT=1` clean (contrast, ≥44px targets, overflow) and zero CSP violations.
- **e2e:** `bun run e2e`, `e2e:quayside`, `e2e:emberholm`, `e2e:emberholm6`, `e2e:ashfleet`, `e2e:tidewild`. Each needs one digest, 0 rejected moves and boards that never resize.
- **Manual:** a practice game of each game played through on a 390px window and on desktop. Check that you can always tell whose turn it is and what you can do, without opening a sheet.
