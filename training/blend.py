"""python blend.py <a.pt> <b.pt> <share of b, 0 to 1> <out.pt>   Averages two trainings of the same network, weight by weight. The mixture often keeps what each of them is good at."""
import sys, torch
a, b, k, out = torch.load(sys.argv[1], map_location="cpu"), torch.load(sys.argv[2], map_location="cpu"), float(sys.argv[3]), sys.argv[4]
torch.save({"size": a["size"], "net": {n: (v * (1 - k) + b["net"][n] * k if v.is_floating_point() else b["net"][n]) for n, v in a["net"].items()}}, out)
