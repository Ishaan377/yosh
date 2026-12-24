/** The rule we first used on Google's MediaPipe hand landmarks. Kept only to compare it with our own model. */
export interface Point { x: number; y: number; z?: number }

const WRIST = 0
const INDEX = [5, 6, 7, 8] as const
const OTHERS = [[9, 10, 12], [13, 14, 16], [17, 18, 20]] as const

const minus = (a: Point, b: Point) => [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)] as const
const dist = (a: Point, b: Point) => Math.hypot(...minus(a, b))
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Angle at b in degrees: 180 means the three joints lie on a straight line. */
function angle(a: Point, b: Point, c: Point): number {
  const u = minus(a, b), v = minus(c, b), n = Math.hypot(...u) * Math.hypot(...v)
  if (n === 0) return 0
  return (Math.acos(Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n))) * 180) / Math.PI
}

/** Give this the tracker's 3D "world" landmarks, so a finger aimed away from the camera still counts. */
export function isPointing(hand: readonly Point[]): boolean {
  if (hand.length < 21) return false
  const at = (i: number) => hand[i]!
  const wrist = at(WRIST)
  const straight = angle(at(INDEX[0]), at(INDEX[1]), at(INDEX[3])) > 150
  const reaches = dist(at(INDEX[3]), wrist) > dist(at(INDEX[1]), wrist) * 1.05
  /** Below 1 the fingertip is folded back past its middle joint; well above 1 the finger is up. */
  const [middle, ring, pinky] = OTHERS.map(([, pip, tip]) => dist(at(tip), wrist) / dist(at(pip), wrist)) as [number, number, number]
  return straight && reaches && middle < 1 && ring < 1.05 && pinky < 1.12
}
