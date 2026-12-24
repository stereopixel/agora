# Agora

Peer-to-peer board game site. The plan and milestones are in `docs/plan.md`; keep its milestone table current.

## Rules

- **Game logic is written test-first from a `RULES.md` spec per game.** greenway (`../greenway`) is architecture reference only. Never copy its game logic: it has known bugs.
- **No UI is ported** from greenway or racing-game.
  - The design system lives in `web/src/lib/design`.
  - Colours are tokens in `web/src/app.css` (`bg-surface`, `text-ink`, `bg-accent`, `--seat-N`…). Never use raw hex in components.
  - **Tables follow `docs/ui-standard.md`** (the table standard: `TableFrame` regions, one bar, one card per player, one symbol per thing, the spotlight, stories). Its tenets are checked by `tenets.test.ts`, `symbols.test.ts`, `scripts/stability.ts` and the `shots.ts` audit.
  - Check new screens at phone width (390px), at 1024×768 (a tablet on its side: the narrowest side column) and on desktop.
  - Respect `prefers-reduced-motion`.
  - **Map-referenced animations:** Every board animation, effect, or flight (`MotionLayer`, `Receipt`, SVG floats) must be anchored in map/world coordinates (inside the transformed board group, or re-measured live from its map DOM anchor every frame) — never snapshotted once in camera/viewport coordinates, so panning, zooming, or camera glides never detach an animation from its tile or glade.
- Engines must be deterministic. They must never branch on a hidden card's value, only on public knowledge.
- Bump `PROTOCOL_VERSION` (`crates/agora_protocol`) on any wire-format change. Nothing keeps old formats working: no serde `default`/`skip_serializing_if` for compatibility, every field always sent.
- Game ids come from `GAMES` in `web/src/lib/engine/index.ts` (`GameId`); `games/registry.ts` is keyed by it, so a game without a table is a type error. Engines share `agora_core`'s `rule_error`, `RuleError::wrong_phase`, `distinct` and `Standings::ranked_by` instead of local copies.
- `reveals` must reject everything it can before a hidden card is shown: an action that plays a hidden card declares what it is (Emberholm's `Play { dev }`, `Bank { good }`), and `apply` checks the shown face matches; a claim checks it would win (`Claim`) before its cards show.
- The server is never in the game path.

## Map

- `crates/agora_core` engine trait, cards, claims, trade, standings · `agora_crypto` shuffles, proofs, beacon · `agora_hex` hex islands · `agora_protocol` `Table` and wire format (`PROTOCOL_VERSION`) · `agora_sim` `Sim`/`NetSim` test harness · `agora_wasm` wasm export.
- `crates/games/<g>` one game each: `RULES.md` (the spec), `crates/games/<g>/src/rules.rs` (pure rules), `tests/` (scenarios, sims, goldens). Games: briarwood, colossi, driftwake, emberholm, hedgerow, mainline, marchwall, quayside, taproom.
- `server/` Hono API (`src/`, migrations in `sql/`, tests in `tests/`).
- `web/src/lib/engine/` wasm loading and per-game bindings (`index.ts` = `GAMES`, `GameId`).
- `web/src/lib/games/<g>/` a game's table UI; `games/registry.ts` maps `GameId` to tables; `games/*.svelte.ts` and `beats.ts` are shared table state.
- `web/src/lib/protocol/` session layer (`Room`, `Host`, `Client`, `mesh`); `net/` transports (PeerJS, memory).
- `web/src/lib/design/` design system (`table/` the table's parts, `motion/` stories, `themes.ts`); `screens/` page-level views; `skins/` cosmetics data; `audio/`; `profile/`; `account/`.
- `web/src/routes/` SvelteKit pages (prerendered; dynamic data in query strings). `web/scripts/` e2e and asset tooling.

## Where things go

- New game rules: `crates/games/<g>/src/rules.rs` (pure), tested first from `RULES.md`.
- Game table UI: `web/src/lib/games/<g>/`. Pure logic next to it (`story.ts`, `status.ts`, `symbols.ts`, `marks.ts`, `mat.ts`), with colocated `*.test.ts`. Rune state in `*.svelte.ts`. Keep components presentational; split files over ~250 lines by concern.
- Shared UI goes in `web/src/lib/design/`, never copied into a game. Colours come from tokens in `app.css` only.
- Protocol/session logic goes in `web/src/lib/protocol/`, not in game code.
- Shared helpers: `web/src/lib/storage.ts` (all localStorage), `prefs.svelte.ts` (settings).
- Tests: colocated `*.test.ts` in `web/src`; Rust tests in each crate's `tests/`.

## Working efficiently

- A localized task: read only the directory involved, plus the architecture doc it points to. Don't explore the whole repo.
- Prefer targeted checks over full ones. Verified commands below.
- Architecture detail lives in `docs/architecture/`: `engine.md`, `protocol.md`, `web-session.md`, `web-ui.md`, `adding-a-game.md`, `mechanics.md`. Read the one you need, not all.
- Other docs: `docs/plan.md` (milestones; keep its table current), `docs/ui-standard.md` (the table standard, themes and tiles, with its checks), `docs/art-direction.md` (art: generated painted assets in `art/kit/`, one set per skin, `just art-<game> <skin>`), `docs/art-sets.md` (what a paid art set must be, in every game, and how one is made: `just art-judge <game>`), `docs/motion.md` (what just happened, told as a story: the Director and motion kit), `docs/marchwall-art.md` (what to repaint, with prompts), `docs/audio.md` (sound: recorded packs, channels, ambience and music), `docs/refit.md` (how a refit runs: order of work, art and sound lessons, done means), `docs/expansions.md`, `docs/deploy.md`.

## Checks (verified)

- Full Svelte/TS check: `cd web && bun run check` (passes; needs wasm built by `just wasm` on a fresh clone).
- One test file: `cd web && bun test src/lib/games/staged.test.ts`.
- All unit tests: `cd web && bun run test` (parallel, about 3 minutes). The table standard's checks: `bun test src/lib/games/tenets.test.ts src/lib/games/symbols.test.ts src/lib/design/contrast.test.ts`.
- No layout shift on a table: `cd web && bun scripts/stability.ts quayside` (dev server up; `JOBS` browsers at once, default 6).
- Format one file: `cd web && bunx prettier --check src/lib/games/staged.ts`. Per-file type checking isn't supported; use `bun run check`.
- One Rust crate: `cargo test -p game_quayside` (game crates are named `game_<g>`).

## Commands

Deploying: `docs/deploy.md` (Dokploy, TURN, backups, checks). Test deploys use `compose.prod.yml` (web, signaling, TURN; no database), with the web image built by `.github/workflows/images.yml`. `just backup` / `just backups` / `just restore <file>` (the `backup` service dumps nightly into the `backups` volume) · `just setup` (also writes a dev `.env`) · `just web-dev` · `just api-dev` (+ `just db`, `just turn`) · `just migrate` · `just api-test` · `just check` · from `web/` with the dev server up: `bun scripts/shots.ts <outDir> <path>…` (screenshots; `SIZES=table`, `AUDIT=1`, `REDUCED=1`, see its header) · `bun scripts/behaviour.ts record|compare` (what each `/design` state offers, to prove a refactor changed nothing) · `/room?practice=1&…&seed=N` repeats a practice table · from `web/`: `bun run e2e:marchwall` (also `e2e:<game>` for the other tables) · `just up` / `just down` (`up` also runs the local art bucket, S3 on `localhost:4390`, publishes the art sets built here to it, and the site serves them at `/art-sets`) · `just art-publish [<game>/<set>…]` / `just art-check` / `just art-pull` (painted art sets live in an S3 bucket that `web`'s nginx passes on at `/art-sets`, not in git or the image; pinned by `web/src/lib/skins/art-sets.json`; docs/deploy.md "Painted art") · `just up-sales` (the stack with sales on, Polar sandbox) · `just up-demo` (site and signaling only, `STORE=demo`: the shop runs in each browser with free demo coins, no API, database or Polar; for showing it) · from `server/`: `bun run store:sync [--apply]` · from `web/`: `bun run e2e:store` / `bun run e2e:looks` (need `just db` and `just turn`; they run with `SKINS_OPEN=false`, the after-launch rule, since skins are open to everyone by default; sales on: code sign-in, a pack bought by signed webhook, Hearts relayed only, every browser shows the bought looks and a forced one shows the default; sales off: 404s and free looks) · `bun run e2e:reconnect` (reloads, a lost host and a second tab in real browsers) · `bun run e2e:kick` (needs the API's database and `just turn`: private table via invite fragment and typed password, lobby removal that survives a reload, a hide-my-IP seat offering only relay candidates, a mid-game vote kick, a bot finishes, one digest)
