// For players who already know some Chinese: each chapter can be checked, and known words go straight onto the shelf.
import { wordsIn, WORDS, CHAPTERS, type Word } from './content'
import { DAY } from './srs'
import { distractors } from './shift'
import { shuffle, type Rng } from './rng'
import { known, type Save } from './state'

/** Only offered before the first shift, so it never changes a game under way. */
export const canCheck = (s: Save) => s.shifts === 0 && s.checked < CHAPTERS.length

export interface Check { w: Word; right: string; opts: string[] }
/** One question per word. The other answers come from nearby chapters too, so knowing the earlier words doesn't give them away. */
export function checkChapter(s: Save, ch: number, r: Rng = Math.random): Check[] {
  const pool = WORDS.filter((w) => Math.abs(w.ch - ch) <= 3)
  return shuffle(wordsIn(ch).filter((w) => !s.cups[w.w]), r).map((w) => ({ w, right: w.en, opts: shuffle([w, ...distractors(w, pool, 3, r)].map((x) => x.en), r) }))
}

/** Puts a known word on the shelf as a celadon cup. First reviews are spread out, about a dozen a day, and catch lucky guesses. */
export function placeWord(s: Save, w: string, now: number) {
  if (s.cups[w]) return
  const due = now + 2 * DAY + (known(s).length / 12) * DAY
  // Nothing was earning before this cup, or only for a moment: hours before the check shouldn't pay.
  s.emptied = now
  s.cups[w] = { s: 4, due: Math.round(due), seen: now, last: now, ok: 1, bad: 0, crack: 0, gold: 0, ear: 0, eye: 1 }
}

/** Closes a chapter's check. Its grammar notes are skipped only if nearly all of it was known; they stay readable on the shelf. */
export function closeChapter(s: Save, ch: number) {
  s.checked = Math.max(s.checked, ch)
  if (wordsIn(ch).filter((w) => s.cups[w.w]).length >= 12) s.notes[ch] = 1
}
