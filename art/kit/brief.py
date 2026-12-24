"""Image-generator prompts for one skin of a game: `python3 art/kit/brief.py <game> <skin>` writes
`art/kit/brief/<game>-<skin>.md` (or `just art-brief <game> <skin>`).

A skin is the same sheets painted in another style. Each game's sheets are one template,
`prompts/<game>.md`, whose blocks say what is on a sheet, in what order, size and camera; the
style is left as `<<object>>` (item sheets), `<<wall>>` (sheets repainted from a guide) and
`<<texture>>` (ground textures). `STYLES` fills them per skin. `prompts/ui.md` is a skin's
interface props (`<<ui>>`), built by `brief.py ui <skin>` for skins whose theme has props. Everything else stays the same in
every skin, so the clean and compose steps cut and place the new sheets exactly as the old.
"""

from __future__ import annotations

import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent

STYLES: dict[str, dict[str, str]] = {
    "storybook": {
        "object": "Hand-painted medieval storybook game asset sheet, warm palette, dark brown ink outlines, painterly texture",
        "wall": "a hand-painted medieval storybook game asset sheet: warm palette, dark brown ink outlines, painterly texture",
        "texture": "hand-painted storybook style",
        "plate": "Painted in the manner of an old naturalist's field guide: loose watercolour and gouache over fine sepia ink lines, fresh natural colours, visible brush texture on cream paper, crisp in the subject and soft behind it",
        "scifi_object": "Hand-painted space-opera storybook game asset sheet, warm retro-futuristic palette with brass, amber, cobalt and teal accents, dark ink outlines, rich painterly gouache texture",
        "scifi_texture": "hand-painted space-opera storybook style, warm painterly gouache texture",
        "ancient_object": "Hand-painted ancient-world storybook game asset sheet, sunlit palette of sandstone, terracotta, turquoise and gold, dark brown ink outlines, rich painterly gouache texture",
        "ancient_texture": "in a hand-painted ancient-world storybook style, sunlit palette of sandstone, terracotta, turquoise and gold, rich painterly gouache texture",
    },
    "lowpoly": {
        "object": (
            "Stylized low-poly 3D medieval game asset sheet, like a polished miniature diorama render: simple "
            "geometric forms built from clean flat-shaded facets with crisp edges between them, a soft "
            "saturated palette of warm and cool pastels, gentle ambient occlusion in the corners, no "
            "outlines, no painted or noisy texture, no photorealism"
        ),
        "wall": (
            "a stylized low-poly 3D medieval game asset sheet: simple geometric forms built from clean "
            "flat-shaded facets with crisp edges, a soft saturated pastel palette, no outlines, no painted "
            "or noisy texture"
        ),
        "texture": (
            "stylized low-poly style, small flat-shaded triangular facets in a few close tones, no "
            "outlines, no noise"
        ),
    },
    "steampunk": {
        "object": (
            "Art Nouveau and Belle Epoque steampunk game asset sheet, an elegant fin-de-siecle "
            "industrial town: flowing whiplash curves, wrought-iron and brass filigree shaped like "
            "vines and lilies, stained-glass and mosaic accents, glazed tiles, copper pipes with "
            "ornate brass valves and gauges everywhere, a dense punk tangle of exposed copper and brass pipes, tubes and conduits snaking over walls, roofs and machinery, bundled side by side, with elbows, T-joints, flanges, rivets, valve wheels, pressure gauges and small boilers, a refined palette of verdigris green, "
            "polished brass, warm ivory, dusty rose and deep burgundy, fine dark ink outlines, "
            "smooth lithograph poster shading, rich small details"
        ),
        "wall": (
            "an Art Nouveau and Belle Epoque steampunk game asset sheet: flowing whiplash curves, "
            "wrought-iron and brass filigree, a dense tangle of exposed copper and brass pipes and tubes bundled along the masonry with elbows, flanges, rivets, valve wheels and gauges, verdigris, "
            "brass, ivory and burgundy palette, fine dark ink outlines, smooth lithograph poster shading"
        ),
        "texture": (
            "Art Nouveau and Belle Epoque illustration style, smooth lithograph poster shading, "
            "muted verdigris, ivory and warm umber palette"
        ),
        "ui": (
            "Art Nouveau and Belle Epoque steampunk game interface ornament sheet: flowing whiplash "
            "curves, polished brass and copper with verdigris, wrought-iron filigree shaped like "
            "vines and lilies, fine dark ink outlines, smooth lithograph poster shading"
        ),
    },
}

# Steam the generator paints as solid shapes, which the magenta key cuts cleanly; a soft
# see-through wisp would keep a magenta fringe.
STEAM = (
    "no glow or semi-transparent effects; small puffs of steam rise from the chimneys, vents and "
    "pipe valves, drawn as solid opaque ivory Art Nouveau swirls with fine ink outlines, never "
    "see-through, each puff touching the chimney or pipe it rises from"
)
STEAMY = (
    "sheet-01-town-houses",
    "sheet-02-cottages",
    "sheet-03-priory",
    "sheet-07-village",
    "sheet-10-fields",
    "sheet-11-props",
    "sheet-21-banner-tower",
)

# Per game, then skin: a skin that changes what things are, not only how they are painted, fills the template's
# `[[key|default]]` slots: `sheet-NN-name/key` for one sheet, or `key` for every sheet that has
# it. Each item sheet's subject must list as many items, in the same order, about the same size
# and footprint as the default, so the clean and compose steps place them unchanged.
SUBJECTS: dict[str, dict[str, dict[str, str]]] = {
    "marchwall": {
        "steampunk": {
            **{f"{sheet}/fx": STEAM for sheet in STEAMY},
            "sheet-01-town-houses/subject": (
                "four 1-2 storey narrow town houses of ivory stone and brick with curved mansard roofs "
                "of verdigris copper and slate, tall chimney stacks with brass caps, wrought-iron "
                "balconies with flowing floral railings, round and arched windows with stained glass, "
                "bundles of copper and brass tubes climbing the walls, crossing the roofs and arching between the chimneys, with brass valves, elbows and small pressure gauges, one with a large ornate clock face and one with a "
                "hanging gear-shaped sign without text; the first two narrow, the last two wider."
            ),
            "sheet-02-cottages/subject": (
                "three small one-storey brick cottages with curved tin roofs, glazed tile trim, a "
                "copper stovepipe with a brass valve, thick bundles of copper tubes running along the walls and over the roof into a riveted rain tank, and one larger brick cafe-tavern with a glass-and-iron canopy, a "
                "hanging cog-shaped sign without text and a wrought-iron bench; no grass, garden or "
                "ground around them."
            ),
            "sheet-03-priory/subject": (
                "an ornate observatory hall of ivory stone with a clock tower, a ribbed brass and "
                "glass dome and a telescope poking out, bundled copper tubes, vents and a small boiler on its roof and down its walls, the "
                "largest building, about two town houses wide; a low wall with flowing wrought-iron "
                "arches and pipe railings; a small iron-and-glass greenhouse over small garden beds."
            ),
            "sheet-07-village/subject": (
                "an ornate brass water pump with a valve wheel, pipes and a small curved wrought-iron "
                "canopy, a market kiosk with a striped canvas awning on a flowing iron frame with "
                "brass fittings and a little chimney pipe, and a round mosaic-tiled village square "
                "with a brass drain cover in the middle, seen straight from above as a flat ground "
                "patch."
            ),
            "sheet-08-trees/subject": (
                "a soot-darkened oak, a pale birch, a pair of dark pines, a clockwork tree with a "
                "riveted brass trunk wrapped in coiled copper tubes and copper leaves, a willow; full trees with the trunk foot "
                "visible, no grass base."
            ),
            "sheet-09-small-nature/subject": (
                "two different dusty bushes, a patch of rust-red wildflowers, a heap of scrap gears and "
                "bolts, a small brass boundary post, a rusted iron pipe section lying on its side."
            ),
            "sheet-10-fields/subject": (
                "a hedge running left to right, a flowing wrought-iron railing fence running left to "
                "right, a hop field patch with rows of poles and wires seen straight from above, a "
                "small steam tractor with a brass boiler, pipes and a tall funnel, two sheep in "
                "different poses."
            ),
            "sheet-11-props/subject": (
                "an iron handcart with spoked wheels, a coal wagon, an ornate Art Nouveau gas street "
                "lamp with a blank sign board, a group of riveted pressure tanks joined by copper "
                "pipes and valves, a small pennant on a brass pole."
            ),
            "sheet-12-followers/subject": (
                "small game pieces on round brass-rimmed wooden bases, about three times taller than "
                "wide: a standing engineer with brass-framed goggles with amber lenses on the forehead, a long all-brass wrench and a small brass boiler backpack with tubes looping over the shoulders, a "
                "farmer in a flat cap lying on the grass, a hooded clockmaker holding a pocket watch, "
                "a knight wearing a long flat neutral grey surcoat and cloak over dark riveted iron "
                "armour with a round-topped helmet, holding a sword."
            ),
            "sheet-14-tex-grass/subject": "Moss-green grass, medium brightness, calm and even, only faintly sooty.",
            "sheet-15-tex-road/subject": (
                "Pale crushed limestone road, light warm grey, clearly lighter than grass, with two "
                "thin polished brass tram rails set flush along it. The rails are perfectly straight "
                "and parallel and run from the top edge to the bottom edge, one a third of the way "
                "in from each side."
            ),
            "sheet-16-tex-cobble/subject": "Worn dark red brick pavers in a herringbone pattern.",
            "sheet-17-tex-paving/subject": (
                "Worn ivory and dusty-rose encaustic floor tiles with thin brass joints, light and "
                "even, low contrast."
            ),
            "sheet-21-banner-tower/subject": (
                "a tall square ivory stone clock tower with iron bands, a large ornate clock face, "
                "bundles of copper tubes climbing its corners and spiralling round it, and a small brass dome, rising well above "
                "two-storey houses; on its front face a large heater shield, "
                "deep blue field with a bold gold chevron and gold rim; on top a brass pole flying a "
                "long blue swallow-tailed pennant with a gold stripe."
            ),
            "wall-material": (
                "soot-dark red brick banded with riveted iron plates, with copper pipes and small "
                "brass gauges along the face, the same brick and iron as the attached wall sheet"
            ),
            "wall-face": "a brick face",
            "wall-top": "a riveted iron parapet with square crenels",
            "walkway": "an iron-plated walkway with copper steam pipes and brass valves running along it",
            "wall-bend": "the bricks, iron bands, parapet and pipes",
            "tower": "round brick boiler tower with iron bands and a small brass dome on top",
            "gate-towers": "two round brick boiler towers with iron bands and brass domes",
            "gate-doors": "with a riveted iron portcullis raised halfway and a dark passage",
        },
    },
}

WALL_FIT = (
    "Fit the blocks exactly: the whole wall exactly as wide and as tall as the grey blocks of its "
    "item, its middle tower exactly as wide as the layout's grey tower block, never wider; each "
    "end stops exactly where its grey block stops, with no tower there. Low-poly towers stay "
    "slim, the same width as in the layout."
)

# What one skin adds to one sheet's prompt, after the shared text: a fix found in its pilot.
EXTRA: dict[str, dict[str, str]] = {
    "lowpoly": {
        # the pilot's grass was a loud lime with hard contrast between facets
        "sheet-14-tex-grass": (
            "Muted, slightly desaturated sage and olive greens, low contrast between neighbouring "
            "facets, large facets, calm enough to sit under game pieces."
        ),
        # the first paint made the towers fatter than the guide's, so the right wall came out
        # 27% (sheet 29) and 8% (sheet 28) off its guide box
        **{
            f"sheet-{n}": WALL_FIT
            for n in (
                "28-walls-cap-across",
                "29-walls-cap-upright",
                "30-walls-diagonal-rising",
                "31-walls-diagonal-falling",
                "32-walls-deep-gate-across",
                "33-walls-deep-gate-upright",
            )
        },
        "sheet-22-corner-tower": (
            "Keep the tower slim: exactly as wide and as tall as the grey block, never chunkier."
        ),
    },
}

# Each game's pilot sheets: the first batch, signed off before the rest is painted.
PILOT = {
    "marchwall": " Pilot first: sheets 01, 08, 12, 14 and 15.",
    "briarwood": " Pilot first: every sheet here. Sheet 05 needs its guide attached (run `python3 art/kit/guides_glade.py`): `art/kit/guides/briarwood-clearings.png`.",
    "emberholm": " Land sheets need their guide attached (run `python3 art/kit/guides_hex.py`): sheet 01 `art/kit/guides/emberholm-land-1.png`, sheet 06 `-land-2`, sheet 07 `-land-3`, sheet 08 `-land-4`, sheet 24 `-land-5`.",
    "taproom": " Pilot first: sheets 01, 02, 03, 04 and 05.",
    "driftwake": " Pilot first: sheets 01, 02, 03, 04 and 05.",
    "colossi": " Pilot first: sheets 01 to 05. Attach sheet 04 as the style reference for every monument and building sheet, and sheet 02 for sheet 06.",
    "hedgerow": " Pilot first: sheets 01, 02, 03, 04 and 05. Sheets 06 to 21 all go by sheet 02: attach it to each. The bird sheets (06 to 19) are big: ask for 4:3 at the largest size. The studies (20, 21) are 16:9. Sheet 25 (more birds) is asked for like 06 to 19.",
}

HEAD = """# Art kit brief: {title}, {skin} skin

Copy one block at a time into the image generator. Save each result as `art/kit/src/{game}/{skin}/sheet-<NN-name>.png` (JPEG is fine), then run `just art-{game} {skin}`.{pilot}

Before you start: check the generator's terms allow commercial use, and keep prompts generic (no published game or character names). If the style drifts, attach your first good sheet of this skin as a reference. Every sheet keeps the same items in the same order and count, the flat magenta ground and the camera: {changes}.

Generated by `art/kit/brief.py` from `art/kit/prompts/{game}.md`: edit those, not this file.

"""


SLOT = re.compile(r"\[\[([a-z-]+)\|([^\]]*)\]\]")


def fill_subjects(body: str, subjects: dict[str, str]) -> str:
    """Fills every `[[key|default]]` slot: the sheet's own `sheet-NN-name/key` entry, else the
    skin's `key` entry, else the default. Refuses an entry that names no slot, so a typo can't
    silently leave the default in."""
    used: set[str] = set()
    blocks = re.split(r"(?m)^(?=sheet-\d)", body)
    out = []
    for block in blocks:
        sheet = block.split("\n", 1)[0].strip()

        def sub(m: re.Match[str], sheet: str = sheet) -> str:
            for k in (f"{sheet}/{m.group(1)}", m.group(1)):
                if k in subjects:
                    used.add(k)
                    return subjects[k]
            return m.group(2)

        out.append(SLOT.sub(sub, block))
    if unused := set(subjects) - used:
        raise SystemExit(f"SUBJECTS entries that fill no slot: {sorted(unused)}")
    return "".join(out)


def brief(game: str, skin: str) -> str:
    style = STYLES[skin]
    body = (HERE / "prompts" / f"{game}.md").read_text()
    for slot, text in style.items():
        body = body.replace(f"<<{slot}>>", text)
    body = fill_subjects(body, SUBJECTS.get(game, {}).get(skin, {}))
    for sheet, text in EXTRA.get(skin, {}).items():
        start = body.index(f"{sheet}\n\n")
        end = body.find("\n\nsheet-", start)
        end = len(body.rstrip("\n")) if end < 0 else end
        body = body[:end] + " " + text + body[end:]
    if "<<" in body:
        raise SystemExit(f"{skin}: a style slot is not filled in prompts/{game}.md")
    changes = (
        "the style and what each item is change, never its size or footprint"
        if skin in SUBJECTS.get(game, {})
        else "only the style changes"
    )
    pilot = PILOT.get(game, "")
    title = "UI props" if game == "ui" else game.capitalize()
    return (
        HEAD.format(title=title, game=game, skin=skin, changes=changes, pilot=pilot)
        + body
    )


if __name__ == "__main__":
    game, skin = (sys.argv[1:] + ["marchwall", "storybook"][len(sys.argv) - 1 :])[:2]
    out = HERE / "brief" / f"{game}-{skin}.md"
    out.parent.mkdir(exist_ok=True)
    out.write_text(brief(game, skin))
    print(out.relative_to(HERE.parents[1]))
