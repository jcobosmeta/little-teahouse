import raw from '../data/content.json'

export type Tag = string
export interface Word { w: string; py: string[]; en: string; tag: Tag; ex: { zh: string[]; en: string }; hint: string; ch: number; also?: string[] }
export interface Line { who: string; zh: string[]; en: string }
export interface Chapter { n: number; zh: string; en: string; intro: string; tips: string[]; lines: Line[]; quiz: { q: string; opts: string[] } }

const data = raw as unknown as {
  words: Word[]; chapters: Chapter[]; extra: Record<string, { py: string[]; en: string; name: boolean }>
}
export const WORDS = data.words
export const CHAPTERS = data.chapters
export const byWord = new Map(WORDS.map((w) => [w.w, w]))
export const extraOf = (t: string) => data.extra[t]
export const wordsIn = (ch: number) => WORDS.filter((w) => w.ch === ch)
export const chapterOf = (n: number) => CHAPTERS[n - 1]

export const isPunct = (t: string) => /^[，。？！、：…“”]+$/.test(t)

export interface Gloss { zh: string; py: string; en: string; punct: boolean; word?: Word }

const TONES: Record<string, number> = {}
;['āēīōūǖĀĒĪŌŪ', 'áéíóúǘÁÉÍÓÚ', 'ǎěǐǒǔǚǍĚǏǑǓ', 'àèìòùǜÀÈÌÒÙ'].forEach((s, i) => [...s].forEach((c) => (TONES[c] = i + 1)))
/** Tone of one pinyin syllable: 1 to 4, or 5 when it carries no mark. */
export const toneOf = (syl: string) => { for (const c of syl) if (TONES[c]) return TONES[c]; return 5 }

const PLAIN: Record<string, string> = {}
;['aāáǎà', 'eēéěè', 'iīíǐì', 'oōóǒò', 'uūúǔù', 'üǖǘǚǜ', 'AĀÁǍÀ', 'EĒÉĚÈ', 'OŌÓǑÒ'].forEach((s) => [...s].forEach((c) => (PLAIN[c] = s[0])))
export const plain = (syl: string) => [...syl].map((c) => PLAIN[c] ?? c).join('')
/** Puts a tone mark on a bare syllable, following the usual placement rule. */
export function withTone(bare: string, tone: number) {
  if (tone === 5) return bare
  const at = /[ae]/.test(bare) ? bare.search(/[ae]/) : bare.includes('ou') ? bare.indexOf('o') : Math.max(...[...'iouü'].map((v) => bare.lastIndexOf(v)))
  const row = ['aāáǎà', 'eēéěè', 'iīíǐì', 'oōóǒò', 'uūúǔù', 'üǖǘǚǜ'].find((r) => r[0] === bare[at])
  return row ? bare.slice(0, at) + row[tone] + bare.slice(at + 1) : bare
}
export const joinPy = (py: string[]) =>
  py.reduce((a, s, i) => a + (i && /^[aeoāáǎàēéěèōóǒò]/.test(s) ? '’' : '') + s, '')
export const pyOf = (w: Word) => joinPy(w.py)

// The words that make 一 change its tone when it counts them.
const MEASURE = new Set(['个', '杯', '块', '只', '本', '件', '口', '些', '百', '千', '天', '年'])

/** Splits a sentence into tappable pieces with pinyin as it is really said. */
export function glossLine(tokens: string[]): Gloss[] {
  return tokens.map((t, i) => {
    if (isPunct(t)) return { zh: t, py: '', en: '', punct: true }
    const w = byWord.get(t), x = data.extra[t]
    let py = joinPy(w?.py ?? x?.py ?? [])
    const next = tokens[i + 1], nextSyl = next && !isPunct(next) ? (byWord.get(next)?.py ?? data.extra[next]?.py)?.[0] : undefined
    if (nextSyl) {
      const tone = toneOf(nextSyl)
      if (t === '不' && tone === 4) py = 'bú'
      if (t === '一' && MEASURE.has(next) && tokens[i - 1] !== '第') py = tone === 4 || next === '个' ? 'yí' : 'yì'
    }
    return { zh: t, py, en: w?.en ?? x?.en ?? '', punct: false, word: w }
  })
}
