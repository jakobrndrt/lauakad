"""Renders the clay 3D interface icons into public/icons3d/<Name>.webp (one still each, 144 px).

    pip install bpy pillow
    python art/icons.py                  # every icon
    python art/icons.py Dices Trophy     # only these

Same grainy clay as the game pictures (kit.py). Two tones like the old duotone set: the "ink" body
and the "sun" accent (amber to coral, the app's sunrise gradient). Motion happens in the app, on the stills.
"""
import math, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import bpy, bmesh
from PIL import Image
from mathutils import Vector
from kit import bpy, prism, ngon, finish, group, place, cube, disc, scene, camera, points, render, turntable

OUT = Path(__file__).parent.parent / "public" / "icons3d"
SUN = ("#ffbb5c", "#ff8672")
INK = ("#5a4030", "#7a5844")
CREAM = ("#f6ecda", "#ffffff")
RES = 144


def rrect(w, h, r, n=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def bar(w, h, d, mat, bevel=0.1, r=None):
    return prism(rrect(w, h, r if r is not None else min(w, h) / 2 * 0.9), d, mat, bevel=bevel)


def sphere(r, mat, loc=(0, 0, 0), sz=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=16, location=loc)
    o = bpy.context.object
    o.scale = (1, 1, sz)
    return finish(o, mat, 0)


def lathe(profile, mat, steps=48, bevel=0):
    """revolve (radius, y) pairs around the Y axis"""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / steps), y, r * math.sin(2 * math.pi * i / steps))) for i in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring in (rings[0], rings[-1]):
        if profile[0][0] > 0 or ring is rings[-1]:
            bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("l"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("l", me); bpy.context.collection.objects.link(o)
    return finish(o, mat, bevel)


def star4(r, mat, d=0.5, pinch=0.28, bevel=0.1):
    pts = []
    for i in range(8):
        a = math.pi / 2 + i * math.pi / 4
        rr = r if i % 2 == 0 else r * pinch
        pts.append((rr * math.cos(a), rr * math.sin(a)))
    return prism(pts, d, mat, bevel=bevel)


def at(o, x=0, y=0, z=0, rot=(0, 0, 0)):
    return place(o, (x, y, z), rot)


# ---------------------------------------------------------------- icons
def Plus():
    return [bar(0.62, 2.0, 0.62, SUN, 0.16), at(bar(2.0, 0.62, 0.5, INK, 0.14), z=0.03)]


def X():
    return [at(bar(0.6, 2.2, 0.6, INK, 0.16), rot=(0, 0, 45)), at(bar(0.6, 2.2, 0.6, SUN, 0.16), z=0.05, rot=(0, 0, -45))]


def Check():
    return [at(bar(0.62, 1.2, 0.6, INK, 0.16), x=-0.72, y=-0.2, rot=(0, 0, 45)), at(bar(0.62, 2.3, 0.6, SUN, 0.16), x=0.28, y=0.05, z=0.02, rot=(0, 0, -45))]


def Dices():
    cubeo = prism(rrect(1.8, 1.8, 0.3), 1.8, SUN, bevel=0.26)
    pips = []
    def pip(x, y, z, face):
        s = sphere(0.17, INK, (x, y, z), 0.5)
        rot = {"z": (0, 0, 0), "x": (0, 90, 0), "y": (90, 0, 0)}[face]
        s.location = (x, y, z); s.rotation_euler = [math.radians(a) for a in rot]
        pips.append(s)
    h = 0.9
    pip(0, 0, h, "z")                                  # top: 1
    for sx in (-1, 1): pip(h, sx * 0.42, sx * 0.42, "x")  # right: 2
    for sx, sy in ((-1, -1), (1, 1), (-1, 1), (1, -1)): pip(sx * 0.42, -h, sy * 0.42, "y")  # front: 4
    return [group([cubeo] + pips, rot=(-20, 0, 14))]


def BookOpen():
    a = group([bar(1.3, 1.9, 0.22, INK, 0.07, 0.12), at(bar(1.14, 1.72, 0.16, CREAM, 0.05, 0.1), z=0.16)], loc=(-0.62, 0, 0), rot=(0, -12, 0))
    b = group([bar(1.3, 1.9, 0.22, INK, 0.07, 0.12), at(bar(1.14, 1.72, 0.16, CREAM, 0.05, 0.1), z=0.16)], loc=(0.62, 0, 0), rot=(0, 12, 0))
    mark = at(bar(0.22, 1.05, 0.12, SUN, 0.04), x=0.0, y=-0.55, z=0.2)
    return [a, b, mark]


def Calculator():
    body = bar(1.8, 2.3, 0.6, SUN, 0.16, 0.38)
    screen = at(bar(1.38, 0.62, 0.18, INK, 0.05, 0.14), y=0.62, z=0.3)
    keys = []
    for i, x in enumerate((-0.5, 0, 0.5)):
        for j, y in enumerate((0.0, -0.5, -0.98)):
            keys.append(at(bar(0.36, 0.34, 0.16, INK if (i == 2) else CREAM, 0.05, 0.12), x=x, y=y, z=0.3))
    return [body, screen] + keys


def Trophy():
    cup = lathe([(0.0, 0.05), (0.5, 0.18), (0.96, 0.62), (1.0, 1.55), (0.96, 1.6), (0.0, 1.6)], SUN, bevel=0)
    cup.location = (0, -0.7, 0)
    stem = at(bar(0.34, 0.5, 0.34, INK, 0.08, 0.1), y=-0.82)
    base = at(bar(1.3, 0.38, 0.6, INK, 0.12, 0.16), y=-1.15)
    h1 = at(prism(ngon(40, 0.5), 0.2, INK, bevel=0.05), x=-1.15, y=0.5)
    h2 = at(prism(ngon(40, 0.5), 0.2, INK, bevel=0.05), x=1.15, y=0.5)
    h1c = at(prism(ngon(40, 0.28), 0.3, SUN, bevel=0.02), x=-1.15, y=0.5)
    h2c = at(prism(ngon(40, 0.28), 0.3, SUN, bevel=0.02), x=1.15, y=0.5)
    star = at(star4(0.4, CREAM, 0.14, 0.4, 0.04), y=0.55, z=0.62)
    return [cup, stem, base, h1, h2, h1c, h2c, star]


def Flame():
    outer = [(0.0, 1.3), (0.25, 0.95), (0.62, 0.55), (0.95, 0.0), (0.95, -0.45), (0.7, -0.95), (0.25, -1.25), (-0.25, -1.25), (-0.7, -0.95), (-0.95, -0.45), (-0.9, 0.0),
             (-0.62, 0.35), (-0.5, 0.0), (-0.28, 0.45), (-0.3, 0.9)]
    inner = [(0.05, 0.1), (0.45, -0.35), (0.5, -0.7), (0.28, -0.98), (-0.28, -0.98), (-0.5, -0.7), (-0.4, -0.35)]
    return [prism(outer[::-1], 0.6, SUN, bevel=0.16), at(prism(inner[::-1], 0.3, CREAM, bevel=0.1), z=0.2)]


def Play():
    tri = prism([(-0.7, -1.1), (-0.7, 1.1), (1.15, 0.0)], 0.7, SUN, bevel=0.26)
    return [tri]


def Pause():
    return [at(bar(0.75, 2.1, 0.7, SUN, 0.18, 0.3), x=-0.55), at(bar(0.75, 2.1, 0.7, INK, 0.18, 0.3), x=0.55)]


def Pencil():
    body = bar(0.8, 2.2, 0.8, SUN, 0.16, 0.2)
    tip = prism([(-0.4, 0), (0.4, 0), (0, 0.9)], 0.8, CREAM, bevel=0.08)
    tip.location = (0, 1.1, 0)
    lead = prism([(-0.14, 0.55), (0.14, 0.55), (0, 0.9)], 0.3, INK, bevel=0.03)
    lead.location = (0, 1.1, 0.0)
    fer = at(bar(0.84, 0.36, 0.84, INK, 0.08, 0.1), y=-1.1)
    return [group([body, tip, lead, fer], loc=(0, 0, 0), rot=(0, 0, 40), scale=0.95)]


def Trash2():
    pts = [(-0.85, 0.9), (0.85, 0.9), (0.65, -1.15), (-0.65, -1.15)]
    can = prism(pts, 1.2, INK, bevel=0.14)
    lid = at(bar(2.0, 0.34, 1.4, SUN, 0.1, 0.12), y=1.1)
    knob = at(bar(0.7, 0.26, 0.6, SUN, 0.08, 0.1), y=1.38)
    ridges = [at(bar(0.16, 1.2, 0.2, CREAM, 0.05, 0.07), x=x, y=-0.1, z=0.55) for x in (-0.38, 0, 0.38)]
    return [can, lid, knob] + ridges


def Sparkles():
    return [at(star4(1.25, SUN, 0.55, 0.3, 0.12), x=-0.35, y=-0.25), at(star4(0.65, INK, 0.4, 0.3, 0.08), x=0.95, y=0.95), at(star4(0.45, CREAM, 0.3, 0.3, 0.06), x=0.85, y=-1.05)]


def CalendarDays():
    body = bar(2.2, 2.0, 0.6, SUN, 0.14, 0.34)
    head = at(prism([(-1.1, 0.35), (1.1, 0.35), (1.1, 0.55), (0.76, 1.0), (-0.76, 1.0), (-1.1, 0.55)], 0.64, INK, bevel=0.1), y=0.0, z=0.0)
    rings = [at(bar(0.26, 0.7, 0.3, CREAM, 0.06, 0.1), x=x, y=1.0) for x in (-0.6, 0.6)]
    dots = [at(prism(ngon(24, 0.15), 0.12, CREAM, bevel=0.04), x=x, y=y, z=0.3) for x in (-0.6, 0, 0.6) for y in (-0.15, -0.65)]
    return [body, head] + rings + dots


ICONS = [Plus, X, Check, Dices, BookOpen, Calculator, Trophy, Flame, Play, Pause, Pencil, Trash2, Sparkles, CalendarDays]
YAW = {"Dices": 0, "BookOpen": 0}


def render_icon(fn, tmp):
    scene(RES * 2, 56)
    parts = fn()
    pivot = turntable()
    pivot.rotation_euler.z = math.radians(-7 if fn.__name__ not in YAW else YAW[fn.__name__])
    bpy.context.view_layer.update()
    camera(points(), 83, margin=0.07)
    png = f"{tmp}/{fn.__name__}.png"
    render(png)
    im = Image.open(png).convert("RGBA")
    bb = im.getbbox()
    im = im.crop(bb)
    s = max(im.size)
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0)); canvas.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    canvas = canvas.resize((RES, RES), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT / f"{fn.__name__}.webp", quality=84, method=6)
    print("done", fn.__name__, (OUT / f"{fn.__name__}.webp").stat().st_size, flush=True)


if __name__ == "__main__":
    want = sys.argv[1:]
    with tempfile.TemporaryDirectory() as tmp:
        for fn in ICONS:
            if not want or fn.__name__ in want:
                render_icon(fn, tmp)
