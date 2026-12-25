"""python shadows.py <weights.pt | model.onnx> [pictures] [folder for a few samples]
Does the model follow the finger or its shadow? Rendered hands it never saw, over rooms it never saw, each with one clear shadow of the same hand."""
import glob, json, math, os, random, sys
import numpy as np
from PIL import Image
import data as D
from data import cover, shadow, window, cheap
sys.argv = [sys.argv[0], sys.argv[1], "", *sys.argv[2:]]
import evaluate
N = int(sys.argv[3]) if len(sys.argv) > 3 else 400; show = sys.argv[4] if len(sys.argv) > 4 else ""
rows = [r for r in json.load(open(f"{D.ROOT}/test/labels.json")) if r["yes"]]; rooms = sorted(glob.glob(f"{D.ROOT}/coco/val2017/*.jpg"))[-400:]; run = evaluate.loader()
for poor in (False, True):
    finger = shade = lost = 0
    for i in range(N):
        rnd = random.Random(77_000 + i); r = rnd.choice(rows); w, h = rnd.choice([(384, 288), (288, 384)]); b = np.asarray(cover(Image.open(rnd.choice(rooms)).convert("RGB"), w, h, rnd, rnd.uniform(1, 1.6)), np.float32)
        hand, p = window(Image.open(f"{D.ROOT}/test/{r['seed']}.webp").convert("RGBA"), [r["tip"], r["knuckle"]], w, h, rnd, 0.6); a = np.asarray(hand, np.float32); al = a[..., 3:] / 255
        for _ in range(30):
            c, at = shadow(b, al[..., 0], p, rnd, 0.75)
            if math.hypot((at[0] - p[0][0]) * w, (at[1] - p[0][1]) * h) > 30 and 0.05 < at[0] < 0.95 and 0.05 < at[1] < 0.95: break
        im = Image.fromarray(np.clip(a[..., :3] * al + c * (1 - al), 0, 255).astype(np.uint8)); im = cheap(im, rnd) if poor else im
        s, x, y = run(np.asarray(im))[0]; d = lambda q: math.hypot((x - q[0]) * w, (y - q[1]) * h) / 384
        ok, wrong = s > .3 and d(p[0]) < .06, s > .3 and d(p[0]) >= .06; finger += ok; shade += wrong; lost += s <= .3
        if show and i < 24: os.makedirs(show, exist_ok=True); im.save(f"{show}/{'poor' if poor else 'good'}-{i:02d}-{'ok' if ok else 'WRONG' if wrong else 'lost'}.png")
    print(f"{'cheap camera' if poor else 'good camera ':13} on the finger {finger}/{N}, on something else {shade}/{N}, nothing found {lost}/{N}")
