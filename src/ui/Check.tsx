import { useEffect, useMemo, useState } from 'preact/hooks'
import { CHAPTERS, pyOf, wordsIn } from '../engine/content'
import { checkChapter, closeChapter, placeWord } from '../engine/place'
import { buzz, change, getSave, useSave } from '../game'
import { fx } from '../audio'
import { Icon, Person } from './art'

/** A quick look at what you already know, a chapter at a time. Each right answer is kept at once, so leaving is always safe. */
export function Check({ onEnd }: { onEnd: () => void }) {
  const s = useSave()
  const [ch, setCh] = useState(() => getSave().checked + 1)
  const [at, setAt] = useState(0), [chosen, setChosen] = useState<string | null>(null)
  const list = useMemo(() => checkChapter(getSave(), ch), [ch])
  const q = list[at], right = chosen !== null && chosen === q?.right

  const choose = (o: string) => {
    if (chosen !== null || !q) return
    setChosen(o)
    if (o === q.right) { change((x) => placeWord(x, q.w.w, Date.now())); if (s.set.sound) fx.right(1) }
    else buzz(30)
  }
  useEffect(() => {
    if (chosen === null) return
    // Long enough to read the right answer after a miss.
    const id = setTimeout(() => { if (at + 1 >= list.length) change((x) => closeChapter(x, ch)); setAt(at + 1); setChosen(null) }, right ? 420 : 1500)
    return () => clearTimeout(id)
  }, [chosen])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 4 && q?.opts[n - 1]) choose(q.opts[n - 1]); else if (e.key === '0') choose('') }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  useEffect(() => { scrollTo(0, 0) }, [ch, q === undefined])

  if (!q) {
    const all = wordsIn(ch), got = all.filter((w) => s.cups[w.w]).length, left = all.length - got
    const more = ch < CHAPTERS.length, go = got >= 8
    const on = more && <button key="on" class={go ? 'main' : 'ghost'} onClick={() => { setCh(ch + 1); setAt(0) }}>Check chapter {ch + 1}{go ? '' : ' anyway'}</button>
    const out = <button key="out" class={go && more ? 'ghost' : 'main'} onClick={onEnd}>That’s enough, open the shop</button>
    return (
      <div class="summary">
        <p class="eyebrow">Chapter {ch} of {CHAPTERS.length}</p>
        <h1>You know {got} of {all.length}</h1>
        <p>{got === 0 ? 'These words will come as new ones, a few per shift.' : left === 0 ? 'All of them are on your shelf.' : `${got === 1 ? 'That one is' : 'Those are'} on your shelf. The other ${left === 1 ? 'one will come as a new word' : `${left} will come as new words`}.`}</p>
        <p class="lead">{go ? 'Keep going until it gets hard. Your shelf is saved as you go.' : 'This looks like a good place to start learning.'}</p>
        <div class="bottom stack">{go ? [on, out] : [out, on]}</div>
      </div>
    )
  }
  return (
    <div class="shift">
      <header class="shiftbar">
        <button class="iconbtn" aria-label="Stop checking" onClick={onEnd}><Icon name="close" /></button>
        <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={at}><i style={{ transform: `scaleX(${at / list.length})` }} /></div>
        <span class="streak">Ch. {ch}</span>
      </header>
      <div class="serve" key={q.w.w}>
        <div class="guest"><Person who="李医生" mood={chosen === null ? 'plain' : right ? 'glad' : 'puzzled'} /></div>
        <div class="bubble"><p class="ask">What does it mean?</p><p class={`prompt zh${q.w.w.length > 3 ? ' long' : ''}`} lang="zh-CN">{q.w.w}</p>{chosen !== null && <p class="py">{pyOf(q.w)}</p>}</div>
        <div class="opts k-mean">{q.opts.map((o, i) => (
          <button key={o} class={`opt${chosen !== null ? (o === q.right ? ' right' : o === chosen ? ' wrong' : ' dim') : ''}`} disabled={chosen !== null} onClick={() => choose(o)}><kbd>{i + 1}</kbd><span>{o}</span></button>))}
          <button class="ghost" disabled={chosen !== null} onClick={() => choose('')}>I don’t know it</button>
        </div>
      </div>
    </div>
  )
}
