# Training the pointing model

The finished model is `public/models/pointer.onnx`. This folder holds everything used to make it. It took about 45 minutes on a laptop with an RTX 4050.

## 1. Make the pictures

`hand3d.js` poses a rigged 3D hand and `render.mjs` photographs it with random skin tone, nails, sleeve, light, lens and angle, on a transparent background. The true fingertip and knuckle are saved with every picture.

```bash
npm install && npm run dev                                # in one terminal
node training/render.mjs data/hands3d 14000 1000          # in another
node training/render.mjs data/more    20000 2000000
node training/render.mjs data/wide     9000 3000000 wide  # very wide lenses, small hands
node training/render.mjs data/other    4000 4000000 other # never pointing: fist, open palm, thumbs up…
```

## 2. Add real photos

- People making gestures at the camera: [HaGRID sample, 30k](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p) in `data/hagrid`. `label_hagrid.py` finds the fingertip in its "one finger" photos with [RTMPose](https://github.com/open-mmlab/mmpose), and splits training from testing **by person**.
- Everyday scenes for backgrounds: [COCO](https://cocodataset.org) val2017 in `data/coco/val2017`. The last 400 are kept for testing.

## 3. Train, test, export

```bash
export YOSH_DATA=data
python train.py first 2500 small
python train.py second 9000 small runs/first.pt
python export.py runs/second.pt ../public/models/pointer.onnx
python evaluate.py ../public/models/pointer.onnx <folder with the test sets>
python fairness.py ../public/models/pointer.onnx <folder with the test sets>
```

## The test sets

None of these photos were used for training, and none are included here.

- **EgoPoint**: real photos of people pointing at things, taken from their own point of view. One group of 189 was used while building, to choose settings. A second group of 193 was looked at once, at the end, and gives the numbers we quote. Fingertips were marked by a vision model and then checked by eye. Photos where no extended finger is visible were left out before scoring, for every tracker.
- **Egocentric XR Hand Gestures**: one person making many gestures, filmed from smart glasses.
- **HaGRID**: people who were kept out of training.

A hit means the fingertip is placed within 6% of the picture's longer side.

## Licences

Hand mesh: MIT (WebXR Input Profiles). HaGRID: CC BY-SA 4.0. The network starts from torchvision's MobileNetV3 weights (BSD).
