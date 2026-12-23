# Marchwall's art: what to improve

Written 2026-12-22 while remaking the table, from every tile of each set side by side and from games
played on them. Sections 1, 2, 3, 5, 6 and 8 are built; the rest isn't. The sets are Storybook (free), Low poly and Steampunk. How
art is made is in `art-direction.md`; the prompts live in `art/kit/prompts/marchwall.md` and the
per-skin words in `art/kit/brief.py`.

Ordered by what a player gains for the work it takes.

## 1. A pose for each job (built 2026-12-23, all sets)

A follower's figure shows its job: a traveller on a road, a farmer resting in a field, a monk at a
priory, a knight in a town. Every set's sheet 12 holds the four (`WIDTH` in
`art/kit/followers_marchwall.py`, `FIGURE` in `web/src/lib/games/marchwall/px.ts`).

## 2. Storybook: followers in stronger colours (built 2026-12-23)

Sheet 12 repainted in pale, flat grey cloth (the prompt is in `art/kit/brief/marchwall-storybook.md`).
What made the seat colours clear: cloth over at least half of each figure, near-black armour, and
`cloth_light` in `kit.py`, the cloth's own lightness, so a seat's colour comes out as it is.
`NOT_CLOTH` keeps grey steel (a sword, a spanner) out of the tint.

## 3. Steampunk: a road you can see (built 2026-12-23)

A pale limestone road with brass rails, ivory and rose floor tiles and greener grass (sheets 15, 17,
14). A patterned floor must repeat a whole number of times across a tile or towns show a seam where
they join: `paving_span` in `kit.py`. `road_rag` is how ragged a road's edge is.

## 4. Low poly: buildings that are low poly (sheets 01, 02, 03, 21, 28–33)

The ground, trees and followers are faceted; the houses, church and walls are not. They still have
timber grain, ivy and painted stone, so from a distance the set reads as Storybook with a flat lawn.
It is the paid set with the least of its own character. Repaint those sheets with this in front of
each item list, attaching sheet 08 (trees) as the style reference:

> Stylized low-poly 3D game asset sheet, like a polished miniature diorama render. Every surface is a
> few large flat-shaded planes with crisp edges between them: a roof is two to six planes, a wall is
> one or two. One plain colour per plane. No painted detail at all: no wood grain, no bricks, no
> individual roof tiles, no ivy, no ink outlines. Timber frames are thick raised bars. Windows are
> single dark inset planes. Soft saturated pastel palette, gentle ambient occlusion.

For the walls (28–33) keep the guide attachment and add: "The wall is a run of large plain stone
planes; battlements are simple cubes." Its road edge is also blurred where the other sets' is crisp:
sheet 15 with "a clean straight edge, no soft fade".

## 5. Trees off the roads (built 2026-12-23, all sets)

`compose_marchwall.py` keeps a tree's or bush's whole picture, not only its foot, off roads, squares,
cottages, the church and its garden (`keep_clear`). What stands on a tile fades its shadow out before
the tile's edge, where it used to stop in a straight line.

## 6. The countryside round the map (built 2026-12-23, all sets)

It was one grass texture, smaller than a tile, repeated: its grid showed on a wide screen. No painting
was needed. `countryside()` in `art/kit/compose_marchwall.py` lays the set's own grass in patches, each
from a random offset, with soft light and dark over it; one 2048 px picture covers 800 board units (`LAND_SPAN`,
`SIZE` in `Surroundings.svelte`: change both). Only this picture:
`compose_marchwall.py --web --land --skin <set>`.

## 7. Later, if a set is repainted anyway

- **The cover** (shelf, rules page): its right edge is a bare green strip and a tile seam shows. Crop
  tighter, or paint a scene as the other games have.
- **Priory garden:** a small grey grid beside the church that nobody can read. Repaint larger, with
  visible green beds, or leave it out.
- **Banner towers:** the pennant is thin and lost at map zoom, and it is worth 2 points. A bigger
  shield on the front face helps more than a longer flag.
- **House variety:** four houses fill every town. A second sheet of four (a guildhall, a corner
  house, a workshop, a tall narrow house) would stop big towns looking stamped.
- **Night versions:** the tiles are one brightness in light and dark. A set of lit windows as an
  overlay would let a dark theme feel like evening without repainting a tile.

## 8. The paid sets' own country (built 2026-12-23)

From playing distance both paid sets were green fields with brown towns, like the free one. `kit.GRADE` now
gives Low poly harvest gold (wheat fields, brown roads, slate-blue roofs, autumn oaks) and Steampunk a
gaslit night (deep blue country, blue-grey trees), with no new sheets. The user picked them over mint and
umber on a played board. Paint a new sheet for either set in its original colours: the grade is applied
when the tiles are composed. `just art-judge marchwall` must stay green.

## Order I would do it in

Only 4 is left: it is the most work, and worth it only if Low poly is meant to sell. Build one set at a time (`kit.workers`
uses as many processes as free memory holds). Every rebuild ends with your approval of how it looks, then an upload to the art
bucket.
