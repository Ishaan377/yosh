import type { Spot } from './pointer.ts'

/** A still of what the camera sees, with a ring on the spot being pointed at. */
export function snapshot(video: HTMLVideoElement, target: Spot, longest: number, ring: boolean): string {
  const scale = Math.min(1, longest / Math.max(video.videoWidth, video.videoHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(video.videoWidth * scale); c.height = Math.round(video.videoHeight * scale)
  const g = c.getContext('2d')!
  g.drawImage(video, 0, 0, c.width, c.height)
  if (ring) {
    const r = Math.min(c.width, c.height) * 0.14, x = target.x * c.width, y = target.y * c.height
    for (const [w, colour] of [[7, '#16233f'], [3.5, '#ffc91f']] as const) { g.lineWidth = w; g.strokeStyle = colour; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke() }
  }
  return c.toDataURL('image/jpeg', 0.82)
}

export interface Look { verdict: 'yes' | 'no' | 'unsure' | 'failed'; seen: string }

export async function lookAt(image: string, claim: string, kind: 'check' | 'name' = 'check'): Promise<Look> {
  try {
    const res = await fetch('/api/look', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image, claim, kind }), signal: AbortSignal.timeout(12_000) })
    if (!res.ok) return { verdict: 'failed', seen: '' }
    return (await res.json()) as Look
  } catch {
    return { verdict: 'failed', seen: '' }
  }
}

const nameOf = (e: unknown) => (e instanceof DOMException ? e.name : '')

/** The microphone is missing or busy. Then the camera is tried alone, and the person taps the call instead of saying it. */
export const withoutVoice = (e: unknown): boolean => ['NotFoundError', 'NotReadableError', 'OverconstrainedError'].includes(nameOf(e))

/** What went wrong with the camera, and what to do about it. */
export function cameraProblem(e: unknown, voice: boolean, available: boolean): string {
  if (!available) return 'This browser can’t open the camera. If you came here from another app, open this page in Chrome or Safari.'
  switch (nameOf(e)) {
    case 'NotAllowedError': return `The camera${voice ? ' and the microphone are' : ' is'} blocked. Tap the icon beside the web address, allow ${voice ? 'them' : 'it'}, then try again.`
    case 'NotFoundError': return voice ? 'No microphone or camera was found. If you have a camera, use the camera only, and tap instead of talking.' : 'No camera was found on this device. You can still watch the sample run.'
    default: return 'The camera didn’t start. Close other apps that use it, then try again.'
  }
}
