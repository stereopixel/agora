"""Render a game's art from its Blender file, headless and the same every time.

    blender -b art/<game>/<game>.blend -P art/render.py -- [--only settlement,city]

or `just art <game>`. Reads `art/<game>/manifest.json`, renders each asset's collection alone
through one of the shared cameras below, and writes

    web/static/art/<game>/<id>@<size>.webp     (RGBA, transparent background)
    web/src/lib/games/<game>/renders.json      (what exists, for the web to use)

Conventions (see art/README.md):
- One collection per asset, named by the asset's id (or its manifest `collection`), modelled around the origin in **board
  units** (a hex corner is 1 unit from its centre), so a render maps straight onto the board.
- `tint: true` assets (a player's pieces) are modelled in neutral white/grey: the web multiplies
  them by the seat's colour, so every seat colour and skin works without a render per colour.
- The script owns the cameras and the light: every asset shares one look. Don't add lights or
  cameras to the .blend; anything named `agora.*` is rebuilt on every run.
"""

import json
import math
import pathlib
import sys

import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
ONLY = set()
if "--only" in ARGS:
    ONLY = set(ARGS[ARGS.index("--only") + 1].split(","))


# Camera classes: how an asset is looked at. `tilt` is degrees from straight down.
CAMERAS = {
    # pieces stand on the board: tilted enough that a house reads as a house (its front and roof)
    "piece": {"tilt": 45.0},
    # tiles, tokens and boards lie flat: straight down
    "tile": {"tilt": 0.0},
    # cards and chips face the viewer
    "card": {"tilt": 0.0},
}
# One key light from the top left (as the board's SVG sheen), soft, plus a dim sky.
SUN_ROTATION = (math.radians(35), 0.0, math.radians(-135))
SUN_STRENGTH = 2.8
SUN_ANGLE = math.radians(12)
SKY = 0.5  # fill: shaded sides stay light enough to carry a seat colour


def scene_setup(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 96
    scene.cycles.seed = 7  # the same noise every run
    scene.cycles.use_denoising = True
    scene.cycles.device = "CPU"  # identical on every machine
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 88
    # Standard, not Filmic/AgX: a neutral grey must stay neutral for the web's tint to be exact.
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.resolution_percentage = 100

    world = scene.world or bpy.data.worlds.new("agora.world")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = SKY

    sun = bpy.data.objects.get("agora.sun")
    if sun is None:
        sun = bpy.data.objects.new("agora.sun", bpy.data.lights.new("agora.sun", "SUN"))
        scene.collection.objects.link(sun)
    sun.data.energy = SUN_STRENGTH
    sun.data.angle = SUN_ANGLE
    sun.rotation_euler = SUN_ROTATION


def camera_for(scene, kind, extent, foot=0.0):
    """An orthographic camera named `agora.cam.<kind>` framing a square of side `extent`.

    `foot` moves the model's origin that far (board units) below the image centre, so a standing
    figure has room above it and the board can place the image by where it stands."""
    name = f"agora.cam.{kind}"
    cam = bpy.data.objects.get(name)
    if cam is None:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = extent
    tilt = math.radians(CAMERAS[kind]["tilt"])
    dist = 20.0
    # Looking at the origin from above, leaning back toward the viewer (screen down = +y on the
    # board, as in the SVG).
    cam.location = Vector((0.0, -dist * math.sin(tilt), dist * math.cos(tilt)))
    # the camera's own "up" on screen, in the board's coordinates: moving up puts the subject lower
    cam.location += foot * Vector((0.0, math.cos(tilt), math.sin(tilt)))
    cam.rotation_euler = (tilt, 0.0, 0.0)
    cam.data.clip_end = 100.0
    return cam


def only_collection(view_layer, keep):
    """Show `keep` and nothing else from the file's top-level collections."""
    for lc in view_layer.layer_collection.children:
        lc.exclude = lc.collection.name != keep


def render(manifest, out, only=frozenset()):
    """Render each asset of `manifest` into `out`; returns the renders.json entries written."""
    scene = bpy.context.scene
    scene_setup(scene)
    out.mkdir(parents=True, exist_ok=True)
    names = {c.name for c in bpy.data.collections}
    done = {}
    for asset in manifest["assets"]:
        aid = asset["id"]
        if only and aid not in only:
            continue
        coll = asset.get("collection", aid)
        if coll not in names:
            print(f"skip {aid}: no collection '{coll}'")
            continue
        only_collection(bpy.context.view_layer, coll)
        extent = float(asset["extent"])
        foot = float(asset.get("foot", 0.0))
        scene.camera = camera_for(scene, asset.get("camera", "piece"), extent, foot)
        for size in asset["sizes"]:
            scene.render.resolution_x = size
            scene.render.resolution_y = size
            path = out / f"{aid}@{size}.webp"
            scene.render.filepath = str(path)
            bpy.ops.render.render(write_still=True)
            print(f"rendered {path}")
        done[aid] = {
            "sizes": list(asset["sizes"]),
            # the square the render covers, in board units, centred on the piece's origin
            "extent": extent,
            "tint": bool(asset.get("tint", False)),
        }
        if foot:
            # where the model's origin (its foot) stands, below the image centre
            done[aid]["foot"] = foot
    for lc in bpy.context.view_layer.layer_collection.children:
        lc.exclude = False
    return done


def main():
    blend = pathlib.Path(bpy.data.filepath)
    game_dir = blend.parent
    root = game_dir.parent.parent
    game = game_dir.name
    manifest = json.loads((game_dir / "manifest.json").read_text())
    builder = game_dir / "build.py"
    if builder.exists():  # models written as code (build.py) are made fresh into this file's session
        env = {"AGORA_NO_MAIN": True, "__file__": str(builder)}
        exec(compile(builder.read_text(), str(builder), "exec"), env)
        env["build_all"](fresh=False)
    out = root / "web" / "static" / "art" / game
    index_path = root / "web" / "src" / "lib" / "games" / game / "renders.json"
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    index.update(render(manifest, out, ONLY))
    index_path.write_text(json.dumps(dict(sorted(index.items())), indent="\t") + "\n")
    print(f"wrote {index_path.relative_to(root)}")


# Run by `blender -b … -P render.py`; another tool (the Blender MCP, rendering on another machine)
# may instead exec this file with AGORA_NO_MAIN set and call render() itself.
if not globals().get("AGORA_NO_MAIN"):
    main()
