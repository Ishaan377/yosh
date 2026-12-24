"""python studio/pack.py <folder of png> <folder of webp> [quality] [longest side]   Shrinks rendered pictures for the web."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from look import spoiled
src, dst = sys.argv[1:3]; q = int(sys.argv[3]) if len(sys.argv) > 3 else 60; side = int(sys.argv[4]) if len(sys.argv) > 4 else 0; os.makedirs(dst, exist_ok=True)
first = Image.open(f"{src}/{sorted(os.listdir(src))[0]}")
if (first.mode != "RGBA" or first.getextrema()[3][0] == 255) and (bad := spoiled(src)): sys.exit(f"{len(bad)} pictures have black holes, first {bad[0]}. Render them again.")
def one(f):
    im = Image.open(f"{src}/{f}"); im = im if im.mode == "RGBA" and im.getextrema()[3][0] < 255 else im.convert("RGB")
    if side and max(im.size) > side: k = side / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    o = f"{dst}/{f[:-4]}.webp"; im.save(o, quality=q, method=6); return os.path.getsize(o)
with ThreadPoolExecutor(8) as ex: s = list(ex.map(one, sorted(f for f in os.listdir(src) if f.endswith(".png"))))
print(len(s), "pictures,", round(sum(s) / 1e6, 2), "MB,", round(sum(s) / max(1, len(s)) / 1000), "KB each")
