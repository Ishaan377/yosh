"""python fairness.py <weights.pt | model.onnx> <folder with test sets> [score needed]
Does the pointing model work equally well for every skin tone? Uses rendered hands and everyday photos that were kept out of training."""
import json, os, random, sys
import numpy as np
from PIL import Image
import evaluate as E
from data import cover, window
NEED = float(sys.argv[3]) if len(sys.argv) > 3 else 0.45; ROOT = E.ROOT; run = E.loader()
rows = [r for r in json.load(open(f"{ROOT}/fair/labels.json")) if r["yes"] and r["view"] == "own"]; rooms = sorted(os.listdir(f"{ROOT}/coco/val2017"))[-400:]
hit, n = [0] * 10, [0] * 10
for r in rows:
    rnd = random.Random(r["seed"]); w, h = (320, 256) if r["w"] > r["h"] else (256, 320)
    hand, pts = window(Image.open(f"{ROOT}/fair/{r['seed']}.webp").convert("RGBA"), [r["tip"], r["knuckle"]], w, h, rnd, 0.8); bg = cover(Image.open(f"{ROOT}/coco/val2017/{rnd.choice(rooms)}").convert("RGB"), w, h, rnd)
    bg.paste(hand, (0, 0), hand); (s, x, y), _ = run(np.asarray(bg)); n[r["tone"]] += 1; hit[r["tone"]] += s > NEED and np.hypot((x - pts[0][0]) * w, (y - pts[0][1]) * h) / max(w, h) < .06
for t in range(10): print(f"tone {t + 1:2}: {hit[t]:3}/{n[t]:3} = {100 * hit[t] / max(1, n[t]):.0f}%")
light, mid, dark = (100 * sum(hit[a:b]) / sum(n[a:b]) for a, b in ((0, 4), (4, 7), (7, 10))); print(f"light {light:.0f}%, medium {mid:.0f}%, dark {dark:.0f}%")
