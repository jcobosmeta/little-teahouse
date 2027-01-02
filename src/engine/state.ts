import { WORDS, CHAPTERS, wordsIn } from './content'
import { isDue, type Cup } from './srs'

export interface Settings { sound: boolean; pinyin: 'always' | 'new' | 'tap'; pace: 3 | 5 | 8; writing: boolean }
export interface Save {
  v: 1
  coins: number; earned: number
  emptied: number
  cups: Record<string, Cup>
  up: Record<string, number>
  stories: Record<number, number>     // chapter -> times read
  notes: Record<number, 1>            // grammar notes already shown
  days: Record<string, number>        // day -> shifts finished
  newToday: { day: string; n: number }
  tones: Record<string, [number, number]>   // tone drill: [right, total] per tone
  set: Settings
  started: number
  shifts: number
  checked: number                     // chapters gone through in the starting check
  looked: number                      // when the cups page was last open
}
export const freshSave = (now: number): Save => ({
  v: 1, coins: 0, earned: 0, emptied: now, cups: {}, up: {}, stories: {}, notes: {}, days: {}, newToday: { day: '', n: 0 }, tones: {},
  set: { sound: true, pinyin: 'new', pace: 5, writing: true }, started: now, shifts: 0, checked: 0, looked: 0,
})

/** Calendar day in local time. A day ends at 4 am, so a late-night shift still counts for the evening. */
export function dayKey(now: number) {
  const d = new Date(now - 4 * 3_600_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const known = (s: Save) => WORDS.filter((w) => s.cups[w.w])
export const dueWords = (s: Save, now: number) =>
  known(s).filter((w) => isDue(s.cups[w.w], now)).sort((a, b) => s.cups[a.w].due - s.cups[b.w].due)
/** Cups that went cold since you last looked at the shelves: the only reason for a dot on the Cups tab. */
export const newlyCold = (s: Save, now: number) => dueWords(s, now).some((w) => s.cups[w.w].due > s.looked)
export const nextWords = (s: Save, n: number) => WORDS.filter((w) => !s.cups[w.w]).slice(0, n)
export const chapterNow = (s: Save) => nextWords(s, 1)[0]?.ch ?? CHAPTERS.length
export const chapterMet = (s: Save, ch: number) => wordsIn(ch).every((w) => s.cups[w.w])
/** The next story to read. Stories come in order, so one waits while an earlier chapter still has gaps. */
export const unreadStory = (s: Save) => CHAPTERS.find((c) => c.n <= chapterNow(s) && chapterMet(s, c.n) && !s.stories[c.n])

/** How many new words this shift may bring: fewer when reviews pile up, and capped over the day. */
export function newQuota(s: Save, now: number) {
  const today = s.newToday.day === dayKey(now) ? s.newToday.n : 0
  const due = dueWords(s, now).length
  const load = due > 24 ? 0 : due > 14 ? 1 : s.set.pace
  return Math.max(0, Math.min(load, s.set.pace * 3 - today))
}

export function daysThisWeek(s: Save, now: number) {
  const out: { key: string; done: boolean; today: boolean }[] = []
  for (let i = 6; i >= 0; i--) { const key = dayKey(now - i * 86_400_000); out.push({ key, done: !!s.days[key], today: i === 0 }) }
  return out
}

const KEY = 'teahouse-save'
export function load(now: number): Save {
  try { const s = parseSave(localStorage.getItem(KEY) ?? ''); if (s) return s } catch { /* storage blocked: start fresh */ }
  return freshSave(now)
}
/** Reads a save, filling in anything an older version didn't have. Returns null if it isn't one. */
export function parseSave(text: string): Save | null {
  try {
    const o = JSON.parse(text)
    if (!o || o.v !== 1 || typeof o.coins !== 'number' || typeof o.cups !== 'object') return null
    const f = freshSave(Date.now())
    const cups = Object.fromEntries(Object.entries(o.cups as Record<string, Cup>).filter(([w]) => WORDS.some((x) => x.w === w)))
    return { ...f, ...o, cups, set: { ...f.set, ...o.set } }
  } catch { return null }
}
export const store = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true } catch { return false } }
