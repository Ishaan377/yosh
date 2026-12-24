# The demo film

The film is a web page that draws any moment of itself: `window.seek(12.5)`. That makes it possible to render it picture by picture and to change one sentence without cutting anything again.

1. `capture.mjs` records the real app, on a phone screen and a laptop screen, with a pretend camera and microphone.
2. `timeline.mjs` works out when everything happens, from the length of each spoken line and the marks in the recordings.
3. `sound.py` mixes the narration, the calls, the app's own sounds, the train and the music. All of it is made in this file, apart from the voices ([Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0).
4. `Film.tsx` draws the scenes, and `render.mjs` turns them into a video.

The recordings, voices and rendered shots aren't in the repository because of their size. `studio/film.py` makes the shots.
