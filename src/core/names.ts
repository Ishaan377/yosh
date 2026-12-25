/**
 * Practice mode: someone points at a thing and says what it is.
 * Free transcription is poor at single short words ("Phone!" became "Thon."), so the question is turned around:
 * the camera says what it sees, and the speech model says how well the sound fits that word, compared with other everyday words.
 */

/** Words for the same thing. The AI may write "faucet" where the person says "tap". */
const FAMILIES = [
  ['phone', 'smartphone', 'mobile', 'cellphone', 'iphone'], ['tap', 'faucet'], ['cup', 'mug'], ['laptop', 'computer', 'macbook'], ['bag', 'backpack', 'handbag'], ['glasses', 'spectacles', 'eyeglasses'], ['shoe', 'shoes', 'sneaker', 'trainers', 'boot'],
  ['sofa', 'couch'], ['tv', 'television'], ['screen', 'monitor', 'display'], ['light', 'lamp', 'lights', 'bulb'], ['stove', 'cooker', 'hob', 'burner', 'cooktop'], ['fridge', 'refrigerator'], ['keys', 'key'], ['book', 'notebook'], ['plant', 'flower', 'flowers'], ['bin', 'trash'], ['bottle', 'flask'], ['pen', 'pencil', 'marker'], ['chair', 'stool'], ['picture', 'painting', 'photo'], ['headphones', 'earphones'], ['remote', 'controller'], ['hand', 'finger'], ['door'],
]
/** Everyday words that stand in for "it was something else". They all sound different from each other. */
const OTHERS = ['cup', 'phone', 'bottle', 'shoe', 'chair', 'keys', 'book', 'plant', 'glasses', 'stove', 'door', 'bag']
const NOT_THINGS = new Set(('a an the of in on with and or its his her their person persons someone something object thing item blurry dark bright plain simple single small large big little long short round square old new modern vintage ornate empty full open opened closed shut locked unlocked half partly set pair bunch pile stack piece part side top front back '
  + 'white black grey gray silver gold golden red orange yellow green blue purple pink brown beige cream clear transparent colored coloured colourful colorful metal metallic steel stainless iron chrome brass copper wooden wood plastic glass ceramic leather paper fabric cotton stone marble gas electric desk kitchen front house running water flowing unlit lit no not is are').split(' '))

/** The things in a description such as "a blue water bottle": the main word first, then other words for it. Five at most. */
export function namesIn(seen: string): string[] {
  const things = seen.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !NOT_THINGS.has(w)).reverse(), out: string[] = []
  const add = (w: string) => { if (!out.includes(w) && out.length < 5) out.push(w) }
  for (const w of things) add(w)
  for (const w of things) for (const other of FAMILIES.find((f) => f.includes(w)) ?? []) add(other)
  return out
}

export interface Comparison { phrases: string[]; /** Which word each phrase belongs to. */ owner: number[]; words: string[]; /** The first so many words are in the picture; the rest are not. */ seen: number }

const sentence = (t: string) => { const s = t.trim(); return s ? s[0]!.toUpperCase() + s.slice(1) : s }

export function compareWith(seen: string, transcript: string, misheard: string): Comparison | null {
  const mine = namesIn(seen)
  if (!mine.length) return null
  const related = new Set(mine.flatMap((w) => [w, ...(FAMILIES.find((f) => f.includes(w)) ?? [])]))
  const words = [...mine, ...OTHERS.filter((w) => !related.has(w)).slice(0, 7)], said = transcript.toLowerCase().trim(), phrases: string[] = [], owner: number[] = []
  // If more was said than the one word, that sentence is tried as well, with the word put right.
  const frame = misheard && said.includes(misheard) && said.replace(/[^a-z\s]/g, '').trim() !== misheard ? said : ''
  words.forEach((w, i) => { for (const p of [`${sentence(w)}.`, `A ${w}.`, `This is my ${w}.`, ...(frame ? [sentence(frame.replace(misheard, w))] : [])]) { phrases.push(p); owner.push(i) } })
  return { phrases, owner, words, seen: mine.length }
}

/** How much worse than the model's own best guess a word may fit, and how clearly it must beat the words that aren't in the picture. Measured with scripts/check-names.mjs. */
const SLACK = 12, CLEAR = 1.5

/** The word that was said, if it is one of the things in the picture. */
export function settle(c: Comparison, fit: readonly number[], best: number): string | null {
  const score = c.words.map((_, w) => Math.max(...fit.filter((_, i) => c.owner[i] === w))), mine = score.slice(0, c.seen), top = Math.max(...mine), rest = Math.max(...score.slice(c.seen))
  return top >= best - SLACK && top - rest >= CLEAR ? c.words[mine.indexOf(top)]! : null
}
