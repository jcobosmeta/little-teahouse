import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { chapterOf, CHAPTERS, wordsIn } from '../engine/content'
import { lvl, tip } from '../engine/economy'
import { shuffle } from '../engine/rng'
import { chapterMet, chapterNow } from '../engine/state'
import { fx, hasClip, say, stop, warm } from '../audio'
import { change, fmt, getSave, useSave } from '../game'
import { Coin, Icon, Person, REGULARS } from './art'
import { SoundButton } from './Shift'
import { Zh } from './Zh'

const NAME: Record<string, string> = { 你: 'You', 小雨: 'Xiaoyu', 王先生: 'Mr Wang', 李医生: 'Dr Li', 乐乐: 'Lele', 小雪: 'Xiaoxue', 老人: 'The stallholder' }

export function Stories({ onOpen }: { onOpen: (n: number) => void }) {
  const s = useSave(), at = chapterNow(s)
  const next = CHAPTERS.find((c) => !chapterMet(s, c.n))
  return (
    <div class="page stories"><h1>Stories</h1>
      <p class="lead">One for each chapter, using only words you know.</p>
      {CHAPTERS.filter((c) => c.n <= at).map((c) => { const ok = chapterMet(s, c.n), left = wordsIn(c.n).filter((w) => !s.cups[w.w]).length; return (
        <button key={c.n} class={`storyrow${ok && !s.stories[c.n] ? ' unread' : ''}`} disabled={!ok} onClick={() => onOpen(c.n)}>
          <span class="num">{c.n}</span><span class="txt"><b><span lang="zh-CN" class="zh">{c.zh}</span> {c.en}</b><small>{!ok ? `${left} more ${left === 1 ? 'word' : 'words'} to go` : s.stories[c.n] ? 'Read again' : 'New'}</small></span><Icon name={ok ? 'next' : 'lock'} />
        </button>) })}
      {next && next.n < 20 && <p class="foot">The story goes on for {20 - at} more chapters.</p>}
    </div>
  )
}

export function Story({ n, onEnd }: { n: number; onEnd: () => void }) {
  const s = useSave(), c = chapterOf(n)
  const [shown, setShown] = useState(0)      // 0 is the opening page
  const [en, setEn] = useState<Record<number, boolean>>({})
  const [picked, setPicked] = useState<string | null>(null)
  const [paid, setPaid] = useState(0)
  const opts = useMemo(() => shuffle(c.quiz.opts), [n])
  const end = useRef<HTMLDivElement>(null)
  const done = shown > c.lines.length
  const voice = (i: number) => { const k = c.lines[i]?.zh.join(''); if (k && getSave().set.sound && hasClip(k)) void say(k) }
  const next = () => { setShown(shown + 1); if (shown < c.lines.length) voice(shown); if (s.set.sound && c.lines[shown + 1]) warm(c.lines[shown + 1].zh.join('')) }
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [shown, picked])
  useEffect(() => () => stop(), [])
  const answer = (o: string) => {
    if (picked) return
    setPicked(o)
    const right = o === c.quiz.opts[0], x = getSave(), first = !x.stories[n]
    const pay = Math.round(tip(x, Date.now()) * (right ? 12 : 6) * (first ? 1 : 0.2) * (1 + 0.5 * lvl(x, 'book')))
    change((v) => { v.stories[n] = (v.stories[n] ?? 0) + 1; v.coins += pay; v.earned += pay })
    setPaid(pay)
    if (s.set.sound) right ? fx.mend() : fx.wrong()
  }
  return (
    <div class="story">
      <header class="shiftbar"><button class="iconbtn" aria-label="Leave the story" onClick={onEnd}><Icon name="close" /></button><p class="ttl"><span lang="zh-CN" class="zh">{c.zh}</span> {c.en}</p><SoundButton /></header>
      <div class="scroll">
        <p class="scene">{c.intro}</p>
        {c.lines.slice(0, shown).map((l, i) => (
          <div key={i} class={`line${l.who === '你' ? ' me' : ''}`}>
            {REGULARS.includes(l.who) && <Person who={l.who} />}
            <div class="say"><p class="who">{NAME[l.who] ?? l.who}</p><Zh tokens={l.zh} />
              {en[i] ? <p class="en">{l.en}</p> : null}
              <div class="row left">{!en[i] && <button class="mini" onClick={() => setEn({ ...en, [i]: true })}>English</button>}{s.set.sound && <button class="mini" onClick={() => voice(i)}>Hear</button>}</div></div>
          </div>))}
        {done && (
          <div class="quiz"><p class="q">{c.quiz.q}</p>
            {opts.map((o) => <button key={o} class={`opt${picked ? (o === c.quiz.opts[0] ? ' right' : o === picked ? ' wrong' : ' dim') : ''}`} disabled={!!picked} onClick={() => answer(o)}>{o}</button>)}
            {picked && <p class="bigcoins"><Coin /> +{fmt(paid)}</p>}</div>)}
        <div ref={end} />
      </div>
      {!done ? <button class="main bottom" onClick={next}>{shown === 0 ? 'Begin' : shown < c.lines.length ? 'Next' : 'One question'}</button> : picked ? <button class="main bottom" onClick={onEnd}>{n === 20 ? 'The end' : 'Close the book'}</button> : null}
    </div>
  )
}
