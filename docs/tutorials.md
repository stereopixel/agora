# Interactive Tutorials

Agora's tutorials teach a board game through a **short (≤ 10 min), fully predetermined and scripted match** running on the **real Rust/WASM game engine**. Learners follow strict guided steps with concise explanations, spotlighted board/UI targets, and a Goal Tracker during the closing stretch through real end-of-game scoring.

This guide documents the shared architecture and the lessons learned from the **Marchwall** pilot so adding tutorials for the remaining games is fast and consistent.

---

## 1. Architecture Overview

| Layer                     | Location                                                                   | Responsibility                                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deterministic Rust runner | `crates/agora_wasm/src/scripted.rs`                                        | `LocalRunner<G: Game>` exported as `ScriptedTable` by `export_table!`. Runs any `Game` in memory with predetermined `shuffles` and `randoms` (no crypto, no network), returning the exact `Snapshot` JSON shape as `Table`.              |
| Engine facade             | `web/src/lib/engine/index.ts`                                              | `createScriptedEngine(game, setup, script)` wraps `ScriptedTable`. Each game's `web/src/lib/engine/games/<g>.ts` exports `ScriptedTable` from its WASM module.                                                                           |
| Session & step machine    | `web/src/lib/tutorial/session.svelte.ts`                                   | `TutorialSession` owns `ScriptedEngine`, exposes a memoized `RoomState` (`rs`) for `<ui.Table>`, schedules scripted bot moves, enforces strict guards, supports deterministic `back()` replay, and records completion in `localStorage`. |
| Table context bridge      | `web/src/lib/tutorial/context.svelte.ts`                                   | `provideTutorial` / `useTutorial` Svelte context so game tables stay decoupled when not in a tutorial (`useTutorial() === null`).                                                                                                        |
| Shared UI overlay         | `web/src/lib/tutorial/`                                                    | `TutorialOverlay.svelte`: `Anchored.svelte` (`Callout.svelte` beside the target, placed by `place.ts` clear of what `keep.ts` reads off the table), `Spotlight.svelte` (the ring), `GoalTracker.svelte` and `TutorialComplete.svelte`.   |
| Route & registry          | `web/src/routes/tutorial/+page.svelte`, `web/src/lib/tutorial/registry.ts` | Lazy-loads engine, table UI, and tutorial definition at `/tutorial?game=<id>`. Entry buttons appear automatically in `GameSheet.svelte` and `Rules.svelte` via `hasTutorial(id)`.                                                        |

---

## 2. Lessons Learned from the Marchwall Pilot

### UX & Layout Rules (apply to every game)

1. **Beside the action, never over what is in play** (`docs/ui-standard.md` tenet 17).
   - The card (`Callout`) sits next to the step's target with a pointer, on the side that covers least of what matters, measured every frame (`place.ts`). Hard to cover: the target, `.act-mark`, lit things (`.spot-lit`, `.lit-breathe`), anything marked `data-tut-keep` (Quayside's open offer), the trade panel and the bar. Soft: your side of the table and the rivals' cards. With no free side it goes over the middle of the board, never a far corner unless nothing else fits.
   - Nothing is dimmed: the ring and the board's own act marks point. Keep step text naming places as the table shows them now ("in the offers panel", "the bar"), and re-read it after any layout change.
   - On a phone the table frames a `lot:N` target with its camera (Quayside's `focus`), and the overlay scrolls a target hidden below its scroller's fold into view.
   - The goals sit in a corner of the board; `TutorialDef.goalsDock` moves them where that corner is busy.
2. **Wait for the story** (`docs/motion.md`).
   - `useStory` reports each story. While a story plays the card shrinks to one line, scripted bot moves wait, and an `observe` step finishes only after the story it watches has started and ended (`TutorialSession.setStory`, a short settle so the table can start it). Skip in the bar still ends a story at once.
   - Write `observe` steps as what the story will show ("one player at a time, then each business pays").
   - An update that also deals the next round is told as the round that ended (Quayside's year-crossing scene), so the next round's hand and prompt wait for the story.
3. **Make the "Next" button unmistakable.**
   - Learners can miss when the tutorial is waiting for a click. Pulse the `Next` button (`tut-btn-pulse`) and brighten the card border on `explain` steps (respecting `prefers-reduced-motion`).
4. **Orient the player to the HUD before the first play.**
   - Always open with 1–2 short spotlighted steps explaining the player's own area (score, supply/hand) and the opponent's area before the first board action.
5. **Highlight every UI counter you mention.**
   - Whenever a step references a counter (e.g. `"Only 5 tiles remain"`), tag that exact DOM element with `data-tut="..."` (e.g. `data-tut="tiles-left"`) and spotlight it.
6. **Step Back, not Restart.**
   - The card should only offer **Previous step (`←`)**, never a full-restart button that risks wiping progress by accident. Because `ScriptedEngine` is 100% deterministic, `TutorialSession.back()` can replay from ply 0 to any earlier step's ply in milliseconds.
7. **Keep action cards clean.**
   - Don't add redundant `"Your turn — follow the highlight"` footer banners; the spotlight and card copy already communicate it.
8. **Always show the real final board and end-game scoring.**
   - Never jump straight from the last move to a modal that hides the board. Let final scoring beats play, show final per-piece point badges on the board during the closing `explain` step, and provide a **View final board** toggle on `TutorialComplete`.

### What Emberholm's rewrite added

- **Short and plain:** a title of a few words and one or two sentences. No badges: the card says what
  to press, the ring says where.
- **Mark only what the step asks for.** The opening allows 54 corners; the tutorial marks one
  (`Tutor.only`), so the card has room beside it.
- **A long game may stop early:** a tutorial is complete when its last step is, even if the scripted game isn't over (Mainline stops after seven turns, Colossi after the first of three ages). Its last card then says how the game ends and what counts.
- **A quick tap is never lost:** a tap while a "watch" step is settling ends the wait
  (`TutorialSession.catchUp`).
- **The goals** sit folded in a corner of the board.
- **Test both sizes:** `VIEW=390x844 E2E_SLOT=2 bun scripts/e2e-emberholm-tutorial.ts` beside the desktop
  run; `SHOTS=<dir>` keeps a picture of each step. It fails if anything lies over what a step asks for.

### Engineering Pitfalls Avoided

1. **Svelte 5 `$effect` infinite loops (`effect_update_depth_exceeded`):**
   - Reporting sub-turn UI draft state from a game table into `TutorialSession` inside `$effect` will loop if `reportDraft` synchronously reads/writes reactive session state (`this.draft`, `this.step`, `this.snap`).
   - **Rule:** Always wrap `tutorial.reportDraft(...)` in `untrack(...)`, keep `setDraft` wrapped in `untrack(...)`, and derive `session.rs` with `$derived.by` so unrelated session state changes don't re-create `RoomState`.
2. **Preserving live-game state hashes (`golden_replay`):**
   - Adding a short-game tutorial cap (like `pile_size: Option<u8>` in `Marchwall::Config`) must not change postcard serialization of the live `Game` struct.
   - **Rule:** Mark setup-only tutorial fields with `#[serde(skip)]` on the game struct (applied once in `setup` / `Phase::Setup` resolve) and verify `golden_replay` passes unchanged.
3. **Responsive duplicate DOM anchors (`data-tut`):**
   - Games often render separate desktop and mobile markup (e.g. `Players.svelte`'s `.corners` vs `.chips`), with one hidden via CSS `display: none`.
   - **Rule:** Put `data-tut` on both variants; `Spotlight.svelte` iterates `querySelectorAll` and picks the first element with a non-zero bounding box.
4. **Carried-over client draft state & symmetric plays:**
   - Marchwall's `useDraft` remembers the last tile rotation (`turned`) across turns. Requiring `rot: 0` on a symmetric tile (like a Priory) blocked confirmation when `turned` was `2` from an earlier turn.
   - **Rule:** Omit `rot` constraints for symmetric placements, and always run a **real headless browser E2E test** (`e2e-tutorial.ts`), not just a headless engine unit test—browser tests catch DOM key mismatches (`road2` vs `road:2`), camera glide timing, and draft state carryover.
5. **Vertical/horizontal SVG `<line>` spotlight targets (Emberholm):**
   - `getBoundingClientRect()` on a vertical or horizontal SVG `<line>` (e.g. hex road edges) reports `width: 0` or `height: 0` (stroke-less geometry).
   - **Rule:** `Spotlight.svelte` checks `r.width > 0 || r.height > 0` and expands thin lines to a minimum `14×14` centered highlight box so every board edge spotlights cleanly.

---

## 3. Checklist for Adding a Tutorial to Another Game

1. **Engine / WASM:**
   - Export `ScriptedTable` in `web/src/lib/engine/games/<game>.ts` (already generated by `export_table!` once `just wasm` runs).
   - If a full game runs longer than 10 minutes, add an optional `#[serde(default)]` short-game config cap (hidden from `GAMES.<game>.options`, `#[serde(skip)]` on the game struct if needed to preserve `golden_replay`).
   - Use `script.shuffles` for predetermined hands/decks and `script.randoms` for predetermined dice rolls (`Ctx::random`).
2. **Table UI hooks (minimal):**
   - Add `data-tut="..."` attributes to player panels, opponent panels, key counters, board targets, and confirm buttons.
   - Read `const tutorial = useTutorial();` in `<Game>Table.svelte`:
     - Stories are reported by `useStory`; there is nothing to wire.
     - Report sub-turn draft state in `$effect` inside `untrack(...)`.
     - Guard clicks/confirm against `tutorial.interactive` and `tutorial.guard?.ui`, calling `tutorial.nudge()` on off-script taps.
     - Suppress the default `<Results />` modal while `tutorial?.active` (let `TutorialComplete` handle the wrap-up while keeping the final board inspectable).
3. **Tutorial definition & registry:**
   - Author `web/src/lib/tutorial/games/<game>.ts` (`TutorialDef`):
     - Intro + HUD overview (`seat:0`, rival, key counters).
     - Strict guided turns introducing one mechanic per turn.
     - Closing stretch with `showGoals: true` and 2–3 live `goals`.
     - Closing `outro` explain step inspecting final scoring.
   - Register it in `web/src/lib/tutorial/registry.ts` (supports multiple entries per game, e.g. per-faction tutorials for Briarwood).
4. **Tests:**
   - Add `web/src/lib/tutorial/games/<game>.test.ts` (Bun unit test against real WASM verifying every scripted ply, action guard, final score, and goal).
   - Extend or add a Puppeteer E2E test walking through `/tutorial?game=<game>` with 0 console/page errors.
