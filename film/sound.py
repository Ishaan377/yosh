"""python film/sound.py   Mixes the narration, the spoken calls, the app's own sounds, the train, the hallway and a quiet original tune into film/assets/sound.wav."""
import json, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt
A = "film/assets/"; SR = 48000; T = json.load(open(A + "timeline.json", encoding="utf-8")); N = int(SR * (T["length"] + 0.5)); rng = np.random.default_rng(7); TAU = 2 * np.pi
voice, effects, music, air = (np.zeros((N, 2)) for _ in range(4)); S = {s["name"]: s for s in T["scenes"]}


def add(track, at, x, pan=0.0):
    x = np.column_stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)]) * 1.2 if x.ndim == 1 else x; i = int(at * SR); x = x[max(0, -i):]; i = max(0, i); x = x[: max(0, N - i)]; track[i:i + len(x)] += x


def load(f): r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)
def smooth(x, n): c = np.cumsum(np.concatenate([np.zeros(n // 2 + 1), x, np.zeros(n - n // 2)])); return (c[n:] - c[:-n])[: len(x)] / n
def band(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def low(x, hz, order=2): return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x, axis=0)
def noise(sec): return rng.standard_normal(int(sec * SR))
def time(sec): return np.arange(int(sec * SR)) / SR
def ramp(n, a, b): return np.minimum(1, np.arange(n) / SR / a) * np.minimum(1, (n - np.arange(n)) / SR / b)


def room(x, sec=1.1, wet=0.3):
    """A small tiled hallway: a short, soft echo."""
    t = time(sec); h = np.column_stack([rng.standard_normal(len(t)) for _ in range(2)]) * np.exp(-t * 6.2 / sec)[:, None]; h = low(h, 5200); h /= np.sqrt((h ** 2).sum(0)); n = len(x) + len(t); y = np.column_stack([np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h[:, c], n), n) for c in range(2)]); y[: len(x)] *= 1; return y * wet + np.pad(np.column_stack([x, x]), ((0, len(t)), (0, 0)))


def tone(hz, length, shape, gain):  # the same sounds as src/core/sound.ts
    t = time(length); p = hz * t % 1; w = {"triangle": 4 * np.abs(p - 0.5) - 1, "square": np.sign(0.5 - p), "sawtooth": 2 * p - 1}[shape]; up = np.minimum(1, t / 0.012); return w * gain * up * np.exp(np.log(0.0001 / gain) * np.maximum(0, t - 0.012) / (length - 0.012))


def bell(hz, sec, gain): t = time(sec); return gain * sum(g * np.sin(TAU * hz * m * t) * np.exp(-t * d) for m, g, d in ((1, 1, 2.2), (2.76, .42, 4.5), (5.4, .2, 8), (0.5, .3, 1.8))) * np.minimum(1, t / 0.003)


def thud():  # a heavy door falls into its frame
    t = time(0.9); body = np.sin(TAU * (62 * t + 26 * (1 - np.exp(-t * 16)) / 16 * 2)) * np.exp(-t * 11) * 0.95; slap = band(noise(0.9), 130, 1500) * np.exp(-t * 34) * 0.85; click = band(noise(0.9), 1900, 6500) * (np.exp(-((t - 0.055) / 0.004) ** 2) + 0.6 * np.exp(-((t - 0.085) / 0.003) ** 2)) * 0.6; return room((body + slap + click) * 0.62, 1.4, 0.5)


def latch(): t = time(0.4); return room(band(noise(0.4), 1400, 7000) * (np.exp(-((t - 0.02) / 0.004) ** 2) + 0.75 * np.exp(-((t - 0.11) / 0.005) ** 2)) * 0.55 + np.sin(TAU * 240 * t) * np.exp(-t * 40) * 0.12, 0.9, 0.35)


SOUNDS = {"point": [(0, 880, .09, "triangle", .1)], "stamp": [(0, 150, .16, "square", .12), (.09, 988, .3, "triangle", .13), (.19, 1319, .4, "triangle", .13)], "stop": [(0, 233, .28, "sawtooth", .1), (.3, 196, .4, "sawtooth", .1)],
          "depart": [(i * .17, hz, .42, "triangle", .12) for i, hz in enumerate((659, 784, 988, 880, 1175, 988, 1319))], "tick": [(0, 620, .05, "triangle", .07)]}
for s in T["sounds"]:
    k, at = s["sound"], s["at"]
    if k == "door": add(effects, at, thud())
    elif k == "latch": add(effects, at, latch())
    elif k == "chime": [add(effects, at + a, room(bell(hz, 2.5, g), 1.8, 0.6)) for a, hz, g in ((0, 784, .10), (.3, 1175, .08))]
    elif k == "open":  # the day comes in: wind, and a few birds
        n = len(noise(7.5)); w = band(noise(7.5), 180, 2600, 1) * ramp(n, 2.2, 2.5) * (0.8 + 0.2 * np.sin(TAU * 0.23 * time(7.5))) * 0.05; add(air, at, np.column_stack([w, np.roll(w, 900)]))
        for q in range(9):
            b0 = 1.0 + q * 0.62 + rng.uniform(-.12, .12); hz = rng.choice([3150, 3700, 4200]); t = time(0.16); chirp = np.sin(TAU * (hz * t + rng.choice([-1, 1]) * 2600 * t ** 2)) * np.sin(np.pi * t / 0.16) ** 2
            for r in range(rng.integers(1, 4)): add(air, at + b0 + r * 0.19, chirp * 0.035, rng.uniform(-.8, .8))
    else: [add(effects, at + a, tone(*rest) * 1.5) for a, *rest in SOUNDS[k]]
for c in T["cues"]: x = load(f"{A}voice/{c['id']}.wav") * (0.92 if c.get("own") else 1.0); add(voice, c["start"], x / 1.2 * 1.414 / 1.0 * 0.85) if c["id"] != "u8" else add(voice, c["start"], room(band(x, 180, 5200, 1) * 0.95, 0.5, 0.28)[:, :])

# the empty kitchen: a gas flame, close by
h = S["hook"]; sec = h["end"] - h["start"]; t = time(sec); near = 0.25 + 0.75 * np.clip((t - 0.9) / 9.6, 0, 1) ** 1.6; hiss = band(noise(sec), 700, 6800, 1) * (0.86 + 0.14 * smooth(noise(sec), 2400) * 40) * near * 0.032 + low(noise(sec), 160) * near * 0.05; add(air, h["start"], np.column_stack([hiss * 0.82, hiss]) * ramp(len(t), 0.4, 0.25)[:, None])
# the train: a rumble that follows the speed, and two axles over every rail joint
c = S["trains"]; CAB = 403 / 30; t = time(CAB); u = 1 - t / 13.4; v = 1.75 + 16.25 * np.maximum(0, u) ** 1.2; d = np.cumsum(v) / SR; k = v / 18
rumble = low(noise(CAB), 210) * (0.10 + 0.55 * k) * 0.95 + band(noise(CAB), 300, 1500, 1) * k ** 1.5 * 0.075; hum = sum(np.sin(TAU * np.cumsum(m * (34 + 96 * k)) / SR) * g for m, g in ((1, .05), (2, .03), (3.02, .016))) * (0.25 + 0.75 * k)
add(air, c["start"], np.column_stack([rumble + hum, np.roll(rumble, 700) + hum]) * np.minimum(1, t / 0.12)[:, None] * 0.52)
for joint in np.arange(6, d[-1], 25.0):
    for axle, g in ((0, 1), (2.1, .82), (13.8, .5), (15.9, .42)):
        i = np.searchsorted(d, joint + axle)
        if i < len(d): q = time(0.22); add(air, c["start"] + i / SR, (np.sin(TAU * 88 * q) * np.exp(-q * 26) * 0.5 + band(noise(0.22), 420, 2100) * np.exp(-q * 55) * 0.6) * g * 0.40 * (0.55 + 0.45 * v[i] / 18), -0.1)


def pluck(midi, gain):  # a soft wooden bar
    hz = 440 * 2 ** ((midi - 69) / 12); t = time(1.7); return gain * (np.sin(TAU * hz * t) * np.exp(-t * 3.0) + 0.28 * np.sin(TAU * hz * 3.93 * t) * np.exp(-t * 14) + 0.12 * np.sin(TAU * hz * 2 * t) * np.exp(-t * 5)) * np.minimum(1, t / 0.004)


def pad(notes, sec, gain):  # slow, warm air under the tune
    t = time(sec); x = np.zeros((len(t), 2))
    for m in notes:
        hz = 440 * 2 ** ((m - 69) / 12)
        for det, side in ((-.12, 0), (.12, 1), (0, 0), (0, 1)): p = (hz + det * hz / 100) * t + rng.random(); x[:, side] += (np.sin(TAU * p) + 0.32 * np.sin(TAU * 2 * p) + 0.12 * np.sin(TAU * 3 * p))
    return x * gain * (np.minimum(1, t / 0.9) * np.minimum(1, (sec - t) / 1.2))[:, None]


START, BEAT = S["title"]["start"], 60 / 88; CHORDS = [((48, 55, 64), (64, 67, 72, 74, 76)), ((45, 52, 60), (60, 64, 69, 72, 76)), ((41, 53, 60), (60, 65, 69, 72, 74)), ((43, 55, 59), (59, 62, 67, 74, 76))]; k = 0
while START + k * BEAT / 2 < T["length"] - 3.0:
    bar, step = divmod(k, 8); under, notes = CHORDS[bar % 4]; at = START + k * BEAT / 2
    if step == 0: add(music, at, pad(under, BEAT * 4 + 0.8, 0.012)); add(music, at, pluck(under[0], 0.15))
    if step in (0, 3, 4, 6) or (step == 7 and rng.random() < 0.5): add(music, at + rng.uniform(0, 0.012), pluck(notes[(k * 3 + bar) % 5], 0.070 + 0.02 * rng.random()), rng.uniform(-.45, .45))
    k += 1
echo = np.zeros((N, 2))
for dly, g in ((0.11, .3), (0.23, .2), (0.41, .12)): s = int(dly * SR); echo[s:] += music[:-s, ::-1] * g
music += echo; talk = smooth(np.abs(voice).sum(1), 4800) > 0.006; duck = smooth(np.where(talk, 0.45, 1.0), 14400)
for name, g in (("wrong", 0.30), ("rule", 0.75)): i, j = int(S[name]["start"] * SR), int(S[name]["end"] * SR); duck[i:j] *= g  # hardly any tune while the app says stop
fade = np.minimum(1, (N - np.arange(N)) / SR / 2.5); out = voice * 0.95 + effects + air + music * (smooth(duck, 9600) * fade)[:, None] * 0.62; out *= np.minimum(1, (N - np.arange(N)) / SR / 0.6)[:, None]; out /= max(1, np.abs(out).max() / 0.97)
w = wave.open(A + "sound.wav", "w"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close(); print(f"{N / SR:.1f} s, loudest {np.abs(out).max():.2f}")
