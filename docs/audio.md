# Sound

Every table sounds the same way: real recordings, cut and layered by a script, at one loudness
per kind of sound, in one shared room. Effects carry their own sounds, so a claw is heard when the
claw shows. Under the game there is quiet music that fits its world. This is the standard. Code: `web/src/lib/audio/` (player), `web/scripts/sfx/` (build). Briarwood is the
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
hatches, hammers on hull plate). Emberholm's comes from clips already in `art/audio/src`.

## Playing

- A game turns events into `Cue`s in a pure `sounds.ts`: id, gain, pan, delay, and optionally
  rate, bus and gap. Your own moves are full volume and centred. Other players' are at `OTHERS`
  gain, panned by seat (`panFor`).
- `Sfx` picks a variant each time, never the same one twice running. It also nudges the pitch by
  up to ±3% unless the cue sets a rate. Both are seeded, so tests are repeatable.
- **Levels:** Settings has one switch and two sliders, so each says plainly what it does: Game
  sounds (`prefs.effects`, 80%) and Music (`prefs.music`, 40%). A cue is `fx` (the game) or `ui`
  (anything starting `ui.`); `ui` always sits a little under (`UI_TRIM`). Don't add a slider for a
  kind of sound: fix its loudness here instead. Everything ends in one gentle compressor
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

## Music

There is no ambience: wind and birds on a loop added noise, not place. Music does that job.

- A game names its tracks in `MUSIC` (`audio/music.ts`): **at least six, about 12 minutes in all**,
  chosen for its world (Driftwake is space music, Quayside a harbour town, Taproom a tavern, Mainline a long journey, Hedgerow a country walk). Two
  games may share a track that fits both.
- `useStory` plays them for as long as the table lives, in a new order at each table, with a short
  pause between (`GAP`). Settings names what is playing and has Next and Repeat; a repeat is stored
  per game (`prefs.repeats`).
- `audio/tracks.ts` lists every track with its title, author, page, file address and checksum.
  `bun scripts/sfx/music.ts [id…]` fetches the original into `art/audio/music/` (not in git),
  checks it, sets it to −20 LUFS with one gain, so its quiet parts stay quiet, and writes
  `static/music/<id>.mp3` (96 kbps). A piece under about 75 seconds plays through two or three
  times (`times`) and fades out.
- It streams from an `<audio>` element, fades over 1.5 s, pauses while the page is hidden and dips
  (`DUCK`) while a story is told. Nothing downloads before the first tap, or while Music is at 0.

## Budgets

| What                   | Most             |
| ---------------------- | ---------------- |
| a sprite pack (Ogg)    | 600 KB           |
| a music track          | 5 MB             |
| sounds ringing at once | 12 (`maxVoices`) |

`packs.test.ts` and `music.test.ts` check them.

## Adopting it in a game

Done: Briarwood, Marchwall (`recorded/marchwall.ts`: a tile set down and a follower stood up in
three takes each, a bell for a town, steps for a road, a deep bell for a priory, sheep for a field).

1. Move the game's pack to `recorded/<game>.ts`. Keep only its own moments; shared things come
   from `ui`.
2. Give every repeated sound (moves, placing, cards) 2–4 takes.
3. Cue each moment from its story step.
4. Throw dice with `ThrownDice`, and cue `dice.roll` from the story.
5. Add six or more music tracks to `tracks.ts` and `MUSIC`, chosen by ear on a listening page.
6. Credit every clip in `art/audio/LICENSES.md`. Run `just sfx` and the tests. Listen at the
   table, at 390 px and on desktop.
