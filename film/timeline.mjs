// Works out when everything happens, from the length of each spoken line and the marks in the recordings.
// node film/timeline.mjs <folder with lines.json, voice/ and shots/>
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2], J = (f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), len = J('voice/len.json'), text = Object.fromEntries(J('lines.json')), marks = (n) => J(`shots/${n}/times.json`).marks
const home = marks('home'), flames = marks('flames'), slip = marks('slip'), own = marks('own'), test = marks('test')
/** Seconds of each rendered shot, as in studio/film.py. */
const REEL = { flame: 12.2, cab: 403 / 30, hall: 6.6, out: 8.2 }
const cues = [], scenes = [], clips = [], sounds = []; let t = 0
const say = (id, gap = 0.35) => { t += gap; cues.push({ id, start: +t.toFixed(2), end: +(t + len[id]).toFixed(2), text: text[id] }); t += len[id] }
const scene = (name, body, before = 0.3, after = 0.45) => { const start = t; t += before; body(start); t += after; scenes.push({ name, start: +start.toFixed(3), end: +t.toFixed(3) }) }
const play = (name, from, to, at = t) => clips.push({ name, from: +from.toFixed(2), start: +at.toFixed(2), end: +(at + to - from).toFixed(2) })
const cue = (sound, at) => sounds.push({ sound, at: +at.toFixed(2) })
/** Puts the spoken call into the recording: the app reacts about 0.75 s after the last sound. */
const call = (id, look, from, at) => { const start = at + (look - 0.75 - len[id]) - from; cues.push({ id, start: +start.toFixed(2), end: +(start + len[id]).toFixed(2), text: text[id], own: true }) }

scene('hook', (s) => { cue('door', s + 1.17); t = s + 1.7; say('n1', 0); say('n2', 0.45); t = s + REEL.flame }, 0, 0)
// Back to the stove, back to the door, and again, faster and faster.
scene('who', () => { say('n18', 0.3); t += 0.35; const back = t; say('n19', 0.15); for (const d of [0, 1.2, 2.2, 3, 3.6, 4.1, 4.5]) cue('tick', back + d) }, 0, 0.7)
scene('trains', (s) => { say('n3', 0.2); cues.push({ id: 'u8', start: s + 11.25, end: s + 11.25 + len.u8, text: text.u8, own: true }); cue('point', s + 3.2); cue('point', s + 10.7); t = s + REEL.cab }, 0, 0)
scene('title', (s) => { cue('chime', s); say('n4', 0.75); t = Math.max(t + 0.5, s + REEL.hall) }, 0, 0)
scene('run', () => {
  // The phone waits, camera on, while the narrator explains. Then the first stop plays in real time.
  const from = Math.max(home.ring1 + 0.2, home.look1 - len.u1 - 1.3); play('home', from, from + 0.01); say('n5', 0.3); t += 0.25
  play('home', from, home.stamp1 + 1.6); call('u1', home.look1, from, t); cue('point', t + 0.05); cue('stamp', t + home.stamp1 - from); t += home.stamp1 + 1.6 - from
  for (const [i, u] of [[2, 'u2'], [3, 'u3'], [4, 'u4']]) {
    // The narrator finishes before the next call begins.
    const wait = i === 2 ? len.n6 + 0.15 : 0, f = Math.max(home[`stamp${i - 1}`] + 1.7, home[`look${i}`] - 0.75 - len[u] - 0.35 - wait), to = home[`stamp${i}`] + 1.15, lead = home[`look${i}`] - 0.75 - len[u] - f
    if (i === 2) { const s = t; say('n6', Math.max(0, lead - len.n6 - 0.15)); if (lead < len.n6 + 0.15) { const hold = len.n6 + 0.15 - lead; play('home', f, f + 0.01, s); t = s + hold } else t = s }
    play('home', f, to); call(u, home[`look${i}`], f, t); cue('stamp', t + home[`stamp${i}`] - f); t += to - f
  }
  play('home', home.ticket + 0.2, home.ticket + 2.9); cue('depart', t); t += 2.7
}, 0.2, 0)
scene('wrong', () => {
  let f = flames.look - 0.75 - len.u5 - 0.9, to = flames.stop + 2.6; play('flames', f, f + 0.01); say('n7', 0.2); t += 0.25; play('flames', f, to); call('u5', flames.look, f, t); cue('stop', t + flames.stop - f); t += to - f - 1.7; say('n8', 0)
  f = slip.stop - 0.75 - len.u6 - 0.5; to = slip.stop + 1.9; play('slip', f, to, t + 0.1); t += 0.1; call('u6', slip.stop, f, t); cue('stop', t + slip.stop - f); t += to - f
}, 0.1, 0)
scene('rule', () => say('n9'), 0.35, 0.7)
scene('finger', () => { say('n10'); say('n11', 0.4) }, 0.3, 0.6)
scene('model', () => { say('n12'); say('n13', 0.4) }, 0.3, 1.0)
scene('own', () => { const at = t; say('n14', 0.4); play('own', own.type, own.typed + 0.5, at); const a = at + own.typed + 0.5 - own.type; play('own', own.line - 0.35, own.line + 5, a); t = Math.max(t, a + 3.6) }, 0.1, 0.4)
scene('test', (s) => { play('test', test.start - 0.3, test.verdict + 3.4, s); for (let i = 0; i < 14; i++) cue('tick', s + 0.3 + (test.verdict - test.start) * (i / 14)); cue('stop', s + test.verdict - test.start + 0.3); say('n17', 0.2); t = Math.max(t, s + test.verdict - test.start + 0.3 + 3) }, 0, 0.2)
scene('later', () => { const at = t; say('n15', 0.3); const show = t - len.n15 * 0.36; play('home', home.home + 0.35, home.proof - 0.1, at); play('home', home.proof - 0.1, home.proof + 3.4, Math.max(show, at + home.proof - 0.45 - home.home)) }, 0.15, 0.9)
scene('end', (s) => { say('n16', 0.45); cues.push({ id: 'u7', start: s + 3.3, end: s + 3.3 + len.u7, text: text.u7, own: true }); cue('latch', s + 4.7); cue('open', s + 5.0); t = s + REEL.out; cue('depart', t + 0.1); t += 5 }, 0, 0)
cues.sort((a, b) => a.start - b.start); writeFileSync(`${dir}/timeline.json`, JSON.stringify({ length: +t.toFixed(2), cues, scenes, clips, sounds }, null, 1)); console.log(`${t.toFixed(1)} s`, scenes.map((s) => `${s.name} ${s.start.toFixed(1)}`).join(', '))
