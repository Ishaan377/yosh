/** A station name board: the stop you are at, and its neighbours. */
export function Sign({ name, prev, next, step, total }: { name: string; prev?: string; next?: string; step?: number; total?: number }) {
  return (
    <div className="sign">
      <p className="sign-name">{name}</p>
      <div className="sign-band"><span className="sign-here" /></div>
      <div className="sign-near"><span>{prev ?? ''}</span>{total ? <span className="sign-count">{step} of {total}</span> : null}<span>{next ?? ''}</span></div>
    </div>
  )
}
