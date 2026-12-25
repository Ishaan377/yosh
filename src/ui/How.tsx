import { Bar } from './Bar.tsx'
import { OwnEyes } from './OwnEyes.tsx'
import { RESULTS as R } from './results.ts'

const SIGNALS = [
  { name: 'Point', text: 'A small model that we trained ourselves finds your pointing finger. It runs on your device, about ten times a second.' },
  { name: 'Say', text: 'A speech model, also on your device, compares the sound with the call you should be making and with its dangerous opposite. “Stove on” must never pass for “stove off”.' },
  { name: 'See', text: 'One photo, with a ring on the spot you pointed at, goes to a vision model on Adaption. It answers yes, no or unsure.' },
]

export function How() {
  return (
    <main>
      <Bar here="how" />
      <article className="page doc">
        <h1>Why Yosh exists</h1>
        <p className="lead">Everybody forgets whether they did the thing they do every day. Yosh is built for that one moment.</p>
        <section>
          <h2>The problem</h2>
          <div>
            <p>With a routine, your memory has to tell <a href="https://doi.org/10.1186/1471-244X-3-9">meaning to do it from having done it</a>. If you lock the door on autopilot, there’s hardly anything to remember.</p>
            <p>So people go back and check. When researchers had students check a real stove again and again, their memory of it <a href="https://doi.org/10.1016/j.brat.2005.02.005">became less vivid, and they trusted it less</a>. An <a href="https://doi.org/10.1016/s0005-7967(02)00012-8">earlier study</a> with a stove on a screen found the same.</p>
            <p>For some people that’s every day. <a href="https://www.cdc.gov/adhd/signs-symptoms/index.html">Forgetting the details of daily routines</a> is one of the signs of ADHD. That’s why Yosh asks for one check you can’t do half asleep, and keeps the answer for later. It hasn’t been tested as a treatment for anything.</p>
          </div>
        </section>
        <section>
          <h2>Where the idea comes from</h2>
          <div>
              <img className="doc-pic" src="/art/cut-train.webp" alt="A train driver’s view: a white-gloved hand points at a green signal beside the track." loading="lazy" width="1920" height="1080" />
            <p>Japanese railway crews began calling signals aloud over a century ago, and added pointing in the late 1920s. Japan’s Railway Technical Research Institute found that errors fall to one-sixth (<a href="https://www.nippon.com/en/japan-topics/g02575/">Nippon.com</a>). “Yosh!” is what people often shout in Japan when a check is done: all good!</p>
            <p>An earlier project by <a href="https://github.com/yorifuji/YubisashiClassifier">yorifuji</a> detected the pointing gesture with an Apple Watch.</p>
          </div>
        </section>
        <section>
          <h2>How it checks</h2>
          <div><p>Three signals have to agree before you get a stamp. You give two of them. The AI only ever gives the third.</p></div>
        </section>
        <ul className="signals">{SIGNALS.map((s) => <li key={s.name}><img src="/art/bulb-green.webp" alt="" width="84" height="84" /><div><h2>{s.name}</h2><p>{s.text}</p></div></li>)}</ul>
        <section>
          <h2>What the AI is allowed to do</h2>
          <div>
            <p>If it sees a flame or an open door, it stops you. If it’s unsure, slow or offline, it says so, and the stamp shows that the check is yours alone. It can’t stamp anything you didn’t point at and call. If it’s wrong, you can overrule it, and the record says that you did.</p>
          </div>
        </section>
        <section>
          <h2>Why we trained our own model</h2>
          <div>
            <p>We started with Google’s hand tracker. It’s good at hands that face the camera. But when you point, the camera sees your hand from behind, the way you do. In {R.point.photos} real photos taken from the pointer’s own eyes, it placed the fingertip correctly in {R.point.stock}, even on its most lenient setting. Ours does it in <strong>{R.point.ours}</strong>.</p>
            <OwnEyes />
            <p>We had no such photos to learn from, so we made our own: 63,000 pictures of a 3D hand, with random skin tones, sleeves, light and angles, over everyday scenes. Some are dark and grainy, and many show the shadow of the finger too, so it learns to follow the finger and not the shadow. The real photos were only ever used for testing. That’s one picture at a time; your camera gives it ten tries a second.</p>
          </div>
        </section>
        <section>
          <h2>How often is it wrong?</h2>
          <div>
            <p>We tested every part on 24 December 2026, before anyone used it.</p>
            <div className="scroll-x">
              <table>
                <thead><tr><th scope="col">Test</th><th scope="col">Result</th></tr></thead>
                <tbody>
                  <tr><td>Photos of something unsafe (flame, running tap, open door) that it called safe</td><td><strong>{R.see.unsafePassed} of {R.see.unsafe}</strong></td></tr>
                  <tr><td>Photos of something safe that it confirmed</td><td>{R.see.safeConfirmed} of {R.see.safe}</td></tr>
                  <tr><td>Opposite calls, such as “stove on”, that it let through</td><td><strong>{R.say.oppositePassed} of {R.say.opposite}</strong></td></tr>
                  <tr><td>Correct calls it understood, half of them through loud hiss</td><td>{R.say.understood} of {R.say.calls}</td></tr>
                  <tr><td>Everyday chatter it mistook for a call</td><td>{R.say.chatterPassed} of {R.say.chatter}</td></tr>
                  <tr><td>Single words it understood in practice (transcription alone: {R.names.byTranscription})</td><td>{R.names.understood} of {R.names.clips}</td></tr>
                  <tr><td>Real first-person photos where it found the pointing finger</td><td>{R.point.ours} of {R.point.photos}</td></tr>
                  <tr><td>Single photos with nobody pointing where it saw a finger anyway (the app needs two in a row)</td><td>{R.falseAlarms.ours} of {R.falseAlarms.photos}</td></tr>
                </tbody>
              </table>
            </div>
            <p>The one it got wrong was an open doorway with a second, closed door behind it. That’s why the last word is yours. The test also caught a mistake of ours: a tap we had labelled “off” was running.</p>
            <p>The calls were spoken by {R.say.voices} computer voices, American and British, not by people. Expect real rooms and other accents to do worse.</p>
          </div>
        </section>
        <section>
          <h2>What it can’t do</h2>
          <div>
            <ul>
              <li>It can’t smell gas, feel heat or tell whether a bolt has caught. A closed door may still be unlocked.</li>
              <li>It understands calls in English only, for now.</li>
              <li>It’s a habit with a second pair of eyes. It doesn’t replace a smoke alarm or a gas detector.</li>
              <li>If checking already takes over your day, more checking may not help. A doctor can.</li>
            </ul>
          </div>
        </section>
        <section>
          <h2>Privacy</h2>
          <div>
            <p>Your finger and your voice are read in your browser and go nowhere. One photo per check is sent to Adaption’s AI service to be read, and so is the text if you ask for your own line. Yosh has no accounts and keeps nothing on a server. Your record stays in this browser and is deleted after a day.</p>
          </div>
        </section>
        <a className="btn" href="#/run">Check my home</a>
      </article>
    </main>
  )
}
