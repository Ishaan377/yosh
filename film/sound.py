"""python film/sound.py   Mixes narration, spoken calls, the app's own sounds and a quiet original tune into film/assets/sound.wav."""
import json, subprocess, wave
import numpy as np
A = "film/assets/"; SR = 48000; T = json.load(open(A + "timeline.json", encoding="utf-8")); N = int(SR * (T["length"] + 0.5)); rng = np.random.default_rng(7)
voice, effects, music = np.zeros(N), np.zeros(N), np.zeros(N)


def add(track, at, x):
    i = int(at * SR); x = x[max(0, -i):]; i = max(0, i); x = x[: max(0, N - i)]; track[i:i + len(x)] += x


def load(f):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout; return np.frombuffer(r, np.float32).astype(float)


def smooth(x, n):  # moving average
    c = np.cumsum(np.concatenate([np.zeros(n // 2 + 1), x, np.zeros(n - n // 2)])); return (c[n:] - c[:-n])[: len(x)] / n


def tone(hz, length, shape, gain):  # the same sounds as src/core/sound.ts
    t = np.arange(int(SR * length)) / SR; p = hz * t % 1
    w = {"triangle": 4 * np.abs(p - 0.5) - 1, "square": np.sign(0.5 - p), "sawtooth": 2 * p - 1}[shape]; up = np.minimum(1, t / 0.012); return w * gain * up * np.exp(np.log(0.0001 / gain) * np.maximum(0, t - 0.012) / (length - 0.012))


SOUNDS = {"point": [(0, 880, .09, "triangle", .1)], "stamp": [(0, 150, .16, "square", .12), (.09, 988, .3, "triangle", .13), (.19, 1319, .4, "triangle", .13)],
          "stop": [(0, 233, .28, "sawtooth", .1), (.3, 196, .4, "sawtooth", .1)], "depart": [(i * .17, hz, .42, "triangle", .12) for i, hz in enumerate((659, 784, 988, 880, 1175, 988, 1319))]}
for s in T["sounds"]:
    for at, *rest in SOUNDS[s["sound"]]: add(effects, s["at"] + at, tone(*rest) * 1.5)
for c in T["cues"]: add(voice, c["start"], load(f"{A}voice/{c['id']}.wav") * (0.92 if c.get("own") else 1.0))


def pluck(midi, gain):  # a soft wooden bar
    hz = 440 * 2 ** ((midi - 69) / 12); t = np.arange(int(SR * 1.6)) / SR
    return gain * (np.sin(2 * np.pi * hz * t) * np.exp(-t * 3.2) + 0.28 * np.sin(2 * np.pi * hz * 3.93 * t) * np.exp(-t * 14) + 0.12 * np.sin(2 * np.pi * hz * 2 * t) * np.exp(-t * 5)) * np.minimum(1, t / 0.004)


BEAT = 60 / 92; CHORDS = [(48, (64, 67, 72, 74, 76)), (45, (60, 64, 69, 72, 76)), (41, (60, 65, 69, 72, 74)), (43, (59, 62, 67, 74, 76))]; k = 0
while k * BEAT / 2 < T["length"]:
    bar, step = divmod(k, 8); root, notes = CHORDS[bar % 4]
    if step == 0: add(music, k * BEAT / 2, pluck(root, 0.16))
    if step in (0, 3, 4, 6) or (step == 7 and rng.random() < 0.5): add(music, k * BEAT / 2 + rng.uniform(0, 0.012), pluck(notes[(k * 3 + bar) % 5], 0.075 + 0.02 * rng.random()))
    k += 1
echo = np.zeros(N)
for d, g in ((0.09, .3), (0.17, .2), (0.31, .12)): s = int(d * SR); echo[s:] += music[:-s] * g
music += echo
talk = smooth(np.abs(voice), 4800) > 0.004; duck = smooth(np.where(talk, 0.42, 1.0), 14400)
for s in T["scenes"]:  # no tune while the app says stop
    if s["name"] == "wrong": i, j = int(s["start"] * SR), int(s["end"] * SR); duck[i:j] *= 0.35
fade = np.minimum(1, np.arange(N) / SR / 1.5) * np.minimum(1, (N - np.arange(N)) / SR / 2.5)
out = voice * 0.95 + effects + music * duck * fade * 0.55; out /= max(1, np.abs(out).max() / 0.97)
w = wave.open(A + "sound.wav", "w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close(); print(f"{N / SR:.1f} s")
