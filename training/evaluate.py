"""python evaluate.py <weights.pt | model.onnx> <folder with the test sets>
Scores the pointing model on real photos it never trained on. A hit means the fingertip was placed within 6% of the picture's longer side."""
import glob, json, os, sys
import numpy as np
from PIL import Image

WEIGHTS, SETS = sys.argv[1], sys.argv[2]; ROOT = os.environ.get("YOSH_DATA", "data"); LONG = int(os.environ.get("LONG", "320"))


def loader():
    if WEIGHTS.endswith(".onnx"):
        import onnxruntime as ort
        s = ort.InferenceSession(WEIGHTS, providers=["CPUExecutionProvider"]); name = s.get_inputs()[0].name
        def run(a):
            p = 1 / (1 + np.exp(-s.run(None, {name: a.transpose(2, 0, 1)[None].astype(np.float32) / 255})[0][0])); out = []
            for m in p: k = int(m.argmax()); y, x = divmod(k, m.shape[1]); out.append((float(m[y, x]), (x + .5) / m.shape[1], (y + .5) / m.shape[0]))
            return out
        return run
    import torch
    from model import PointNet, read
    ck = torch.load(WEIGHTS, map_location="cuda"); net = PointNet(ck["size"], pretrained=False).cuda().eval(); net.load_state_dict(ck["net"])
    @torch.no_grad()
    def run(a):
        b, p = read(net(torch.from_numpy(a.copy()).cuda().permute(2, 0, 1)[None].float() / 255).float()); return [(float(b[0, i]), float(p[0, i, 0]), float(p[0, i, 1])) for i in range(2)]
    return run


def shrink(im):
    k = LONG / max(im.size); return np.asarray(im.resize([max(32, round(v * k / 32) * 32) for v in im.size], Image.BILINEAR))


def score(run, items):  # items: (file, true tip or None)
    rows = []
    for f, tip in items:
        im = Image.open(f).convert("RGB"); (s, x, y), _ = run(shrink(im)); d = np.hypot((x - tip[0]) * im.width, (y - tip[1]) * im.height) / max(im.size) if tip else None; rows.append((s, d))
    return rows


def main():
    run = loader(); sets = {}
    tips = json.load(open(f"{SETS}/egopoint/tips.json")); skip = set(json.load(open(f"{SETS}/egopoint/skip.json"))) if os.path.exists(f"{SETS}/egopoint/skip.json") else set()
    sets["real first-person (EgoPoint)"] = [(f"{SETS}/egopoint/img/{f}", (v["x"] / 1000, v["y"] / 1000)) for f, v in tips.items() if v["pointing"] and f not in skip]
    pick = json.load(open(f"{SETS}/xr/pick.json")); key = {}
    for l in open(f"{SETS}/xr/apple_keypoints.jsonl", encoding="utf-8"): j = json.loads(l); key[os.path.basename(j["file_name"])] = j["hands"]
    sets["smart-glasses gestures (XR)"] = [(f"{SETS}/xr/img/{r['file']}", "any") for r in pick if r["label"] == "point"]
    H = json.load(open(f"{ROOT}/hagrid_labels.json"))["test"]; sets["people facing the camera (HaGRID)"] = [(f"{ROOT}/{r['file']}", tuple(r["pts"][0])) for r in H if r["yes"]][:300]
    no = {"other gestures, own view (XR)": [f"{SETS}/xr/img/{r['file']}" for r in pick if r["label"] not in ("point", "transition")],
          "other gestures, facing (HaGRID)": [f"{ROOT}/{r['file']}" for r in H if not r["yes"]][:900:2],
          "everyday photos (COCO)": sorted(glob.glob(f"{ROOT}/coco/val2017/*.jpg"))[-400:], "stoves, taps, doors": sorted(glob.glob(f"{SETS}/photos/*.jpg"))}
    yes_rows = {k: score(run, [(f, None if t == "any" else t) for f, t in v]) for k, v in sets.items()}; no_rows = {k: score(run, [(f, None) for f in v]) for k, v in no.items()}
    if os.environ.get("DUMP"): json.dump({k: [(os.path.basename(f), *r) for (f, _), r in zip(sets[k], yes_rows[k])] for k in sets} | {k: [(os.path.basename(f), *r) for f, r in zip(no[k], no_rows[k])] for k in no}, open(os.environ["DUMP"], "w"))
    print(f"{'score needed':36}" + "".join(f"{t:>9}" for t in (.2, .3, .4, .5, .6)))
    for k, r in yes_rows.items(): print(f"FOUND {k:36.36}" + "".join(f"{sum(s > t and (d is None or d < .06) for s, d in r):>5}/{len(r)}" for t in (.2, .3, .4, .5, .6)))
    for k, r in no_rows.items(): print(f"FALSE {k:36.36}" + "".join(f"{sum(s > t for s, _ in r):>5}/{len(r)}" for t in (.2, .3, .4, .5, .6)))
    d = [d for s, d in yes_rows["real first-person (EgoPoint)"] if s > .3 and d < .06]; print("median fingertip error on real first-person photos: %.1f%% of the picture" % (100 * np.median(d)) if d else "none found")


if __name__ == "__main__": main()
