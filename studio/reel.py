"""python studio/reel.py <folder with f-flame, f-hall ...> film/assets/reel   Turns the rendered film pictures into light files, and counts them."""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from look import spoiled
src, dst = sys.argv[1:3]; count = {}
def one(j): a, b = j; Image.open(a).convert("RGB").save(b, quality=93, subsampling=0)
jobs = []
for shot in ("flame", "cab", "hall", "out"):
    d = f"{src}/f-{shot}"; os.makedirs(f"{dst}/{shot}", exist_ok=True); names = sorted(f for f in os.listdir(d) if f.endswith(".png")) if os.path.isdir(d) else []; bad = spoiled(d) if names else []; assert not bad, f"{shot}: {len(bad)} pictures have black holes, first {bad[0]}"; count[shot] = max(1, len(names)); jobs += [(f"{d}/{f}", f"{dst}/{shot}/{f[:-4]}.jpg") for f in names if not os.path.exists(f"{dst}/{shot}/{f[:-4]}.jpg")]
with ThreadPoolExecutor(8) as ex: list(ex.map(one, jobs))
json.dump(count, open(f"{dst}/reels.json", "w")); print(count, "new:", len(jobs))
