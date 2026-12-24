"""Finds the fingertip and knuckle in the real "one finger up" photos of HaGRID with RTMPose, and splits the people into training and test groups.
python label_hagrid.py <folder with annotations and photos> <rtmpose onnx>"""
import glob, json, os, sys, hashlib
import numpy as np, onnxruntime as ort
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
ROOT, POSE = sys.argv[1:3]; so = ort.SessionOptions(); so.intra_op_num_threads = 2; pose = ort.InferenceSession(POSE, so, providers=["CPUExecutionProvider"]); NAME = pose.get_inputs()[0].name


def joints(im, b):
    x, y, w, h = b[0] * im.width, b[1] * im.height, b[2] * im.width, b[3] * im.height; s = max(w, h) * 1.25; cx, cy = x + w / 2, y + h / 2
    c = im.transform((256, 256), Image.AFFINE, (s / 256, 0, cx - s / 2, 0, s / 256, cy - s / 2), Image.BILINEAR)
    t = ((np.asarray(c, np.float32) - [123.675, 116.28, 103.53]) / [58.395, 57.12, 57.375]).transpose(2, 0, 1)[None].astype(np.float32); sx, sy = pose.run(None, {NAME: t})
    return np.stack([(cx - s / 2 + sx[0].argmax(-1) / 2 * s / 256) / im.width, (cy - s / 2 + sy[0].argmax(-1) / 2 * s / 256) / im.height], 1), np.minimum(sx[0].max(-1), sy[0].max(-1))


def one(job):
    g, k, a, f = job; yes = g == "one"; boxes = [b for b, l in zip(a["bboxes"], a["labels"]) if l == g]
    if len(boxes) != 1: return None
    im = Image.open(f).convert("RGB"); b = boxes[0]
    if yes:
        p, c = joints(im, b); d = np.hypot(*((p[8] - p[5]) * [im.width, im.height])); tall = max(b[2] * im.width, b[3] * im.height)
        if c[[5, 8]].min() < 0.35 or d < 0.25 * tall: return None
        pts = [p[8].tolist(), p[5].tolist()]
    else: pts = [[b[0] + b[2] / 2, b[1] + b[3] / 2]] * 2
    return dict(file=os.path.relpath(f, os.path.dirname(ROOT)).replace("\\", "/"), yes=yes, name=g, user=a.get("user_id", k), pts=[[round(v, 4) for v in q] for q in pts])


ann = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(ROOT + "/**/ann*/**/*.json", recursive=True)}; pics = {os.path.basename(f)[:-4]: f for f in glob.glob(ROOT + "/**/*.jpg", recursive=True)}
print({g: sum(k in pics for k in a) for g, a in ann.items()})
jobs = [(g, k, a, pics[k]) for g, d in ann.items() if g != "mute" for k, a in d.items() if k in pics]
with ThreadPoolExecutor(8) as ex: rows = [r for r in ex.map(one, jobs) if r]
held = lambda r: int(hashlib.md5(str(r["user"]).encode()).hexdigest(), 16) % 10 == 0  # whole people are held back, not single photos
out = {"train": [r for r in rows if not held(r)], "test": [r for r in rows if held(r)]}
json.dump(out, open(os.path.join(os.path.dirname(ROOT), "hagrid_labels.json"), "w")); print({k: (len(v), sum(r["yes"] for r in v), len({r["user"] for r in v})) for k, v in out.items()}, "(photos, pointing, people)")
