# Engine model (agora_core)


- Every peer runs the same engine. Cards are opaque `CardRef` slots. The only faces an engine may branch on come from `PublicKnowledge`.
- `SeatKnowledge` is for `private_view` and `legal_actions` only.
- Engines ask for shuffles, reveals and randomness through `Ctx`, and receive the results in `resolve()`.
- Rules that depend on a hidden hand are enforced after the fact with `AbsenceClaims`: playing off-suit claims "I hold none". Showing a claimed card later is a revoke.
- `apply()` may mutate as it goes: the runtime restores the state when it returns `Err`.
- No `HashMap`s, clocks or ambient randomness in engines: `agora_sim` hashes every replica after every step and fails on any drift.
- `Game::achievements(seat)` names the achievement ids (`<game>.<name>`, matching `web/src/lib/profile/achievements.ts`) a seat earned, judged from the engine's own state once `outcome()` is set (keep any tally it needs in the state, like Emberholm's `cornered`). The wasm snapshot carries them (`achievements`, per seat). Each game's sim checks every replica agrees and each one fires.

