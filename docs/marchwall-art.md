# Marchwall's art: what to improve

Written 2026-12-22 while remaking the table, from every tile of each set side by side and from games
played on them. Nothing here is built. The sets are Storybook (free), Low poly and Steampunk. How
art is made is in `art-direction.md`; the prompts live in `art/kit/prompts/marchwall.md` and the
per-skin words in `art/kit/brief.py`.

Ordered by what a player gains for the work it takes.

## 1. A pose for each job (all three sets, no new painting)

Every set's follower sheet already holds **four figures**: a traveller, a farmer lying down, a monk
and a knight. The build keeps the first and throws the rest away, so a follower on a field looks the
same as one on a road. Using them tells you what a follower is doing without tapping it, which
matters most for fields (the ones that never come home).

- `art/kit/marchwall.py`, `SHEETS`: `"sheet-12-followers": ["traveller", "farmer", "monk", "knight"]`.
- `art/kit/followers_marchwall.py`: colour all four per seat (32 pictures a set instead of 8).
- `web`: `Follower.svelte` picks the picture from the feature's kind; the supply keeps the traveller.
- Check first: the farmer is low and wide, so give it the same foot ring and a slightly larger
  scale; the knight's armour is dark, so its surcoat must carry the seat colour (Storybook's knight
  shows the least cloth).

## 2. Storybook: followers in stronger colours (one sheet)

Storybook's grey cloth is dark and shaded, so orange, brown and grey seats come out close together;
Low poly and Steampunk, painted on flatter cloth, are clear. The ring under the figure carries the
colour today. Repaint sheet 12 and attach the current one for style:

> Hand-painted medieval storybook game asset sheet, warm palette, dark brown ink outlines, painterly
> texture. Three-quarter view from above like a tabletop diorama: the camera looks down at about 45
> degrees and is turned slightly, about 20 degrees, to the right. Light from top-left. No cast shadow
> on the background. Items in one row, isolated and well separated, not touching. Perfectly flat
> solid magenta #FF00FF background. No text, no labels. 4 items: small game pieces on round wooden
> bases, about three times taller than wide: a standing traveller with a staff, a farmer lying on the
> grass, a hooded monk, a knight in a long surcoat and cloak that cover most of his armour. All
> clothing is one flat, light neutral grey (#B8B8B8) with only soft, pale folds: no dark shading, no
> brown or coloured tint on the cloth, and cloth covers at least half of each figure. Skin, wood,
> leather and metal keep their own colours.

## 3. Steampunk: a road you can see (two textures)

The road is dark ash on dark grass, and the town floor is dark iron, so at the zoom of a full map
roads, towns and shadows run together. Roads are what players trace most. Same prompts as today with
new subjects (`SUBJECTS` in `brief.py`), then rebuild:

- `sheet-15-tex-road/subject`: "Pale crushed limestone road with two thin polished brass tram rails
  set flush along it, light warm grey, clearly lighter than grass."
- `sheet-17-tex-paving/subject`: "Worn ivory and dusty-rose encaustic floor tiles with thin brass
  joints, light and even, low contrast."
- `sheet-14-tex-grass/subject`: "Moss-green grass, medium brightness, calm and even, only faintly
  sooty."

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

## 5. Trees off the roads (all sets, code only)

`compose_marchwall.py` lets a tree's crown hang over a road: the willow on the bend, the birch on the
straight road, and in Steampunk a tree across the village square, which hides where three roads end.
Keep a picture's whole drawn box, not only its foot, off roads and squares; the picture rises north,
so that means a wider margin south of a road. Rebuild all three sets once.

## 6. The countryside round the map repeats (all sets, one texture each)

`countryside.webp` is one small square, and on a wide screen its grid shows (Steampunk most). Paint
one 2048 px square per set that is calm and has no feature the eye can find twice:

> Seamless-looking ground texture seen straight from above (orthographic), hand-painted storybook
> style, even lighting, no shadows, no objects, fills the whole square edge to edge, 2048x2048. Quiet
> meadow, a little darker and greyer than a game tile, broad soft patches of slightly different green
> with no edges, no flowers, no stones, nothing that stands out.

(Low poly: "large flat-shaded triangular facets in three close greens". Steampunk: "short sooty moss,
broad soft patches".)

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

## Order I would do it in

1 and 5 together (no painting, one rebuild), then 3 (Steampunk's roads), 2, 6, and 4 last: it is the
most work, and worth it only if Low poly is meant to sell. Every rebuild ends with your approval of
how it looks, then an upload to the art bucket.
