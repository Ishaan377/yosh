/** Reads our pointing model, which draws two small heat maps: one bright at a pointing fingertip, one at its knuckle. If nobody points, both stay dark. */
export interface Spot { x: number; y: number }
export interface Pointing { score: number; tip: Spot; knuckle: Spot }

const LONG_SIDE = 384, STEP = 32
const chance = (logit: number) => 1 / (1 + Math.exp(-logit))
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** The size to shrink a camera frame to: the same shape, in the steps the model needs. */
export function fitFrame(width: number, height: number): { width: number; height: number } {
  const k = LONG_SIDE / Math.max(width, height), snap = (v: number) => Math.max(STEP, Math.round((v * k) / STEP) * STEP)
  return { width: snap(width), height: snap(height) }
}

/** The brightest cell of one map, moved towards its brighter neighbours. Positions run from 0 to 1. */
function peak(logits: Float32Array, start: number, w: number, h: number): Spot & { score: number } {
  let best = start
  for (let i = start; i < start + w * h; i++) if (logits[i]! > logits[best]!) best = i
  const cx = (best - start) % w, cy = Math.floor((best - start) / w)
  let sum = 0, sx = 0, sy = 0
  for (let y = Math.max(0, cy - 1); y <= Math.min(h - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) { const p = chance(logits[start + y * w + x]!); sum += p; sx += p * x; sy += p * y }
  return { score: chance(logits[best]!), x: (sx / sum + 0.5) / w, y: (sy / sum + 0.5) / h }
}

export function readMaps(logits: Float32Array, w: number, h: number): Pointing {
  const { score, ...tip } = peak(logits, 0, w, h), knuckle = peak(logits, w * h, w, h)
  return { score, tip, knuckle: { x: knuckle.x, y: knuckle.y } }
}

/** The spot a little beyond the fingertip, which is what the person means. */
export const pointTarget = (tip: Spot, knuckle: Spot): Spot => ({ x: clamp(tip.x + (tip.x - knuckle.x) * 0.35), y: clamp(tip.y + (tip.y - knuckle.y) * 0.35) })

/** How sure the model must be to start counting a point, and to keep counting it. Set from the test photos. */
export const START_AT = 0.3
export const KEEP_AT = 0.15

/** Turns one answer per picture into a steady finger: a clear start, some patience with weak pictures, and no jitter. */
export function createPointingSense(): (p: Pointing) => Spot | null {
  let last: Spot | null = null
  return (p) => {
    if (p.score < (last ? KEEP_AT : START_AT)) return (last = null)
    const now = pointTarget(p.tip, p.knuckle), moved = last ? Math.hypot(now.x - last.x, now.y - last.y) : 1
    const pull = moved > 0.12 ? 1 : 0.55
    return (last = last ? { x: last.x + (now.x - last.x) * pull, y: last.y + (now.y - last.y) * pull } : now)
  }
}
