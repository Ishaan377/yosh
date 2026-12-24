import { useEffect, useRef } from 'react'

/** Drag between a driver's cab and a hallway. Both pictures were rendered so that the rails, the signal and the hand fall on the same pixels. */
export function TrainToHome() {
  const box = useRef<HTMLDivElement>(null)
  // The lamp moves by itself once, when it comes into view, to show that it can.
  useEffect(() => {
    const el = box.current!, watch = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { el.classList.add('nudge'); watch.disconnect() } }, { threshold: 0.65 })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const move = (to: string) => { box.current?.classList.remove('nudge'); box.current?.style.setProperty('--cut', `${to}%`) }
  return (
    <div className="cut" ref={box}>
      <img src="/art/cut-home.webp" alt="" loading="lazy" width="1920" height="1080" />
      <img className="cut-train" src="/art/cut-train.webp" alt="From a train driver’s cab, a white-gloved hand points at a green signal beside the track. In the other half, the same hand, signal and rails are in a hallway at home." loading="lazy" width="1920" height="1080" />
      <span className="cut-line" aria-hidden="true"><img src="/art/bulb-green.webp" alt="" /></span>
      <input type="range" min="2" max="98" defaultValue="56" step="0.5" aria-label="Slide from the hallway to the train" onInput={(e) => move(e.currentTarget.value)} />
    </div>
  )
}
