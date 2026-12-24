/**
 * Microphones run at 44,100 or 48,000 samples a second and the speech model wants 16,000. Some browsers refuse to do this themselves.
 * Each new sample is the average of the old ones it replaces, which also keeps high hiss from folding back into the voice.
 */
export function createResampler(from: number, to: number): (block: Float32Array) => Float32Array {
  if (from === to) return (block) => block
  const step = from / to
  let left = new Float32Array(0), at = 0
  return (block) => {
    const all = new Float32Array(left.length + block.length)
    all.set(left); all.set(block, left.length)
    const out: number[] = []
    for (; at + step <= all.length; at += step) {
      const end = at + step
      let sum = 0
      for (let i = Math.floor(at); i < end; i++) sum += all[i]! * (Math.min(i + 1, end) - Math.max(i, at))
      out.push(sum / step)
    }
    const used = Math.floor(at)
    left = all.slice(used); at -= used
    return Float32Array.from(out)
  }
}
