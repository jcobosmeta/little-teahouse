import { describe, expect, it } from 'vitest'
import { byWord, CHAPTERS, glossLine, isPunct, joinPy, pyOf, WORDS, wordsIn } from '../src/engine/content'
import { answer, DAY, HOUR, isDue, MAX_STAGE, newCup, tierOf, WAIT } from '../src/engine/srs'
import { chestHours, costOf, incomePerHour, setDone, UPGRADES, waiting } from '../src/engine/economy'
import { canOrder, kindFor, makeTask, offer, ORDERS, pinyinChoices, planShift, sameSentence } from '../src/engine/shift'
import { dayKey, freshSave, known, newlyCold, newQuota, parseSave, unreadStory, type Save } from '../src/engine/state'
import { canCheck, checkChapter, closeChapter, placeWord } from '../src/engine/place'
import { seeded } from '../src/engine/rng'

const T0 = new Date(2026, 11, 25, 10).getTime()
const withWords = (n: number, stage: number, now = T0): Save => {
  const s = freshSave(now)
  WORDS.slice(0, n).forEach((w) => (s.cups[w.w] = { ...newCup(now - 40 * DAY), s: stage, due: now + DAY }))
  return s
}

describe('content', () => {
  it('has 300 words in 20 chapters of 15', () => { expect(WORDS.length).toBe(300); CHAPTERS.forEach((c) => expect(wordsIn(c.n).length).toBe(15)) })
  it('gives every word in every sentence a pinyin and a meaning', () => {
    for (const z of [...WORDS.map((w) => w.ex.zh), ...CHAPTERS.flatMap((c) => c.lines.map((l) => l.zh)), ...ORDERS.map((o) => o.zh)])
      for (const g of glossLine(z)) if (!g.punct) { expect(g.py, z.join('')).not.toBe(''); expect(g.en, z.join('')).not.toBe('') }
  })
  it('shows the tone changes of 不 and 一', () => {
    const py = (z: string) => glossLine(z.split(' ')).map((g) => g.py).join(' ')
    expect(py('不 是')).toBe('bú shì'); expect(py('不 喝')).toBe('bù hē')
    expect(py('一 个')).toBe('yí gè'); expect(py('一 杯')).toBe('yì bēi'); expect(py('一 月')).toBe('yī yuè'); expect(py('一 块')).toBe('yí kuài')
  })
  it('joins pinyin with an apostrophe before a vowel', () => expect(joinPy(['nǚ', 'ér'])).toBe('nǚ’ér'))
})

describe('spaced repetition', () => {
  it('moves up only when due, and waits longer each time', () => {
    let c = newCup(T0), now = T0
    expect(answer(c, true, now).cup.s).toBe(0)
    let wait = 0
    for (let i = 1; i <= MAX_STAGE; i++) { now = c.due; c = answer(c, true, now).cup; expect(c.s).toBe(i); expect(c.due - now).toBeGreaterThan(wait); wait = c.due - now }
    expect(Math.abs(wait / WAIT[MAX_STAGE] - 1)).toBeLessThan(0.06)
  })
  it('cracks a forgotten cup, then mends it with gold', () => {
    const c = { ...newCup(T0), s: 6, due: T0 }
    const a = answer(c, false, T0); expect(a.cracked).toBe(true); expect(a.cup.s).toBe(3)
    const b = answer(a.cup, true, a.cup.due); expect(b.mended).toBe(true); expect(b.cup.gold).toBe(1); expect(b.cup.crack).toBe(0)
  })
})

describe('exercises', () => {
  const s = withWords(300, 4)
  it('always offers four different choices with exactly one right', () => {
    const r = seeded(3)
    for (const w of WORDS) for (const k of ['mean', 'char', 'ear', 'pin', 'gap'] as const) {
      const t = makeTask(k, w, s, r)
      expect(new Set(t.opts).size, `${w.w} ${k}`).toBe(4); expect(t.opts!.filter((o) => o === t.right).length, `${w.w} ${k}`).toBe(1)
    }
  })
  it('never offers a sound-alike in a listening task', () => {
    const r = seeded(4)
    for (const w of WORDS) for (let i = 0; i < 5; i++) for (const o of makeTask('ear', w, s, r).opts!) if (o !== w.w) expect(pyOf(byWord.get(o)!)).not.toBe(pyOf(w))
  })
  it('works in the first shift, with nothing known', () => {
    const e = freshSave(T0), q = planShift(e, T0, null, seeded(1))
    expect(q[0].kind).toBe('meet'); expect(q.length).toBeGreaterThanOrEqual(12)
    const met = new Set<string>()
    for (const t of q) { if (t.kind === 'meet') met.add(t.w.w); else expect(met.has(t.w.w), t.w.w).toBe(true) }
  })
  it('introduces a word before testing it, at every point of the course', () => {
    for (let n = 0; n <= 300; n += 5) for (let k = 0; k < 6; k++) {
      const x = withWords(n, 1 + (k % 5)), q = planShift(x, T0, k % 2 ? 'big' : null, seeded(n * 10 + k)), met = new Set(Object.keys(x.cups))
      expect(q.length).toBeGreaterThan(7); expect(q.length).toBeLessThan(34)
      for (const t of q) { if (t.kind === 'meet') met.add(t.w.w); else if (t.order) t.order.zh.forEach((z) => expect(canOrder(z, x), z).toBe(true)); else expect(met.has(t.w.w)).toBe(true) }
    }
  })
  it('gives no listening in quiet mode', () => {
    const q = withWords(100, 3); q.set.sound = false
    for (let i = 0; i < 40; i++) for (const t of planShift(q, T0, null, seeded(i))) expect(t.kind).not.toBe('ear')
    expect(offer(q, 5).some((x) => x.id === 'flower')).toBe(false)
  })
  it('leans on listening after a quiet spell', () => {
    const q = withWords(30, 2), w = WORDS[4], r = seeded(8), share = () => Array.from({ length: 800 }, () => kindFor(w, q, r)).filter((k) => k === 'ear').length
    q.cups[w.w].eye = 20; const behind = share(); q.cups[w.w].ear = 20; expect(behind).toBeGreaterThan(share() * 1.5)
  })
  it('keeps the right pinyin among the choices', () => { const r = seeded(2); for (const w of WORDS) expect(pinyinChoices(w, r)).toContain(pyOf(w)) })
  it('accepts a time word on either side of the subject', () => {
    expect(sameSentence('我 昨天 买 了 书'.split(' '), '昨天 我 买 了 书'.split(' '))).toBe(true)
    expect(sameSentence('我 要 茶 和 包子'.split(' '), '我 要 包子 和 茶'.split(' '))).toBe(true)
    expect(sameSentence('茶 要 我'.split(' '), '我 要 茶'.split(' '))).toBe(false)
  })
  it('never has anyone order animal products, and offers the alternatives beside the words', () => {
    for (const o of ORDERS) expect(o.zh.join('')).not.toMatch(/牛奶|鸡蛋|肉|鱼/)
    expect(byWord.get('牛奶')!.also).toContain('豆浆'); expect(byWord.get('鸡蛋')!.also).toContain('豆腐')
  })
  it('has orders whose items match the sentence', () => {
    for (const o of ORDERS) { const n = '一两三四五六七八九'; for (const [it, k] of Object.entries(o.want)) { const at = o.zh.lastIndexOf(it); expect(n.indexOf(o.zh[at - 2]) + 1).toBe(k) } }
  })
})

describe('notes', () => {
  it('shows each chapter note once, after four of its words', () => {
    const count = (s: Save) => planShift(s, T0, null, seeded(1)).filter((t) => t.kind === 'note').length
    expect(count(withWords(3, 2))).toBe(0); const s = withWords(5, 2); expect(count(s)).toBe(1); s.notes[1] = 1; expect(count(s)).toBe(0)
  })
})

describe('shop', () => {
  it('piles up earnings only as long as the box holds', () => {
    const s = withWords(20, 3); s.emptied = T0
    expect(waiting(s, T0)).toBe(0)
    const cap = waiting(s, T0 + chestHours(s) * HOUR); expect(cap).toBeGreaterThan(0); expect(waiting(s, T0 + 10 * DAY) / cap).toBeLessThan(1.01)
    expect(waiting(s, T0 - HOUR)).toBe(0)
  })
  it('halves a cold cup instead of stopping it', () => {
    const s = withWords(1, 3), a = incomePerHour(s, T0); expect(incomePerHour(s, T0 + 2 * DAY)).toBeCloseTo(a / 2)
  })
  it('completes a set when all fifteen are celadon', () => { expect(setDone(withWords(15, 3), 1)).toBe(true); expect(setDone(withWords(15, 2), 1)).toBe(false); expect(tierOf(3)).toBe(2) })
})

describe('saves', () => {
  it('survives a round trip and rejects junk', () => {
    const s = withWords(12, 2); expect(parseSave(JSON.stringify(s))).toEqual(s)
    for (const x of ['', '{}', 'null', '{"v":2}', 'hello']) expect(parseSave(x)).toBeNull()
  })
  it('fills in settings an older save lacks', () => { const o = JSON.parse(JSON.stringify(freshSave(T0))); delete o.set.writing; expect(parseSave(JSON.stringify(o))!.set.writing).toBe(true) })
  it('counts a late night as the evening before', () => { expect(dayKey(new Date(2026, 0, 2, 2).getTime())).toBe('2026-01-01') })
  it('unlocks a story when its chapter is met', () => { expect(unreadStory(withWords(14, 1))).toBeUndefined(); expect(unreadStory(withWords(15, 1))?.n).toBe(1) })
  it('eases off new words when reviews pile up', () => {
    const s = withWords(60, 3); expect(newQuota(s, T0)).toBe(5); expect(newQuota(s, T0 + 3 * DAY)).toBe(0)
  })
})

describe('starting with some Chinese', () => {
  const placed = (n: number, skip: string[] = []) => {
    const s = freshSave(T0)
    for (let ch = 1; ch <= n; ch++) { for (const q of checkChapter(s, ch, seeded(ch))) if (!skip.includes(q.w.w)) placeWord(s, q.w.w, T0); closeChapter(s, ch) }
    return s
  }
  it('asks about every word once, with four different answers', () => {
    const s = freshSave(T0)
    for (const c of CHAPTERS) {
      const qs = checkChapter(s, c.n, seeded(c.n))
      expect(qs.map((q) => q.w.w).sort()).toEqual(wordsIn(c.n).map((w) => w.w).sort())
      for (const q of qs) { expect(new Set(q.opts).size, q.w.w).toBe(4); expect(q.opts).toContain(q.right) }
    }
  })
  it('spreads the first reviews so that new words keep coming', () => {
    for (const n of [4, 10, 20]) {
      const s = placed(n)
      expect(known(s).length).toBe(n * 15)
      for (let d = 0; d < 30; d++) expect(known(s).filter((w) => s.cups[w.w].due > T0 + d * DAY && s.cups[w.w].due <= T0 + (d + 1) * DAY).length).toBeLessThanOrEqual(13)
      if (n < 20) expect(newQuota(s, T0)).toBe(5)
    }
  })
  it('teaches the missed words first, then goes on, and keeps the stories in order', () => {
    const s = placed(6, ['茶', wordsIn(3)[4].w]), q = planShift(s, T0, null, seeded(1))
    expect(q.filter((t) => t.kind === 'meet').map((t) => t.w.w).slice(0, 2)).toEqual(['茶', wordsIn(3)[4].w])
    expect(unreadStory(s)).toBeUndefined()
    s.cups['茶'] = newCup(T0); expect(unreadStory(s)?.n).toBe(1)
  })
  it('is only offered before the first shift, and pays nothing for time before the check', () => {
    const s = placed(5); expect(canCheck(s)).toBe(true); expect(waiting(s, T0)).toBe(0)
    s.shifts = 1; expect(canCheck(s)).toBe(false); expect(canCheck({ ...placed(20) })).toBe(false)
  })
  it('works when everything is already known', () => {
    const s = placed(20), q = planShift(s, T0, null, seeded(2)); expect(q.length).toBeGreaterThan(5); expect(q.some((t) => t.kind === 'meet')).toBe(false)
  })
  it('opens saves from before the check existed', () => {
    const { checked: _, ...old } = { ...withWords(40, 3), shifts: 12 }; const s = parseSave(JSON.stringify(old))!
    expect(s.checked).toBe(0); expect(canCheck(s)).toBe(false); expect(known(s).length).toBe(40)
  })
})

describe('the dot on the Cups tab', () => {
  it('goes once you have looked, and comes back only when another cup goes cold', () => {
    const s = withWords(3, 3); expect(newlyCold(s, T0)).toBe(false)
    s.cups['你'].due = T0 + HOUR; expect(newlyCold(s, T0 + HOUR)).toBe(true)
    s.looked = T0 + HOUR; expect(newlyCold(s, T0 + HOUR)).toBe(false); expect(newlyCold(s, T0 + 2 * HOUR)).toBe(false)
    expect(newlyCold(s, T0 + DAY)).toBe(true)
  })
  it('opens saves from before it was kept', () => { const { looked: _, ...old } = withWords(3, 3); expect(parseSave(JSON.stringify(old))!.looked).toBe(0) })
})

describe('a month of play', () => {
  it.each([[1, 0.9], [2, 0.9], [2, 0.75]])('%i shifts a day at %f right', (perDay, skill) => {
    const s = freshSave(T0), r = seeded(42), log: string[] = []
    let longest = 0
    for (let day = 0; day < 60; day++) for (let k = 0; k < perDay; k++) {
      const now = T0 + day * DAY + k * 9 * HOUR, q = planShift(s, now, null, r), bad = new Set<string>()
      longest = Math.max(longest, q.length); s.coins += waiting(s, now); s.emptied = now
      for (const t of q) {
        if (t.kind === 'meet') { s.cups[t.w.w] = newCup(now); const d = dayKey(now); s.newToday = { day: d, n: (s.newToday.day === d ? s.newToday.n : 0) + 1 }; continue }
        if (t.kind === 'order' || t.kind === 'note') { if (t.chapter) s.notes[t.chapter] = 1; continue }
        const c = s.cups[t.w.w], ok = r() < skill
        if (!ok) bad.add(t.w.w)
        if (t.fresh && !t.last && ok) continue
        const fired = t.fresh && t.last && ok && !bad.has(t.w.w)
        s.cups[t.w.w] = answer(c, ok, fired ? Math.max(now, c.due) : now).cup
      }
      let u; while ((u = UPGRADES.filter((x) => x.ch <= Math.ceil((known(s).length + 1) / 15) && (s.up[x.id] ?? 0) < x.max).map((x) => [costOf(x, s.up[x.id] ?? 0), x] as const).sort((a, b) => a[0] - b[0])[0]) && u[0] <= s.coins) { s.coins -= u[0]; s.up[u[1].id] = (s.up[u[1].id] ?? 0) + 1 }
      if ([1, 3, 7, 14, 30, 59].includes(day) && k === 0) log.push(`day ${day + 1}: ${known(s).length} words, ${known(s).filter((w) => tierOf(s.cups[w.w].s) >= 2).length} celadon+, ${Math.round(incomePerHour(s, now))}/h, ${Object.values(s.up).reduce((a, b) => a + b, 0)} upgrades, due ${known(s).filter((w) => isDue(s.cups[w.w], now + 9 * HOUR)).length}`)
    }
    console.log(`${perDay}/day ${skill}\n` + log.join('\n'))
    expect(known(s).length).toBeGreaterThan(perDay === 1 ? 110 : 140); expect(longest).toBeLessThan(34)
  })
})
void isPunct
