"""Renders game pictures into public/art/<name>/00.webp .. 24.webp.

    pip install bpy pillow
    python art/render.py                 # every game
    python art/render.py azul uno        # only these
"""
import math, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from PIL import Image
from games import GAMES, build
from kit import bpy, camera, points, render, turntable

OUT = Path(__file__).parent.parent / "public" / "art"
ANGLES = [-36 + 3 * i for i in range(25)]

for name in sys.argv[1:] or sorted(GAMES):
    elevation = build(name, 512, 40)
    pivot = turntable()
    seen = []
    for angle in ANGLES:
        pivot.rotation_euler.z = math.radians(angle)
        seen += points()
    camera(seen, elevation, margin=0.03)  # one framing that fits every angle
    (OUT / name).mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for i, angle in enumerate(ANGLES):
            pivot.rotation_euler.z = math.radians(angle)
            bpy.context.view_layer.update()
            png = f"{tmp}/{i:02d}.png"
            render(png)
            Image.open(png).save(OUT / name / f"{i:02d}.webp", quality=82, method=5)
    print("done", name, flush=True)
