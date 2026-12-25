/** Reads our pointing model, which draws two small heat maps: one bright at a pointing fingertip, one at its knuckle. If nobody points, both stay dark. */
export interface Spot { x: number; y: number }
export interface Tip extends Spot { score: number }
/** What one picture shows. `tips` are all the spots that look like a fingertip, the clearest first: the finger, but sometimes also its shadow. */
export interface Pointing { score: number; tip: Spot; knuckle: Spot; tips: Tip[] }

const LONG_SIDE = 384, STEP = 32
const chance = (logit: number) => 1 / (1 + Math.exp(-logit))
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** The size to shrink a camera frame to: the same shape, in the steps the model needs. */
export function fitFrame(width: number, height: number): { width: number; height: number } {
  const k = LONG_SIDE / Math.max(width, height), snap = (v: number) => Math.max(STEP, Math.round((v * k) / STEP) * STEP)
  return { width: snap(width), height: snap(height) }
}

/** The place of one bright cell, moved towards its brighter neighbours. Positions run from 0 to 1. */
function place(logits: Float32Array, start: number, cell: number, w: number, h: number): Tip {
  const cx = cell % w, cy = Math.floor(cell / w)
  let sum = 0, sx = 0, sy = 0
  for (let y = Math.max(0, cy - 1); y <= Math.min(h - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) { const p = chance(logits[start + y * w + x]!); sum += p; sx += p * x; sy += p * y }
  return { score: chance(logits[start + cell]!), x: (sx / sum + 0.5) / w, y: (sy / sum + 0.5) / h }
}

const FAINT = -3.2 // about 4%: anything darker is not worth a look
/** The brightest spots of one map, at least three cells apart. There is always one. */
function peaks(logits: Float32Array, start: number, w: number, h: number, most: number): Tip[] {
  const found: number[] = []
  for (let n = 0; n < most; n++) {
    let best = -1
    for (let i = 0; i < w * h; i++) {
      if (best >= 0 && logits[start + i]! <= logits[start + best]!) continue
      if (n > 0 && (logits[start + i]! < FAINT || found.some((f) => Math.max(Math.abs((f % w) - (i % w)), Math.abs(Math.floor(f / w) - Math.floor(i / w))) < 4))) continue
      best = i
    }
    if (best < 0) break
    found.push(best)
  }
  return found.map((f) => place(logits, start, f, w, h))
}

export function readMaps(logits: Float32Array, w: number, h: number): Pointing {
  const tips = peaks(logits, 0, w, h, 3), { score, x, y } = tips[0]!, knuckle = peaks(logits, w * h, w, h, 1)[0]!
  return { score, tip: { x, y }, knuckle: { x: knuckle.x, y: knuckle.y }, tips }
}

/** The spot a little beyond the fingertip, which is what the person means. */
export const pointTarget = (tip: Spot, knuckle: Spot): Spot => ({ x: clamp(tip.x + (tip.x - knuckle.x) * 0.35), y: clamp(tip.y + (tip.y - knuckle.y) * 0.35) })

/** How sure the model must be to start counting a point, and to keep counting it. Set from the test photos. */
export const START_AT = 0.3
export const KEEP_AT = 0.15

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

/** Follows a value the way a hand moves: very calm while it rests, quick when it goes somewhere (the "one euro" filter, Casiez et al., 2012). */
function calm(rest: number, eager: number): (v: Spot, ms: number) => Spot {
  let at: Spot | null = null, speed = 0
  const pull = (hz: number, s: number) => 1 / (1 + 1 / (2 * Math.PI * hz * s))
  return (v, ms) => {
    if (!at) return (at = v)
    const s = Math.min(0.25, Math.max(0.01, ms / 1000)); speed += pull(1.2, s) * (apart(v, at) / s - speed)
    const k = pull(rest + eager * Math.max(0, speed - 0.2), s)
    return (at = { x: at.x + (v.x - at.x) * k, y: at.y + (v.y - at.y) * k })
  }
}

const NEAR = 0.13 // a hand rarely moves further than this from one picture to the next
const LOST_AFTER = 380 // milliseconds without a finger
const MOVED_AFTER = 3 // pictures in the new place
const BETTER_AFTER = 5 // pictures in which another spot was clearly the better finger

/**
 * Turns one answer per picture into a steady finger.
 * It takes two pictures to believe in a finger. After that a bad picture is forgiven, and a spot far away, such as a shadow, has to stay before the ring goes there.
 */
export function createPointingSense(): (p: Pointing, now: number) => Spot | null {
  let better = 0, tip: Spot | null = null, first: Spot | null = null, away: { at: Spot; seen: number } | null = null, seenAt = 0, last = 0
  let still = calm(0.36, 9), root = calm(0.3, 7), out: Spot | null = null
  const begin = (p: Pointing, at: Spot) => { still = calm(0.36, 9); root = calm(0.3, 7); tip = at; away = null; out = pointTarget(still(at, 0), root(p.knuckle, 0)) }
  return (p, now) => {
    const ms = now - last; last = now
    if (!tip) {
      if (p.score < START_AT) { first = null; return null }
      if (first && apart(first, p.tip) < NEAR * 1.3) { begin(p, p.tip); seenAt = now; first = null; return out }
      first = p.tip; return null
    }
    const here = tip, close = p.tips.filter((c) => c.score >= KEEP_AT && apart(c, here) < NEAR + 0.0009 * ms).sort((a, b) => b.score * (1 - apart(b, here)) - a.score * (1 - apart(a, here)))[0]
    const rival = p.tips.find((c) => apart(c, here) > NEAR * 1.6)
    better = close && rival && rival.score > close.score + 0.25 ? better + 1 : 0
    if (better >= BETTER_AFTER) { better = 0; begin(p, p.tip); seenAt = now; return out }
    if (close) {
      tip = { x: close.x, y: close.y }; seenAt = now; away = null
      // The knuckle belongs to the clearest tip. If that one is somewhere else, the old direction is better than a wrong one.
      const mine = apart(close, p.tip) < 0.02, smooth = still(tip, ms), knuckle = mine ? root(p.knuckle, ms) : null
      out = knuckle ? pointTarget(smooth, knuckle) : { x: clamp(out!.x + (tip.x - here.x)), y: clamp(out!.y + (tip.y - here.y)) }
      return out
    }
    if (p.score >= START_AT) {
      away = away && apart(away.at, p.tip) < NEAR * 1.3 ? { at: p.tip, seen: away.seen + 1 } : { at: p.tip, seen: 1 }
      if (away.seen >= MOVED_AFTER) { begin(p, p.tip); seenAt = now; return out }
    } else away = null
    if (now - seenAt > LOST_AFTER) { tip = first = away = out = null }
    return out
  }
}
