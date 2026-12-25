// Spaced repetition. Each word sits at a stage; each stage has a longer wait before the next review.
export const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR

export interface Cup {
  s: number        // stage, 0 to 9
  due: number      // when it wants a review
  seen: number     // first met
  last: number     // last answered
  ok: number; bad: number
  crack: 0 | 1     // forgotten, and not yet mended
  gold: number     // times mended
  ear: number      // times recognised by ear
  eye: number      // times read
}
export const WAIT = [10 * MIN, 8 * HOUR, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 60 * DAY, 120 * DAY, 240 * DAY]
export const MAX_STAGE = WAIT.length - 1

export const newCup = (now: number): Cup => ({ s: 0, due: now + WAIT[0], seen: now, last: now, ok: 0, bad: 0, crack: 0, gold: 0, ear: 0, eye: 0 })

export const isDue = (c: Cup, now: number) => c.due <= now

/** What an answer does to a cup. Answers before the due time count as practice and don't move the stage. */
export function answer(c: Cup, right: boolean, now: number): { cup: Cup; mended: boolean; cracked: boolean; up: boolean } {
  const n: Cup = { ...c, last: now }
  if (!right) {
    n.bad++
    const cracked = c.s >= 2 && !c.crack
    if (cracked) n.crack = 1
    if (c.s > 0) n.s = Math.max(1, Math.floor(c.s / 2))
    n.due = now + WAIT[0]
    return { cup: n, mended: false, cracked, up: false }
  }
  n.ok++
  if (!isDue(c, now)) return { cup: n, mended: false, cracked: false, up: false }
  n.s = Math.min(MAX_STAGE, c.s + 1)
  // Spread the dates by up to 10% so words learned together don't all come back together.
  n.due = now + Math.round(WAIT[n.s] * (0.95 + ((c.seen + n.ok * 7919) % 1000) / 10000))
  const mended = !!c.crack
  if (mended) { n.crack = 0; n.gold++ }
  return { cup: n, mended, cracked: false, up: true }
}

// Six glazes, from raw clay to a cup worth keeping behind glass.
export const TIERS = [
  { name: 'Clay', zh: '泥', from: 0 }, { name: 'Earthenware', zh: '陶', from: 2 }, { name: 'Celadon', zh: '青瓷', from: 3 },
  { name: 'Blue and white', zh: '青花', from: 5 }, { name: 'Crackle glaze', zh: '哥窑', from: 6 }, { name: 'Jade', zh: '玉', from: 8 },
] as const
export const tierOf = (s: number) => { let t = 0; TIERS.forEach((x, i) => { if (s >= x.from) t = i }); return t }
