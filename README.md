# Yosh!

**Point at it. Say it. Stop worrying.**

Did you turn off the stove? Japanese train crews have a trick for doubts like that. They point at every signal and call it out loud ("signal green!"). It's called *shisa kanko*, pointing and calling, and Japan's Railway Technical Research Institute found that it cuts errors to about [one-sixth](https://www.nippon.com/en/japan-topics/g02575/).

Yosh brings that habit home, with an AI as a second pair of eyes:

1. **Point** at the stove with one finger. A small model that we trained ourselves finds your finger, on your device.
2. **Say** "Stove off!" A speech model, also on your device, checks that you said it, and that you didn't say the opposite.
3. **See.** One photo goes to a vision model on [Adaption](https://adaptionlabs.ai), which looks at the spot you pointed at. If it sees a flame, it stops you.

All three agree? You get a stamp. Later, when you wonder "did I really?", the answer is waiting.

> **The one rule:** the AI can stop you, but it can never approve anything by itself.

Built for SLAY HACKS 2026.

## What you can do

| | |
|---|---|
| **A sample run** | No camera needed: watch the real app work live on a recording. It meets a burning stove first |
| **Leaving home** | Stove, tap, lights, door: four stops in about twenty seconds |
| **Your own line** | Type a worry in any language ("closing the chemistry lab") and the AI writes the stops, each with its dangerous opposite. It also says which ones a photo can't show |
| **Did I really?** | Each stamp with its time and photo. It stays in your browser and deletes itself after a day |
| **The 30-second test** | Fourteen mornings, and on one of them something is left on. Will you spot it? |
| **Point at anything** | Practise the gesture on a cup or a door |

## How it works

```
 camera ──► our pointing model ──► finger held for ⅓ second ──┐
            (your device)                                     ├─► one photo with a ring ──► vision model ──► stamp
 microphone ─► speech model ─────► the right call was said ───┘        (Adaption)      └──► "Stop! I see: blue flames"
            (your device)             "stove ON" stops you
```

The check itself is a small state machine with no AI in it ([`src/core/check.ts`](src/core/check.ts)), so the one rule is enforced by plain code and covered by tests:

- No point, no call: no photo is taken and nothing is stamped.
- The AI says **no**: you're stopped. You can overrule it, and the record says that you did.
- The AI is **unsure**, slow or offline: the stamp is dashed, meaning "your check alone".
- An answer that arrives late, for an earlier check, is ignored.

### The pointing model

We began with Google's MediaPipe hand tracker. It's very good at hands that face the camera. When you point, though, the camera sees your hand from behind, and in real first-person photos the tracker rarely found it. So we trained our own:

- **Pictures:** 47,000 renders of a rigged 3D hand with random skin tone, nails, sleeve, light, lens and angle, pasted over everyday photos, plus real photos of people making gestures at the camera. Many of the hands are *not* pointing (fist, open palm, two fingers, thumbs up…), so the model learns the difference.
- **Model:** a MobileNetV3 with a light decoder. It draws two heat maps, one for the fingertip and one for its knuckle. If nobody points, both stay dark.
- **Test:** real first-person photos that were never used for training.

Everything needed to repeat it is in [`training/`](training).

### Listening for four short words

Short calls like "stove off" are hard to transcribe, and mixing up *on* and *off* is the one mistake we can't make. So Yosh doesn't rely on the transcript. It asks the speech model how well the sound fits each phrase we expect: the call, its dangerous opposite, and unrelated ones. "Off" has to beat "on" by a clear margin.

## How we tested it

<!-- results -->
| Test | Result |
|---|---|
| **See:** unsafe photos (flame, running tap, open door) that it called safe | **1 of 28** (an open doorway with a closed door behind it) |
| **See:** safe photos that it confirmed | 30 of 32 |
| **Say:** opposite calls ("stove on") that got through, 28 voices | **0 of 224** |
| **Say:** correct calls it understood in a quiet room | 112 of 112 |
| **Say:** correct calls it understood through loud hiss | 105 of 112 |
| **Say:** everyday chatter it mistook for a call | 0 of 144 |
| **Point:** fingertip placed correctly in real first-person photos | **126 of 193** (MediaPipe on its most lenient setting: 46) |
| **Point:** everyday photos with nobody pointing where it saw a finger | 23 of 400 |
| **Point:** unseen 3D hands found, by skin tone (light, medium, dark) | 98%, 98%, 96% |

The pointing model is 3.6 MB and takes about 20 ms per picture in a browser on a laptop. The photo check answers in about one second.

The small print matters: the calls were spoken by computer voices, not by people, and these are small tests. Expect real rooms and other accents to do worse. The photo test also caught a mistake of ours: a tap we had labelled "off" was running.

## Run it

You need Node 20 or newer and an [Adaption](https://adaptionlabs.ai) API key.

```bash
npm install
cp .env.example .env.local   # then put your key in it
npm run dev                  # http://localhost:4310
```

The camera only works on `localhost` or over HTTPS, so to try it on your phone, deploy it (the repository is ready for Vercel: import it and add `ADAPTION_API_KEY`).

```bash
npm test          # the rules, the calls, the server's input checks
npm run build     # types and production build
```

## Privacy and safety

- Finger tracking and speech run in your browser. Those pictures and sounds go nowhere.
- One photo per check goes to the vision model through our server, which doesn't store it. If the AI has said a photo can't show a stop, no photo is sent.
- The API key stays on the server. The server accepts only a small photo and a short plain sentence, limits requests, and turns anything unclear into "unsure", never "yes".
- Yosh can't smell gas or feel heat. It isn't a smoke alarm.
- Checking more isn't always better. If you look at the record many times in an hour, Yosh says so kindly, and suggests talking to someone.

## Credits

- Pointing and calling: Japan's railway crews. [Nippon.com](https://www.nippon.com/en/japan-topics/g02575/) tells the story. An earlier project by [yorifuji](https://github.com/yorifuji/YubisashiClassifier) detected the gesture with an Apple Watch.
- Why rare problems get missed: Wolfe et al., [*Nature*, 2005](https://doi.org/10.1038/435439a).
- 3D hand: [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT). Gesture photos: [HaGRID](https://github.com/hukenovs/hagrid) (CC BY-SA 4.0), [30k sample](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p). Everyday photos: [COCO](https://cocodataset.org). Skin tones: the [Monk scale](https://skintone.google).
- Test photos: [EgoPoint](https://huggingface.co/datasets/GUYYYUG/EgoPoint), [Egocentric XR Hand Gestures](https://huggingface.co/datasets/travis-moore/egocentric-xr-hand-gestures) (CC BY 4.0) and Wikimedia Commons. None are included here.
- Speech: [Moonshine](https://github.com/usefulsensors/moonshine) (MIT) with [Transformers.js](https://github.com/huggingface/transformers.js). Typeface: M PLUS Rounded 1c (OFL).

Code: MIT licence.
