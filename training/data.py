"""Practice pictures: rendered hands over everyday photos, real photos of people making gestures, and photos with nobody pointing."""
import io, json, math, os, random
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from torch.utils.data import Dataset

SHAPES = [(320, 256), (256, 320), (288, 288), (320, 192), (192, 320)]  # width, height
ROOT = os.environ.get("YOSH_DATA", "data")


def cover(im, w, h, rnd, zoom=1.0):
    """A random crop of the picture that fills w by h."""
    k = max(w / im.width, h / im.height) * zoom; cw, ch = w / k, h / k; x, y = max(0, rnd.uniform(0, im.width - cw)), max(0, rnd.uniform(0, im.height - ch))
    return im.resize((w, h), Image.BILINEAR, (x, y, min(im.width, x + cw), min(im.height, y + ch)))


def window(im, pts, w, h, rnd, tightest):
    """A random crop with the wanted shape that keeps the first point inside, and the second one too if it can. Returns the picture and the moved points."""
    most = min(im.width / w, im.height / h); (tx, ty) = (pts[0][0] * im.width, pts[0][1] * im.height)
    for go in range(8):
        k = most * rnd.uniform(tightest if go < 5 else 0.9, 1); cw, ch = w * k, h * k
        lo, hi = max(0, tx - cw * 0.97), min(im.width - cw, tx - cw * 0.03); x = rnd.uniform(lo, hi) if lo < hi else min(max(tx - cw / 2, 0), im.width - cw)
        lo, hi = max(0, ty - ch * 0.97), min(im.height - ch, ty - ch * 0.03); y = rnd.uniform(lo, hi) if lo < hi else min(max(ty - ch / 2, 0), im.height - ch)
        moved = [((px * im.width - x) / cw, (py * im.height - y) / ch) for px, py in pts]
        if all(-0.01 < v < 1.01 for v in moved[1]): break
    return im.resize((w, h), Image.BILINEAR, (x, y, x + cw, y + ch)), moved


def spoil(im, rnd):
    """What phone cameras do: blur, grain, odd colours, compression."""
    if rnd.random() < 0.3: im = im.filter(ImageFilter.GaussianBlur(rnd.uniform(0.3, 1.5)))
    if rnd.random() < 0.8: im = ImageEnhance.Brightness(im).enhance(rnd.uniform(0.55, 1.5)); im = ImageEnhance.Contrast(im).enhance(rnd.uniform(0.6, 1.45)); im = ImageEnhance.Color(im).enhance(rnd.uniform(0.3, 1.6))
    if rnd.random() < 0.5:
        b = io.BytesIO(); im.save(b, "JPEG", quality=rnd.randint(25, 90)); im = Image.open(b).convert("RGB")
    a = np.asarray(im, np.float32)
    if rnd.random() < 0.5: a = a * np.array([rnd.uniform(0.82, 1.18) for _ in range(3)], np.float32)
    if rnd.random() < 0.4: a = a + np.random.default_rng(rnd.getrandbits(32)).normal(0, rnd.uniform(2, 16), a.shape[:2] + (1 if rnd.random() < 0.5 else 3,)).astype(np.float32)
    return np.clip(a, 0, 255).astype(np.uint8)


def cheap(im, rnd):
    """A cheap camera in a dim room: few real pixels, heavy grain, smeared detail, then sharpened again by the phone."""
    w, h = im.size; k = rnd.uniform(1.4, 4.2); im = im.resize((max(24, round(w / k)), max(24, round(h / k))), rnd.choice([Image.BILINEAR, Image.BOX, Image.NEAREST]))
    a = np.asarray(im, np.float32) / 255; g = np.random.default_rng(rnd.getrandbits(32))
    if rnd.random() < 0.6: a = a ** rnd.uniform(1.0, 1.7) * rnd.uniform(0.65, 1.1)
    a = a + g.normal(0, rnd.uniform(0.004, 0.045), a.shape) + g.normal(0, rnd.uniform(0, 0.035), a.shape[:2] + (1,))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((w, h), rnd.choice([Image.BILINEAR, Image.BICUBIC]))
    if rnd.random() < 0.4: im = im.filter(ImageFilter.UnsharpMask(rnd.uniform(1, 3), rnd.randint(60, 220), 2))
    b = io.BytesIO(); im.save(b, "JPEG", quality=rnd.randint(12, 60)); return Image.open(b).convert("RGB")


def shadow(b, mask, at, rnd, most=0.8):
    """A shadow with the shape of the hand, somewhere near it: turned, stretched, sharp or soft. Returns the darker room and where the shadow's own fingertip fell."""
    h, w = mask.shape; tx, ty = at[0][0] * w, at[0][1] * h; size = max(20.0, math.hypot(tx - at[1][0] * w, ty - at[1][1] * h) * 2.2)
    turn, grow, lean = math.radians(rnd.uniform(-55, 55)), rnd.uniform(0.7, 1.7), rnd.uniform(-0.6, 0.6); away, far = rnd.uniform(0, 2 * math.pi), size * rnd.uniform(0.12, 1.1)
    m = np.array([[math.cos(turn), -math.sin(turn)], [math.sin(turn), math.cos(turn)]]) @ np.array([[1, lean], [0, 1]]) * grow
    sx, sy = tx + math.cos(away) * far, ty + math.sin(away) * far; i = np.linalg.inv(m); c = np.array([tx, ty]) - i @ np.array([sx, sy])
    s = Image.fromarray((mask * 255).astype(np.uint8)).transform((w, h), Image.AFFINE, (i[0, 0], i[0, 1], c[0], i[1, 0], i[1, 1], c[1]), Image.BILINEAR).filter(ImageFilter.GaussianBlur(rnd.choice([rnd.uniform(0.2, 1.5), rnd.uniform(1, 6)])))
    dark = np.asarray(s, np.float32)[..., None] / 255 * rnd.uniform(0.25, most) * np.array([1.0, rnd.uniform(0.92, 1), rnd.uniform(0.82, 1)], np.float32)
    return b * (1 - dark), (sx / w, sy / h)


def streak(im, rnd):
    n = rnd.choice([3, 5]); k = np.zeros((n, n)); t = rnd.uniform(0, math.pi)
    for i in range(n * 4): r = (i / (n * 4) - 0.5) * (n - 1); k[round(n // 2 + r * math.sin(t)), round(n // 2 + r * math.cos(t))] = 1
    for _ in range(rnd.choice([1, 1, 2, 4])): im = im.filter(ImageFilter.Kernel((n, n), k.flatten().tolist(), scale=float(k.sum())))
    return im


class Hands(Dataset):
    MIX = (("render", 0.60), ("hagrid", 0.27), ("plain", 0.13))

    def __init__(self, length, seed=0, batch=64, sets=None):
        self.length, self.seed, self.batch = length, seed, batch
        self.render = [dict(r, dir=d) for d in ("hands3d", "more", "wide", "hard", "other") if os.path.exists(f"{ROOT}/{d}/labels.json") for r in json.load(open(f"{ROOT}/{d}/labels.json"))]
        self.yes = [r for r in self.render if r["yes"]]; self.no = [r for r in self.render if not r["yes"]]; self.hard = [r for r in self.yes if r["dir"] == "hard"] or self.yes
        self.rooms = [f"{ROOT}/coco/val2017/{f}" for f in sorted(os.listdir(f"{ROOT}/coco/val2017"))[:-400]]  # the last 400 are kept for testing
        self.real = json.load(open(f"{ROOT}/hagrid_labels.json"))["train"]; self.one = [r for r in self.real if r["yes"]]; self.other = [r for r in self.real if not r["yes"]]

    def __len__(self): return self.length

    def room(self, rnd): return Image.open(rnd.choice(self.rooms)).convert("RGB")

    def paste(self, bg, r, w, h, rnd):
        hand = Image.open(f"{ROOT}/{r['dir']}/{r['seed']}.webp").convert("RGBA"); pts = [r["tip"], r["knuckle"]]
        hand, pts = window(hand, pts, w, h, rnd, 0.5)
        if rnd.random() < 0.25: hand = streak(hand, rnd)
        a = np.asarray(hand, np.float32); al = np.asarray(hand.getchannel("A").filter(ImageFilter.GaussianBlur(rnd.uniform(0.2, 0.9))), np.float32)[..., None] / 255
        rgb = a[..., :3]; b = np.asarray(bg, np.float32); m = (al[..., 0] > 0.5)
        if m.any() and rnd.random() < 0.7:  # let the room's light fall on the hand
            t = rnd.uniform(0.2, 0.8); rgb = rgb * (1 - t + t * np.clip((b.mean((0, 1)) + 25) / (rgb[m].mean(0) + 25), 0.35, 2.2))
        rgb = np.clip(rgb * rnd.uniform(0.7, 1.35), 0, 255)
        for _ in range(rnd.choice([0, 0, 1, 1, 2])): b, _at = shadow(b, al[..., 0], pts, rnd)  # what the lamp makes of it; never the thing to follow
        if rnd.random() < 0.3:  # a soft shadow beside the hand
            sh = np.asarray(Image.fromarray((al[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rnd.uniform(4, 12))), np.float32) / 255
            b = b * (1 - rnd.uniform(0.1, 0.5) * np.roll(sh, (rnd.randint(-8, 14), rnd.randint(-14, 14)), (0, 1))[..., None])
        return Image.fromarray((rgb * al + b * (1 - al)).astype(np.uint8)), pts

    def __getitem__(self, i):
        rnd = random.Random(self.seed * 1_000_003 + i); w, h = SHAPES[(i // self.batch) % len(SHAPES)]; q = rnd.random(); pts = None
        if q < 0.60:
            yes = rnd.random() < 0.68; im = cover(self.room(rnd), w, h, rnd, rnd.uniform(1, 1.8))
            if rnd.random() < 0.12: im, _ = self.paste(im, rnd.choice(self.no), w, h, rnd)
            im, p = self.paste(im, rnd.choice((self.hard if rnd.random() < 0.35 else self.yes) if yes else self.no), w, h, rnd); pts = p if yes else None
        elif q < 0.87:
            yes = rnd.random() < 0.45; r = rnd.choice(self.one if yes else self.other); im = Image.open(f"{ROOT}/{r['file']}").convert("RGB")
            im, p = window(im, r["pts"], w, h, rnd, 0.45); pts = p if yes else None
        else:
            im = cover(self.room(rnd), w, h, rnd, rnd.uniform(1, 2.2))
            if rnd.random() < 0.35:  # only the shadow of a pointing hand: nobody is pointing in this picture
                r = rnd.choice(self.yes); hand, p = window(Image.open(f"{ROOT}/{r['dir']}/{r['seed']}.webp").convert("RGBA"), [r["tip"], r["knuckle"]], w, h, rnd, 0.5)
                b, _ = shadow(np.asarray(im, np.float32), np.asarray(hand.getchannel("A"), np.float32) / 255, p, rnd); im = Image.fromarray(np.clip(b, 0, 255).astype(np.uint8))
        if rnd.random() < 0.5: im = im.transpose(Image.FLIP_LEFT_RIGHT); pts = [(1 - x, y) for x, y in pts] if pts else None
        if rnd.random() < 0.3: im = cheap(im, rnd)
        return spoil(im, rnd), np.array(pts if pts else [(-1, -1), (-1, -1)], np.float32)
