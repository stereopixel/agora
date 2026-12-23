# Sound

Every table sounds the same way: real recordings, cut and layered by a script, at one loudness
per kind of sound, in one shared room. Effects carry their own sounds, so a claw is heard when the
claw shows. Under the game there is an ambience loop, and music for players who turn it on. This is
the standard. Code: `web/src/lib/audio/` (player), `web/scripts/sfx/` (build). Briarwood is the
worked example.

Sound is **decoration**, like motion (`docs/motion.md`): it never carries anything the screen and the
log don't also show.

## Sources

- **CC0 only**, as for textures (`art/LICENSES.md`). We currently use OpenGameArt CC0 uploads:
  Kenney's packs and the other authors in `art/audio/LICENSES.md`. A file that offers several
  licences is fine if CC0 is one of them.
- Download into a scratch folder, never into the repo. Copy only the clips a recipe uses into
  `art/audio/src/<author>-<pack>/`, and add a row to `art/audio/LICENSES.md` (file, source URL,
  author, licence) in the same change.
- Long recordings are cut to the stretch used and kept as Ogg Vorbis q7. Short clips are kept as
  downloaded.

## How a sound is built

A **recipe** (`web/scripts/sfx/recorded/<pack>.ts`) is one take, or a list of takes (variants).
A take is a list of layers, each a clip trimmed (`from`, `to`), placed (`at`), pitched (semitones),
filtered (`hp`, `lp`), faded and set in decibels. `layers.ts` sums the layers. It then adds the
shared room (one small reverb for every sound, `room` 0–1) and cuts the silent tail. Last, it
brings the sound to its class's loudness:

| Class   | Loudness (loudest 200 ms, K-weighted) | For                                      |
| ------- | ------------------------------------- | ---------------------------------------- |
| `ui`    | −20 LUFS                              | taps, confirm, cancel, your turn, a loss |
| `world` | −16 LUFS                              | cards, pieces, coins, dice, game moments |
| `hit`   | −14 LUFS                              | blows, slashes, thuds, bombs, clashes    |

Peaks stay under −1 dBFS: a limiter shaves up to 9 dB off a sharp attack, and past that the whole
sound is turned down. A sound that comes out well under its class (a single click) is quiet on
purpose; `render.ts` prints every sound's loudness so it can be checked.

`just sfx` (or `bun scripts/sfx/render.ts [pack…]`) writes `web/static/sfx/<pack>/`. Each pack is
one sprite file (Ogg and MP3) plus `manifest.json`. A sound with variants is stored as `id#1`,
`id#2`… The same recipes always give the same bytes. Commit the result.

## Packs

| Pack     | Holds                                                                     |
| -------- | ------------------------------------------------------------------------- |
| `ui`     | what every table shares: interface sounds, cards, dice roll, pieces, coin |
| `fx`     | the shared effects' sounds and the die's clack (`FX_SOUNDS`)              |
| `<game>` | only what is the game's own (Briarwood's march, horn, uprising)           |

A table uses only its own pack for its moments, recorded to fit them (Quayside: a deed is a
paper and a stamp, a shop a wooden sign and hammer taps, an offer the shop door's bell, a refusal
a crumpled page and two low notes, a business growing a rising chime on the same bell). The `ui`
pack's casino card and chip clips (`piece.place`, `card.flip`) stay for the older tables only
(`docs/ui-standard.md` tenet 16).

Ids live in TypeScript lists (`audio/ids.ts`, `games/<g>/sound-ids.ts`) that the player, the
build and `packs.test.ts` share. Every pack is recorded; nothing is synthesised. Driftwake's is a ship's own noises (switches,
hatches, hammers on hull plate). Emberholm's comes from clips already in `art/audio/src`; it
borrows Quayside's harbour breeze for its shore and the shared medieval tracks for music.

## Playing

- A game turns events into `Cue`s in a pure `sounds.ts`: id, gain, pan, delay, and optionally
  rate, bus and gap. Your own moves are full volume and centred. Other players' are at `OTHERS`
  gain, panned by seat (`panFor`).
- `Sfx` picks a variant each time, never the same one twice running. It also nudges the pitch by
  up to ±3% unless the cue sets a rate. Both are seeded, so tests are repeatable.
- **Channels:** each cue plays on `fx` (the game) or `ui` (anything starting `ui.`). Loops play on
  `amb` and `music`. Settings has a master volume and a slider per channel. Defaults: master 80%,
  game 100%, interface 70%, ambience 50%, music off. Everything ends in one gentle compressor
  (`graph.ts`).
- **Amounts climb:** money or points counted in play use `countUp(amount, count)` in
  `audio/cue.ts`. It gives one tick per `per` (at most 12), 75 ms apart and a little closer as
  they go, each a note higher up a major pentatonic scale (`CLIMB`, as a `rate`, so no random
  nudge), and a `till` sound after the last when the sum is at least `till.from`. Quayside counts
  in 20k steps with its till from 100k (`COUNT` in `games/quayside/story.ts`).
- **Throttling:** a burst of events plays at most `MAX_BURST` cues, repeats collapsed. A story's
  cues are not thinned: they are already spaced on its timeline, and a count needs all its ticks. The same id
  doesn't restart within 40 ms unless the cue sets `gap: 0` (two dice landing together).

## Sound with motion

A sound that belongs to a moment is a `cue` part of its story step (`docs/motion.md`), at the time the
picture lands. What belongs to the latest view (an end fanfare) waits with `Director.whenShown`.

## Ambience and music

- A game names its loops in `BEDS` (`audio/beds.ts`). `useStory` plays them for as
  long as the table lives.
- Loops are built by `bun scripts/sfx/loops.ts`. It mixes stretches of recordings in stereo and
  crossfades the overhang into the start, so the seam can't be heard. Ambience is normalised to
  −30 LUFS and music to −23 LUFS. Files go to `static/sfx/<pack>/amb.*` and `static/music/<game>/*`.
- The ambience is decoded and looped without a gap. Music is streamed from an `<audio>` element.
  Both fade in and out over 1.5 s, drop out while the page is hidden, and follow their sliders live.
- Nothing downloads before the first tap or key, or while its channel is at 0. Music starts at 0,
  so a player opts in.
- Music drops to half (`DUCK`) while a beat card is up.
- A game ships 3–4 tracks (`Track`: a stable `id`, a title, a file), so it doesn't wear thin. By
  default they all play in turn, from a different one each table (`playlist`). Settings shows a
  Track choice while a table's bed plays (`bedNow`); a player can keep to one track, stored per
  game (`prefs.music`, `setMusic`). A new choice starts the music again on that track.

## Budgets

| What                   | Most             |
| ---------------------- | ---------------- |
| a sprite pack (Ogg)    | 600 KB           |
| an ambience loop       | 1 MB             |
| a music track          | 3 MB             |
| sounds ringing at once | 12 (`maxVoices`) |

`packs.test.ts` checks the packs and Briarwood's loops.

## Adopting it in a game

Done: Briarwood, Marchwall (`recorded/marchwall.ts`: a tile set down and a follower stood up in
three takes each, a bell for a town, steps for a road, a deep bell for a priory, sheep for a field;
countryside wind and birds; four tracks, one shared with Briarwood).

1. Move the game's pack to `recorded/<game>.ts`. Keep only its own moments; shared things come
   from `ui`.
2. Give every repeated sound (moves, placing, cards) 2–4 takes.
3. Cue each moment from its story step.
4. Throw dice with `ThrownDice`, and cue `dice.roll` from the story.
5. Add an ambience loop and 3–4 music tracks (auditioned on a listening page) to `BEDS`.
6. Credit every clip in `art/audio/LICENSES.md`. Run `just sfx` and the tests. Listen at the
   table, at 390 px and on desktop.
