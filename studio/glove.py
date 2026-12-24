"""The conductor's hand: a white cotton glove and a navy sleeve with gold braid.
The hand itself is the same rigged mesh that trained the pointing model (WebXR generic-hand, MIT)."""
import math, os
import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__)); R = math.radians
FINGERS = ["index-finger", "middle-finger", "ring-finger", "pinky-finger"]
POINT = {"index-finger": (2, 5, 4), "middle-finger": (74, 88, 46), "ring-finger": (79, 92, 48), "pinky-finger": (80, 90, 46), "thumb": (24, 40, 46)}
SALUTE = {"index-finger": (3, 4, 3), "middle-finger": (3, 4, 3), "ring-finger": (4, 5, 3), "pinky-finger": (5, 5, 3), "thumb": (16, 26, 18)}


def fabric(name, colour, sheen=0.5, weave=1500, strength=0.22, rough=0.92):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); L = t.links.new
    b.inputs["Base Color"].default_value = (*colour, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Sheen Weight"].default_value = sheen; b.inputs["Subsurface Weight"].default_value = 0.06; b.inputs["Subsurface Radius"].default_value = (0.004, 0.004, 0.004)
    co = t.nodes.new("ShaderNodeTexCoord"); a = t.nodes.new("ShaderNodeTexNoise"); a.inputs["Scale"].default_value = weave; a.inputs["Detail"].default_value = 2
    c = t.nodes.new("ShaderNodeTexNoise"); c.inputs["Scale"].default_value = 34; c.inputs["Detail"].default_value = 5; c.inputs["Distortion"].default_value = 1.4  # soft creases
    k1 = t.nodes.new("ShaderNodeBump"); k1.inputs["Strength"].default_value = strength; k1.inputs["Distance"].default_value = 0.0006; k2 = t.nodes.new("ShaderNodeBump"); k2.inputs["Strength"].default_value = 0.42; k2.inputs["Distance"].default_value = 0.0035
    L(co.outputs["Object"], a.inputs["Vector"]); L(co.outputs["Object"], c.inputs["Vector"]); L(c.outputs[0], k2.inputs["Height"]); L(a.outputs[0], k1.inputs["Height"]); L(k2.outputs[0], k1.inputs["Normal"]); L(k1.outputs[0], b.inputs["Normal"])
    return m


def load():
    """Reads the mesh once: its points, its joints, and how much each joint moves each point."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{HERE}/../training/assets/right.glb"); new = [o for o in bpy.data.objects if o not in before]
    body = next(o for o in new if o.type == "MESH" and len(o.data.vertices) > 200); arm = next(o for o in new if o.type == "ARMATURE")
    J = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}; names = {g.index: g.name for g in body.vertex_groups}
    P = [body.matrix_world @ v.co for v in body.data.vertices]; W = [[(names[g.group], g.weight) for g in v.groups if g.weight > 1e-4] for v in body.data.vertices]; F = [tuple(p.vertices) for p in body.data.polygons]
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    away = (J["middle-finger-phalanx-proximal"] - J["wrist"]).normalized(); across = (J["index-finger-phalanx-proximal"] - J["pinky-finger-phalanx-proximal"]).normalized(); back = -across.cross(away).normalized(); side = away.cross(back).normalized(); back = side.cross(away).normalized()
    turn = Matrix((side, away, back)); w = J["wrist"].copy(); fix = lambda p: turn @ (p - w)
    return [fix(p) for p in P], W, F, {k: fix(v) for k, v in J.items()}


def pose(curl, data):
    P, W, F, J = data; G = {"wrist": Matrix.Identity(4)}; up = Vector((0, 0, 1)); across = Vector((1, 0, 0))
    for f in FINGERS + ["thumb"]:
        chain = [f"{f}-metacarpal", f"{f}-phalanx-proximal"] + ([] if f == "thumb" else [f"{f}-phalanx-intermediate"]) + [f"{f}-phalanx-distal", f"{f}-tip"]; parent = Matrix.Identity(4); along = (J[f"{f}-tip"] - J[f"{f}-phalanx-proximal"]).normalized(); hinge = along.cross(up).normalized()
        bends = {f"{f}-metacarpal": (across, -curl[f][0]), f"{f}-phalanx-proximal": (up, -curl[f][1]), f"{f}-phalanx-distal": (up, -curl[f][2])} if f == "thumb" else {f"{f}-phalanx-proximal": (hinge, -curl[f][0]), f"{f}-phalanx-intermediate": (hinge, -curl[f][1]), f"{f}-phalanx-distal": (hinge, -curl[f][2])}
        for j in chain:
            if j in bends: a, d = bends[j]; parent = parent @ Matrix.Translation(J[j]) @ Matrix.Rotation(R(d), 4, a) @ Matrix.Translation(-J[j])
            G[j] = parent
    pts = []
    for p, ws in zip(P, W):
        total = sum(w for _, w in ws) or 1; q = Vector((0, 0, 0))
        for j, w in ws: q += (G.get(j, G["wrist"]) @ p) * (w / total)
        pts.append(q)
    return pts, F, {j: G[j] @ J[j] for j in J}


def ring(name, sections, material, parent, thick=0.0, steps=56):
    """A soft tube with an oval cross-section: sections are (y, half width, half height, wobble)."""
    v, f = [], []; n = len(sections)
    for y, a, b, wob in sections:
        for i in range(steps): t = 2 * math.pi * i / steps; k = 1 + wob * (math.sin(3 * t + y * 60) * 0.5 + math.sin(5 * t - y * 38) * 0.35); v.append((a * k * math.cos(t), y, b * k * math.sin(t) - 0.002))
    for j in range(n - 1):
        for i in range(steps): a, b = j * steps + i, j * steps + (i + 1) % steps; f.append((a, b, b + steps, a + steps))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent; o.data.materials.append(material)
    if thick: s = o.modifiers.new("thick", "SOLIDIFY"); s.thickness = thick; s.offset = 1
    u = o.modifiers.new("soft", "SUBSURF"); u.levels = 1; u.render_levels = 2
    for p in me.polygons: p.use_smooth = True
    return o


def sleeve(root, up=0.0):
    """The navy uniform sleeve with two gold braids."""
    navy = fabric("sleeve-wool", (0.010, 0.017, 0.045), 0.05, 900, 0.5); gold = bpy.data.materials.get("braid") or bpy.data.materials.new("braid"); gold.use_nodes = True; b = next(n for n in gold.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (0.72, 0.44, 0.09, 1); b.inputs["Metallic"].default_value = 0.85; b.inputs["Roughness"].default_value = 0.42
    ring("sleeve", [(y + up, *k) for y, *k in [(-0.026, 0.0485, 0.0415, 0.01), (-0.030, 0.0505, 0.0435, 0.012), (-0.07, 0.0525, 0.0465, 0.03), (-0.13, 0.056, 0.050, 0.055), (-0.21, 0.061, 0.056, 0.05), (-0.32, 0.068, 0.064, 0.07), (-0.46, 0.076, 0.073, 0.05), (-0.70, 0.086, 0.084, 0.04)]], navy, root, 0.003)
    for y, w in ((-0.047 + up, 0.006), (-0.0625 + up, 0.006)): ring("braid", [(y + w / 2, 0.0545, 0.0478, 0.022), (y, 0.0552, 0.0485, 0.022), (y - w / 2, 0.0549, 0.0482, 0.022)], gold, root, 0.001)


def make(curl=POINT, data=None):
    """Builds the gloved hand at the origin, fingers along +y, back of the hand up. Returns its root and the joints."""
    pts, F, J = pose(curl, data or load()); root = bpy.data.objects.new("hand", None); bpy.context.scene.collection.objects.link(root)
    white = fabric("glove-cotton", (0.60, 0.60, 0.575), 0.2)
    me = bpy.data.meshes.new("glove"); me.from_pydata(pts, [], F); me.validate(); me.update(); o = bpy.data.objects.new("glove", me); bpy.context.scene.collection.objects.link(o); o.parent = root; me.materials.append(white)
    m = o.modifiers.new("weld", "WELD"); m.merge_threshold = 0.0002; m = o.modifiers.new("relax", "SMOOTH"); m.factor = 0.35; m.iterations = 3; m = o.modifiers.new("soft", "SUBSURF"); m.levels = 2; m.render_levels = 3; m = o.modifiers.new("puff", "DISPLACE"); m.strength = 0.0026; m.mid_level = 0
    for p in me.polygons: p.use_smooth = True
    # three raised seams on the back of the hand, as on every formal glove
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); bm = ev.to_mesh(); tree = BVHTree.FromPolygons([v.co.copy() for v in bm.vertices], [tuple(p.vertices) for p in bm.polygons]); ev.to_mesh_clear()
    for a, c in zip(FINGERS, FINGERS[1:]):
        k = (J[f"{a}-phalanx-proximal"] + J[f"{c}-phalanx-proximal"]) / 2; h = (J[f"{a}-metacarpal"] + J[f"{c}-metacarpal"]) / 2; line = []
        for i in range(12):
            q = k.lerp(h, 0.10 + 0.62 * i / 11); hit = tree.ray_cast(Vector((q.x, q.y, 0.12)), Vector((0, 0, -1)))
            if hit[0]: line.append(hit[0] + Vector((0, 0, 0.0002)))
        c2 = bpy.data.curves.new("seam", "CURVE"); c2.dimensions = "3D"; c2.bevel_depth = 0.00115; c2.bevel_resolution = 4; c2.use_fill_caps = True; s = c2.splines.new("POLY"); s.points.add(len(line) - 1)
        for p, q in zip(s.points, line): p.co = (*q, 1)
        e = bpy.data.objects.new("seam", c2); bpy.context.scene.collection.objects.link(e); e.parent = root; c2.materials.append(white)
    ring("glove-cuff", [(0.012, 0.0335, 0.0245, 0.01), (-0.004, 0.0345, 0.0265, 0.015), (-0.022, 0.0375, 0.0300, 0.02), (-0.040, 0.0405, 0.0335, 0.015), (-0.044, 0.0415, 0.0345, 0.01)], white, root, 0.0018); ring("glove-hem", [(-0.0365, 0.0412, 0.0342, 0.012), (-0.0405, 0.0425, 0.0355, 0.012), (-0.0445, 0.0418, 0.0347, 0.012)], white, root, 0.001)
    sleeve(root)
    return root, J


def aim(root, J, eye, target, come_from=(0.66, -0.66), gap=0.085, depth=0.60, lean=36, inn=1.0, jab=0.0, face=(0.0, 0.62, 0.78)):
    """Reaches in from a corner of the picture and points at the target, as seen by the eye.
    come_from and gap are in picture units (0 is the middle). lean is how far the finger tips away from us. inn runs from 0 (out of sight) to 1 (pointing)."""
    M = eye.matrix_world; t = M.inverted() @ Vector(target); t2 = Vector((t.x / -t.z, t.y / -t.z)); u = (t2 - Vector(come_from)).normalized()
    tip2 = t2 - u * (gap - jab * 0.03); tip3 = Vector((tip2.x * depth, tip2.y * depth, -depth)); s = math.sin(R(lean)); c = math.cos(R(lean)); want = Vector((u.x * c, u.y * c, -s))
    tip, knuckle = J["index-finger-tip"], J["index-finger-phalanx-proximal"]; d0 = (tip - knuckle).normalized(); base = d0.rotation_difference(want)
    # show the back of the hand: half towards us, half towards the ceiling
    face = Vector(face); flat = (face - want * face.dot(want)).normalized(); up = base @ Vector((0, 0, 1)); up = (up - want * up.dot(want)).normalized(); k = up.angle(flat); k = k if up.cross(flat).dot(want) > 0 else -k
    rot = Quaternion(want, k) @ base; at = tip3 - rot @ tip; out = Vector((-u.x, -u.y, 0.0)) * (0.62 * (1 - inn)); at += out
    root.rotation_mode = "QUATERNION"; root.location = M @ at; root.rotation_quaternion = (M.to_quaternion() @ rot)
    return root
