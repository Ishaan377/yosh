"""The moving pictures for the demo film.
    blender -b -P studio/film.py -- <flame|cab|hall|out> <folder> <width> <height> <samples> [first:last:step or 4,60,90]

The cab shot ends on the same picture that the hall shot begins with: a railway is about 1.4 times as wide as the track in the hallway,
so the driver's eye sits 1.4 times as high, and the rails, the signal and the hand land on the same pixels. Only the world around them changes."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Euler, Vector
import art as A
import glove as G
import home as H

R = math.radians; FPS = 30; LENS = 21.5
K = 1.067 / H.GAUGE                     # Japan's rails are 1067 mm apart
EYE_UP = K * (1.27 - 0.005)             # how high the driver's eye is over the rails
SIGNAL = Vector((0.365, 3.108, 0.86))   # from the eye to the first signal in the hallway, at the moment of the cut
FAR_SIGNAL = SIGNAL * 3.7               # the same line of sight, to a signal as big as a real one
HAZE = "#e6ebdc"
smooth = H.ease


def key(o, f, *paths): [o.keyframe_insert(p, frame=f) for p in paths]


def signal(at, scale, red, green, parent=None):
    """The two-light signal of the hallway, at any size."""
    e = bpy.data.objects.new("signal", None); bpy.context.scene.collection.objects.link(e); e.location = at; e.scale = (scale,) * 3; e.parent = parent
    case = H.mat("case", "#18211e", 0.32, coat=0.3); steel = H.mat("steel", "#c9cccd", 0.2, 1.0); H.box("case", (-0.05, 0.012, -0.108), (0.05, 0.062, 0.108), case, 0.046, 8, e)
    for z, c, lit in ((0.05, "red", red), (-0.05, "green", green)):
        H.lathe("lens", [(0, 0.012), (0.012, 0.0112), (0.024, 0.0075), (0.032, 0.0)], (0, 0.012, z), H.lens(f"glass-{c}-{lit}", c, lit), "-Y", parent=e); H.lathe("ring", [(0.032, 0.0), (0.034, 0.006), (0.038, 0.006), (0.039, 0)], (0, 0.012, z), steel, "-Y", parent=e)
        v, f, n = [], [], 28  # the hood over the glass
        for i in range(n + 1): a = math.pi * i / n; [v.append((r * math.cos(a), y, z + r * math.sin(a))) for r, y in ((0.0395, 0.012), (0.041, -0.036), (0.0395, -0.036), (0.0378, 0.012))]
        for i in range(n): f += [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for j in range(4)]
        me = bpy.data.meshes.new("hood"); me.from_pydata(v, [], f); me.update(); H.put(bpy.data.objects.new("hood", me), case, e)
    return e


# ---------------------------------------------------------------- the railway
def row(o, count, dx=0, dy=0): m = o.modifiers.new("row", "ARRAY"); m.use_relative_offset = False; m.use_constant_offset = True; m.constant_offset_displace = (dx, dy, 0); m.count = count; return o


def gravel():
    m = H.mat("gravel", "#a7a498", 0.95); t = m.node_tree; L = t.links.new; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); co = t.nodes.new("ShaderNodeTexCoord")
    v = t.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 15; L(co.outputs["Object"], v.inputs["Vector"]); ramp = t.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = H.srgb("#c9c5b6"); ramp.color_ramp.elements[1].color = H.srgb("#6d6a61"); L(v.outputs["Distance"], ramp.inputs[0])
    tint = t.nodes.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"; tint.inputs[0].default_value = 0.45; L(ramp.outputs[0], tint.inputs[6]); L(v.outputs["Color"], tint.inputs[7]); hs = t.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 0.12; hs.inputs["Value"].default_value = 1.5; L(tint.outputs[2], hs.inputs["Color"]); L(hs.outputs[0], b.inputs["Base Color"])
    u = t.nodes.new("ShaderNodeBump"); u.inputs["Strength"].default_value = 0.9; u.inputs["Distance"].default_value = 0.05; u.invert = True; L(v.outputs["Distance"], u.inputs["Height"]); L(u.outputs[0], b.inputs["Normal"]); return m


def track(x0, y0, y1):
    n = int((y1 - y0) / 0.6); me = bpy.data.meshes.new("bed"); me.from_pydata([(x0 - 2.3, y0, -0.62), (x0 - 1.45, y0, -0.17), (x0 + 1.45, y0, -0.17), (x0 + 2.3, y0, -0.62), (x0 - 2.3, y1, -0.62), (x0 - 1.45, y1, -0.17), (x0 + 1.45, y1, -0.17), (x0 + 2.3, y1, -0.62)], [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]); me.update(); H.put(bpy.data.objects.new("bed", me), gravel())
    row(H.box("sleeper", (x0 - 1.0, y0, -0.26), (x0 + 1.0, y0 + 0.21, -0.135), H.mat("sleeper", "#b8b4a6", 0.9, vary=0.12, vary_scale=5), 0.02), n, dy=0.6)
    for s in (-1, 1):
        x = x0 + s * 1.067 / 2; H.box("rail", (x - 0.0295, y0, -0.035), (x + 0.0295, y1, 0.0), H.mat("rail", "#d2d5d6", 0.22, 1.0), 0.008); H.box("web", (x - 0.012, y0, -0.13), (x + 0.012, y1, -0.03), H.mat("rust", "#7b5038", 0.8), 0.003); row(H.box("clip", (x - 0.1, y0 + 0.05, -0.138), (x + 0.1, y0 + 0.16, -0.105), H.mat("rust", "#7b5038"), 0.01), n, dy=0.6)


def house(x, y, rnd):
    w, d, h = rnd.uniform(6.5, 9.5), rnd.uniform(6.5, 11), rnd.choice([3.1, 5.6, 5.9, 6.2]); wall = rnd.choice(["#e3e1cd", "#cbd5c3", "#b6c6ba", "#dccfb6", "#a9bcae", "#efece0"]); roof = rnd.choice(["#4a5753", "#66706b", "#8d5b47", "#3b4a47", "#56645f"]); z = -0.6; g = rnd.uniform(1.2, 1.9); o = 0.45
    H.box("house", (x - w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z + h), H.mat("wall" + wall, wall, 0.85, vary=0.05, vary_scale=0.6), 0)
    a, b, c, e = x - w / 2 - o, x + w / 2 + o, y - d / 2 - o, y + d / 2 + o; me = bpy.data.meshes.new("roof"); t = z + h; along = rnd.random() < 0.6
    pts = [(a, c, t), (b, c, t), (b, e, t), (a, e, t)] + ([(x, c, t + g), (x, e, t + g)] if along else [(a, y, t + g), (b, y, t + g)]); faces = [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5), (0, 3, 2, 1)] if along else [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (0, 3, 2, 1)]
    me.from_pydata(pts, [], faces); me.update(); H.put(bpy.data.objects.new("roof", me), H.mat("roof" + roof, roof, 0.55, vary=0.06, vary_scale=1.2)); s = -1 if x > 0 else 1; glass = H.mat("house-glass", "#3d5450", 0.08); frame = H.mat("house-frame", "#f0eee4", 0.5)
    for fl in range(1 if h < 4 else 2):
        for q in range(-1, 2):
            if rnd.random() < 0.25: continue
            wy, wz = y + q * d * 0.29, z + 0.95 + fl * 2.75; fx = x + s * w / 2; H.box("frame", (fx - 0.05, wy - 0.88, wz - 0.06), (fx + 0.05, wy + 0.88, wz + 1.26), frame, 0); H.box("pane", (fx - 0.07, wy - 0.80, wz), (fx + 0.07, wy + 0.80, wz + 1.2), glass, 0)


def tree(x, y, size, rnd):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=size, location=(x, y, size * 0.95)); o = bpy.context.object; o.scale = (1, 1, rnd.uniform(1.0, 1.35)); o.data.materials.append(H.mat("leaves" + str(rnd.randint(0, 2)), rnd.choice(["#5c7f66", "#4f7159", "#6f8f6f"]), 0.95, vary=0.25, vary_scale=0.9)); t = bpy.data.textures.new("lumps", "CLOUDS"); t.noise_scale = size * 0.45; m = o.modifiers.new("lumps", "DISPLACE"); m.texture = t; m.strength = size * 0.55; [setattr(p, "use_smooth", True) for p in o.data.polygons]
    H.box("trunk", (x - 0.12, y - 0.12, -0.7), (x + 0.12, y + 0.12, size), H.mat("trunk", "#5a4838", 0.9), 0.02)


def country(length):
    """A quiet line through a small town, on a clear morning."""
    rnd = random.Random(11); y1 = length + 520; track(0, -12, y1); track(-3.8, -12, y1)
    ground = H.box("ground", (-900, -60, -1.2), (900, 1400, -0.6), H.mat("field", "#9fb493", 1.0, vary=0.12, vary_scale=0.03), 0); steel = H.mat("mast", "#8ea397", 0.5, 0.2)
    for i in range(-1, int((length + 420) / 45)):  # masts, a beam across, and the wires
        y = 22 + i * 45
        for x in (-6.75, 2.95): H.box("mast", (x - 0.1, y - 0.1, -0.6), (x + 0.1, y + 0.1, 7.1), steel, 0.01)
        for z in (6.35, 6.85): H.box("beam", (-6.75, y - 0.05, z - 0.05), (2.95, y + 0.05, z + 0.05), steel, 0)
        H.tube("brace", [(-6.75 + 9.7 * j / 14, y, 6.35 if j % 2 else 6.85) for j in range(15)], 0.022, steel, False, res=2)
        for x in (0, -3.8):
            H.lathe("insulator", [(0, 0.5), (0.03, 0.5), (0.06, 0.42), (0.03, 0.36), (0.06, 0.28), (0.03, 0.22), (0.06, 0.14), (0.02, 0.0), (0, 0)], (x, y, 5.86), H.mat("china", "#eeece2", 0.15, coat=0.5), steps=16)
            sag = [(x, y + 45 * j / 12, 5.86 - 0.52 * math.sin(math.pi * j / 12)) for j in range(13)]; H.tube("messenger", sag, 0.011, H.mat("wire", "#3f4c47", 0.6), res=2)
            for j in range(1, 12): H.tube("dropper", [(x, sag[j][1], sag[j][2]), (x, sag[j][1], 5.05)], 0.006, H.mat("wire", "#3f4c47"), False, res=1)
    for x in (0, -3.8): H.tube("contact", [(x, -12, 5.05), (x, y1, 5.05)], 0.012, H.mat("wire", "#3f4c47"), False, res=2)
    for x in (4.9, -8.7):  # a low fence on both sides
        n = int((y1 + 12) / 2); row(H.box("post", (x - 0.04, -12, -0.6), (x + 0.04, -11.92, 0.55), H.mat("fence", "#c5cdbf", 0.7), 0.01), n, dy=2); [H.box("fence-rail", (x - 0.02, -12, z), (x + 0.02, y1, z + 0.05), H.mat("fence", "#c5cdbf"), 0) for z in (-0.1, 0.4)]
    for s, first in ((1, 10.5), (-1, -14.5)):
        for r, gap in ((0, 0), (1, 11), (2, 23)):
            y = 6 + 5 * r
            while y < length + 330:
                if rnd.random() < (0.84 if r else 0.76): house(first + s * (gap + rnd.uniform(-0.8, 0.8)), y, rnd)
                elif rnd.random() < 0.8: tree(first + s * gap, y, rnd.uniform(1.7, 3.0), rnd)
                y += rnd.uniform(10.5, 14.5)
        for i in range(int((length + 260) / 32)):  # power poles
            x, y = first - s * 4.4, 14 + i * 32; H.box("pole", (x - 0.11, y - 0.11, -0.6), (x + 0.11, y + 0.11, 8.4), H.mat("pole", "#a9aa9f", 0.8), 0.03); H.box("arm", (x - 0.7, y - 0.04, 7.7), (x + 0.7, y + 0.04, 7.8), steel, 0)
            for dx in (-0.6, 0, 0.6): H.tube("line", [(x + dx, y + 32 * j / 8, 7.85 - 0.6 * math.sin(math.pi * j / 8)) for j in range(9)], 0.012, H.mat("wire", "#3f4c47"), res=1)
    for d, h, seed in ((430, 46, 1), (640, 92, 2), (980, 175, 3)):  # hills, one behind another
        q = random.Random(seed); ph = [(q.uniform(0, 6.3), q.uniform(0.6, 1.3)) for _ in range(6)]; n = 160; v = []
        for i in range(n + 1): x = -1300 + 2600 * i / n; z = h * (0.5 + 0.5 * sum(math.sin(x / (330 / (k + 1)) * f + p) / (k + 1.4) for k, (p, f) in enumerate(ph)) / 1.6); v += [(x, length + d, -2), (x, length + d, max(2, z))]
        me = bpy.data.meshes.new("hill"); me.from_pydata(v, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]); me.update(); H.put(bpy.data.objects.new("hill", me), H.mat("hill", "#5f8270", 1.0))


def haze():
    """Things further away take on the colour of the morning."""
    for m in bpy.data.materials:
        if not m.node_tree: continue
        t = m.node_tree; o = next((n for n in t.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not o or not o.inputs[0].links: continue
        src = o.inputs[0].links[0].from_socket; L = t.links.new; c = t.nodes.new("ShaderNodeCameraData"); prev = c.outputs["View Distance"]
        for op, v in (("SUBTRACT", 14.0), ("MAXIMUM", 0.0), ("DIVIDE", -215.0), ("EXPONENT", None), ("MULTIPLY_ADD", -0.97)):
            n = t.nodes.new("ShaderNodeMath"); n.operation = op; L(prev, n.inputs[0])
            if v is not None: n.inputs[1].default_value = v
            if op == "MULTIPLY_ADD": n.inputs[2].default_value = 0.97
            prev = n.outputs[0]
        e = t.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = H.srgb(HAZE); e.inputs[1].default_value = 1.12; x = t.nodes.new("ShaderNodeMixShader"); L(prev, x.inputs[0]); L(src, x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])


def cabin(rig):
    """The driver's window, painted in the same pale green as the hallway."""
    paint = H.mat("cab-paint", H.GREEN, 0.4, bump=0.12, bump_scale=140, vary=0.05, vary_scale=1.4); n = 12; hx0, hx1, hz0, hz1, r = -0.645, 0.645, -0.31, 0.352, 0.085; inner = []
    for cx, cz, a0 in ((hx1 - r, hz1 - r, 0), (hx0 + r, hz1 - r, 90), (hx0 + r, hz0 + r, 180), (hx1 - r, hz0 + r, 270)): inner += [(cx + r * math.cos(R(a0 + 90 * i / n)), cz + r * math.sin(R(a0 + 90 * i / n))) for i in range(n + 1)]
    m = len(inner); v = []
    for x, z in inner: k = 2.4; v += [(x, 0.86, z), (x, 0.97, z), (x * k, 0.86, z * k), (x * k, 0.97, z * k)]
    f = [q for i in range(m) for j in ((i + 1) % m,) for q in ((4 * i, 4 * j, 4 * j + 2, 4 * i + 2), (4 * i, 4 * i + 1, 4 * j + 1, 4 * j))]; me = bpy.data.meshes.new("window"); me.from_pydata(v, [], f); me.update(); H.put(bpy.data.objects.new("window", me), paint, rig)
    H.tube("gasket", [(x * 0.995, 0.858, z * 0.995) for x, z in inner + inner[:1]], 0.0105, H.mat("rubber", "#141c19", 0.5), False, rig)
    H.box("desk", (-1.4, 0.60, -0.9), (1.4, 0.87, -0.315), H.mat("desk", H.DADO, 0.34, bump=0.1, bump_scale=140, vary=0.08, vary_scale=1.6), 0.02, 4, rig); chrome = H.mat("chrome", "#d9dcdd", 0.07, 1.0); dial = H.mat("dial", "#f1eddc", 0.4); ink = H.mat("ink", H.INK, 0.4); needles = []
    for x, size in ((-0.40, 0.066), (-0.245, 0.066)):
        g = bpy.data.objects.new("gauge", None); bpy.context.scene.collection.objects.link(g); g.parent = rig; g.location = (x, 0.60, -0.292); g.rotation_euler = (R(-24), 0, 0)
        H.lathe("bezel", [(size, 0.0), (size * 1.13, 0.0), (size * 1.13, 0.018), (size * 1.05, 0.026), (size, 0.018)], (0, 0, 0), chrome, "-Y", parent=g); H.lathe("face", [(0, 0.004), (size, 0.004)], (0, 0, 0), dial, "-Y", parent=g)
        for i in range(13):  # the marks on the dial
            a, q = R(225 - 22.5 * i), size * (0.80 if i % 2 else 0.76); tick = H.box("tick", (-size * (0.09 if i % 2 else 0.15), -0.0055, -0.0012), (size * (0.09 if i % 2 else 0.15), -0.0045, 0.0012), ink, 0, parent=g); tick.location = (q * math.cos(a), -0.005, q * math.sin(a)); tick.rotation_euler = (0, -a, 0)
        p = bpy.data.objects.new("needle", None); bpy.context.scene.collection.objects.link(p); p.parent = g; H.box("hand", (-0.012, -0.0095, -0.0016), (size * 0.8, -0.0075, 0.0016), H.mat("needle", H.VERMILION, 0.4), 0.0005, parent=p); H.lathe("pin", [(0, 0.012), (0.006, 0.012), (0.007, 0.006)], (0, 0, 0), ink, "-Y", parent=g); needles.append(p)
    return needles


CAB = 13.4  # seconds


def run(t, T=CAB, fast=18.0, slow=1.75):
    """How far the train has come, slowing down as it nears the station. Also its speed."""
    u = 1 - t / T; return slow * t + (fast - slow) * T / 2.2 * (1 - u ** 2.2), slow + (fast - slow) * u ** 1.2


def cab(frames):
    H.MATS.clear(); H.FONTS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; C = bpy.data; whole = run(CAB)[0]; country(whole)
    w = C.worlds.new("sky"); s.world = w; w.use_nodes = True; t = w.node_tree; L = t.links.new; bg = next(n for n in t.nodes if n.type == "BACKGROUND"); co = t.nodes.new("ShaderNodeTexCoord"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); ramp = t.nodes.new("ShaderNodeValToRGB"); L(co.outputs["Generated"], sp.inputs[0]); L(sp.outputs[2], ramp.inputs[0]); L(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.2; e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, H.srgb(HAZE); e[1].position, e[1].color = 0.75, H.srgb("#86aeb0"); m = e.new(0.10); m.color = H.srgb("#dbe6da"); m = e.new(0.32); m.color = H.srgb("#b3ccc5")
    sun = C.lights.new("sun", "SUN"); sun.energy = 4.4; sun.color = (1, 0.83, 0.60); sun.angle = R(1.2); o = C.objects.new("sun", sun); s.collection.objects.link(o); o.rotation_euler = Vector((0.62, 0.58, -0.50)).to_track_quat("-Z", "Y").to_euler()
    rig = C.objects.new("train", None); s.collection.objects.link(rig); needles = cabin(rig); fill = C.lights.new("fill", "AREA"); fill.size = 1.4; fill.energy = 9; fill.color = (0.93, 1, 0.96); o = C.objects.new("fill", fill); s.collection.objects.link(o); o.parent = rig; o.location = (-0.5, -0.7, 0.5); o.rotation_euler = Vector((0.4, 1, -0.45)).to_track_quat("-Z", "Y").to_euler()
    steel = H.mat("mast", "#8ea397", 0.5, 0.2); spots = []
    for y in (run(5.35)[0] + 7.5, whole):  # the signal we pass, and the one the film cuts on
        at = Vector((0, y, EYE_UP)) + FAR_SIGNAL; signal(at, 3.7, False, True); spots.append(at); x = 2.5
        H.box("signal-mast", (x - 0.09, at.y + 0.02, -0.6), (x + 0.09, at.y + 0.2, at.z + 0.95), steel, 0.02); H.box("signal-arm", (at.x - 0.03, at.y + 0.06, at.z + 0.42), (x, at.y + 0.16, at.z + 0.52), steel, 0.01); H.box("signal-hold", (at.x - 0.03, at.y + 0.06, at.z + 0.3), (at.x + 0.03, at.y + 0.16, at.z + 0.5), steel, 0.01); [H.box("step", (x + 0.09, at.y + 0.08, 0.1 + 0.38 * i), (x + 0.42, at.y + 0.12, 0.13 + 0.38 * i), steel, 0.004) for i in range(13)]; [H.box("ladder", (q, at.y + 0.08, -0.6), (q + 0.03, at.y + 0.12, at.z + 0.2), steel, 0.004) for q in (x + 0.13, x + 0.38)]
    haze(); eye = H.camera((0, 0, EYE_UP), (0, 9, EYE_UP - 0.025), LENS); eye.rotation_mode = "QUATERNION"; look = Vector((0, 9.42, -0.025)).to_track_quat("-Z", "Y"); root, J = G.make(); eye.data.clip_start = 0.05; eye.data.clip_end = 3000
    for f in frames:
        for g in (f - 1, f, f + 1):  # neighbours too, so that movement blurs properly
            t = max(0, g / FPS); d, v = run(min(CAB, t)) if t <= CAB else (whole + (t - CAB) * 1.75, 1.75); k = max(0, 1 - t / (CAB - 1.2)) if t < CAB - 1.2 else 0; at = Vector((0.006 * math.sin(t * 5.1) * k, d, EYE_UP + (0.0045 * math.sin(t * 9.7) + 0.003 * math.sin(t * 6.1 + 1)) * k))
            eye.location = at; eye.rotation_quaternion = look; rig.location = (at.x * 0.3, d, EYE_UP); key(eye, g, "location", "rotation_quaternion"); key(rig, g, "location")
            for p, val in zip(needles, (v / 25, 0.55 + 0.02 * math.sin(t * 3))): p.rotation_euler = (0, -R(225 - 270 * val), 0); key(p, g, "rotation_euler")
            first = smooth((t - 2.3) / 0.55) * (1 - smooth((t - 5.15) / 0.5)); last = smooth((t - 9.7) / 0.6); inn = max(first, last); bpy.context.view_layer.update(); G.aim(root, J, eye, spots[0] if t < 7.5 else spots[1], inn=inn, jab=max(math.exp(-((t - 3.2) / 0.16) ** 2), math.exp(-((t - 10.7) / 0.16) ** 2))); key(root, g, "location", "rotation_quaternion")
            for c in root.children: c.hide_render = inn < 0.01; key(c, g, "hide_render")
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = 0.45


# ---------------------------------------------------------------- the hallway
def hall(frames):
    """The same rails, the same signal, the same hand. The first sign on the line is ours."""
    start = -2.2; H.build({"stove": 1, "tap": 1, "lamp": 1}); H.sign("yosh", "Yosh", "ヨシ！", start + SIGNAL.y + 0.012, None, "Stove", True); eye = H.camera((H.TRACK, start, 1.27), (H.TRACK, start + 9.42, 1.245), LENS); root, J = G.make(); spot = Vector((H.TRACK, start, 1.27)) + SIGNAL
    for f in frames:
        t = f / FPS; at = Vector((H.TRACK, start + 0.16 * t + (1.75 / K - 0.16) * 1.25 * (1 - math.exp(-t / 1.25)), 1.27)); H.camera(at, at + Vector((0, 9.42, -0.025)), LENS); bpy.context.view_layer.update(); inn = 1 - smooth((t - 0.75) / 0.7); G.aim(root, J, eye, spot, inn=inn)
        for c in root.children: c.hide_render = inn < 0.01
        yield f, {"stove": 1, "tap": 1, "lamp": 1, "door": 0, "go": {"stove": False, "tap": False, "lamp": False, "door": False}}


def flame(frames):
    """Someone has just left. The door falls shut, and we go and look at what they forgot."""
    H.NEARER = A.SHORT; H.FAR = 9.0 - A.SHORT; H.STOPS = {**H.STOPS, "lamp": 5.32}; H.build({"stove": 1, "door": 0.45, "signs": False, "morning": "grey"}); globe = next(n for n in bpy.data.materials["globe"].node_tree.nodes if n.type == "BSDF_PRINCIPLED"); globe.inputs["Base Color"].default_value = H.srgb("#a9a79b")
    a, b = (Vector(A.EYES["w"][0]), Vector(A.EYES["w"][1]), 23), (Vector((0.16, 1.80, 1.235)), Vector((0.665, 2.315, 1.0)), 38)
    for f in frames:
        t = f / FPS; k = smooth((t - 0.9) / 9.6); at = a[0].lerp(b[0], k); d = (a[1] - a[0]).normalized().lerp((b[1] - b[0]).normalized(), smooth(min(1, k * 1.15))); H.camera(at, at + d.normalized(), a[2] + (b[2] - a[2]) * k)
        yield f, {"stove": 1, "tap": 0, "lamp": 0, "door": 0.45 * (1 - min(1, max(0, (t - 0.25) / 0.95)) ** 1.7), "go": {k2: True for k2 in H.STOPS}}


def out(frames):
    """The last stop. The door is locked, someone says so, and then the day begins."""
    green = {k: True for k in H.STOPS}; H.build({"go": green}); at0, aim0, mm = H.CAMERAS["door"]; end, end_aim = H.OUT; eye = H.camera(at0, aim0, mm); root, J = G.make()
    for f in frames:
        t = f / FPS; k = smooth((t - 5.6) / 2.3); open_ = smooth((t - 5.0) / 1.9); at = Vector(at0).lerp(Vector(end), k); H.camera(at, Vector(aim0).lerp(Vector(end_aim), k), mm + (22 - mm) * k); bpy.context.view_layer.update(); inn = smooth((t - 1.0) / 0.6) * (1 - smooth((t - 4.35) / 0.55)); G.aim(root, J, eye, H.TARGETS["door"], inn=inn, jab=math.exp(-((t - 3.45) / 0.15) ** 2))
        for c in root.children: c.hide_render = inn < 0.01
        bpy.context.scene.view_settings.exposure = 3.6 * smooth((t - 6.2) / 1.9) ** 2; yield f, {"stove": 0, "tap": 0, "lamp": 0, "door": open_, "lock": 1 - smooth((t - 4.6) / 0.3), "go": green}


LENGTH = {"flame": 12.2, "cab": CAB, "hall": 6.6, "out": 8.2}

if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]; shot, folder, w, h, samples = a[0], a[1], int(a[2]), int(a[3]), int(a[4]); n = round(LENGTH[shot] * FPS) + (1 if shot == "cab" else 0); pick = a[5] if len(a) > 5 else ":"; frames = [int(v) for v in pick.split(",")] if ":" not in pick else list(range(n))[slice(*[int(v) if v else None for v in pick.split(":")])]; os.makedirs(folder, exist_ok=True); frames = [f for f in frames if not os.path.exists(f"{folder}/{f:04d}.png")]; s = None
    if shot == "cab":
        cab(frames); H.engine(w, h, samples); s = bpy.context.scene; s.cycles.max_bounces = 5
        for f in frames: s.frame_set(f); s.render.filepath = f"{folder}/{f:04d}.png"; bpy.ops.render.render(write_still=True)
    else:
        for f, state in globals()[shot](frames):
            if s is None: H.engine(w, h, samples); s = bpy.context.scene
            H.apply(state, f); s.render.filepath = f"{folder}/{f:04d}.png"; bpy.ops.render.render(write_still=True)
