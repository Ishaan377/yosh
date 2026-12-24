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
