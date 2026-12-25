# The studio

Every picture on the site comes from these scripts. They build the scenes in [Blender](https://www.blender.org) 5.2 from nothing: no scene files, no bought models. The only thing brought in is the skeleton and skin of a hand, from [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT).

| File | What it makes |
|---|---|
| `home.py` | The hallway: walls, rails, kitchen, stove, tap, lamp, door, signs. Also the ride, 433 pictures of it |
| `ridepath.py` | The camera's path for the ride, worked out so that the picture moves about as far as the page does |
| `glove.py` | The conductor's hand. `aim()` points it at anything the camera can see |
| `art.py` | Lamps, signals, the two views of a hand, start pictures, and the mornings of the test |
| `film.py` | The four moving shots of the demo film, with the train |
| `paper.py` | The ink of the stamp and the card of the ticket |
| `pack.py`, `reel.py` | Shrink the results for the web and for the film |
| `look.py` | Finds pictures in which a surface came out black. That happens when the graphics card runs out of memory, and Blender doesn't say so |

```bash
python studio/ridepath.py write                                                # the path, for Blender and for the page
blender -b --factory-startup -P studio/home.py -- ride out/wide 1600 900 30    # laptop
blender -b --factory-startup -P studio/home.py -- ride out/tall 720 1280 30    # phone
python studio/pack.py out/wide public/ride/wide 52
python studio/pack.py out/tall public/ride/tall 50
```

## An even ride

The first version of the ride had 168 pictures, and the camera hurried from stop to stop: one nudge of the mouse wheel could move the picture by 831 pixels. So the path is now measured instead of guessed. `ridepath.py` follows 805 points on the walls, the floor, the kitchen counter and the door across the screen, and spreads the scrolling so that 100 pixels of scrolling move them by 92 pixels at most, on average over the points in view. Every trip between two stops takes 8 to 11 nudges, every stop 7. `node scripts/smooth.mjs nudge` checks this in a real browser, frame by frame.

One picture takes about five seconds on a laptop with an RTX 4050.

## The match cut

In the film, a railway turns into the hallway without the rails, the signal or the hand moving. A real track is 1,067 mm wide and the one in the hallway 760 mm, so the driver's eye sits 1,067 / 760 = 1.4 times as high, and the real signal is 3.7 times as big and 3.7 times as far away. Both then fall on the same pixels. The arithmetic is at the top of `film.py`.
