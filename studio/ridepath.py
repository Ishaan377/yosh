"""The ride's camera path, worked out so that it feels even: the picture moves about as far as the page is scrolled, and never lurches.

    python studio/ridepath.py            prints how the ride moves, nudge by nudge
    python studio/ridepath.py write      writes src/core/ride-score.json, which the site and studio/home.py both follow

Everything is measured in pixels of scrolling (one nudge of a mouse wheel is 100) and in how far things move across a picture 1440 pixels wide."""
import json, math, os, sys
import numpy as np

TRACK = -0.25
#          where the eye is          what it looks at          lens
WIDE = {"hero": ((TRACK, -0.42, 1.27), (TRACK, 9, 1.245), 21.5), "stove": ((-0.42, 1.12, 1.56), (0.52, 2.42, 1.12), 24), "tap": ((-0.42, 2.78, 1.54), (0.58, 4.0, 1.10), 24), "lamp": ((-0.36, 4.75, 1.46), (0.24, 6.25, 1.66), 24), "door": ((TRACK - 0.06, 6.75, 1.42), (TRACK + 0.02, 9, 1.24), 24), "out": ((TRACK, 8.45, 1.42), (TRACK, 11, 1.38), 22)}
TALL = {"hero": ((TRACK, -0.42, 1.27), (TRACK + 0.62, 9, 1.0), 20), "stove": ((-0.40, 1.02, 1.62), (0.50, 2.36, 0.98), 20), "tap": ((-0.40, 2.66, 1.60), (0.52, 3.98, 0.98), 20), "lamp": ((-0.36, 4.60, 1.46), (0.30, 6.25, 1.52), 20), "door": ((TRACK - 0.05, 6.55, 1.42), (TRACK + 0.10, 9, 1.18), 20), "out": WIDE["out"]}
STOPS = ["stove", "tap", "lamp", "door"]
unit = lambda v: v / np.linalg.norm(v)
def smooth(v): v = min(1.0, max(0.0, v)); return v * v * (3 - 2 * v)
def smoother(v): v = min(1.0, max(0.0, v)); return v ** 3 * (v * (6 * v - 15) + 10)


def turn(a, b, k):
    """From one direction to another, at an even angle."""
    w = math.acos(max(-1, min(1, float(a @ b)))); return unit(a * (1 - k) + b * k) if w < 1e-4 else unit((a * math.sin((1 - k) * w) + b * math.sin(k * w)) / math.sin(w))


def pose(cams, leg, s):
    """Eye, direction and lens. `leg` is ("at", stop) for the slow push in at a stop, or (from, to) on the way."""
    def cam(name, along=0.0): at, aim, mm = cams[name]; d = unit(np.subtract(aim, at)); return np.array(at) + d * along, d, mm
    PUSH = (-0.10, 0.09)  # metres before and after the stop's own place
    if leg[0] == "at": e0, d, mm = cam(leg[1], PUSH[0]); e1, _, _ = cam(leg[1], PUSH[1]); return e0 + (e1 - e0) * s, d, mm
    a, b = leg; (e0, d0, m0), (e1, d1, m1) = cam(a, 0 if a == "hero" else PUSH[1]), cam(b, 0 if b == "out" else PUSH[0])
    if a == "hero": k = smooth((s - 0.06) / 0.94); d = turn(d0, d1, k)             # down the track first, then slowly towards the stove
    elif a == "stove": d = turn(turn(d0, d1, smooth(s)), unit(np.array([0.10, 1, -0.12])), 0.30 * math.sin(math.pi * s) ** 2)  # along the counter, with a glance ahead
    else: d = turn(d0, d1, smooth(s))
    return e0 + (e1 - e0) * s, d, m0 + (m1 - m0) * smooth(s)


# Points all over the hallway, to measure how far things move across the picture.
_g = lambda *a: np.stack(np.meshgrid(*a), -1).reshape(-1, 3)
Y = np.arange(-1, 9.01, 0.33)
SCENE = np.concatenate([_g([-0.95], Y, np.arange(0, 2.5, 0.4)), _g([0.95], Y, np.arange(1.2, 2.5, 0.4)), _g([0.43], np.arange(1.6, 5.1, 0.25), [0.1, 0.45, 0.86]), _g([0.55, 0.75], np.arange(1.6, 5.1, 0.25), [0.86, 1.05]), _g(np.arange(-0.9, 1, 0.45), Y, [0.0]), _g(np.arange(-0.9, 1, 0.45), Y, [2.45]), _g(np.arange(-0.9, 1, 0.3), [9.0], np.arange(0.1, 2.4, 0.3))])


def project(p, wide=1440, high=810):
    e, d, mm = p; r = unit(np.cross(d, [0, 0, 1])); u = np.cross(r, d); q = SCENE - e; z = q @ d; f = mm / 36 * max(wide, high); x, y = f * (q @ r) / np.maximum(z, 1e-6), f * (q @ u) / np.maximum(z, 1e-6)
    return np.stack([x, y], 1), (z > 0.25) & (abs(x) < wide / 2) & (abs(y) < high / 2)


def moved(p, q):
    """How far things move across the picture between two poses: the typical point, in pixels."""
    a, va = project(p); b, vb = project(q); v = va & vb; return float(np.mean(np.linalg.norm(a[v] - b[v], axis=1))) if v.any() else 0.0


def lengths(cams, leg, n=240):
    m = [0.0]; prev = pose(cams, leg, 0)
    for i in range(1, n + 1): cur = pose(cams, leg, i / n); m.append(m[-1] + moved(prev, cur)); prev = cur
    return np.array(m)


# ---------------------------------------------------------------- the score
PACE = 0.92       # on the way, the picture moves this many pixels for every pixel scrolled
RAMP = 300        # scrolling it takes to get up to that pace, and to slow down again
DWELL = 720       # scrolling at each stop
IN, DONE, OUT = 40, 290, 540   # when the hand sets off, when the thing goes off, when the hand leaves (from the start of the stop)
STEP = 13         # the furthest things may move from one picture to the next


def score():
    legs = []; prev = "hero"
    for k in STOPS: legs += [(prev, k), ("at", k)]; prev = k
    legs.append(("door", "out")); x = 60.0; plan = []
    for leg in legs:
        m = lengths(WIDE, leg); total = m[-1]
        if leg[0] == "at": L = DWELL; slow = total / L
        else: slow = 0.10; L = (total - (slow + PACE) * RAMP) / PACE + 2 * RAMP
        plan.append({"leg": leg, "from": x, "to": x + L, "m": m, "total": total, "slow": slow}); x += L
    return plan, x + 40


def travelled(p, x):
    """How much of a leg's movement is done at a scroll position."""
    t = min(max(x - p["from"], 0), p["to"] - p["from"]); L = p["to"] - p["from"]
    if p["leg"][0] == "at": return p["total"] * t / L
    a, b, r = p["slow"], PACE, RAMP
    up = lambda q: a * q + (b - a) * (q / 2 - r / (2 * math.pi) * math.sin(math.pi * q / r))  # speed rises along a cosine
    full = 2 * up(r) + b * (L - 2 * r); d = up(t) if t < r else up(r) + b * (t - r) if t < L - r else full - up(L - t); return p["total"] * d / full


def where(plan, x):
    p = next((q for q in plan if x <= q["to"]), plan[-1]); d = travelled(p, x); s = float(np.interp(d, p["m"], np.linspace(0, 1, len(p["m"])))); return p, s


def write():
    plan, end = score(); xs = np.arange(0, end + 0.5, 1.0); speed = np.zeros(len(xs))
    for p in plan:
        i = (xs >= p["from"]) & (xs <= p["to"]); d = np.array([travelled(p, x) for x in xs[i]]); speed[i] = np.gradient(d)
    hand = np.zeros(len(xs)); stops = []
    for p in plan:
        if p["leg"][0] != "at": continue
        a = p["from"]; stops.append({"id": p["leg"][1], "from": round(a), "done": round(a + DONE), "to": round(p["to"])})
        for lo, hi in ((a + IN - 60, a + IN + 200), (a + DONE - 40, a + DONE + 70), (a + OUT - 10, a + OUT + 240)): hand[(xs >= lo) & (xs <= hi)] = 1
    out = plan[-1]; hand[(xs >= out["from"] - 40)] = 0.8; hand[xs <= 330] = 1  # the opening hand draws back
    rate = np.maximum.reduce([speed / STEP, hand / 15, np.full(len(xs), 1 / 42)]); c = np.concatenate([[0], np.cumsum((rate[1:] + rate[:-1]) / 2)]); n = int(math.ceil(c[-1])) + 1; at = np.interp(np.linspace(0, c[-1], n), c, xs)
    return plan, end, stops, at, speed


if __name__ == "__main__":
    plan, end, stops, at, speed = write()
    for p in plan: print(f"{' to '.join(p['leg']):16} {p['to'] - p['from']:5.0f} px of scrolling = {(p['to'] - p['from']) / 100:4.1f} nudges, picture moves {p['total']:5.0f} px, fastest {max(np.diff([travelled(p, x) for x in np.arange(p['from'], p['to'], 100)])):4.0f} px a nudge")
    print(f"{len(at)} pictures over {end:.0f} px = {end / 100:.0f} nudges, {end / 900:.1f} screens")
    if "write" in sys.argv:
        json.dump({"length": round(end), "stops": stops, "exit": round(plan[-1]["from"]), "at": [round(float(v), 1) for v in at], "moved": [round(float(sum(travelled(p, x) for p in plan)), 1) for x in at]}, open(os.path.join(os.path.dirname(__file__), "..", "src", "core", "ride-score.json"), "w"), separators=(",", ":")); print("written")
