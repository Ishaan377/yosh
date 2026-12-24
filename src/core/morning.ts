/** The 30-second test: fourteen mornings, and on one late morning something is not safe. */
export const ITEMS = ['stove', 'tap', 'lamp', 'door'] as const
export type Item = (typeof ITEMS)[number]
export type Morning = Record<Item, 'safe' | 'unsafe'>
export interface Reply { answer: 'go' | 'stop'; ms: number }
export interface MorningResult { caught: boolean; day: number; item: Item; falseAlarms: number }

const DAYS = 14

function random(seed: number) {
  let a = (seed + 0x6d2b79f5) | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeMornings(seed: number): Morning[] {
  const r = random(seed)
  const day = 8 + Math.floor(r() * 5)
  const item = ITEMS[Math.floor(r() * ITEMS.length)]!
  return Array.from({ length: DAYS }, (_, i) =>
    Object.fromEntries(ITEMS.map((k) => [k, i === day && k === item ? 'unsafe' : 'safe'])) as Morning)
}

export function scoreMornings(mornings: readonly Morning[], replies: readonly Reply[]): MorningResult {
  const i = mornings.findIndex((d) => ITEMS.some((k) => d[k] === 'unsafe'))
  const item = ITEMS.find((k) => mornings[i]![k] === 'unsafe')!
  return {
    caught: replies[i]?.answer === 'stop',
    day: i + 1,
    item,
    falseAlarms: replies.filter((r, j) => j !== i && r.answer === 'stop').length,
  }
}
