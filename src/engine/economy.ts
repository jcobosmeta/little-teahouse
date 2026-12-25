import { WORDS, wordsIn, CHAPTERS } from './content'
import { isDue, tierOf, HOUR, type Cup } from './srs'
import type { Save } from './state'

/** Coins a cup brings in per hour, by glaze. */
export const TIER_INCOME = [6, 12, 24, 48, 90, 160]
export const GOLD_BONUS = 0.25   // each gold seam: +25% for that cup

export interface Upgrade { id: string; zh: string; py: string; en: string; what: string; base: number; grow: number; max: number; ch: number; art?: boolean }
// Things in the shop. Their names are Chinese words, and they appear in the room when bought.
export const UPGRADES: Upgrade[] = [
  { id: 'pot', zh: '好茶', py: 'hǎo chá', en: 'Good tea', what: 'All cups earn 15% more', base: 60, grow: 1.8, max: 30, ch: 1 },
  { id: 'chest', zh: '大杯子', py: 'dà bēizi', en: 'Big cups', what: 'Earnings pile up for 3 more hours while you are away', base: 250, grow: 3.2, max: 5, ch: 1 },
  { id: 'lamp', zh: '灯', py: 'dēng', en: 'Lamps', what: 'Tips from customers +20%', base: 150, grow: 2.4, max: 10, ch: 2, art: true },
  { id: 'chair', zh: '椅子', py: 'yǐzi', en: 'Chairs', what: 'Two more customers fit in a shift', base: 600, grow: 6, max: 3, ch: 3, art: true },
  { id: 'fruit', zh: '水果', py: 'shuǐguǒ', en: 'Fruit', what: 'New words pay double when you meet them', base: 900, grow: 1, max: 1, ch: 3, art: true },
  { id: 'book', zh: '书', py: 'shū', en: 'Books', what: 'Stories pay 50% more', base: 2000, grow: 5, max: 3, ch: 6, art: true },
  { id: 'cat', zh: '猫', py: 'māo', en: 'The cat, officially', what: 'Mimi saves your streak once per shift', base: 5000, grow: 1, max: 1, ch: 8, art: true },
  { id: 'clock', zh: '钟', py: 'zhōng', en: 'Clock', what: 'All cups earn 25% more', base: 8000, grow: 5, max: 3, ch: 9, art: true },
  { id: 'plant', zh: '花', py: 'huā', en: 'Flowers', what: 'Celadon and finer cups earn 30% more', base: 20000, grow: 4.5, max: 3, ch: 11, art: true },
  { id: 'school', zh: '汉字', py: 'hànzì', en: 'Chinese characters', what: 'Writing a character pays triple', base: 30000, grow: 1, max: 1, ch: 12, art: true },
  { id: 'phone', zh: '电话', py: 'diànhuà', en: 'Telephone', what: 'Listening answers pay 50% more', base: 45000, grow: 4, max: 3, ch: 14, art: true },
  { id: 'gold', zh: '金', py: 'jīn', en: 'Gold', what: 'Gold seams are worth twice as much', base: 120000, grow: 1, max: 1, ch: 16 },
  { id: 'screen', zh: '电影', py: 'diànyǐng', en: 'Film night', what: 'All cups earn 50% more', base: 200000, grow: 5, max: 3, ch: 17, art: true },
  { id: 'sign', zh: '茶馆', py: 'cháguǎn', en: 'A gold sign', what: 'All cups earn twice as much, and everyone in town knows the name', base: 2500000, grow: 1, max: 1, ch: 19, art: true },
]
export const lvl = (s: Save, id: string) => s.up[id] ?? 0
export const costOf = (u: Upgrade, level: number) => Math.round((u.base * u.grow ** level) / 5) * 5

/** A tea set is a chapter with every word at celadon or better. */
export const setDone = (s: Save, ch: number) => wordsIn(ch).every((w) => s.cups[w.w] && tierOf(s.cups[w.w].s) >= 2)
export const setsDone = (s: Save) => CHAPTERS.filter((c) => setDone(s, c.n)).length

export function cupIncome(s: Save, c: Cup, now: number) {
  const t = tierOf(c.s)
  let v = TIER_INCOME[t] * (1 + c.gold * GOLD_BONUS * (lvl(s, 'gold') ? 2 : 1))
  if (t >= 2) v *= 1 + 0.3 * lvl(s, 'plant')
  if (c.crack || isDue(c, now)) v *= 0.5   // gone cold: half, never nothing
  return v
}
export const globalMult = (s: Save) =>
  (1 + 0.15 * lvl(s, 'pot')) * (1 + 0.25 * lvl(s, 'clock')) * (1 + 0.5 * lvl(s, 'screen')) * (1 + lvl(s, 'sign')) * (1 + 0.1 * setsDone(s))
export const incomePerHour = (s: Save, now: number) =>
  WORDS.reduce((a, w) => a + (s.cups[w.w] ? cupIncome(s, s.cups[w.w], now) : 0), 0) * globalMult(s)

export const chestHours = (s: Save) => 10 + 3 * lvl(s, 'chest')
/** Coins waiting in the chest since the last time it was emptied. */
export const waiting = (s: Save, now: number) =>
  Math.floor((incomePerHour(s, now) * Math.min(Math.max(0, now - s.emptied), chestHours(s) * HOUR)) / HOUR)
export const chestFull = (s: Save, now: number) => now - s.emptied >= chestHours(s) * HOUR

/** What one right answer is worth: a flat tip plus a slice of your hourly income, so it never goes stale. */
export const tip = (s: Save, now: number) => (4 + incomePerHour(s, now) / 40) * (1 + 0.2 * lvl(s, 'lamp'))
export const streakMult = (n: number) => 1 + Math.min(n, 10) * 0.1
