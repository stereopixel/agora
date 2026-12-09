"""Render Taproom's pixel art with plain Python and numpy (no Blender):

    python3 art/taproom/build.py [out_dir]        # default: art/taproom/out

Writes figure-<name>.png (72x104 full-body folk), portrait-<role>.png (96x120 card art: the figure on a tavern backdrop),
the props and tokens, and floor.png. `preview.html` lays them out (published as the preview artifact)."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np

import chibi
import items
from paint import png

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

assets = dict(items.render_items())
GAME_ROLES = ("bartender", "farmer", "merchant", "noble", "regular", "monk")
assets["mug"] = chibi.tankard_sprite()
for role, spec in chibi.SPECS.items():
    fig = chibi.figure(spec)
    assets["figure-" + role] = fig
    if role in GAME_ROLES:
        card = items.backdrop(96, 120)
        ys, xs = np.nonzero(fig[:, :, 3] > 0)
        left, top = (96 - fig.shape[1]) // 2, 120 - fig.shape[0] - 4
        m = fig[:, :, 3] > 0
        card[top : top + fig.shape[0], left : left + fig.shape[1], :3][m] = fig[:, :, :3][m]
        assets["portrait-" + role] = card
import board

assets["board"] = board.build()
for name, rgba in assets.items():
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(png(rgba))
print("wrote", len(assets), "files to", OUT)
