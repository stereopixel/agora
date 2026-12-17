# Game art

Every game's pictures are painted by an image generator and cut, scaled, tinted and composed by
the scripts in `art/kit/` (see `art/kit/README.md`, `docs/art-direction.md`): one set per skin,
written to `web/static/art/<game>/<skin>/` (`just art-<game> <skin>`). Nothing here is loaded at
runtime; the web only reads what the scripts write. The built sets aren't committed: `just
art-publish <game>/<skin>` uploads one to the art bucket and pins it in
`web/src/lib/skins/art-sets.json` (docs/deploy.md, "Painted art"). The sheets in `art/kit/src/`
are committed, so any set can be built again.

```
art/
  kit/          the generated kit: prompts, briefs, guides, cleaning and composing scripts
  marchwall/    geometry.py, the one source of every Marchwall tile's shapes
  taproom/      Taproom's code-drawn art
  site/         the landing page's hero
  audio/        CC0 sound recordings and their licences (docs/audio.md)
  LICENSES.md   where every outside source came from
```

## Emberholm

Painted art from the generated kit (`just art-emberholm <skin>`; `art/kit/emberholm.py` and
`compose_emberholm.py`): terrain tiles (base game, ember veins and mist), the pieces tinted per
seat, harbours, cards, Ashfleet's and Tidewild's pieces, and the shoreline (one picture per base
map, and a halo laid under each land hex on Tidewild's maps). The board places every part at
runtime (`games/emberholm/PaintedIsland.svelte`). The Blender renders it had before M16 were
removed with the code that rendered them.

## Marchwall

Painted art from the generated kit (`art/kit/`, `just art-marchwall`): see `art/kit/README.md`. `art/marchwall/geometry.py` is still the one source of every tile's
shapes: it checks that each layout's meadow patches match the engine's fields, and writes
`web/src/lib/games/marchwall/shapes.json` (outlines and follower spots;
`python3 art/marchwall/geometry.py`), which the tile composer and the web both read. The Blender
renders it had before M16 were removed once the painted tiles covered every layout.

## Briarwood

Committed images in `web/static/art/quayside/svg/`; the code that drew
them was removed. Briarwood is fully painted (the `storybook` set). Quayside gets new art from the generated kit (`art/kit/`, `docs/refit.md`).
