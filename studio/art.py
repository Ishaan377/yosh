"""The smaller pictures: lamps, the pointing glove, the mornings, the two views of a hand.
    blender -b -P studio/art.py -- lamps|glove|hands|gates|mornings <folder> [only]"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Vector
import glove as G
import home as H

R = math.radians


def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)


def halo(path, x, y, radius):
    """The soft glow a lens sees around a lit lamp, added on top of the finished picture."""
    im = bpy.data.images.load(path); w, h = im.size; p = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(h, w, 4)
    d = np.hypot(np.arange(w)[None, :] - x * w, np.arange(h)[:, None] - (1 - y) * h) / (radius * w); g = (0.62 * np.exp(-(d / 0.75) ** 2) + 0.34 / (1 + (d / 0.9) ** 2.6))[..., None] * np.array([1.0, 0.72, 0.30], np.float32)
    p[..., :3] = 1 - (1 - p[..., :3]) * (1 - np.clip(g, 0, 0.92) * 0.62); im.pixels.foreach_set(p.ravel()); im.file_format = "PNG"; im.save()


def studio(width, height, samples, transparent=True, ortho=None, at=(0, -1, 0), aim=(0, 0, 0), lens=50):
    """An empty room with a big soft window to the left and a weaker one to the right."""
    H.MATS.clear(); H.FONTS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True); H.engine(width, height, samples, transparent); eye = H.camera(at, aim, lens)
    if ortho: eye.data.type = "ORTHO"; eye.data.ortho_scale = ortho
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); b.inputs[0].default_value = H.srgb("#dfe8e2"); b.inputs[1].default_value = 0.55
    def area(at, aim, size, power, c): a = bpy.data.lights.new("a", "AREA"); a.size = size; a.energy = power; a.color = c; o = bpy.data.objects.new("a", a); bpy.context.scene.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False
    area((-0.9, -0.9, 1.3), (0, 0.4, 0), 0.8, 15, (1, 0.95, 0.87)); area((1.2, -0.5, 0.2), (0, 0.4, 0), 0.9, 4, (0.85, 0.94, 1)); return eye


def lens_unit(x, z, colour, lit, visor=False):
    steel = H.mat("steel", "#d2d5d6", 0.2, 1.0); case = H.mat("case", "#1c2723", 0.34, coat=0.3); m = H.lens(f"l-{x}-{z}", colour, lit)
    if lit:  # a hot centre and a deep, saturated edge, like a real lamp behind coloured glass
        n = m.node_tree; b = next(q for q in n.nodes if q.type == "BSDF_PRINCIPLED"); lw = n.nodes.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = 0.35; r = n.nodes.new("ShaderNodeValToRGB"); hot, deep = {"red": ("#ff5f3a", "#c50f02"), "green": ("#b9ffd2", "#07b561"), "amber": ("#fff0b0", "#f59300")}[colour]
        r.color_ramp.elements[0].color = H.srgb(hot); r.color_ramp.elements[1].color = H.srgb(deep); r.color_ramp.elements[1].position = 0.55; n.links.new(lw.outputs["Facing"], r.inputs[0]); n.links.new(r.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 0.92; b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    H.lathe("lens", [(0, 0.012), (0.012, 0.0112), (0.024, 0.0075), (0.032, 0.0)], (x, 0, z), m, "-Y"); H.lathe("ring", [(0.0315, 0.0), (0.033, 0.006), (0.0385, 0.0065), (0.0405, 0)], (x, 0, z), steel, "-Y")
    if visor: v = H.lathe("visor", [(0.0405, 0), (0.043, 0.05), (0.0415, 0.05), (0.039, 0)], (x, 0, z), case, "-Y"); H.cut(v, (x - 0.06, -0.09, z - 0.06), (x + 0.06, 0.02, z + 0.004))


def lamps(out):
    keep = H.engine
    def plain(*a): keep(*a); v = bpy.context.scene.view_settings; v.look = "None"; v.view_transform = "Standard"
    H.engine = plain
    for name, r, g in (("off", False, False), ("red", True, False), ("green", False, True)):
        studio(264, 500, 128, ortho=0.236, at=(0, -1, 0)); H.box("case", (-0.054, 0, -0.112), (0.054, 0.05, 0.112), H.mat("case", "#1c2723", 0.34, coat=0.3), 0.05, 10); lens_unit(0, 0.051, "red", r, True); lens_unit(0, -0.053, "green", g, True); render(f"{out}/signal-{name}.png")
    for name, colour, lit in (("off", "green", False), ("green", "green", True), ("amber", "amber", True)): studio(200, 200, 128, ortho=0.084, at=(0, -1, 0)); lens_unit(0, 0, colour, lit); render(f"{out}/bulb-{name}.png")


def glove(out):
    eye = studio(1500, 820, 200, at=(0, 0, 0), aim=(0, 1, 0), lens=34); bpy.context.view_layer.update(); root, J = G.make()
    G.aim(root, J, eye, (-0.60, 1.0, 0.03), come_from=(1.15, -0.16), gap=0.16, depth=0.36, lean=5, face=(0.0, 0.93, 0.36)); m = bpy.data.materials["glove-cotton"]; next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.83, 0.83, 0.80, 1); bpy.context.scene.view_settings.exposure = 0.55; render(f"{out}/glove.png")


def skin(tone):
    m = H.mat("skin", tone, 0.46, bump=0.18, bump_scale=420, vary=0.06, vary_scale=22); b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Subsurface Weight"].default_value = 0.22; b.inputs["Subsurface Radius"].default_value = (0.012, 0.004, 0.002); return m


def bare(tone, cuff):
    pts, F, J = G.pose(G.POINT, G.load()); root = bpy.data.objects.new("hand", None); bpy.context.scene.collection.objects.link(root); me = bpy.data.meshes.new("skin"); me.from_pydata(pts, [], F); me.validate(); me.update(); o = bpy.data.objects.new("skin", me); bpy.context.scene.collection.objects.link(o); o.parent = root; me.materials.append(skin(tone))
    for kind, kw in (("WELD", {"merge_threshold": 0.0002}), ("SMOOTH", {"factor": 0.3, "iterations": 2}), ("SUBSURF", {"levels": 2, "render_levels": 3})):
        m = o.modifiers.new(kind, kind)
        for k, v in kw.items(): setattr(m, k, v)
    for p in me.polygons: p.use_smooth = True
    G.ring("forearm", [(0.01, 0.0285, 0.0205, 0), (-0.02, 0.029, 0.0215, 0), (-0.09, 0.033, 0.027, 0.01), (-0.2, 0.039, 0.034, 0.01)], skin(tone), root); G.sleeve(root, cuff); return root, J


def hands(out):
    """The same gesture twice: as a hand tracker expects it, and as its owner sees it."""
    for name in ("front", "own"):
        eye = studio(2400, 1800, 96, False, at=(0, 0, 0), aim=(0, 1, 0), lens=42); bpy.context.view_layer.update(); H.box("wall", (-4, 1.7, -3), (4, 1.8, 3), H.mat("wall", H.GREEN, 0.5, bump=0.1, bump_scale=90, vary=0.04), 0); root, J = bare("#a9744f", 0.055 if name == "front" else 0.004)
        if name == "front": root.rotation_mode = "XYZ"; root.location = (0.012, 0.52, -0.105); root.rotation_euler = Euler((R(84), R(6), R(180)), "XYZ")
        else: G.aim(root, J, eye, (-0.05, 1.7, 0.21), come_from=(0.16, -0.62), gap=0.05, depth=0.50, lean=71)
        bpy.context.scene.view_settings.exposure = 0.75; render(f"{out}/hand-{name}.png")


def gates(out, only=None):
    shots = {"home": (dict(stove=1), ((-0.36, 0.98, 1.50), (0.56, 2.32, 1.04), 27), "stove"), "sample": (dict(stove=1), ((0.02, 1.70, 1.30), (0.66, 2.36, 0.985), 40), None), "any": (dict(), ((-0.18, 1.86, 1.36), (0.66, 2.66, 1.02), 34), "kettle")}
    H.TARGETS["kettle"] = (0.60, 2.60, 1.09)
    for name, (state, cam, hand) in shots.items():
        if only and name != only: continue
        H.build(state); eye = H.camera(*cam); H.engine(1400, 1400, 110); bpy.context.view_layer.update()
        if hand: root, J = G.make(); G.aim(root, J, eye, H.TARGETS[hand], (0.62, -0.80), depth=0.56, gap=0.1)
        render(f"{out}/gate-{name}.png")


LIGHTS = ["clear", "grey", "bright", "clear", "rain", "bright", "dawn", "clear", "grey", "bright", "rain", "clear", "dawn", "bright"]


SHORT = 2.0  # the test hallway is this much shorter, so that every flame and drop can be seen on a phone


def morning(day, wrong=()):
    """One of the fourteen mornings. Small things change from day to day, as they do at home, so the one that matters has company."""
    H.NEARER = SHORT; H.FAR = 9.0 - SHORT; H.STOPS = {**H.STOPS, "lamp": 5.32}; s = {"morning": LIGHTS[day], "signs": False, "go": {k: True for k in H.STOPS}}
    for w in wrong: s[w] = 0.34 if w == "door" else 1.0
    H.build(s); rnd = random.Random(day * 31 + 7); D = bpy.data; globe = next(n for n in D.materials["globe"].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    globe.inputs["Base Color"].default_value = H.srgb("#a9a79b"); globe.inputs["Subsurface Weight"].default_value = 0.1
    if s.get("lamp"): globe.inputs["Emission Color"].default_value = (1.0, 0.56, 0.13, 1); globe.inputs["Emission Strength"].default_value = 1.9; D.lights["lamp-light"].energy = 55; D.lights["lamp-light"].color = (1, 0.62, 0.26)
    if s.get("tap"): next(n for n in D.materials["water"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value = 0.6; D.objects["stream"].scale = (1.5, 1.5, 1)
    def move(names, dx=0, dy=0): [setattr(o, "location", o.location + Vector((dx, dy, 0))) for o in D.objects if o.name.split(".")[0] in names]
    move({"cup", "cup-ear"}, rnd.uniform(-0.05, 0.04), rnd.choice([0, 0, -1.32, 0.16])); move({"bowl"}, 0, rnd.uniform(-0.1, 0.1))
    if day % 3 == 1: [setattr(o, "hide_render", True) for o in D.objects if o.name.split(".")[0] in {"kettle", "lid", "lid-line", "handle", "grip"} and not o.parent or o.name == "spout.001"]
    if day % 4 == 2: [setattr(o, "hide_render", True) for o in D.objects if o.name.startswith(("cap", "umbrella"))]
    for o in D.objects:
        if o.name.startswith("shoe") and o.type == "EMPTY": o.rotation_euler.z += R(rnd.uniform(-14, 14)); o.location.x += rnd.uniform(-0.05, 0.03)
    if day % 5 in (0, 3): cloth = H.mat("coat", ["#7a2f22", "#28425e", "#7b6a45"][day % 3], 0.9, bump=0.5, bump_scale=40); G.ring("coat", [(0.0, 0.05, 0.03, 0.05), (-0.06, 0.15, 0.045, 0.06), (-0.5, 0.17, 0.05, 0.10), (-0.92, 0.21, 0.055, 0.14)], cloth, D.objects["door"], 0.004); c = D.objects["coat"]; c.parent = None; c.location = (H.LEFT + 0.07, 7.36 - SHORT, 1.60); c.rotation_euler = (R(90), 0, R(90))
    H.words(str(day + 1), 0.16, (H.LEFT + 0.0075, 5.49 - SHORT, 1.565), H.mat("ink-print", H.INK, 0.25), rot=(90, 0, 90)); return s


EYES = {"w": ((-0.62, 0.42, 1.55), (0.22, 5.4, 1.13), 23, 1600, 900), "t": ((-0.62, -0.28, 1.62), (0.64, 5.0, 1.0), 27, 720, 1280)}
SPOTS = {"stove": (0.665, 2.305, 1.0), "tap": (0.675, 4.01, 0.98), "lamp": (0.42, 5.32, 1.76), "door": (H.TRACK + 0.1, 9.0 - SHORT, 1.15)}


def mornings(out, shape, only=None, samples=72):
    """The days that can go wrong are 8 to 12, so those are rendered five times: as they should be, and with each thing wrong."""
    jobs = [(d, ()) for d in range(14)] + [(d, (w,)) for d in range(8, 13) for w in SPOTS]; at, aim, lens, w, h = EYES[shape]
    if only == "all": jobs = [(8, tuple(SPOTS))]
    for d, wrong in jobs:
        name = f"{d + 1:02}" + (f"-{wrong[0]}" if len(wrong) == 1 else "-all" if wrong else "")
        if only and only != "all" and name not in only.split(","): continue
        morning(d, wrong); eye = H.camera(at, aim, lens); H.engine(w, h, int(samples)); bpy.context.view_layer.update()
        spot = {k: (lambda p: (round(p.x, 4), round(1 - p.y, 4)))(world_to_camera_view(bpy.context.scene, eye, Vector(v))) for k, v in SPOTS.items()}
        if d == 8 and not wrong: print("SPOTS", shape, spot)
        render(f"{out}/{name}.png")
        if "lamp" in wrong: halo(f"{out}/{name}.png", *spot["lamp"], 0.034 if w > h else 0.052)


def teaser(out):
    """The picture on the home page. Nothing on the page says so, but the tap is running."""
    at, aim, lens, w, h = EYES["w"]; morning(11, ("tap",)); H.camera(at, aim, lens); H.engine(2240, 1260, 110); render(f"{out}/teaser.png")
    at, aim = EYES["t"][:2]; morning(0); H.camera(at, aim, 41.6); H.engine(1300, 1500, 110); render(f"{out}/gate-test.png")


def arrival(out):
    """The end of a run: every signal is green, and the front door is opening."""
    x = H.TRACK
    for name, at, aim, lens, w, h in (("wide", (x - 0.05, 5.35, 1.44), (x + 0.02, 9, 1.27), 22, 2560, 1440), ("tall", (x - 0.02, 5.25, 1.46), (x + 0.02, 9, 1.02), 20, 1080, 1920)):
        H.build({"door": 0.62, "go": {k: True for k in H.STOPS}, "morning": "bright"}); H.camera(at, aim, lens); H.engine(w, h, 80); render(f"{out}/arrival-{name}.png")


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:]; os.makedirs(a[1], exist_ok=True); {"lamps": lamps, "glove": glove, "hands": hands, "gates": gates, "mornings": mornings, "teaser": teaser, "arrival": arrival}[a[0]](*a[1:])
