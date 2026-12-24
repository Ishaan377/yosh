/** Cuts a live microphone stream into short phrases, so only those are sent to speech recognition. */
export interface Splitter { push(frame: Float32Array): void; reset(): void }

const loudness = (f: Float32Array) => { let s = 0; for (const v of f) s += v * v; return Math.sqrt(s / f.length) }

export function createSplitter(rate: number, onPhrase: (audio: Float32Array) => void): Splitter {
  const PRE = 0.25, QUIET = 0.45, SHORTEST = 0.18, LONGEST = 3
  let floor = 0.01, before: Float32Array[] = [], phrase: Float32Array[] | null = null, voiced = 0, quiet = 0

  const seconds = (list: Float32Array[]) => list.reduce((n, f) => n + f.length, 0) / rate
  const finish = () => {
    if (phrase && voiced >= SHORTEST) {
      const all = new Float32Array(phrase.reduce((n, f) => n + f.length, 0))
      let at = 0
      for (const f of phrase) { all.set(f, at); at += f.length }
      onPhrase(all)
    }
    phrase = null; voiced = 0; quiet = 0; before = []
  }

  return {
    push(frame) {
      const f = frame.slice(), level = loudness(f), dt = f.length / rate
      const loud = level > Math.max(0.012, floor * 2.6)
      if (!phrase) {
        // Follow the room: quickly down to a quieter level, slowly up to a louder one.
        floor += (level - floor) * (level < floor ? 0.3 : 0.06)
        before.push(f)
        while (seconds(before) > PRE) before.shift()
        if (loud) { phrase = before; before = []; voiced = dt }
        return
      }
      phrase.push(f)
      if (loud) { voiced += dt; quiet = 0 } else quiet += dt
      if (quiet >= QUIET || seconds(phrase) >= LONGEST) finish()
    },
    reset() { phrase = null; before = []; voiced = 0; quiet = 0 },
  }
}
