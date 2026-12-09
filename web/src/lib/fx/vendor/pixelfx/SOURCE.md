# pixelfx (vendored)

- From https://github.com/patch-gg/pixelfx, commit `5294518ce7c72e48b6100a744596e0acf57f2826` (2026-11-12), MIT (see `LICENSE`; parts by Hugo Duprez and Hollow Crown, also MIT).
- Taken unchanged: `src/core/*` → `core/`, and only the effects we use → `fx/<category>/` (each with its category's `_lib.js`):
  melee/claw-swipe, melee/dagger-flurry, impacts/hit-spark, impacts/blunt-hit, impacts/heavy-landing,
  spawn/poof, pickups/collect-burst, pickups/loot-beam, pickups/chest-open, explosions/small-explosion.
- Not taken: the gallery, the tools, and the Patch Pixel font (not MIT).
- Never edit these files: write our own effect in `../../effects/` instead, and to update, copy a newer commit over and note it here. See `docs/fx.md`.
