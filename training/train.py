"""python train.py <name> [steps] [small|large] [start from weights]"""
import json, math, os, sys, time
import numpy as np, torch
from torch.utils.data import DataLoader
from data import Hands
from model import PointNet

BATCH = 64


def stack(items): return torch.from_numpy(np.stack([a for a, _ in items])), torch.from_numpy(np.stack([p for _, p in items]))


def targets(pts, h, w):
    """Soft spots around the true fingertip and knuckle. Tighter for a small, distant hand."""
    n = len(pts); at = pts * torch.tensor([w, h], device=pts.device); size = (at[:, 0] - at[:, 1]).norm(dim=1); s = (0.1 * size + 0.7).clamp(0.9, 2.6)[:, None, None, None]
    c = at.floor()[..., None, None]; y = torch.arange(h, device=pts.device)[None, None, :, None]; x = torch.arange(w, device=pts.device)[None, None, None]
    ok = ((pts > 0) & (pts < 1)).all(-1)[..., None, None]
    return torch.exp(-((x - c[:, :, 0]) ** 2 + (y - c[:, :, 1]) ** 2) / (2 * s * s)) * ok


def loss_of(logits, t):
    logits = logits.float(); p = logits.sigmoid(); lp, ln = torch.nn.functional.logsigmoid(logits), torch.nn.functional.logsigmoid(-logits); hit = t > 0.999
    each = torch.where(hit, -((1 - p) ** 2) * lp, -((1 - t) ** 4) * p ** 2 * ln)
    return (each[:, 0].sum() + 0.5 * each[:, 1].sum()) / max(1, int(hit[:, 0].sum()))


def main():
    name, steps, size = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 3000, sys.argv[3] if len(sys.argv) > 3 else "small"
    dev = "cuda"  # cudnn.benchmark stays off: with five picture shapes it re-tunes for minutes
    net = PointNet(size).to(dev, memory_format=torch.channels_last)
    if len(sys.argv) > 4: net.load_state_dict(torch.load(sys.argv[4], map_location=dev)["net"])
    soft = torch.optim.swa_utils.AveragedModel(net, multi_avg_fn=torch.optim.swa_utils.get_ema_multi_avg_fn(0.992), use_buffers=True)
    opt = torch.optim.AdamW(net.parameters(), 2.5e-3, weight_decay=0.02); plan = torch.optim.lr_scheduler.OneCycleLR(opt, 2.5e-3, total_steps=steps, pct_start=0.08)
    load = DataLoader(Hands(steps * BATCH, seed=int(time.time()) % 9999, batch=BATCH), BATCH, num_workers=9, collate_fn=stack, pin_memory=True, prefetch_factor=6)
    began, run = time.time(), 0.0
    for i, (x, pts) in enumerate(load):
        x = x.to(dev, non_blocking=True).permute(0, 3, 1, 2).float().div(255).to(memory_format=torch.channels_last); pts = pts.to(dev, non_blocking=True)
        with torch.autocast("cuda", dtype=torch.bfloat16): out = net(x)  # 8 times faster here than the default half precision
        loss = loss_of(out, targets(pts, *out.shape[2:])); opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 5.0); opt.step(); plan.step()
        if i % 4 == 0: soft.update_parameters(net)
        run = loss.item() if i == 0 else run * 0.98 + loss.item() * 0.02
        if (i + 1) % (25 if i < 100 else 250) == 0: print(f"step {i + 1}/{steps} loss {run:.3f} {(i + 1) * BATCH / (time.time() - began):.0f} pictures/s", flush=True)
        if (i + 1) % 1000 == 0 or i + 1 == steps: os.makedirs("runs", exist_ok=True); torch.save({"net": soft.module.state_dict(), "size": size}, f"runs/{name}.pt")
    print("done", round(time.time() - began), "s")


if __name__ == "__main__": main()
