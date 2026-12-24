/**
 * One pointing-and-calling check, as a pure state machine.
 * The rule that matters: the camera can stop you, but it can never stamp anything by itself.
 */
import type { Call } from './call.ts'
import type { Spot } from './pointer.ts'

export type Verdict = 'yes' | 'no' | 'unsure' | 'failed'

export type CheckEvent =
  | { type: 'point'; on: boolean; t: number; target: Spot }
  | { type: 'heard'; call: Call; t: number }
  | { type: 'look'; attempt: number; verdict: Verdict; seen: string; t: number }
  | { type: 'again' }
  | { type: 'overrule' }

export interface CheckState {
  phase: 'ready' | 'looking' | 'stamped' | 'stopped'
  attempt: number
  holdFrom?: number
  pointedAt?: number
  calledAt?: number
  target?: Spot
  agreed?: boolean
  overruled?: boolean
  reason?: 'said' | 'seen'
  seen?: string
}

/** A finger must stay up this long to count, and a point or a call is forgotten after this long. */
export const HOLD_MS = 350
export const FORGET_MS = 4000

export const start = (attempt = 0): CheckState => ({ phase: 'ready', attempt })

const fresh = (then: number | undefined, now: number) => then !== undefined && now - then <= FORGET_MS

function maybeLook(s: CheckState, now: number): CheckState {
  return fresh(s.pointedAt, now) && fresh(s.calledAt, now) ? { ...s, phase: 'looking', attempt: s.attempt + 1 } : s
}

export function step(s: CheckState, e: CheckEvent): CheckState {
  if (e.type === 'again') return start(s.attempt)
  if (e.type === 'overrule') return s.phase === 'stopped' && s.reason === 'seen' ? { ...s, phase: 'stamped', agreed: false, overruled: true } : s
  if (e.type === 'look') {
    if (s.phase !== 'looking' || e.attempt !== s.attempt) return s
    if (e.verdict === 'no') return { ...s, phase: 'stopped', reason: 'seen', seen: e.seen }
    return { ...s, phase: 'stamped', agreed: e.verdict === 'yes', seen: e.seen }
  }
  if (s.phase !== 'ready') return s
  if (e.type === 'point') {
    if (!e.on) return { ...s, holdFrom: undefined }
    const holdFrom = s.holdFrom ?? e.t
    if (e.t - holdFrom < HOLD_MS) return { ...s, holdFrom }
    return maybeLook({ ...s, holdFrom, pointedAt: e.t, target: e.target }, e.t)
  }
  if (e.call === 'contradiction') return fresh(s.pointedAt, e.t) ? { ...s, phase: 'stopped', reason: 'said' } : s
  if (e.call === 'none') return s
  return maybeLook({ ...s, calledAt: e.t }, e.t)
}
