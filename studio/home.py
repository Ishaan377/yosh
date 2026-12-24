"""The Home Line: a small Japanese apartment hallway with railway track set into the floor.

Every picture of the hallway on the site is rendered from this file with Blender 5.2 (Cycles).
    blender -b -P studio/home.py -- still <out.png> <width> <height> <samples> <camera> [state=...]
"""
import math, os, random, sys
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
R = math.radians
sys.path.insert(0, HERE)
import glove as G

random.seed(4)

# The hallway, in metres. +y is the way the train goes, -x is the plain wall, +x is the kitchen.
LEFT, RIGHT, HIGH, NEAR, FAR = -0.95, 0.95, 2.45, -3.0, 9.0
TRACK, GAUGE = -0.25, 0.76
COUNTER = 0.43  # where the kitchen starts
STOPS = {"stove": 2.45, "tap": 4.05, "lamp": 6.25, "door": 8.35}
NEARER = 0.0  # how far the front door end is pulled towards us, for a shorter hallway

GREEN, DADO, INK, VERMILION, CREAM = "#b9cdba", "#5c8574", "#13211b", "#dd3a1e", "#efead9"


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1,)


# ---------------------------------------------------------------- materials
MATS = {}


def mat(name, colour="#888888", rough=0.5, metal=0.0, bump=0.0, bump_scale=60.0, vary=0.0, vary_scale=3.0, coat=0.0, emit=None, strength=0.0, **extra):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); L = t.links.new
    b.inputs["Base Color"].default_value = srgb(colour); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if coat: b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.12
    if emit: b.inputs["Emission Color"].default_value = srgb(emit); b.inputs["Emission Strength"].default_value = strength
    for k, v in extra.items(): b.inputs[k.replace("_", " ")].default_value = v
    if bump or vary:
        co = t.nodes.new("ShaderNodeTexCoord")
    if bump:
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bump_scale; n.inputs["Detail"].default_value = 6
        k = t.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = bump; k.inputs["Distance"].default_value = 0.004
        L(co.outputs["Object"], n.inputs["Vector"]); L(n.outputs[0], k.inputs["Height"]); L(k.outputs[0], b.inputs["Normal"])
    if vary:  # slightly uneven colour and shine, as anything painted and used has
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = vary_scale; n.inputs["Detail"].default_value = 8; n.inputs["Roughness"].default_value = 0.65
        r = t.nodes.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = 0.3; r.inputs["From Max"].default_value = 0.7; r.inputs["To Min"].default_value = 1 - vary; r.inputs["To Max"].default_value = 1 + vary * 0.5
        h = t.nodes.new("ShaderNodeHueSaturation"); h.inputs["Color"].default_value = srgb(colour)
        q = t.nodes.new("ShaderNodeMapRange"); q.inputs["From Min"].default_value = 0.3; q.inputs["From Max"].default_value = 0.7; q.inputs["To Min"].default_value = max(0.03, rough - vary * 0.6); q.inputs["To Max"].default_value = min(1, rough + vary * 0.6)
        L(co.outputs["Object"], n.inputs["Vector"]); L(n.outputs[0], r.inputs["Value"]); L(r.outputs[0], h.inputs["Value"]); L(h.outputs[0], b.inputs["Base Color"]); L(n.outputs[0], q.inputs["Value"]); L(q.outputs[0], b.inputs["Roughness"])
    MATS[name] = m
    return m


def tiles(name, colour, grout, w, h, rough=0.18, gap=0.003, offset=0.0, axis="yz"):
    if name in MATS: return MATS[name]
    m = mat(name, colour, rough); t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); L = t.links.new
    co = t.nodes.new("ShaderNodeNewGeometry"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); cb = t.nodes.new("ShaderNodeCombineXYZ"); br = t.nodes.new("ShaderNodeTexBrick")
    L(co.outputs["Position"], sp.inputs[0]); L(sp.outputs[axis[0].upper()], cb.inputs["X"]); L(sp.outputs[axis[1].upper()], cb.inputs["Y"]); L(cb.outputs[0], br.inputs["Vector"])
    c = srgb(colour); br.inputs["Color1"].default_value = c; br.inputs["Color2"].default_value = tuple(v * 0.93 for v in c[:3]) + (1,); br.inputs["Mortar"].default_value = srgb(grout)
    for k, v in {"Scale": 1, "Mortar Size": gap, "Mortar Smooth": 0.3, "Bias": 0, "Brick Width": w, "Row Height": h}.items(): br.inputs[k].default_value = v
    br.offset = offset
    k = t.nodes.new("ShaderNodeBump"); k.invert = True; k.inputs["Strength"].default_value = 0.5; k.inputs["Distance"].default_value = 0.002
    L(br.outputs["Color"], b.inputs["Base Color"]); L(br.outputs["Fac"], k.inputs["Height"]); L(k.outputs[0], b.inputs["Normal"])
    return m


def lens(key, colour, lit):
    """A glass signal lens. Lit, it glows from behind; dark, it is just deep coloured glass."""
    c = {"red": ("#a30f06", "#ff1503"), "green": ("#06663c", "#06e07a"), "amber": ("#a86400", "#ff9a00")}[colour]
    return mat(key, c[0], 0.08, coat=1.0, emit=c[1], strength=3.2 if lit else 0)


# ---------------------------------------------------------------- shapes
def put(o, material=None, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if material: o.data.materials.append(material)
    if parent: o.parent = parent
    return o


def bevel(o, width, seg=3):
    if width: b = o.modifiers.new("bevel", "BEVEL"); b.width = width; b.segments = seg; b.limit_method = "ANGLE"; b.angle_limit = R(35)
    for p in o.data.polygons: p.use_smooth = True
    w = o.modifiers.new("wn", "WEIGHTED_NORMAL"); w.keep_sharp = True
    return o


def box(name, lo, hi, material, round_=0.003, seg=3, parent=None):
    lo, hi = Vector(lo), Vector(hi); c = (lo + hi) / 2; s = hi - lo
    me = bpy.data.meshes.new(name); v = [(x * s.x / 2, y * s.y / 2, z * s.z / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.update()
    o = put(bpy.data.objects.new(name, me), material, parent); o.location = c
    return bevel(o, min(round_, min(s) * 0.45), seg)


def lathe(name, profile, at, material, axis="Z", steps=72, parent=None):
    """Turns a list of (radius, height) points into a round object."""
    v, f = [], []; n = len(profile)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        for r, h in profile: v.append((r * math.cos(a), r * math.sin(a), h))
    for i in range(steps):
        for j in range(n - 1): a, b = i * n + j, ((i + 1) % steps) * n + j; f.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.update()
    o = put(bpy.data.objects.new(name, me), material, parent); o.location = at
    o.rotation_euler = {"Z": (0, 0, 0), "X": (0, R(90), 0), "-X": (0, R(-90), 0), "Y": (R(-90), 0, 0), "-Y": (R(90), 0, 0)}[axis]
    for p in me.polygons: p.use_smooth = True
    e = o.modifiers.new("edges", "EDGE_SPLIT"); e.split_angle = R(40)
    return o


def tube(name, pts, radius, material, smooth=True, parent=None, res=10):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = radius; c.bevel_resolution = res; c.use_fill_caps = True
    s = c.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        s.bezier_points.add(len(pts) - 1)
        for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
        s.resolution_u = 20
    else:
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
    return put(bpy.data.objects.new(name, c), material, parent)


FONTS = {}


def words(body, size, at, material, rot=(90, 0, 0), font="latin", align="CENTER", depth=0.0004, parent=None):
    c = bpy.data.curves.new("text-" + body[:8], "FONT"); c.body = body; c.size = size; c.align_x = align; c.align_y = "CENTER"; c.extrude = depth
    path = {"latin": f"{HERE}/fonts/latin-700.ttf", "latin-medium": f"{HERE}/fonts/latin-500.ttf", "japanese": f"{HERE}/fonts/japanese-700.ttf"}[font]
    if os.path.exists(path): c.font = FONTS.get(path) or FONTS.setdefault(path, bpy.data.fonts.load(path))
    o = put(bpy.data.objects.new(c.name, c), material, parent); o.location = at; o.rotation_euler = tuple(R(v) for v in rot)
    return o


def cut(o, lo, hi):
    lo, hi = Vector(lo), Vector(hi); c = box("cutter", lo, hi, None, 0); c.modifiers.clear(); c.hide_render = True; c.hide_viewport = True
    m = o.modifiers.new("cut", "BOOLEAN"); m.object = c; m.operation = "DIFFERENCE"; m.solver = "EXACT"
    # cut first, then round the edges
    bpy.context.view_layer.objects.active = o
    while o.modifiers.find(m.name) > 0: bpy.ops.object.modifier_move_up(modifier=m.name)
    return c


# ---------------------------------------------------------------- the hallway
def shell():
    paint = mat("wall", GREEN, 0.42, bump=0.12, bump_scale=140, vary=0.05, vary_scale=1.4); dado = mat("dado", DADO, 0.34, bump=0.12, bump_scale=140, vary=0.08, vary_scale=1.6)
    ink, steel = mat("ink", INK, 0.4), mat("steel", "#d2d5d6", 0.2, 1.0, vary=0.08, vary_scale=30)
    lino = mat("lino", "#2a5445", 0.24, vary=0.12, vary_scale=26, bump=0.03, bump_scale=300)
    split = 1.02
    # floor: three strips, with a slot for each rail
    a, b = TRACK - GAUGE / 2, TRACK + GAUGE / 2; w = 0.024
    for i, (x0, x1) in enumerate(((LEFT, a - w), (a + w + 0.03, b - w - 0.03), (b + w, RIGHT))): box(f"floor{i}", (x0, NEAR, -0.06), (x1, 7.72 - NEARER, 0), lino, 0.004)
    porch = tiles("porch", "#b9b7ab", "#7f7d74", 0.098, 0.098, 0.35, 0.004, 0, "xy")
    for i, (x0, x1) in enumerate(((LEFT, a - w), (a + w + 0.03, b - w - 0.03), (b + w, RIGHT))): box(f"porch{i}", (x0, 7.76 - NEARER, -0.06), (x1, FAR + 0.4, -0.004), porch, 0.003)
    for x0, x1 in ((LEFT, a - w), (a + w + 0.03, b - w - 0.03), (b + w, RIGHT)): box("edge", (x0, 7.72 - NEARER, -0.03), (x1, 7.76 - NEARER, 0.003), mat("brass", "#b98d3f", 0.25, 1.0, vary=0.2), 0.002)
    box("slot", (LEFT, NEAR, -0.09), (RIGHT, FAR + 0.4, -0.058), mat("dark", "#0a0d0c", 0.8), 0)
    for x in (a, b): box("rail", (x - 0.021, NEAR, -0.05), (x + 0.021, FAR + 0.4, 0.005), steel, 0.007, 4)
    # walls: light above, dark below, a thin line between, as in old stations and hospitals
    box("wall-left", (LEFT - 0.1, NEAR, split), (LEFT, FAR, HIGH), paint, 0); box("wall-left-low", (LEFT - 0.1, NEAR, 0), (LEFT + 0.004, FAR, split), dado, 0.002)
    wr = box("wall-right", (RIGHT, NEAR, split), (RIGHT + 0.16, FAR, HIGH), paint, 0); box("wall-right-low", (RIGHT - 0.004, NEAR, 0), (RIGHT + 0.16, FAR, split), dado, 0.002)
    for x, s in ((LEFT, 1), (RIGHT, -1)):
        box("line", (min(x, x + s * 0.012), NEAR, split - 0.012), (max(x, x + s * 0.012), FAR, split + 0.012), mat("cream", CREAM, 0.4), 0.003)
        box("skirting", (min(x, x + s * 0.016), NEAR, 0), (max(x, x + s * 0.016), FAR, 0.09), ink, 0.004)
    box("ceiling", (LEFT - 0.1, NEAR, HIGH), (RIGHT + 0.16, FAR + 0.1, HIGH + 0.1), mat("ceiling", "#eef1e6", 0.6, bump=0.1, bump_scale=120, vary=0.03), 0)
    box("back", (LEFT - 0.1, NEAR - 0.1, 0), (RIGHT + 0.16, NEAR, HIGH), paint, 0)
    # end wall around the door
    dx0, dx1, dh = TRACK - 0.44, TRACK + 0.44, 2.06
    for lo, hi, m in (((LEFT, FAR, 0), (dx0, FAR + 0.12, HIGH), paint), ((dx1, FAR, 0), (RIGHT, FAR + 0.12, HIGH), paint), ((dx0, FAR, dh), (dx1, FAR + 0.12, HIGH), paint)): box("wall-end", lo, hi, m, 0)
    for lo, hi in (((dx0 - 0.05, FAR - 0.03, 0), (dx0 + 0.01, FAR + 0.12, dh + 0.05)), ((dx1 - 0.01, FAR - 0.03, 0), (dx1 + 0.05, FAR + 0.12, dh + 0.05)), ((dx0 - 0.05, FAR - 0.03, dh - 0.01), (dx1 + 0.05, FAR + 0.12, dh + 0.05))): box("frame", lo, hi, ink, 0.006)
    # a conduit along the ceiling, for the lamps
    pipe = mat("pipe", "#8fa595", 0.35, vary=0.1); tube("pipe", [(0.62, NEAR, HIGH - 0.035), (0.62, FAR, HIGH - 0.035)], 0.014, pipe, False)
    for y in range(-1, 9, 2): box("clip", (0.595, y, HIGH - 0.052), (0.645, y + 0.02, HIGH), pipe, 0.002)
    return wr


def window(wall):
    y0, y1, z0, z1 = 3.45, 4.75, 1.24, 2.02; cut(wall, (RIGHT - 0.05, y0, z0), (RIGHT + 0.3, y1, z1))
    f = mat("window", "#e8e6da", 0.35)
    for lo, hi in (((RIGHT - 0.02, y0 - 0.04, z0 - 0.04), (RIGHT + 0.15, y1 + 0.04, z0)), ((RIGHT - 0.02, y0 - 0.04, z1), (RIGHT + 0.15, y1 + 0.04, z1 + 0.04)), ((RIGHT - 0.02, y0 - 0.04, z0), (RIGHT + 0.15, y0, z1)), ((RIGHT - 0.02, y1, z0), (RIGHT + 0.15, y1 + 0.04, z1))): box("window-frame", lo, hi, f, 0.004)
    ym = (y0 + y1) / 2
    for y in (y0 + (ym - y0) / 2, ym, ym + (y1 - ym) / 2): box("bar", (RIGHT + 0.07, y - (0.02 if y == ym else 0.01), z0), (RIGHT + 0.1, y + (0.02 if y == ym else 0.01), z1), f, 0.003)
    box("bar", (RIGHT + 0.07, y0, (z0 + z1) / 2 - 0.01), (RIGHT + 0.1, y1, (z0 + z1) / 2 + 0.01), f, 0.003)
    box("sill", (RIGHT - 0.05, y0 - 0.06, z0 - 0.055), (RIGHT + 0.02, y1 + 0.06, z0 - 0.03), f, 0.005)
    # what's outside: a bright, soft morning
    sky = bpy.data.materials.new("sky"); sky.use_nodes = True; t = sky.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); o = t.nodes.new("ShaderNodeOutputMaterial"); e.inputs[0].default_value = srgb("#e9f3f4"); e.inputs[1].default_value = 3.2; t.links.new(e.outputs[0], o.inputs[0])
    s = box("sky", (RIGHT + 1.6, y0 - 2.5, z0 - 1.5), (RIGHT + 1.62, y1 + 2.5, z1 + 1.6), sky, 0); s.visible_shadow = False


def kitchen(state):
    top, y0, y1 = 0.86, 1.55, 5.05
    door = mat("cabinet", "#dfe3d3", 0.32, bump=0.05, bump_scale=200, vary=0.05); steel = mat("steel-top", "#c6cacb", 0.3, 1.0, vary=0.05, vary_scale=40, bump=0.015, bump_scale=500); ink = mat("ink", INK, 0.4); chrome = mat("chrome", "#d9dcdd", 0.07, 1.0)
    box("carcass", (COUNTER + 0.03, y0 + 0.01, 0.09), (RIGHT, y1 - 0.01, top - 0.03), mat("carcass", "#b9c2b3", 0.5), 0.002); box("toe", (COUNTER + 0.09, y0 + 0.02, 0), (RIGHT, y1 - 0.02, 0.09), ink, 0)
    n = 5; w = (y1 - y0) / n
    for i in range(n):
        a = y0 + i * w; box("cabinet-door", (COUNTER + 0.008, a + 0.004, 0.105), (COUNTER + 0.03, a + w - 0.004, top - 0.045), door, 0.004)
        h = a + (w - 0.07 if i % 2 == 0 else 0.07); tube("pull", [(COUNTER + 0.008, h, 0.70), (COUNTER - 0.02, h, 0.70), (COUNTER - 0.02, h, 0.60), (COUNTER + 0.008, h, 0.60)], 0.005, chrome, False)
    worktop = box("worktop", (COUNTER - 0.012, y0 - 0.01, top - 0.035), (RIGHT, y1 + 0.01, top), steel, 0.005)
    bx0, bx1, by0, by1 = 0.52, 0.80, 3.66, 4.36; cut(worktop, (bx0, by0, top - 0.2), (bx1, by1, top + 0.1))
    zb = top - 0.185
    for lo, hi in (((bx0 - 0.004, by0 - 0.004, zb - 0.004), (bx1 + 0.004, by1 + 0.004, zb)), ((bx0 - 0.004, by0, zb), (bx0, by1, top - 0.004)), ((bx1, by0, zb), (bx1 + 0.004, by1, top - 0.004)), ((bx0, by0 - 0.004, zb), (bx1, by0, top - 0.004)), ((bx0, by1, zb), (bx1, by1 + 0.004, top - 0.004))): box("basin", lo, hi, mat("steel-sink", "#7f8788", 0.34, 1.0, vary=0.04, vary_scale=40), 0.0015)
    lathe("drain", [(0, 0.001), (0.03, 0.001), (0.034, 0.004), (0.04, 0.0)], (0.66, 4.01, top - 0.185), chrome)
    box("splash", (RIGHT - 0.012, y0, top), (RIGHT, y1, 1.185), tiles("wall-tile", "#e6e9dd", "#b3bcae", 0.1, 0.1, 0.12, 0.0025), 0.001)
    # tap
    ty, tx = 4.01, 0.865
    lathe("tap-foot", [(0, 0.05), (0.024, 0.05), (0.026, 0.045), (0.026, 0.006), (0.032, 0.002), (0.032, 0)], (tx, ty, top), chrome)
    tube("spout", [(tx, ty, top + 0.04), (tx, ty, top + 0.2), (tx - 0.035, ty, top + 0.265), (tx - 0.10, ty, top + 0.28), (tx - 0.165, ty, top + 0.262), (tx - 0.19, ty, top + 0.215)], 0.0115, chrome)
    lathe("nozzle", [(0, 0.0), (0.0135, 0.0), (0.0145, 0.003), (0.0145, 0.03), (0.012, 0.034)], (tx - 0.1905, ty, top + 0.193), chrome)
    on = state["tap"]; p = bpy.data.objects.new("lever", None); bpy.context.scene.collection.objects.link(p); p.location = (tx, ty - 0.03, top + 0.075); p.rotation_euler = (0, 0, R(35 if on else 0))
    tube("lever-arm", [(0, 0.005, 0), (0, -0.03, 0.004), (0, -0.085, 0.022)], 0.006, chrome, parent=p); lathe("lever-body", [(0, 0.024), (0.014, 0.024), (0.016, 0.02), (0.016, -0.02), (0.014, -0.024), (0, -0.024)], (0, 0.012, 0), chrome, "Y", parent=p)
    if on > 0.02:
        water = bpy.data.materials.new("water"); water.use_nodes = True; b = next(q for q in water.node_tree.nodes if q.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (0.9, 0.97, 1, 1); b.inputs["Emission Color"].default_value = (0.8, 0.93, 1, 1); b.inputs["Emission Strength"].default_value = 0.22; b.inputs["Roughness"].default_value = 0.05; b.inputs["IOR"].default_value = 1.33; b.inputs["Transmission Weight"].default_value = 1
        z0, z1 = top - 0.183, top + 0.194; pr = []
        for i in range(26): h = i / 25; pr.append(((0.0098 + 0.0022 * math.sin(h * 34 + 1)) * (0.75 + 0.25 * h) * on ** 0.5, z0 + h * (z1 - z0)))
        lathe("stream", [(0, z0)] + pr + [(0, z1)], (tx - 0.1905, ty, 0), water, steps=28); lathe("splash-ring", [(0, 0), (0.05, 0.001), (0.062, 0.003), (0.07, 0)], (tx - 0.1905, ty, top - 0.186), water)
    # stove
    stove(state["stove"], top)
    # hood
    hood = mat("hood", "#e4e6db", 0.3, vary=0.04); me = bpy.data.meshes.new("hood"); a, b = 1.98, 2.92
    v = [(0.52, a, 1.80), (RIGHT, a, 1.72), (RIGHT, a, 2.12), (0.66, a, 2.12), (0.52, b, 1.80), (RIGHT, b, 1.72), (RIGHT, b, 2.12), (0.66, b, 2.12)]
    me.from_pydata(v, [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.update(); bevel(put(bpy.data.objects.new("hood", me), hood), 0.006); box("hood-lip", (0.505, a, 1.785), (0.53, b, 1.815), steel, 0.004)
    # the things of a kitchen that is used
    cup = mat("cup", "#2f5a4b", 0.2, coat=0.6); lathe("cup", [(0, 0.004), (0.03, 0.004), (0.034, 0.0), (0.036, 0.004), (0.041, 0.085), (0.043, 0.088), (0.0385, 0.086), (0.033, 0.012), (0, 0.01)], (0.70, 4.62, top), cup); tube("cup-ear", [(0.70 - 0.036, 4.60, top + 0.068), (0.70 - 0.064, 4.585, top + 0.058), (0.70 - 0.062, 4.588, top + 0.028), (0.70 - 0.034, 4.602, top + 0.02)], 0.0045, cup)
    lathe("bowl", [(0, 0.008), (0.03, 0.008), (0.034, 0), (0.04, 0.006), (0.066, 0.045), (0.069, 0.049), (0.062, 0.046), (0.036, 0.014), (0, 0.013)], (0.74, 4.80, top), mat("bowl", "#eceade", 0.15, coat=0.5))
    bottle = mat("soap", "#d9b34a", 0.1, coat=1.0); lathe("soap", [(0, 0), (0.026, 0), (0.028, 0.004), (0.028, 0.12), (0.02, 0.14), (0.009, 0.148), (0.009, 0.165), (0, 0.165)], (0.885, 3.72, top), bottle); lathe("soap-cap", [(0, 0.19), (0.008, 0.19), (0.011, 0.186), (0.011, 0.165), (0, 0.165)], (0.885, 3.72, top), ink)
    tube("rail-bar", [(RIGHT - 0.035, 3.02, 1.44), (RIGHT - 0.035, 3.36, 1.44)], 0.006, chrome, False)
    for y, l, k in ((3.07, 0.2, "ladle"), (3.18, 0.22, "turner"), (3.29, 0.19, "whisk")): tube(k, [(RIGHT - 0.035, y, 1.45), (RIGHT - 0.045, y, 1.43), (RIGHT - 0.04, y, 1.45 - l)], 0.004, chrome); box(k, (RIGHT - 0.052, y - 0.026, 1.45 - l - 0.06), (RIGHT - 0.036, y + 0.026, 1.45 - l), chrome if k != "turner" else ink, 0.007)


def stove(flame, top):
    y0, y1, x0, x1 = 2.14, 2.76, 0.455, 0.90; body = mat("stove", "#22302b", 0.22, coat=0.8, vary=0.1); steel = mat("steel-top", "#b9bdbe"); iron = mat("iron", "#15191a", 0.62, 0.4, bump=0.2, bump_scale=500); chrome = mat("chrome", "#d9dcdd"); ink = mat("ink", INK)
    box("stove", (x0, y0, top + 0.012), (x1, y1, top + 0.105), body, 0.012, 4); box("stove-top", (x0 + 0.012, y0 + 0.012, top + 0.102), (x1 - 0.012, y1 - 0.012, top + 0.112), mat("glass-top", "#0f1614", 0.06, coat=1.0), 0.006)
    for y in (y0 + 0.05, y1 - 0.05):
        for x in (x0 + 0.05, x1 - 0.05): lathe("foot", [(0, 0), (0.014, 0), (0.014, 0.014), (0, 0.014)], (x, y, top), ink)
    for i, y in enumerate((y0 + 0.165, y1 - 0.165)):
        c = Vector((0.665, y, top + 0.112)); lit = flame if i == 0 else 0.0
        lathe("drip", [(0.052, 0.002), (0.10, 0.002), (0.108, 0.007), (0.112, 0.0)], c, steel); lathe("burner", [(0, 0.032), (0.03, 0.032), (0.04, 0.029), (0.044, 0.022), (0.044, 0.004), (0.05, 0)], c, iron); lathe("burner-cap", [(0, 0.038), (0.026, 0.038), (0.032, 0.035), (0.034, 0.03)], c, mat("brass", "#b98d3f"))
        for k in range(4):  # the pan support
            a = R(45 + 90 * k); d = Vector((math.cos(a), math.sin(a), 0)); tube("grate", [c + d * 0.03 + Vector((0, 0, 0.056)), c + d * 0.105 + Vector((0, 0, 0.056)), c + d * 0.118 + Vector((0, 0, 0.046)), c + d * 0.12], 0.0052, iron, False, res=4)
        g = [c + Vector((0.118 * math.cos(R(q)), 0.118 * math.sin(R(q)), 0.006)) for q in range(0, 361, 10)]; tube("grate-ring", g, 0.0052, iron, False, res=4)
        knob = Vector((x0 - 0.002, y, top + 0.058)); lathe("knob", [(0, 0.026), (0.017, 0.026), (0.02, 0.023), (0.021, 0.002), (0.025, 0)], knob, ink, "-X")
        turn = 90 * lit; m = box("mark", (-0.0285, -0.0018, 0.002), (-0.026, 0.0018, 0.017), mat("cream", CREAM), 0.0005); e = bpy.data.objects.new(f"knob-turn-{i}", None); bpy.context.scene.collection.objects.link(e); e.location = knob; e.rotation_euler = (R(turn), 0, 0); m.parent = e
        if lit > 0.02: flames(c, lit)
    kettle((0.665, y1 - 0.165, top + 0.112 + 0.06))


def flames(c, size):
    """Blue gas flames: twenty small teardrops around the burner."""
    f = bpy.data.materials.get("flame")
    if not f:
        f = bpy.data.materials.new("flame"); f.use_nodes = True; t = f.node_tree; t.nodes.clear(); L = t.links.new; o = t.nodes.new("ShaderNodeOutputMaterial"); mix = t.nodes.new("ShaderNodeMixShader"); tr = t.nodes.new("ShaderNodeBsdfTransparent"); em = t.nodes.new("ShaderNodeEmission"); co = t.nodes.new("ShaderNodeTexCoord"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); ramp = t.nodes.new("ShaderNodeValToRGB"); lw = t.nodes.new("ShaderNodeLayerWeight"); mu = t.nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; fade = t.nodes.new("ShaderNodeMapRange")
        ramp.color_ramp.elements[0].color = (0.008, 0.06, 1, 1); ramp.color_ramp.elements[1].color = (0.10, 0.42, 1, 1); ramp.color_ramp.elements[1].position = 0.75
        L(co.outputs["Generated"], sp.inputs[0]); L(sp.outputs["Z"], ramp.inputs[0]); L(ramp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 2.6; lw.inputs[0].default_value = 0.42
        L(sp.outputs["Z"], fade.inputs["Value"]); fade.inputs["From Min"].default_value = 0.35; fade.inputs["From Max"].default_value = 1; fade.inputs["To Min"].default_value = 0.95; fade.inputs["To Max"].default_value = 0.12; L(fade.outputs[0], mu.inputs[0]); inv = t.nodes.new("ShaderNodeMapRange"); inv.inputs["To Min"].default_value = 0.35; inv.inputs["To Max"].default_value = 1; L(lw.outputs["Facing"], inv.inputs["Value"]); L(inv.outputs[0], mu.inputs[1]); L(mu.outputs[0], mix.inputs[0]); L(tr.outputs[0], mix.inputs[1]); L(em.outputs[0], mix.inputs[2]); L(mix.outputs[0], o.inputs[0])
    rnd = random.Random(int(size * 97) + 3)
    for i in range(22):
        a = 2 * math.pi * i / 22; h = (0.03 + 0.012 * rnd.random()) * size; r = 0.0062
        o = lathe("flame", [(0, 0), (r * 0.7, h * 0.08), (r, h * 0.28), (r * 0.82, h * 0.55), (r * 0.4, h * 0.82), (0, h)], c + Vector((0.046 * math.cos(a), 0.046 * math.sin(a), 0.018)), f, steps=14); o.rotation_euler = (Euler((0, R(26 + 8 * rnd.random()), a))); o.visible_shadow = False
    l = bpy.data.lights.new("flame-light", "POINT"); l.energy = 2.6 * size; l.color = (0.25, 0.5, 1); l.shadow_soft_size = 0.05; lo = bpy.data.objects.new("flame-light", l); bpy.context.scene.collection.objects.link(lo); lo.location = c + Vector((0, 0, 0.09))


def kettle(at):
    e = mat("enamel", "#e9e4d2", 0.12, coat=1.0, vary=0.03); ink = mat("ink", INK); wood = mat("wood", "#7a4a26", 0.45, vary=0.3, vary_scale=30); x, y, z = at
    lathe("kettle", [(0, 0.003), (0.088, 0.003), (0.098, 0.01), (0.102, 0.03), (0.097, 0.07), (0.08, 0.108), (0.058, 0.126), (0.05, 0.13)], at, e); lathe("lid", [(0.052, 0.128), (0.046, 0.136), (0.02, 0.144), (0.007, 0.146), (0.007, 0.152), (0.014, 0.158), (0.014, 0.166), (0, 0.17)], at, e); lathe("lid-line", [(0.0535, 0.126), (0.055, 0.129), (0.0535, 0.132)], at, ink)
    tube("spout", [(x - 0.07, y - 0.03, z + 0.05), (x - 0.115, y - 0.05, z + 0.085), (x - 0.14, y - 0.061, z + 0.128)], 0.013, e); tube("handle", [(x + 0.006, y + 0.085, z + 0.105), (x + 0.004, y + 0.075, z + 0.2), (x, y, z + 0.235), (x - 0.004, y - 0.075, z + 0.2), (x - 0.006, y - 0.085, z + 0.105)], 0.0055, ink); tube("grip", [(x + 0.002, y + 0.045, z + 0.225), (x, y, z + 0.235), (x - 0.002, y - 0.045, z + 0.225)], 0.0115, wood)


def lamp(lit):
    x, y, z = 0.42, STOPS["lamp"], 1.76; ink = mat("ink", INK); brass = mat("brass", "#b98d3f")
    g = bpy.data.materials.new("globe"); g.use_nodes = True; b = next(n for n in g.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = srgb("#f4f0e2"); b.inputs["Roughness"].default_value = 0.16; b.inputs["Subsurface Weight"].default_value = 0.4; b.inputs["Subsurface Radius"].default_value = (0.05, 0.05, 0.05); b.inputs["Emission Color"].default_value = srgb("#ffd9a0"); b.inputs["Emission Strength"].default_value = 5.5 * lit
    s = 0.125; lathe("globe", [(0.0005 + s * math.sin(R(a)), -s * math.cos(R(a))) for a in range(0, 168, 6)], (x, y, z), g); lathe("collar", [(0.03, s * 0.975), (0.036, s * 0.99), (0.036, s + 0.03), (0.02, s + 0.05), (0.006, s + 0.055)], (x, y, z), brass); tube("cord", [(x, y, z + s + 0.05), (x, y, HIGH)], 0.0035, ink, False); lathe("rose", [(0, -0.03), (0.03, -0.028), (0.045, -0.012), (0.048, 0)], (x, y, HIGH), brass)
    if True: l = bpy.data.lights.new("lamp-light", "POINT"); l.energy = 26 * lit; l.color = (1, 0.72, 0.42); l.shadow_soft_size = 0.12; o = bpy.data.objects.new("lamp-light", l); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.visible_camera = False; bpy.data.objects["globe"].visible_shadow = False
    plate = mat("cream", CREAM); box("switch", (RIGHT - 0.012, y - 0.25, 1.16), (RIGHT, y - 0.17, 1.28), plate, 0.004); box("rocker", (RIGHT - 0.017, y - 0.23, 1.19), (RIGHT - 0.01, y - 0.19, 1.25), mat("bowl", "#eceade"), 0.003)


def door(ajar):
    """ajar 0 is shut, 1 is wide open."""
    x0, x1, h = TRACK - 0.43, TRACK + 0.43, 2.04; red = mat("door", VERMILION, 0.28, bump=0.05, bump_scale=160, vary=0.05, vary_scale=2.2, coat=0.35); chrome = mat("chrome", "#d9dcdd"); steel = mat("steel", "#c9cccd"); ink = mat("ink", INK); brass = mat("brass", "#b98d3f")
    p = bpy.data.objects.new("door", None); bpy.context.scene.collection.objects.link(p); p.location = (x0, FAR + 0.03, 0); p.rotation_euler = (0, 0, R(86 * ajar)); w = x1 - x0
    box("leaf", (0, -0.022, 0.012), (w, 0.022, h), red, 0.004, parent=p)
    box("letters", (w / 2 - 0.15, -0.03, 0.92), (w / 2 + 0.15, -0.02, 0.985), steel, 0.004, parent=p); box("letters-flap", (w / 2 - 0.135, -0.034, 0.932), (w / 2 + 0.135, -0.028, 0.973), steel, 0.003, parent=p)
    lathe("peep", [(0, 0.012), (0.009, 0.012), (0.014, 0.009), (0.015, 0)], (w / 2, -0.022, 1.52), brass, "-Y", parent=p)
    lathe("handle-rose", [(0, 0.01), (0.022, 0.01), (0.025, 0.006), (0.025, 0)], (w - 0.075, -0.022, 1.02), chrome, "-Y", parent=p); tube("handle", [(w - 0.075, -0.03, 1.02), (w - 0.075, -0.068, 1.02), (w - 0.088, -0.075, 1.02), (w - 0.2, -0.075, 1.018)], 0.0095, chrome, parent=p)
    lathe("lock", [(0, 0.012), (0.019, 0.012), (0.023, 0.007), (0.023, 0)], (w - 0.075, -0.022, 1.16), chrome, "-Y", parent=p); th = bpy.data.objects.new("thumb-turn", None); bpy.context.scene.collection.objects.link(th); th.parent = p; th.location = (w - 0.075, -0.03, 1.16); box("thumb", (-0.004, -0.024, -0.02), (0.004, 0.0, 0.02), chrome, 0.002, parent=th)
    box("closer", (0.08, -0.07, h - 0.12), (0.34, -0.022, h - 0.055), mat("closer", "#8d9490", 0.35, 0.6), 0.006, parent=p); box("kick", (0.02, -0.0245, 0.03), (w - 0.02, -0.021, 0.2), steel, 0.001, parent=p)
    for z in (0.25, 1.02, 1.8): lathe("hinge", [(0, 0.05), (0.008, 0.05), (0.008, -0.05), (0, -0.05)], (x0 - 0.006, FAR + 0.004, z), steel)
    sky = bpy.data.materials.new("outside"); sky.use_nodes = True; t = sky.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); o = t.nodes.new("ShaderNodeOutputMaterial"); e.inputs[0].default_value = srgb("#fff8ea"); e.inputs[1].default_value = 7; t.links.new(e.outputs[0], o.inputs[0])
    box("outside", (x0 - 2, FAR + 1.9, -0.5), (x1 + 2, FAR + 1.92, 3.6), sky, 0)


def sign(key, name, japanese, y, before, after, go):
    """A station sign hanging over the track, with a small two-light signal beside it."""
    x, z, w, h = TRACK - 0.05, 2.13, 0.66, 0.26; white = mat("sign", "#f4f3ea", 0.1, coat=1.0); ink = mat("ink-print", INK, 0.25); band = mat("band", "#1f7a55", 0.15, coat=0.8); steel = mat("steel", "#c9cccd"); case = mat("case", "#18211e", 0.32, coat=0.3)
    box("board", (x - w / 2, y, z - h / 2), (x + w / 2, y + 0.022, z + h / 2), white, 0.007); box("board-rim", (x - w / 2 - 0.007, y + 0.003, z - h / 2 - 0.007), (x + w / 2 + 0.007, y + 0.026, z + h / 2 + 0.007), steel, 0.004)
    f = y - 0.0012; box("band", (x - w / 2 + 0.002, f, z - 0.079), (x + w / 2 - 0.002, y + 0.001, z - 0.045), band, 0); box("here", (x - 0.017, f - 0.0008, z - 0.079), (x + 0.017, y, z - 0.045), mat("door", VERMILION), 0)
    words(name, 0.1, (x, f, z + 0.062), ink); words(japanese, 0.027, (x, f, z - 0.017), ink, font="japanese") if japanese else None
    if before: words(before, 0.03, (x - w / 2 + 0.03, f, z - 0.105), ink, font="latin-medium", align="LEFT")
    if after: words(after, 0.03, (x + w / 2 - 0.03, f, z - 0.105), ink, font="latin-medium", align="RIGHT")
    for dx in (-0.24, 0.24): tube("hanger", [(x + dx, y + 0.012, z + h / 2), (x + dx, y + 0.012, HIGH)], 0.006, steel, False); lathe("hanger-foot", [(0, -0.008), (0.02, -0.008), (0.022, 0)], (x + dx, y + 0.012, HIGH), steel)
    sx = x + w / 2 + 0.085; box("signal", (sx - 0.05, y - 0.012, z - 0.108), (sx + 0.05, y + 0.05, z + 0.108), case, 0.046, 8); tube("signal-arm", [(sx, y + 0.02, z + 0.1), (sx, y + 0.02, HIGH)], 0.008, steel, False)
    for dz, colour, lit in ((0.05, "red", not go), (-0.05, "green", go)):
        lathe("lens", [(0, 0.012), (0.012, 0.0112), (0.024, 0.0075), (0.032, 0.0)], (sx, y - 0.012, z + dz), lens(f"lens-{key}-{colour}", colour, lit), "-Y"); lathe("lens-ring", [(0.032, 0.0), (0.034, 0.006), (0.038, 0.006), (0.039, 0)], (sx, y - 0.012, z + dz), steel, "-Y")
        hoodm = lathe("visor", [(0.039, 0), (0.041, 0.045), (0.0395, 0.045), (0.0375, 0)], (sx, y - 0.012, z + dz), case, "-Y"); hoodm.data.polygons.foreach_set("use_smooth", [True] * len(hoodm.data.polygons)); cut(hoodm, (sx - 0.06, y - 0.08, z + dz - 0.06), (sx + 0.06, y + 0.01, z + dz + 0.004))
        l = bpy.data.lights.new(f"signal-{key}-{colour}", "POINT"); l.energy = 0.9 if lit else 0; l.color = (1, 0.12, 0.05) if colour == "red" else (0.1, 1, 0.5); l.shadow_soft_size = 0.03; o = bpy.data.objects.new(f"signal-{key}-{colour}", l); bpy.context.scene.collection.objects.link(o); o.location = (sx, y - 0.07, z + dz)


def belongings():
    n = NEARER; ink = mat("ink", INK); brass = mat("brass", "#b98d3f"); cream = mat("cream", CREAM); navy = mat("navy", "#1c2a44", 0.85, bump=0.5, bump_scale=60, Sheen_Weight=0.4)
    # coat rail on the plain wall, with a conductor's cap
    box("peg-rail", (LEFT, 6.75 - n, 1.62), (LEFT + 0.022, 7.55 - n, 1.71), mat("wood", "#7a4a26", 0.45, vary=0.3, vary_scale=30), 0.005)
    for y in (6.87, 7.07, 7.27, 7.47): lathe("peg", [(0, 0.06), (0.012, 0.06), (0.014, 0.054), (0.008, 0.045), (0.007, 0.0)], (LEFT + 0.02, y - n, 1.665), brass, "X")
    cap = (LEFT + 0.13, 7.07 - n, 1.63); lathe("cap", [(0, 0.09), (0.06, 0.088), (0.108, 0.076), (0.112, 0.066), (0.1, 0.054), (0.094, 0.046), (0.094, 0.006), (0.092, 0)], cap, navy); lathe("cap-band", [(0.0945, 0.012), (0.0962, 0.014), (0.0962, 0.034), (0.0945, 0.036)], cap, mat("gold", "#c8982f", 0.35, 0.9)); box("cap-peak", (cap[0] + 0.03, cap[1] - 0.07, cap[2] - 0.006), (cap[0] + 0.15, cap[1] + 0.07, cap[2] + 0.004), mat("peak", "#0d1210", 0.08, coat=1.0), 0.003)
    tube("umbrella", [(LEFT + 0.07, 7.93 - n, 0.02), (LEFT + 0.05, 7.95 - n, 0.78)], 0.022, mat("umbrella", "#23564a", 0.7), False); tube("umbrella-hook", [(LEFT + 0.05, 7.95 - n, 0.77), (LEFT + 0.049, 7.95 - n, 0.86), (LEFT + 0.07, 7.945 - n, 0.90), (LEFT + 0.095, 7.94 - n, 0.875)], 0.008, mat("wood", "#7a4a26"))
    for i, (x, y, a) in enumerate(((0.52, 8.02, 4), (0.65, 8.0, -3))):  # shoes, side by side
        p = bpy.data.objects.new("shoe", None); bpy.context.scene.collection.objects.link(p); p.location = (x, y - n, -0.004); p.rotation_euler = (0, 0, R(a)); leather = mat("leather", "#3a2417", 0.3, coat=0.4, vary=0.15)
        box("sole", (-0.045, 0, 0), (0.045, 0.27, 0.016), ink, 0.012, 5, p); box("shoe-low", (-0.041, 0.005, 0.014), (0.041, 0.262, 0.055), leather, 0.026, 8, p); box("shoe-back", (-0.038, 0.005, 0.03), (0.038, 0.13, 0.095), leather, 0.02, 8, p)
    # a calendar, because the mornings go by
    box("calendar", (LEFT, 5.35 - n, 1.42), (LEFT + 0.006, 5.63 - n, 1.80), cream, 0.001); box("calendar-top", (LEFT, 5.35 - n, 1.725), (LEFT + 0.008, 5.63 - n, 1.80), mat("door", VERMILION), 0.001)


def light(morning="clear"):
    """The sun comes in low through the kitchen window; the rest is soft daylight."""
    look = {"clear": ((1, 0.80, 0.55), 13, 0.8, "#dbe6e6", 0.62), "bright": ((1, 0.90, 0.74), 15, 0.6, "#e0ecef", 0.72), "grey": ((0.85, 0.92, 1), 0.9, 12.0, "#cdd8db", 0.62), "rain": ((0.75, 0.85, 1), 0.3, 20.0, "#b2c2c8", 0.48), "dawn": ((1, 0.52, 0.30), 9, 1.3, "#cfc4d2", 0.40)}[morning]
    s = bpy.data.lights.new("sun", "SUN"); s.energy = look[1]; s.color = look[0]; s.angle = R(look[2]); o = bpy.data.objects.new("sun", s); bpy.context.scene.collection.objects.link(o)
    d = Vector((-1.0, -0.78, -0.30)); o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    def area(name, at, aim, size, power, colour=(1, 1, 1)):
        a = bpy.data.lights.new(name, "AREA"); a.shape = "RECTANGLE"; a.size, a.size_y = size; a.energy = power; a.color = colour; p = bpy.data.objects.new(name, a); bpy.context.scene.collection.objects.link(p); p.location = at; p.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); p.visible_camera = False; return p
    c = tuple(srgb(look[3])[:3]); k = look[4] / 0.36 * 0.95
    area("window-glow", (RIGHT + 0.14, 4.1, 1.63), (-1, 4.1, 1.2), (1.25, 0.75), 34 * k, c); area("behind", (0.0, NEAR + 0.2, 1.9), (TRACK, 4, 1.1), (1.7, 1.0), 26 * k, (1, 0.96, 0.9)).visible_glossy = False; area("bounce", (-0.1, 2.5, 0.35), (-0.1, 2.5, 2.4), (0.9, 6.0), 9 * k, (1, 0.98, 0.93)).visible_glossy = False; area("far", (0.1, 7.4 - NEARER, HIGH - 0.04), (0.0, 7.6 - NEARER, 0), (0.7, 1.6), 24 * k, (1, 0.93, 0.82)); area("middle", (-0.1, 1.4, HIGH - 0.04), (-0.1, 1.5, 0), (0.7, 2.4), 13 * k, (1, 0.97, 0.92))
    w = bpy.data.worlds.new("world"); bpy.context.scene.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = srgb(look[3]); bg.inputs[1].default_value = look[4]


# ---------------------------------------------------------------- camera and render
CAMERAS = {  # where the eye is, what it looks at, lens in mm (36 mm film)
    "hero": ((TRACK, -0.42, 1.27), (TRACK, 9, 1.245), 21.5), "stove": ((-0.42, 1.12, 1.56), (0.52, 2.42, 1.12), 24), "tap": ((-0.42, 2.78, 1.54), (0.58, 4.0, 1.10), 24),
    "lamp": ((-0.36, 4.75, 1.46), (0.24, 6.25, 1.66), 24), "door": ((TRACK - 0.06, 6.75, 1.42), (TRACK + 0.02, 9, 1.24), 24), "test": ((-0.62, 0.35, 1.52), (0.16, 6.2, 1.18), 21),
}


TARGETS = {"stove": (0.665, 2.305, 0.99), "tap": (0.675, 4.01, 1.035), "lamp": (0.42, 6.25, 1.76), "door": (TRACK + 0.355, FAR, 1.09)}  # what the finger means


def camera(at, aim, lens_mm):
    c = bpy.data.cameras.get("eye") or bpy.data.cameras.new("eye"); o = bpy.data.objects.get("eye")
    if not o: o = bpy.data.objects.new("eye", c); bpy.context.scene.collection.objects.link(o)
    c.lens = lens_mm; c.clip_start = 0.01; c.sensor_fit = "AUTO"; o.location = at; o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.camera = o
    return o


def engine(width, height, samples, transparent=False):
    s = bpy.context.scene; s.render.engine = "CYCLES"; p = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try: p.compute_device_type = kind; p.get_devices(); break
        except Exception: continue
    for d in p.devices: d.use = d.type != "CPU"
    s.cycles.device = "GPU"; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02; s.cycles.use_denoising = True; s.cycles.max_bounces = 8; s.cycles.transparent_max_bounces = 12; s.cycles.sample_clamp_indirect = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    try: s.cycles.denoiser = "OPTIX"
    except Exception: pass
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100; s.render.film_transparent = transparent; s.render.use_persistent_data = True
    s.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try: s.view_settings.look = look; break
        except Exception: continue
    s.view_settings.exposure = 0.0; s.render.image_settings.file_format = "PNG"


STATE = {"stove": 0.0, "tap": 0.0, "lamp": 0.0, "door": 0.0, "go": {"stove": False, "tap": False, "lamp": False, "door": False}, "morning": "clear"}


def build(state=None):
    s = {**STATE, **(state or {})}; bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); FONTS.clear()
    wall = shell(); window(wall); kitchen(s); lamp(s["lamp"]); door(s["door"]); belongings(); light(s["morning"])
    names = [("stove", "Stove", "コンロ"), ("tap", "Tap", "蛇口"), ("lamp", "Lights", "照明"), ("door", "Door", "玄関")]
    for i, (k, en, jp) in enumerate(names if s.get("signs", True) else []): sign(k, en, jp, STOPS[k] + 0.25, names[i - 1][1] if i else None, names[i + 1][1] if i < 3 else None, s["go"][k])
    return s


def ease(v):
    v = min(1, max(0, v)); return v * v * (3 - 2 * v)


def apply(s, tick=0):
    """Changes the lit, running and moving things in a hallway that is already built."""
    D = bpy.data; rnd = random.Random(tick)
    for o in D.objects:
        if o.name.startswith("flame") and o.type == "MESH": o.hide_render = s["stove"] < 0.03; o.scale = (1, 1, max(0.05, s["stove"]) * (0.9 + 0.2 * rnd.random()))
        if o.name.startswith(("stream", "splash-ring")): o.hide_render = s["tap"] < 0.03; k = max(0.05, s["tap"]) ** 0.5; o.scale = (k, k, 1)
    if "flame-light" in D.lights: D.lights["flame-light"].energy = 2.6 * s["stove"]
    D.objects["knob-turn-0"].rotation_euler = (R(90 * s["stove"]), 0, 0); D.objects["lever"].rotation_euler = (0, 0, R(35 * s["tap"])); D.objects["door"].rotation_euler = (0, 0, R(86 * s["door"])); D.objects["thumb-turn"].rotation_euler = (0, R(90 * s.get("lock", 0)), 0)
    D.lights["lamp-light"].energy = 26 * s["lamp"]; next(n for n in D.materials["globe"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value = 5.5 * s["lamp"]
    for k in STOPS:
        if f"signal-{k}-red" not in D.lights: continue  # a hallway without signs
        for colour, lit in (("red", not s["go"][k]), ("green", s["go"][k])): D.lights[f"signal-{k}-{colour}"].energy = 0.9 if lit else 0; next(n for n in MATS[f"lens-{k}-{colour}"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value = 3.2 if lit else 0


# ---------------------------------------------------------------- the ride
TALL = {"hero": ((TRACK, -0.42, 1.27), (TRACK + 0.62, 9, 1.0), 20), "stove": ((-0.40, 1.02, 1.62), (0.50, 2.36, 0.98), 20), "tap": ((-0.40, 2.66, 1.60), (0.52, 3.98, 0.98), 20), "lamp": ((-0.36, 4.60, 1.46), (0.30, 6.25, 1.52), 20), "door": ((TRACK - 0.05, 6.55, 1.42), (TRACK + 0.10, 9, 1.18), 20)}
OUT = ((TRACK, 8.45, 1.42), (TRACK, 11, 1.38))
TRAVEL, REACH, HOLD, LEAVE = 14, 8, 8, 6  # in pictures


def plan():
    """For every picture: where the eye is between two stops, how far in the hand is, and what is still on."""
    order = ["stove", "tap", "lamp", "door"]; rows = []; on = {"stove": 1.0, "tap": 1.0, "lamp": 1.0, "door": 0.0, "lock": 0.0}; go = {k: False for k in order}; add = lambda **k: rows.append({**on, "go": dict(go), **k})
    for i in range(LEAVE): add(a="hero", b="stove", mix=ease(i / 26), hand="stove", inn=1 - ease(i / (LEAVE - 1)), jab=0)
    prev = "hero"
    for k in order:
        first = LEAVE if prev == "hero" else 0
        for i in range(first, TRAVEL + (12 if prev == "hero" else 0)): n = TRAVEL + (12 if prev == "hero" else 0); add(a=prev, b=k, mix=ease(i / n), hand=k, inn=ease((i - n + 5) / (REACH + 4)), jab=0)
        for i in range(REACH - 1): add(a=k, b=k, mix=1, hand=k, inn=ease((i + 5) / (REACH + 4)), jab=0)
        for i in range(HOLD):
            if i == 2:
                go[k] = True
                if k == "door": on["lock"] = 1.0
                else: on[k] = 0.0
            half = {k: 0.45} if i == 2 and k != "door" else {}; add(**{**half, "a": k, "b": k, "mix": 1, "hand": k, "inn": 1, "jab": math.sin(math.pi * min(1, i / 4))})
        for i in range(LEAVE): add(a=k, b=k, mix=1, hand=k, inn=1 - ease((i + 1) / LEAVE), jab=0)
        prev = k
    on["lock"] = 0.0
    for i in range(16): f = (i + 1) / 16; add(a="door", b="out", mix=ease(max(0, f - 0.25) / 0.75), hand="door", inn=0, jab=0, door=ease(f / 0.7), glow=ease((f - 0.35) / 0.65))
    return rows


def ride(folder, w, h, samples, only=None):
    cams = {**(TALL if h > w else CAMERAS), "out": (*OUT, 22)}; rows = plan(); build({"stove": 1, "tap": 1, "lamp": 1}); engine(w, h, samples); eye = camera(*cams["hero"]); root, J = G.make(); s = bpy.context.scene; print("pictures", len(rows))
    for i, p in enumerate(rows):
        if only is not None and i not in only: continue
        (a0, a1, m0), (b0, b1, m1) = cams[p["a"]], cams[p["b"]]; k = p["mix"]; bob = 0.006 * math.sin(i * 0.9) * (1 if 0 < k < 1 else 0); at = Vector(a0).lerp(Vector(b0), k) + Vector((0, 0, bob))
        # look ahead down the track while moving, then turn to the stop
        d0, d1 = (Vector(a1) - Vector(a0)).normalized(), (Vector(b1) - Vector(b0)).normalized(); mid = (Vector((TRACK, 9, 1.2)) - at).normalized(); q = d0.lerp(mid, min(1, k * 2.2)) if k < 0.45 else d0.lerp(mid, 1).lerp(d1, (k - 0.45) / 0.55)
        camera(at, at + q.normalized(), m0 + (m1 - m0) * k); bpy.context.view_layer.update(); apply(p, i)
        seen = p["inn"] > 0.01
        for o in root.children: o.hide_render = not seen
        if seen: G.aim(root, J, eye, TARGETS[p["hand"]], (0.42, -0.80) if h > w else (0.66, -0.66), inn=p["inn"], jab=p["jab"], depth=0.52 if h > w else 0.60, gap={"tap": 0.17, "lamp": 0.13}.get(p["hand"], 0.085))
        s.view_settings.exposure = 3.4 * p.get("glow", 0) ** 2; s.render.filepath = f"{folder}/{i:03d}.png"; bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    if args[0] == "plan": print("PICTURES", len(plan()), [i for i, p in enumerate(plan()) if p["jab"] > 0.99])
    if args[0] == "ride":
        only = None if len(args) < 6 else (set(range(*[int(v) for v in args[5].split(":")])) if ":" in args[5] else {int(v) for v in args[5].split(",")})
        os.makedirs(args[1], exist_ok=True); ride(args[1], int(args[2]), int(args[3]), int(args[4]), only)
    if args[0] == "still":
        out, w, h, samples, cam = args[1], int(args[2]), int(args[3]), int(args[4]), args[5]; extra = dict(a.split("=") for a in args[6:]); state = {"go": dict(STATE["go"])}
        for k, v in extra.items():
            if k == "go": state["go"].update({n: True for n in v.split(",")})
            elif k == "morning": state[k] = v
            elif k != "hand": state[k] = float(v)
        tall = h > w and cam in TALL; build(state); at, aim, mm = (TALL if tall else CAMERAS)[cam]; eye = camera(at, aim, mm); engine(w, h, samples)
        if "hand" in extra: bpy.context.view_layer.update(); root, J = G.make(); G.aim(root, J, eye, TARGETS[extra["hand"]], (0.66, -0.66) if w >= h else (0.42, -0.86))
        bpy.context.scene.render.filepath = out; bpy.ops.render.render(write_still=True)
