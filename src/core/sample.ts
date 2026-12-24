/** The sample run: short recordings that stand in for the camera and microphone. Everything after that is the real app. */
const CLIPS: Record<string, readonly string[]> = { stove: ['flames', 'stove'], tap: ['tap'], lamp: ['lamp'], door: ['door'] }

/** Which recording plays at a stop. The first look at the stove goes wrong on purpose. */
export function clipFor(station: string, looks: number): string {
  const list = CLIPS[station] ?? CLIPS.stove!
  return list[Math.min(looks, list.length - 1)]!
}
