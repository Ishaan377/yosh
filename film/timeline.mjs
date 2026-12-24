// Works out when everything happens, from the length of each spoken line and the marks in the recordings.
// node film/timeline.mjs <folder with lines.json, voice/ and shots/>
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2], J = (f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), len = J('voice/len.json'), text = Object.fromEntries(J('lines.json')), shot = (n) => J(`shots/${n}/times.json`)
const home = shot('home').marks, flames = shot('flames').marks, slip = shot('slip').marks, own = shot('own').marks
const cues = [], scenes = [], clips = [], sounds = []; let t = 0
const say = (id, gap = 0.35) => { t += gap; cues.push({ id, start: +t.toFixed(2), end: +(t + len[id]).toFixed(2), text: text[id] }); t += len[id] }
const scene = (name, body, before = 0.3, after = 0.45) => { const start = t; t += before; body(); t += after; scenes.push({ name, start: +start.toFixed(2), end: +t.toFixed(2) }) }
const play = (name, from, to, at = t) => clips.push({ name, from: +from.toFixed(2), start: +at.toFixed(2), end: +(at + to - from).toFixed(2) })
const cue = (sound, at) => sounds.push({ sound, at: +at.toFixed(2) })
/** Puts the spoken call into the recording: the app reacts about 0.75 s after the last sound. */
const call = (id, look, from, at) => { const start = at + (look - 0.75 - len[id]) - from; cues.push({ id, start: +start.toFixed(2), end: +(start + len[id]).toFixed(2), text: text[id], own: true }) }

scene('hook', () => { say('n1', 0.5); say('n2', 0.5) }, 0.2, 0.7)
scene('trains', () => say('n3'), 0.4, 0.8)
scene('title', () => { cue('stamp', t + 0.25); say('n4', 0.7) })
scene('run', () => {
  const talk = t; say('n5', 0.1)
  // The first stop plays in real time, with the call landing after the narrator has finished.
  const lead = len.u1 + 0.75 + 0.3, from = home.look1 - lead - Math.max(0, t - talk - 1.2), at = talk + 1.2 - 0.3; play('home', from, home.stamp1 + 1.7, at); call('u1', home.look1, from, at); cue('point', at + home.ring1 - from > at ? at + home.ring1 - from : at + 0.5); cue('stamp', at + home.stamp1 - from)
  t = at + home.stamp1 + 1.7 - from
  for (const [i, u] of [[2, 'u2'], [3, 'u3'], [4, 'u4']]) { const f = home[`look${i}`] - 0.75 - len[u] - 0.35, to = home[`stamp${i}`] + 1.15; play('home', f, to); call(u, home[`look${i}`], f, t); cue('stamp', t + home[`stamp${i}`] - f); if (i === 2) { const s = t; t -= 0.35; say('n6'); t = s } t += to - f }
  play('home', home.ticket, home.ticket + 1.6); cue('depart', t); t += 1.6
}, 0.2, 0.2)
scene('wrong', () => {
  say('n7', 0.2); t += 0.2
  let f = flames.look - 0.75 - len.u5 - 0.5, to = flames.stop + 2.4; play('flames', f, to); call('u5', flames.look, f, t); cue('stop', t + flames.stop - f); t += to - f - 1.9; say('n8', 0)
  f = slip.stop - 0.75 - len.u6 - 0.5; to = slip.stop + 1.9; play('slip', f, to); call('u6', slip.stop, f, t); cue('stop', t + slip.stop - f); t += to - f
}, 0.2, 0.1)
scene('rule', () => say('n9'), 0.4, 0.7)
scene('finger', () => { say('n10'); say('n11', 0.4) }, 0.3, 0.7)
scene('train', () => { say('n12'); say('n13', 0.4) }, 0.3, 0.9)
scene('own', () => { const at = t; say('n14', 0.5); play('own', own.type, own.typed + 0.5, at); const a = at + own.typed + 0.5 - own.type; play('own', own.line - 0.4, own.line + Math.max(2.5, t - a + 1), a); t = Math.max(t, a + 3) }, 0.2, 0.5)
scene('later', () => { const at = t; say('n15', 0.4); const show = t - len.n15 * 0.36; play('home', home.home, home.proof - 0.1, at); play('home', home.proof - 0.1, home.proof + 3.4, Math.max(show, at + home.proof - 0.1 - home.home)) }, 0.2, 0.9)
scene('end', () => { say('n16', 0.3); cue('stamp', t + 0.5); say('u7', 0.35) }, 0.2, 3.2)
writeFileSync(`${dir}/timeline.json`, JSON.stringify({ length: +t.toFixed(2), cues, scenes, clips, sounds }, null, 1)); console.log(`${t.toFixed(1)} s`, scenes.map((s) => `${s.name} ${s.start}`).join(', '))
