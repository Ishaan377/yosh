import { BackIcon } from './icons.tsx'
import { RESULTS as R } from './results.ts'

export function How({ onBack }: { onBack: () => void }) {
  return (
    <main className="page how">
      <button className="back" onClick={onBack}><BackIcon />Back</button>
      <h1>How Yosh checks</h1>
      <p className="lead">Three signals have to agree before you get a stamp. You give two of them. The AI only ever gives the third.</p>
      <dl className="signals">
        <div><dt>Point</dt><dd>A small model that we trained ourselves finds your pointing finger. It runs on your device, about ten times a second.</dd></div>
        <div><dt>Say</dt><dd>A speech model, also on your device, compares the sound with the call you should be making and with its dangerous opposite. “Stove on” must never pass for “stove off”.</dd></div>
        <div><dt>See</dt><dd>One photo, with a ring on the spot you pointed at, goes to a vision model on Adaption. It answers yes, no or unsure.</dd></div>
      </dl>

      <h2>What the AI is allowed to do</h2>
      <p>If it sees a flame or an open door, it stops you. If it’s unsure, slow or offline, it says so, and the stamp shows that the check is yours alone. It can’t stamp anything you didn’t point at and call. If it’s wrong, you can overrule it, and the record says that you did.</p>

      <h2>Why we trained our own model</h2>
      <p>We started with Google’s hand tracker. It’s good at hands that face the camera. But when you point, the camera sees your hand from behind, the way you do. In {R.point.photos} real photos taken from the pointer’s own eyes, it placed the fingertip correctly in {R.point.stock}, even on its most lenient setting. Ours does it in <strong>{R.point.ours}</strong>.</p>
      <p>We had no such photos to learn from, so we made our own: 47,000 pictures of a 3D hand, with random skin tones, sleeves, light and angles, over everyday scenes. The real photos were only ever used for testing. That’s one picture at a time; your camera gives it ten tries a second.</p>

      <h2>How often is it wrong?</h2>
      <p>We tested every part on 24 December 2026, before anyone used it.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Test</th><th scope="col">Result</th></tr></thead>
          <tbody>
            <tr><td>Photos of something unsafe (flame, running tap, open door) that it called safe</td><td><strong>{R.see.unsafePassed} of {R.see.unsafe}</strong></td></tr>
            <tr><td>Photos of something safe that it confirmed</td><td>{R.see.safeConfirmed} of {R.see.safe}</td></tr>
            <tr><td>Opposite calls, such as “stove on”, that it let through</td><td><strong>{R.say.oppositePassed} of {R.say.opposite}</strong></td></tr>
            <tr><td>Correct calls it understood, half of them through loud hiss</td><td>{R.say.understood} of {R.say.calls}</td></tr>
            <tr><td>Everyday chatter it mistook for a call</td><td>{R.say.chatterPassed} of {R.say.chatter}</td></tr>
            <tr><td>Real first-person photos where it found the pointing finger</td><td>{R.point.ours} of {R.point.photos}</td></tr>
            <tr><td>Photos with nobody pointing where it saw a finger anyway</td><td>{R.falseAlarms.ours} of {R.falseAlarms.photos}</td></tr>
          </tbody>
        </table>
      </div>
      <p>The one it got wrong was an open doorway with a second, closed door behind it. That’s why the last word is yours. The test also caught a mistake of ours: a tap we had labelled “off” was running.</p>
      <p>The calls were spoken by {R.say.voices} computer voices, American and British, not by people. Expect real rooms and other accents to do worse.</p>

      <h2>What it can’t do</h2>
      <ul className="plain">
        <li>It can’t smell gas, feel heat or tell whether a bolt has caught. A closed door may still be unlocked.</li>
        <li>It understands calls in English only, for now.</li>
        <li>It’s a habit with a second pair of eyes. It doesn’t replace a smoke alarm or a gas detector.</li>
        <li>If checking already takes over your day, more checking may not help. A doctor can.</li>
      </ul>

      <h2>Privacy</h2>
      <p>Your finger and your voice are read in your browser and go nowhere. One photo per check is sent to Adaption’s AI service to be read, and so is the text if you ask for your own line. Yosh has no accounts and keeps nothing on a server. Your record stays in this browser and is deleted after a day.</p>

      <h2>Where the idea comes from</h2>
      <p>Japanese railway crews began calling signals aloud over a century ago, and added pointing in the late 1920s. Japan’s Railway Technical Research Institute found that errors fall to one-sixth (<a href="https://www.nippon.com/en/japan-topics/g02575/">Nippon.com</a>). “Yosh!” is what people often shout in Japan when a check is done: all good!</p>
      <p>An earlier project by <a href="https://github.com/yorifuji/YubisashiClassifier">yorifuji</a> detected the pointing gesture with an Apple Watch.</p>
      <button className="big" onClick={onBack}>Back to Yosh</button>
    </main>
  )
}
