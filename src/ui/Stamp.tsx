/** A rubber date stamp, the kind Japanese offices use to say "checked". The last line says who agreed, so colour is never the only sign. */
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replaceAll('/', '.')
export const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** One line if it fits inside the ring, otherwise two. The size follows from how wide the circle is at that height. */
function fit(call: string): { text: string; y: number; size: number }[] {
  const room = (y: number) => 2 * Math.sqrt(84 ** 2 - (100 - y + 7) ** 2), size = (text: string, y: number, most: number) => Math.min(most, room(y) / (text.length * 0.56))
  if (call.length <= 12) return [{ text: call, y: 61, size: size(call, 61, 27) }]
  const words = call.split(' '), off = (n: number) => Math.abs(words.slice(0, n).join(' ').length - call.length / 2)
  const cut = words.map((_, i) => i).slice(1).sort((a, b) => off(a) - off(b))[0] ?? 1
  return [{ text: words.slice(0, cut).join(' '), y: 45 }, { text: words.slice(cut).join(' '), y: 66 }].filter((l) => l.text).map((l) => ({ ...l, size: size(l.text, l.y, 20) }))
}

export function Stamp({ call, at, agreed, land }: { call: string; at: number; agreed: boolean; land?: boolean }) {
  return (
    <svg className={`stamp${agreed ? '' : ' alone'}${land ? ' lands' : ''}`} viewBox="0 0 200 200" role="img" aria-label={`${call}, stamped ${clock(at)}, ${agreed ? 'the camera agreed' : 'on your word'}`}>
      <circle cx="100" cy="100" r="93" strokeWidth="9" /><path d="M13 76H187M13 124H187" strokeWidth="5" />
      {fit(call).map((l) => <text key={l.y} x="100" y={l.y} fontSize={l.size}>{l.text}</text>)}
      <text x="100" y="98" fontSize="20">{day(at)}</text><text x="100" y="118" fontSize="20">{clock(at)}</text>
      <text x="100" y="159" fontSize={agreed ? 33 : 24}>{agreed ? 'ヨシ!' : 'My word'}</text>
    </svg>
  )
}
