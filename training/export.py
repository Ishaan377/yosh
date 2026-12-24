"""python export.py <weights.pt> <pointer.onnx>   Writes the model for the browser and checks that it still gives the same answers."""
import sys, os, numpy as np, torch, onnxruntime as ort
from model import PointNet
src, out = sys.argv[1:3]; ck = torch.load(src, map_location="cpu"); net = PointNet(ck["size"], pretrained=False).eval(); net.load_state_dict(ck["net"])
torch.onnx.export(net, torch.rand(1, 3, 256, 320), out, input_names=["image"], output_names=["maps"], dynamic_axes={"image": {2: "height", 3: "width"}, "maps": {2: "h", 3: "w"}}, opset_version=17, dynamo=False)
s = ort.InferenceSession(out, providers=["CPUExecutionProvider"]); worst = 0
for h, w in ((256, 320), (320, 256), (192, 320), (320, 192), (288, 288)):
    x = torch.rand(1, 3, h, w)
    with torch.no_grad(): worst = max(worst, float(np.abs(s.run(None, {"image": x.numpy()})[0] - net(x).numpy()).max()))
print(f"{os.path.getsize(out) / 1e6:.1f} MB, {sum(p.numel() for p in net.parameters()) / 1e6:.2f} million weights, largest difference {worst:.5f}")
