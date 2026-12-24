"""python studio/paper.py public/art   The ink of the date stamp and the card of the ticket."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = sys.argv[1]; rng = np.random.default_rng(7)


def cloud(w, h, step):  # soft, uneven patches
    small = rng.random((h // step + 2, w // step + 2)).astype(np.float32); return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC))


# Ink: mostly solid, thinner in patches, with small gaps where the rubber missed the paper.
n = 480; body = 0.80 + 0.20 * cloud(n, n, 60); fine = 0.6 * cloud(n, n, 3) + 0.4 * rng.random((n, n)); patchy = cloud(n, n, 34)
a = np.clip(body - np.clip((fine - 0.74) * 5.5, 0, 1) * np.clip(patchy * 2.1 - 0.55, 0, 1), 0.06, 1)
im = np.zeros((n, n, 4), np.uint8); im[..., 3] = (a * 255).astype(np.uint8); Image.fromarray(im).save(f"{out}/ink.webp", quality=70, method=6)

# Card: the tiny repeated mark that Japanese tickets are printed with, then fibres, then a darker edge from being held.
W, H = 1080, 1500; card = Image.new("RGB", (W, H), "#efe9d5"); font = ImageFont.truetype("studio/fonts/japanese-700.ttf", 25); big = Image.new("L", (W * 2, H * 2), 0); d = ImageDraw.Draw(big)
for r, y in enumerate(range(0, H * 2, 46)):
    for x in range(-60 + (r % 2) * 48, W * 2, 96): d.text((x, y), "ヨシ", font=font, fill=255)
big = big.rotate(14, resample=Image.BICUBIC).crop((W // 2, H // 2, W // 2 + W, H // 2 + H)); card.paste(Image.new("RGB", (W, H), "#d3dcc0"), (0, 0), big)
p = np.asarray(card).astype(np.float32); fibre = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) - 127
p += fibre[..., None] * 0.16 + (cloud(W, H, 180)[..., None] - 0.5) * 7; yy, xx = np.mgrid[0:H, 0:W]; e = np.minimum.reduce([xx, W - 1 - xx, yy, H - 1 - yy]) / 70; p -= (np.clip(1 - e, 0, 1) ** 2)[..., None] * np.array([9, 13, 22], np.float32)
Image.fromarray(np.clip(p, 0, 255).astype(np.uint8)).save(f"{out}/ticket.webp", quality=62, method=6)
