/** The same gesture twice: the way hand trackers are taught, and the way a phone sees it when you point. */
export function OwnEyes() {
  return (
    <div className="pair">
      <figure><img src="/art/hand-front.webp" alt="A hand facing the camera, one finger up." loading="lazy" width="960" height="720" /><figcaption>Hand trackers learn from hands like this one.</figcaption></figure>
      <figure><img src="/art/hand-own.webp" alt="The same gesture seen by its owner. The finger almost disappears behind the hand and the sleeve." loading="lazy" width="960" height="720" /><figcaption>When you point, your phone sees this.</figcaption></figure>
    </div>
  )
}
