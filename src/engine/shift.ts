import { WORDS, CHAPTERS, wordsIn, byWord, chapterOf, isPunct, joinPy, plain, pyOf, toneOf, withTone, type Word } from './content'
import { pick, seeded, shuffle, type Rng } from './rng'
import { tierOf } from './srs'
import { dueWords, known, newQuota, nextWords, type Save } from './state'
import { lvl } from './economy'
import orders from '../data/orders.json'

export interface Order { ch: number; zh: string[]; en: string; want: Record<string, number> }
export const ORDERS = orders as unknown as Order[]

export type Kind = 'meet' | 'mean' | 'char' | 'ear' | 'pin' | 'gap' | 'build' | 'order' | 'write' | 'note'
export interface Task {
  id: number; kind: Kind; w: Word
  opts?: string[]          // choices; the right one is `right`
  right?: string
  tiles?: string[]
  order?: Order
  fresh?: boolean          // part of learning a new word in this shift
  last?: boolean           // final check of a new word: passing it fires the cup
  retry?: boolean
  chapter?: number         // for a grammar note
}

// Words too close in meaning to offer side by side.
const NEAR = ['星期天 星期日', '这儿 这里 这边', '那儿 那里 那边', '哪儿 哪里', '汉语 中文', '块 元 钱', '说 说话', '学 学习 读书 上学', '读 读书 看', '睡 睡觉',
  '些 一些 有些 有的 一点', '没事 没关系 不客气', '能 会 可以', '二 两', '店 商店 超市', '分 分钟', '看 看见 见', '听 听见', '女 女士', '几 多少', '这 这个', '那 那个', '哪 哪个',
  '饭 米饭', '早 早上 上午', '晚 晚上', '很 非常 太 真', '在 正在', '不 不要 没有', '雨 下雨', '病 生病', '他 它 她', '他们 她们 它们', '日 天 号', '孩子 小朋友', '怎么 怎么样',
  '车 开车 出租车', '开 开车', '电影 电影院', '好看 漂亮', '家 家人', '工作 上班', '要 想', '你好 喂', '你 您', '边 外边 外', '也 都 还', '问 请问', '时候 时间', '一半 半', '做 做饭', '人 大家', '小时 点', '叫 名字', '有点 一点']
  .map((g) => g.split(' '))
const near = (a: string, b: string) => NEAR.some((g) => g.includes(a) && g.includes(b))

export function distractors(w: Word, pool: Word[], n: number, r: Rng): Word[] {
  const ok = pool.filter((x) => x.w !== w.w && x.en !== w.en && pyOf(x) !== pyOf(w) && !near(x.w, w.w))
  const score = (x: Word) => (x.tag === w.tag ? 2 : 0) + ([...x.w].some((c) => w.w.includes(c)) ? 1.5 : 0) + (x.w.length === w.w.length ? 0.5 : 0) + r() * 1.5
  const out: Word[] = []
  for (const [, x] of ok.map((x) => [score(x), x] as const).sort((a, b) => b[0] - a[0]))
    if (out.length < n && !out.some((y) => y.en === x.en || pyOf(y) === pyOf(x))) out.push(x)
  return out
}

/** Wrong pinyin that differs mostly in the tones, since that is the part worth noticing. */
export function pinyinChoices(w: Word, r: Rng): string[] {
  const right = pyOf(w), out = new Set([right])
  for (let i = 0; out.size < 4 && i < 80; i++) {
    const syl = [...w.py], at = Math.floor(r() * syl.length), bare = plain(syl[at]), was = toneOf(syl[at])
    if (was === 5 && syl.length > 1) continue
    syl[at] = withTone(bare, pick([1, 2, 3, 4].filter((t) => t !== was), r))
    out.add(joinPy(syl))
  }
  return shuffle([...out], r)
}

const TIME = new Set('今天 明天 昨天 早上 晚上 中午 上午 下午 今年 明年 去年 现在 星期天 星期日 白天'.split(' '))
const SUBJ = new Set('我 你 您 他 她 它 我们 你们 他们 她们 大家'.split(' '))
/** Chinese lets a time word sit before or after a short subject, and "A 和 B" reads the same either way round. */
export function sameSentence(a: string[], b: string[]): boolean {
  const norm = (t: string[]) => {
    const x = [...t]
    for (let i = 0; i + 1 < x.length; i++) if (SUBJ.has(x[i]) && TIME.has(x[i + 1])) [x[i], x[i + 1]] = [x[i + 1], x[i]]
    for (let i = 1; i + 1 < x.length; i++) if (x[i] === '和' && x[i - 1] > x[i + 1]) [x[i - 1], x[i + 1]] = [x[i + 1], x[i - 1]]
    return x.join(' ')
  }
  return norm(a) === norm(b)
}

let nextId = 1
export function makeTask(kind: Kind, w: Word, s: Save, r: Rng = Math.random, extra: Partial<Task> = {}): Task {
  const base: Task = { id: nextId++, kind, w, ...extra }
  const met = known(s)
  const pool = met.length >= 8 ? met : WORDS.filter((x) => x.ch <= Math.max(1, w.ch))
  if (kind === 'mean') { base.right = w.en; base.opts = shuffle([w, ...distractors(w, pool, 3, r)].map((x) => x.en), r) }
  if (kind === 'char' || kind === 'ear' || kind === 'gap') { base.right = w.w; base.opts = shuffle([w, ...distractors(w, pool, 3, r)].map((x) => x.w), r) }
  if (kind === 'pin') { base.right = pyOf(w); base.opts = pinyinChoices(w, r) }
  if (kind === 'build') base.tiles = shuffle(w.ex.zh.filter((t) => !isPunct(t)), r)
  return base
}

const canGap = (w: Word) => w.ex.zh.includes(w.w) && w.ex.zh.filter((t) => t === w.w).length === 1
const canBuild = (w: Word) => { const n = w.ex.zh.filter((t) => !isPunct(t)).length; return n >= 3 && n <= 8 && !w.ex.zh.slice(0, -1).some((t) => '。？！'.includes(t)) }
const canWrite = (w: Word) => w.w.length <= 2

/** Picks the exercise for a review: recognition while a word is young, production once it has settled. */
export function kindFor(w: Word, s: Save, r: Rng): Kind {
  const c = s.cups[w.w], bag: [Kind, number][] = []
  const young = c.s <= 1
  bag.push(['mean', young ? 4 : 1.2], ['char', young ? 1.5 : 2.5], ['pin', young ? 0.8 : 1.5])
  if (canGap(w)) bag.push(['gap', young ? 0.5 : 2.5])
  if (c.s >= 2 && canBuild(w)) bag.push(['build', 2.5])
  if (c.s >= 1 && s.set.writing && canWrite(w)) bag.push(['write', 1])
  // Quiet days leave listening behind; this catches it up once the sound is on again.
  if (s.set.sound) bag.push(['ear', c.ear * 2 < c.eye ? 6 : 2])
  let x = r() * bag.reduce((a, b) => a + b[1], 0)
  for (const [k, v] of bag) if ((x -= v) <= 0) return k
  return 'mean'
}

export interface Special { id: string; zh: string; py: string; en: string; what: string }
export const SPECIALS: Special[] = [
  { id: 'green', zh: '绿茶', py: 'lǜchá', en: 'Green tea', what: 'New words pay triple' },
  { id: 'red', zh: '红茶', py: 'hóngchá', en: 'Black tea', what: 'Your streak grows twice as fast' },
  { id: 'white', zh: '白茶', py: 'báichá', en: 'White tea', what: 'The first mistake doesn’t break your streak' },
  { id: 'flower', zh: '花茶', py: 'huāchá', en: 'Flower tea', what: 'Listening pays double' },
  { id: 'fruit', zh: '果茶', py: 'guǒchá', en: 'Fruit tea', what: 'Orders and sentences pay double' },
  { id: 'old', zh: '老茶', py: 'lǎochá', en: 'Aged tea', what: 'Celadon and finer cups pay double' },
  { id: 'big', zh: '大杯茶', py: 'dà bēi chá', en: 'Large tea', what: 'Four more customers this shift' },
  { id: 'gold', zh: '金茶', py: 'jīn chá', en: 'Golden tea', what: 'Mending a cracked cup pays ten times' },
]
export function offer(s: Save, seed: number): Special[] {
  const anyCrack = Object.values(s.cups).some((c) => c.crack), anyFine = Object.values(s.cups).some((c) => tierOf(c.s) >= 2)
  const ok = SPECIALS.filter((x) => (x.id !== 'flower' || s.set.sound) && (x.id !== 'gold' || anyCrack) && (x.id !== 'old' || anyFine)
    && (x.id !== 'fruit' || known(s).some((w) => w.ch >= 2)) && (x.id !== 'green' || newQuota(s, Date.now()) > 0))
  return shuffle(ok, seeded(seed)).slice(0, 3)
}
export function specialMult(id: string | null, t: Task, s: Save, mended: boolean) {
  switch (id) {
    case 'green': return t.fresh ? 3 : 1
    case 'flower': return t.kind === 'ear' ? 2 : 1
    case 'fruit': return t.kind === 'order' || t.kind === 'build' || t.kind === 'gap' ? 2 : 1
    case 'old': return tierOf(s.cups[t.w.w]?.s ?? 0) >= 2 ? 2 : 1
    case 'gold': return mended ? 10 : 1
    default: return 1
  }
}

/** Soy milk and tofu aren't on the list themselves; they join the menu once the card that shows them has been met. */
export function canOrder(t: string, s: Save) {
  if (byWord.has(t)) return !!s.cups[t]
  const host = WORDS.find((w) => w.also?.includes(t))
  return !host || !!s.cups[host.w]
}

/** Lines up a shift: reviews that are due, a few new words, an order or two, and practice to fill the seats. */
export function planShift(s: Save, now: number, special: string | null, r: Rng = Math.random): Task[] {
  const seats = 10 + 2 * lvl(s, 'chair') + (special === 'big' ? 4 : 0)
  const due = dueWords(s, now).slice(0, seats + 2)
  const fresh = nextWords(s, newQuota(s, now))
  const main: Task[] = shuffle(due, r).map((w) => makeTask(kindFor(w, s, r), w, s, r))

  const top = Math.max(0, ...known(s).map((w) => w.ch))
  const metAll = (o: Order) => o.zh.every((t) => canOrder(t, s))
  const menu = shuffle(ORDERS.filter((o) => o.ch <= top && metAll(o)), r)
  // Prefer the harder orders you can now read.
  menu.sort((a, b) => Number(b.ch >= top - 4) - Number(a.ch >= top - 4))
  for (const o of menu.slice(0, 2)) {
    const w = Object.keys(o.want).map((x) => byWord.get(x)).find(Boolean) ?? byWord.get('茶')!
    main.splice(Math.floor(r() * (main.length + 1)), 0, { id: nextId++, kind: 'order', w, order: o })
  }
  const room = seats - main.length - fresh.length * 2
  if (room > 0) {
    const used = new Set(main.map((t) => t.w.w))
    const weak = known(s).filter((w) => !used.has(w.w)).map((w) => {
      const c = s.cups[w.w]; return [c.s * 1.5 - (c.bad / (c.ok + c.bad + 1)) * 6 + r() * 5, w] as const
    }).sort((a, b) => a[0] - b[0]).slice(0, room).map((x) => x[1])
    main.push(...weak.map((w) => makeTask(kindFor(w, s, r), w, s, r)))
  }

  // Meet a new word, check it a couple of customers later, then once more near the end.
  const q = main
  const gap = Math.max(1, Math.floor(q.length / Math.max(1, fresh.length)))
  fresh.forEach((w, i) => {
    const at = Math.min(q.length, i * (gap + 2))
    q.splice(at, 0, makeTask('meet', w, s, r, { fresh: true }))
    q.splice(Math.min(q.length, at + 2 + Math.floor(r() * 2)), 0, makeTask('mean', w, s, r, { fresh: true }))
  })
  // Grammar notes wait until a few of the chapter's words are known, so the examples can be read.
  const note = CHAPTERS.find((c) => !s.notes[c.n] && wordsIn(c.n).filter((w) => s.cups[w.w]).length >= 4)
  if (note) q.splice(Math.min(1, q.length), 0, { id: nextId++, kind: 'note', w: wordsIn(note.n)[0], chapter: note.n })
  shuffle(fresh, r).forEach((w) => q.push(makeTask(s.set.sound && r() < 0.6 ? 'ear' : 'char', w, s, r, { fresh: true, last: true })))
  return q
}
export const storyTitle = (ch: number) => `${chapterOf(ch).zh} · ${chapterOf(ch).en}`
