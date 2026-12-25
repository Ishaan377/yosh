# Yosh

**For everyone who goes back to check the stove.** &nbsp; [Open the app](https://yosh-home.vercel.app) · no camera needed for the [sample run](https://yosh-home.vercel.app/#/sample)

![Yosh's front page: a hallway kitchen with railway track in the floor, station signs for Stove, Tap, Lights and Door, and a white-gloved hand pointing at a burning gas stove](docs/home.jpg)

## Why it exists

**The problem.** You turn off the stove and lock the door every day, so you do it on autopilot. Ten minutes later you can't remember doing it. So you go back and check, and that doesn't even help for long: when researchers had people check a real stove again and again, [they trusted their memory less, not more](https://doi.org/10.1016/j.brat.2005.02.005) (Radomsky et al., 2006, after [van den Hout and Kindt, 2003](https://doi.org/10.1016/s0005-7967(02)00012-8)).

**Who has it.** Everybody, now and then. But for some people it's every day:

- People with ADHD. [Forgetting the details of daily routines](https://www.cdc.gov/adhd/signs-symptoms/index.html) is one of its signs.
- People who keep going back, because the doubt never has an answer.
- People with too much going on: kids, bags, a train to catch.
- People who lock up for others: a café, a school lab, a grandmother's house.

**Where the idea comes from.** Train drivers do the same few things all day, and one signal missed on autopilot can cost lives. Japan's crews point at every signal and call it out loud ("signal, clear!"). It's called *shisa kanko*, pointing and calling, and Japan's Railway Technical Research Institute found that it cuts errors to about [one-sixth](https://www.nippon.com/en/japan-topics/g02575/).

**What Yosh does.** It brings that habit home, adds an AI as a second pair of eyes, and keeps the answer for when the doubt comes back:

1. **Point** at the stove with one finger. A small model that we trained ourselves finds your finger, on your device.
2. **Say** "Stove off!" A speech model, also on your device, checks that you said it, and that you didn't say the opposite.
3. **See.** One photo goes to a vision model on [Adaption](https://adaptionlabs.ai), which looks at the spot you pointed at. If it sees a flame, it stops you.

All three agree? You get a stamp. Later, when you wonder about it, open Yosh. The answer is the first thing you see.

> **The one rule:** the AI can stop you, but it can never approve anything by itself.

Built for SLAY HACKS 2026, as a first hackathon project.

| ![The app stops the user: a large red panel says Stop, I see blue flames on a gas stove burner](docs/stop.jpg) | ![Three phone screens: a stamp after a check, the ticket with four stamps, and the answers when the user comes back](docs/phone.jpg) |
|---|---|

## What you can do

| | |
|---|---|
| **A sample run** | No camera needed: watch the real app work live on a recording. It meets a burning stove first |
| **Leaving home** | Stove, tap, lights, door: four stops in about twenty seconds |
| **Your own line** | Type a worry in any language ("locking up my grandmother's house at night") and the AI writes the stops, each with its dangerous opposite. It also says which ones a photo can't show |
| **The answer, first** | If you've checked today, the front page opens with "Stove off? Yes, 9:27." Each answer opens its photo. It stays in your browser and deletes itself after a day |
| **Fourteen mornings** | A 30-second test. On one of the mornings something has been left on. Will you spot it? |
| **Point at anything** | Practise the gesture on a cup or a door |

## How it works

```
 camera ──► our pointing model ──► finger held for ⅓ second ──┐
            (your device)                                     ├─► one photo with a ring ──► vision model ──► stamp
 microphone ─► speech model ─────► the right call was said ───┘        (Adaption)      └──► "Stop. I see blue flames."
            (your device)             "stove ON" stops you
```

The check itself is a small state machine with no AI in it ([`src/core/check.ts`](src/core/check.ts)), so the one rule is enforced by plain code and covered by tests:

- No point, no call: no photo is taken and nothing is stamped.
- The AI says **no**: you're stopped. You can overrule it, and the record says that you did.
- The AI is **unsure**, slow or offline: the stamp says "My word" instead of "ヨシ!".
- An answer that arrives late, for an earlier check, is ignored.

### The pointing model

We began with Google's MediaPipe hand tracker. It's very good at hands that face the camera. When you point, though, the camera sees your hand from behind, and in real first-person photos the tracker rarely found it. So we trained our own:

- **Pictures:** 63,000 renders of a rigged 3D hand with random skin tone, nails, sleeve, light, lens and angle, pasted over everyday photos, plus real photos of people making gestures at the camera. Many of the hands are *not* pointing (fist, open palm, two fingers, thumbs up…), so the model learns the difference.
- **Model:** a MobileNetV3 with a light decoder. It draws two heat maps, one for the fingertip and one for its knuckle. If nobody points, both stay dark.
- **Shadows and bad cameras:** the first version sometimes followed the shadow of the finger, and lost it in dim rooms. So we added finger-shaped shadows (as something *not* to follow), grain, blur and steep angles to the pictures, and mixed the old and the new training. With a simulated cheap camera and a shadow in the picture it now finds the finger in 308 of 400 pictures instead of 180.
- **Between pictures:** the ring needs two pictures in a row to believe in a finger, forgives a bad one, and doesn't leap to a far-away spot unless it stays there ([`src/core/pointer.ts`](src/core/pointer.ts)).
- **Test:** real first-person photos that were never used for training.

Everything needed to repeat it is in [`training/`](training).

### Listening for four short words

Short calls like "stove off" are hard to transcribe, and mixing up *on* and *off* is the one mistake we can't make. So Yosh doesn't rely on the transcript. It asks the speech model how well the sound fits each phrase we expect: the call, its dangerous opposite, and unrelated ones. "Off" has to beat "on" by a clear margin.

"Point at anything" has no list of expected calls, and transcribing single words goes badly wrong ("Phone!" became "Thon."). There the two models help each other: the vision model says what it sees, and the speech model says whether the sound could have been that word, compared with other everyday words ([`src/core/names.ts`](src/core/names.ts)). In our test with 28 voices this raised the share of words understood from 65% to 99%.

### Never waiting for a slow answer

The photo goes to Qwen 3.5 first. If it hasn't answered after 1.8 seconds, Gemma 4 is asked the same question, and the quicker answer is used ([`api/_adaption.ts`](api/_adaption.ts)). We tested both on the same photos, see below.

### The hallway

The hallway, the train, the glove, the lamps and every morning of the test are modelled and rendered in Blender by the Python scripts in [`studio/`](studio). Nothing was bought or generated by an image AI. The front page is 433 of those pictures that follow your scrolling, about 9 MB on a laptop and 7.5 MB on a phone, loaded from coarse to fine so that it works at once. The camera's path is worked out so that the picture moves about as far as the page does ([how](studio#an-even-ride)). Further down, a slider turns a train driver's cab into the hallway while the rails, the signal and the hand stay on the same pixels. If you've asked your device for less motion or less data, you get four still pictures instead.

## How we tested it

<!-- results -->
| Test | Result |
|---|---|
| **See:** unsafe photos (flame, running tap, open door) that it called safe | **1 of 28** (an open doorway with a closed door behind it) |
| **See:** safe photos that it confirmed | 30 of 32 |
| **See:** the backup model alone, same photos | 1 of 28 and 31 of 32 |
| **Say:** opposite calls ("stove on") that got through, 28 voices | **0 of 224** |
| **Say:** correct calls it understood in a quiet room | 112 of 112 |
| **Say:** correct calls it understood through loud hiss | 105 of 112 |
| **Say:** everyday chatter it mistook for a call | 0 of 144 |
| **Practice:** single words understood (transcription alone: 289) | **446 of 448**, and 6 of 448 wrong things accepted |
| **Point:** fingertip placed correctly in real first-person photos | **143 of 193** (MediaPipe on its most lenient setting: 46) |
| **Point:** everyday photos with nobody pointing where it saw a finger in a single picture (the app wants two in a row) | 31 of 400 |
| **Point:** unseen 3D hands found, by skin tone (light, medium, dark) | 98%, 97%, 93% |

The pointing model is 3.6 MB and takes about 20 ms per picture in a browser on a laptop. The photo check usually answers in one to four seconds.

The small print matters: the calls were spoken by computer voices, not by people, and these are small tests. Expect real rooms and other accents to do worse. The photo test also caught a mistake of ours: a tap we had labelled "off" was running.

## Run it

You need Node 20.19 or newer and an [Adaption](https://adaptionlabs.ai) API key.

```bash
npm install
cp .env.example .env.local   # then put your key in it
npm run dev                  # http://localhost:4310
```

The first start also fetches the speech model (32 MB) from Hugging Face and checks its fingerprint ([`scripts/speech-model.mjs`](scripts/speech-model.mjs)). Our own pointing model is in the repository.

Browsers only lend the camera to secure pages. To try it on your phone, run `npm run phone` and open the address it prints, on the same Wi-Fi. The phone warns you once, because the certificate is home-made. Or deploy it: the repository is ready for Vercel, import it and add `ADAPTION_API_KEY`.

```bash
npm test                     # the rules, the calls, the server's input checks
npm run build                # types and production build
node scripts/probe.mjs       # contrast, tap sizes and overflow on every screen, at eight sizes
node scripts/thumb.mjs         # uses the whole app with taps, on six phones (Chrome and Safari engines)
node scripts/smooth.mjs roll # how evenly the front page moves under a mouse wheel (or: nudge, pad, swipe)
```

| Folder | What's in it |
|---|---|
| `src/core` | The check, the calls, the ticket, the two on-device models |
| `src/ui` | The screens |
| `api` | Two small server functions that talk to Adaption |
| `training` | How the pointing model was made and measured |
| `studio` | The 3D scenes, as code |
| `film` | The demo video, also as code |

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
- Photos in the sample run: Dquai, Hannes Grobe, Dietmar Rabich and Ka23 13 (CC BY-SA 4.0), Stilfehler (CC0), from Wikimedia Commons.
- Speech: [Moonshine](https://github.com/usefulsensors/moonshine) (MIT) with [Transformers.js](https://github.com/huggingface/transformers.js).
- Coding partner: [Claude Code](https://claude.com/claude-code).
- Lettering: [Barlow](https://github.com/jpt/barlow) and [Zen Kaku Gothic New](https://github.com/googlefonts/zen-kakugothic) (OFL).

Code: MIT licence.
