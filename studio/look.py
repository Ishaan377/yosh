"""Finds the one mistake Blender makes silently: a surface that comes out pure black, usually because the graphics card ran out of memory.
    python studio/look.py <folder of png> ..."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image


def black(path):
    """How much of a picture is pure black, in percent."""
    im = Image.open(path).convert("RGB"); return float((np.asarray(im.resize((im.width // 4, im.height // 4), Image.NEAREST)).max(2) <= 1).mean() * 100)


def spoiled(folder, most=1.5):  # the deep shadow under the stove is 0.7 percent, a lost wall was 2.9 or more
    names = sorted(f for f in os.listdir(folder) if f.endswith(".png"))
    with ThreadPoolExecutor(8) as ex: return [f for f, v in zip(names, ex.map(lambda f: black(f"{folder}/{f}"), names)) if v > most]


if __name__ == "__main__":
    for d in sys.argv[1:]: bad = spoiled(d); print(d, "fine" if not bad else f"{len(bad)} spoiled: {bad[0]} to {bad[-1]}")
