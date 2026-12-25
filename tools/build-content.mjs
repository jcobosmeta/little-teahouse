// Turns content/*.txt into src/data/content.json and checks it:
// every sentence may only use words from its own chapter or earlier ones.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'

const NAMES = {
  小雨: ['Xiǎo yǔ', 'Xiaoyu (a name)'], 王先生: ['Wáng xiān sheng', 'Mr Wang'], 李医生: ['Lǐ yī shēng', 'Dr Li'],
  乐乐: ['Lè le', 'Lele (a name)'], 小雪: ['Xiǎo xuě', 'Xiaoxue (a name, "little snow")'], 米米: ['Mǐ mi', 'Mimi (a name)'],
  老人: ['lǎo rén', 'the stallholder'],
}
// Not separate entries on the HSK 1 list, but needed for natural sentences.
const EXTRA = {
  杯: ['bēi', 'cup of, glass of (measure word)', 1], 十二: ['shí èr', 'twelve', 2], 下雪: ['xià xuě', 'to snow', 11],
  星期四: ['xīng qī sì', 'Thursday', 13], 得: ['de', '(links a verb to how it is done)', 14],
  豆浆: ['dòu jiāng', 'soy milk', 3], 豆腐: ['dòu fu', 'tofu', 3], 燕麦奶: ['yàn mài nǎi', 'oat milk', 3], 杏仁奶: ['xìng rén nǎi', 'almond milk', 3], 素菜: ['sù cài', 'meat-free dishes', 3],
  后来: ['hòu lái', 'later, afterwards', 19], 外国: ['wài guó', 'abroad, foreign country', 19], 回来: ['huí lái', 'to come back', 15],
  您好: ['nín hǎo', 'hello (polite)', 14], 一边: ['yì biān', 'at the same time (used in pairs)', 20], 门: ['mén', 'door', 20],
}
// Worth knowing next to a word on the list: shown on its card, and some turn up in orders.
const ALSO = { 牛奶: ['豆浆', '燕麦奶', '杏仁奶'], 鸡蛋: ['豆腐'], 菜: ['素菜'] }
const PUNCT = /^[，。？！、：…“”]+$/
const errors = []
const chapters = [], words = [], seen = new Map()

for (const f of readdirSync('content').filter((f) => f.endsWith('.txt')).sort())
  for (const raw of readFileSync(`content/${f}`, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const ch = chapters.at(-1)
    const cols = (s) => s.split('|').map((x) => x.trim())
    if (line[0] === '#') {
      const [n, zh, en] = cols(line.slice(1))
      chapters.push({ n: +n, zh, en, intro: '', tips: [], lines: [], quiz: null })
    } else if (line[0] === '>') ch.intro = line.slice(1).trim()
    else if (line[0] === '!') ch.tips.push(line.slice(1).trim())
    else if (line[0] === '@') {
      const [who, zh, en] = cols(line.slice(1))
      ch.lines.push({ who, zh: zh.split(/\s+/), en })
    } else if (line[0] === '?') {
      const [q, ...opts] = cols(line.slice(1))
      ch.quiz = { q, opts }
    } else {
      const [w, py, en, tag, zh, exEn, hint = ''] = cols(line)
      if (seen.has(w)) errors.push(`duplicate word ${w}`)
      seen.set(w, ch.n)
      words.push({ w, py: py.split(/\s+/), en, tag, ex: { zh: zh.split(/\s+/), en: exEn }, hint, ch: ch.n, ...(ALSO[w] && { also: ALSO[w] }) })
    }
  }

const list = readFileSync('content/hsk1-list.md', 'utf8').split(/\r?\n/).filter((l) => /^[\u4e00-\u9fff]/.test(l)).join(' ').split(/\s+/).filter(Boolean)
for (const w of list) if (!seen.has(w)) errors.push(`missing from chapters: ${w}`)
for (const w of seen.keys()) if (!list.includes(w)) errors.push(`not on the HSK 1 list: ${w}`)

const check = (tokens, n, where) => {
  for (const t of tokens) {
    if (PUNCT.test(t) || NAMES[t]) continue
    const at = seen.get(t) ?? EXTRA[t]?.[2]
    if (at === undefined) errors.push(`${where}: unknown "${t}"`)
    else if (at > n) errors.push(`${where}: "${t}" is only taught in ${at}`)
  }
}
for (const c of chapters) {
  const ws = words.filter((w) => w.ch === c.n)
  if (ws.length !== 15) errors.push(`chapter ${c.n} has ${ws.length} words`)
  for (const w of ws) {
    if ([...w.w.replace(/(?<=[哪这那])儿/, '')].length !== w.py.length) errors.push(`${w.w}: pinyin has ${w.py.length} syllables`)
    check(w.ex.zh, c.n, `${c.n} ${w.w}`)
    if (!w.ex.zh.join('').includes(w.w)) errors.push(`${w.w}: example does not contain it`)
  }
  c.lines.forEach((l, i) => check(l.zh, c.n, `${c.n} story ${i + 1}`))
  if (c.quiz?.opts.length !== 3) errors.push(`chapter ${c.n}: quiz needs three options`)
}
if (errors.length) { console.error(errors.join('\n')); console.error(`${errors.length} problems`); process.exit(1) }

const extra = {}
for (const [k, [py, en]] of Object.entries({ ...NAMES, ...EXTRA })) extra[k] = { py: py.split(' '), en, name: k in NAMES }
mkdirSync('src/data', { recursive: true })
writeFileSync('src/data/content.json', JSON.stringify({ chapters, words, extra }))
const sentences = new Set([...words.map((w) => w.ex.zh.join('')), ...chapters.flatMap((c) => c.lines.map((l) => l.zh.join('')))])
console.log(`${words.length} words, ${chapters.length} chapters, ${sentences.size} different sentences`)

// Orders for the tray: a fixed menu, so each one can have a recorded voice.
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const pick = (a) => a[Math.floor(rnd() * a.length)]
const N = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九']
const EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const ITEM = {
  茶: ['杯', 'cup of tea', 'cups of tea', 'tea'], 水: ['杯', 'glass of water', 'glasses of water', 'water'], 豆浆: ['杯', 'glass of soy milk', 'glasses of soy milk', 'soy milk'],
  包子: ['个', 'baozi', 'baozi', 'baozi'], 豆腐: ['块', 'piece of tofu', 'pieces of tofu', 'tofu'], 苹果: ['个', 'apple', 'apples', 'apples'], 面包: ['个', 'bread roll', 'bread rolls', 'bread'], 饺子: ['个', 'dumpling', 'dumplings', 'dumplings'],
}
const part = (it, n) => ({ zh: [N[n], ITEM[it][0], it], en: `${EN[n]} ${ITEM[it][n === 1 ? 1 : 2]}`, it, n })
const some = (items, max) => part(pick(items), 1 + Math.floor(rnd() * max))
const two = (items, max) => { const a = some(items, max); let b; do b = some(items, max); while (b.it === a.it); return [a, b] }
const DRINK = ['茶', '水'], ALL = Object.keys(ITEM)
const orders = new Map()
const add = (ch, zh, en, ...parts) => {
  const key = zh.join('')
  if (orders.has(key)) return
  check(zh, ch, `order ${key}`)
  orders.set(key, { ch, zh, en, want: Object.fromEntries(parts.map((p) => [p.it, p.n])) })
}
while (orders.size < 12) { const a = some(DRINK, 9); add(2, ['我', '要', ...a.zh, '。'], `I’d like ${a.en}.`, a) }
while (orders.size < 26) { const a = some(ALL, 9); add(3, ['我', '要', ...a.zh, '。'], `I’d like ${a.en}.`, a) }
while (orders.size < 44) { const [a, b] = two(ALL, 5); add(3, ['我', '要', ...a.zh, '和', ...b.zh, '。'], `I’d like ${a.en} and ${b.en}.`, a, b) }
while (orders.size < 54) { const [a, b] = two(ALL, 5); add(7, ['我', '买', ...a.zh, '，', '还', '要', ...b.zh, '。'], `I’ll buy ${a.en}, and I also want ${b.en}.`, a, b) }
while (orders.size < 64) {
  const [a, b] = two(ALL, 5); let c; do c = pick(ALL); while (c === a.it || c === b.it)
  add(7, ['我', '不', '要', c, '，', '我', '要', ...a.zh, '和', ...b.zh, '。'], `No ${ITEM[c][3]} for me. I’d like ${a.en} and ${b.en}.`, a, b)
}
while (orders.size < 72) { const [a, b] = two(ALL, 5); add(10, ['我', '今天', '很', '忙', '，', '要', ...a.zh, '和', ...b.zh, '。'], `I’m busy today. I’ll have ${a.en} and ${b.en}.`, a, b) }
while (orders.size < 80) { const [a, b] = two(ALL, 5); add(18, ['请', '给', '我们', ...a.zh, '和', ...b.zh, '，', '谢谢', '。'], `Please give us ${a.en} and ${b.en}, thanks.`, a, b) }
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
writeFileSync('src/data/orders.json', JSON.stringify([...orders.values()]))
console.log(`${orders.size} orders`)
