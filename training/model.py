"""A small network that finds a pointing index finger. Two heat maps come out: one peaks at the fingertip, one at its knuckle.
If nobody is pointing, both stay dark, so one number answers "is someone pointing?" and "where?"."""
import torch, torch.nn as nn, torch.nn.functional as F
from torchvision.models import mobilenet_v3_small, mobilenet_v3_large


def sep(i, o):  # a cheap 5x5 convolution
    return nn.Sequential(nn.Conv2d(i, i, 5, padding=2, groups=i, bias=False), nn.BatchNorm2d(i), nn.Conv2d(i, o, 1, bias=False), nn.BatchNorm2d(o), nn.ReLU(inplace=True))


class PointNet(nn.Module):
    CUTS = {"small": ((2, 4, 9, 12), (16, 24, 48, 96)), "large": ((4, 7, 13, 16), (24, 40, 112, 160))}

    def __init__(self, size="small", width=48, pretrained=True):
        super().__init__()
        make = {"small": mobilenet_v3_small, "large": mobilenet_v3_large}[size]
        features = make(weights="DEFAULT" if pretrained else None).features
        cuts, ch = self.CUTS[size]
        self.stages = nn.ModuleList(); a = 0
        for b in cuts: self.stages.append(features[a:b]); a = b
        self.side = nn.ModuleList(nn.Sequential(nn.Conv2d(c, width, 1, bias=False), nn.BatchNorm2d(width)) for c in ch)
        self.mix = nn.ModuleList(sep(width, width) for _ in range(4))
        self.head = nn.Sequential(sep(width, width), nn.Conv2d(width, 2, 1))
        nn.init.constant_(self.head[1].bias, -4.6)
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406])[None, :, None, None]); self.register_buffer("std", torch.tensor([0.229, 0.224, 0.225])[None, :, None, None])

    def forward(self, x):  # x: RGB from 0 to 1, sides divisible by 32
        x = (x - self.mean) / self.std; found = []
        for s in self.stages: x = s(x); found.append(x)
        y = self.mix[3](self.side[3](found[3]))
        for i in (2, 1, 0):
            y = self.mix[i](F.interpolate(y, scale_factor=2.0, mode="nearest") + self.side[i](found[i]))
        return self.head(y)  # logits, a quarter of the input size


def read(logits):
    """Peak score and position (0 to 1) for each map, refined between cells."""
    p = logits.sigmoid(); n, c, h, w = p.shape; best, at = p.flatten(2).max(2); y, x = at // w, at % w
    pad = F.pad(p, (1, 1, 1, 1)); nn_, cc = torch.meshgrid(torch.arange(n, device=p.device), torch.arange(c, device=p.device), indexing="ij")
    win = torch.stack([pad[nn_, cc, y + dy, x + dx] for dy in range(3) for dx in range(3)], -1).view(n, c, 3, 3); s = win.sum((2, 3)) + 1e-6
    off = torch.arange(3, device=p.device) - 1.0; fx = (win.sum(2) * off).sum(2) / s; fy = (win.sum(3) * off).sum(2) / s
    return best, torch.stack([(x + fx + 0.5) / w, (y + fy + 0.5) / h], -1)
