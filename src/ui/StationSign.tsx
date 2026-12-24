/** The same hanging station sign and two-light signal as in the rendered hallway. */
const JAPANESE: Record<string, string> = { stove: 'コンロ', tap: '蛇口', lamp: '照明', door: '玄関' }

export type Light = 'red' | 'green' | 'off'

export function Signal({ light }: { light: Light }) {
  return (
    <span className="signal" role="img" aria-label={light === 'green' ? 'Signal green' : light === 'red' ? 'Signal red' : 'Signal dark'}>
      {(['off', 'red', 'green'] as const).map((l) => <img key={l} src={`/art/signal-${l}.webp`} alt="" className={l === light || l === 'off' ? 'on' : ''} />)}
    </span>
  )
}

export function StationSign({ id, name, prev, next, light }: { id: string; name: string; prev?: string; next?: string; light: Light }) {
  return (
    <div className="sign swing" key={id + name}>
      <div className="sign-board">
        <h1 className="sign-name">{name}</h1>
        <span className="sign-jp" lang="ja" aria-hidden="true">{JAPANESE[id] ?? ''}</span>
        <span className="sign-band" />
        <span className="sign-near"><span>{prev ?? ''}</span><span>{next ?? ''}</span></span>
      </div>
      <Signal light={light} />
    </div>
  )
}
