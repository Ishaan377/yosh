/** Short synthesised cues. Off until someone taps, and easy to mute. */
let ctx: AudioContext | undefined
let muted = false
try { muted = localStorage.getItem('yosh-muted') === '1' } catch { /* storage is blocked: start with sound */ }

export const isMuted = () => muted
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem('yosh-muted', m ? '1' : '0') } catch { /* then it holds until the page closes */ } }

function tone(at: number, hz: number, len: number, type: OscillatorType, gain: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.value = hz
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + len + 0.05)
}

export function play(cue: 'point' | 'stamp' | 'stop' | 'depart') {
  if (muted) return
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    const t = ctx.currentTime + 0.01
    if (cue === 'point') tone(t, 880, 0.09, 'triangle', 0.1)
    if (cue === 'stamp') { tone(t, 150, 0.16, 'square', 0.12); tone(t + 0.09, 988, 0.3, 'triangle', 0.13); tone(t + 0.19, 1319, 0.4, 'triangle', 0.13) }
    if (cue === 'stop') { tone(t, 233, 0.28, 'sawtooth', 0.1); tone(t + 0.3, 196, 0.4, 'sawtooth', 0.1) }
    if (cue === 'depart') [659, 784, 988, 880, 1175, 988, 1319].forEach((hz, i) => tone(t + i * 0.17, hz, 0.42, 'triangle', 0.12))
  } catch { /* sound is never essential */ }
}
