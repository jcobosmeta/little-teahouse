import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { byWord, chapterOf, extraOf, joinPy, pyOf, type Word } from '../engine/content'
import { answer, DAY, newCup, tierOf, TIERS } from '../engine/srs'
import { globalMult, lvl, streakMult, tip, cupIncome } from '../engine/economy'
import { canOrder, makeTask, planShift, sameSentence, specialMult, type Special, type Task } from '../engine/shift'
import { pick } from '../engine/rng'
import { dayKey, known, unreadStory } from '../engine/state'
import { buzz, change, fmt, getSave, useSave } from '../game'
import { audioCtx, fx, hasClip, say, stop, warm, wordKey } from '../audio'
import { Coin, CupArt, Food, Icon, Person, type Mood } from './art'
import { Strokes } from './Strokes'
import { Zh } from './Zh'

const VISITORS = ['小雨', '李医生', '乐乐', 'a', 'bc', 'd', 'ef', 'g', 'hij']
type Result = { right: boolean; coins: number; mended: boolean; cracked: boolean; note?: string } | null
interface Tally { coins: number; right: number; total: number; best: number; mended: string[]; cracked: string[]; up: string[]; met: string[] }

const taskText = (t: Task) => (t.order ? t.order.zh : t.w.ex.zh).join('')
const heardKey = (t: Task) => (t.kind === 'gap' || t.kind === 'build' || t.kind === 'order' ? taskText(t) : wordKey(t.w.w))

export function Shift({ special, onEnd }: { special: Special; onEnd: (story?: number) => void }) {
  const s = useSave()
  const [queue, setQueue] = useState<Task[]>(() => planShift(getSave(), Date.now(), special.id))
  const [at, setAt] = useState(0)
  const [res, setRes] = useState<Result>(null)
  const [streak, setStreak] = useState(0)
  const guards = useRef(Number(special.id === 'white') + Number(lvl(getSave(), 'cat') > 0))
  const missed = useRef(new Set<string>()), repeats = useRef<Record<string, number>>({})
  const [tally, setTally] = useState<Tally>({ coins: 0, right: 0, total: 0, best: 0, mended: [], cracked: [], up: [], met: [] })
  const [leaving, setLeaving] = useState(false)
  const faces = useMemo(() => queue.map((_, i) => VISITORS[(i * 5 + (Date.now() >> 14)) % VISITORS.length]), [])
  const raw = queue[at]
  // Switching to quiet halfway through turns listening tasks into reading ones.
  const task = useMemo(() => (raw?.kind === 'ear' && !s.set.sound ? makeTask('mean', raw.w, s, Math.random, { fresh: raw.fresh, last: raw.last, retry: raw.retry }) : raw), [raw, s.set.sound])

  useEffect(() => { const n = queue[at + 1]; if (n && s.set.sound) { warm(heardKey(n)) } }, [at])
  useEffect(() => () => stop(), [])

  const finish = useCallback(() => {
    change((x) => {
      const k = dayKey(Date.now())
      x.days[k] = (x.days[k] ?? 0) + 1
      x.shifts++
      const cut = dayKey(Date.now() - 400 * DAY)
      for (const d of Object.keys(x.days)) if (d < cut) delete x.days[d]
    })
    if (getSave().set.sound) fx.mend()
  }, [])
  const next = useCallback(() => {
    stop(); setRes(null)
    if (at + 1 >= queue.length) finish()
    setAt(at + 1)
  }, [at, queue.length])

  const meet = () => {
    const now = Date.now(), w = task.w.w
    const pay = Math.round(tip(getSave(), now) * 1.5 * specialMult(special.id, task, getSave(), false) * (lvl(getSave(), 'fruit') ? 2 : 1))
    change((x) => {
      x.cups[w] ??= newCup(now)
      const d = dayKey(now)
      x.newToday = { day: d, n: (x.newToday.day === d ? x.newToday.n : 0) + 1 }
      x.coins += pay; x.earned += pay
    })
    if (s.set.sound) fx.coin()
    setTally((t) => ({ ...t, coins: t.coins + pay, met: [...t.met, w] }))
    next()
  }

  /** Skipping the writing asks about the same word in another way, so it's never a free pass. */
  const swap = () => setQueue((q) => q.map((t, i) => (i === at ? makeTask('char', t.w, getSave()) : t)))

  const settle = (right: boolean, note?: string) => {
    if (res) return
    const now = Date.now(), before = getSave(), w = task.w.w, c = before.cups[w]
    let mended = false, cracked = false, up = false
    const counts = c && !task.retry && task.kind !== 'order'
    let cup = c
    if (counts) {
      const fired = task.fresh && task.last && right && !missed.current.has(w)
      if (!(task.fresh && !task.last && right)) {
        const a = answer(c, right, fired ? Math.max(now, c.due) : now)
        if (fired) a.cup.due = Math.max(a.cup.due, now + 6 * 3_600_000)
        cup = a.cup; mended = a.mended; cracked = a.cracked; up = tierOf(cup.s) > tierOf(c.s)
      }
      cup = { ...cup, [task.kind === 'ear' ? 'ear' : 'eye']: cup[task.kind === 'ear' ? 'ear' : 'eye'] + 1 }
    }
    let st = streak, saved = false
    if (right) st += special.id === 'red' ? 2 : 1
    else if (guards.current > 0 && st > 0) { guards.current--; saved = true } else st = 0
    const kindPay = task.kind === 'order' ? 2 : task.kind === 'build' || task.kind === 'gap' ? 1.5 : task.kind === 'write' ? (lvl(before, 'school') ? 4.5 : 1.5) : task.kind === 'ear' ? 1.2 * (1 + 0.5 * lvl(before, 'phone')) : 1
    const coins = right ? Math.round(tip(before, now) * kindPay * streakMult(st) * specialMult(special.id, task, before, mended) * (task.retry ? 0.3 : 1)) : 0
    change((x) => { if (counts && cup) x.cups[w] = cup; x.coins += coins; x.earned += coins })
    if (!right) {
      missed.current.add(w); buzz(40)
      const again: Task = task.kind === 'order' ? { ...task, id: task.id + 1e6, retry: true } : makeTask(pick(['mean', 'char'] as const), task.w, getSave(), Math.random, { retry: true })
      const tries = (repeats.current[w] = (repeats.current[w] ?? 0) + 1)
      if (tries <= 2) setQueue((q) => { const n = [...q]; n.splice(Math.min(n.length, at + 4), 0, again); return n })
    }
    if (s.set.sound) {
      if (right) (mended ? fx.mend : () => fx.right(st))()
      else fx.wrong()
      const k = heardKey(task)
      if (task.kind !== 'ear' || !right) setTimeout(() => { if (getSave().set.sound) void say(k) }, right ? 260 : 420)
    }
    setStreak(st)
    setTally((t) => ({
      coins: t.coins + coins, right: t.right + Number(right), total: t.total + 1, best: Math.max(t.best, st), met: t.met,
      mended: mended ? [...t.mended, w] : t.mended, cracked: cracked ? [...t.cracked, w] : t.cracked, up: up ? [...t.up, w] : t.up,
    }))
    setRes({ right, coins, mended, cracked, note: saved ? (note ? `${note} ` : '') + 'Your streak is safe this time.' : note })
  }

  // Right answers move on by themselves; mistakes wait for you.
  useEffect(() => {
    if (!res?.right) return
    const long = task.kind === 'order' || task.kind === 'build' || task.kind === 'gap'
    const id = setTimeout(next, res.mended ? 2400 : long ? (s.set.sound ? 2900 : 2000) : s.set.sound ? 1450 : 1000)
    return () => clearTimeout(id)
  }, [res])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && res) { e.preventDefault(); next() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [res, next])

  if (!task) return <Summary t={tally} onEnd={onEnd} />
  const mood: Mood = res ? (res.right ? 'glad' : 'puzzled') : 'plain'
  const who = faces[at % faces.length] ?? VISITORS[at % VISITORS.length]
  return (
    <div class="shift">
      <header class="shiftbar">
        <button class="iconbtn" aria-label="Leave the shift" onClick={() => setLeaving(true)}><Icon name="close" /></button>
        <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={at}><i style={{ transform: `scaleX(${at / queue.length})` }} /></div>
        <span class={`streak${streak >= 5 ? ' hot' : ''}`} aria-label={`Streak ${streak}`}>×{streakMult(streak).toFixed(1)}</span>
        <SoundButton />
      </header>
      {task.kind === 'note' ? <Note key={task.id} ch={task.chapter!} onDone={() => { change((x) => { x.notes[task.chapter!] = 1 }); next() }} />
        : task.kind === 'meet'
        ? <Meet key={task.id} w={task.w} onDone={meet} />
        : (
          <div class="serve" key={task.id}>
            <div class="guest"><Person who={who} mood={mood} /></div>
            <Ask task={task} res={res} onSettle={settle} onSwap={swap} />
          </div>
        )}
      {res && <Feedback task={task} res={res} onNext={next} />}
      {leaving && (
        <div class="veil" onClick={() => setLeaving(false)}><div class="sheet" onClick={(e) => e.stopPropagation()}>
          <h2>Close early?</h2><p>You keep the coins and everything you learned. The day only counts once a shift is finished.</p>
          <button class="main" onClick={() => setLeaving(false)}>Keep going</button><button class="ghost" onClick={() => onEnd()}>Close the shop</button>
        </div></div>
      )}
    </div>
  )
}

function Note({ ch, onDone }: { ch: number; onDone: () => void }) {
  return <div class="meet note"><p class="eyebrow">From the notebook</p><h1>How it works</h1><Tips ch={ch} /><button class="main bottom" onClick={onDone}>Got it</button></div>
}
/** Grammar notes, with the Chinese parts set in the Chinese lettering. */
export const Tips = ({ ch }: { ch: number }) => (
  <ul class="tips">{chapterOf(ch).tips.map((t) => <li key={t}>{t.split(/([\u4e00-\u9fff，。？！…、]+)/).map((x, i) => (i % 2 ? <span key={i} lang="zh-CN" class="zh">{x}</span> : x))}</li>)}</ul>
)

export function SoundButton() {
  const s = useSave()
  return <button class="iconbtn" aria-label={s.set.sound ? 'Sound is on. Switch to quiet' : 'Quiet. Switch sound on'} onClick={() => { if (s.set.sound) stop(); else audioCtx(); change((x) => { x.set.sound = !x.set.sound }) }}><Icon name={s.set.sound ? 'sound' : 'quiet'} /></button>
}

export function Meet({ w, onDone, done = 'Put it on the shelf' }: { w: Word; onDone: () => void; done?: string }) {
  const s = useSave()
  const [draw, setDraw] = useState(-1)
  const chars = [...w.w]
  useEffect(() => { if (s.set.sound) void say(wordKey(w.w)) }, [w])
  return (
    <div class="meet">
      <p class="eyebrow">New word</p>
      <div class="bigword">
        {draw < 0 ? <h1 lang="zh-CN" class={chars.length > 2 ? 'long' : ''}>{w.w}</h1> : <Strokes key={draw} char={chars[draw]} mode="show" size={168} onFail={() => setDraw(-1)} />}
      </div>
      <p class="py big">{pyOf(w)}</p>
      <p class="means">{w.en}</p>
      <div class="row">
        {s.set.sound && <button class="chip" onClick={() => void say(wordKey(w.w))}><Icon name="sound" /> Hear it</button>}
        {s.set.sound && <button class="chip" onClick={() => void say(wordKey(w.w), 0.7)}><Icon name="slow" /> Slowly</button>}
        <button class="chip" onClick={() => setDraw((d) => (d + 1 >= chars.length ? -1 : d + 1))}><Icon name="pen" /> {draw < 0 ? 'Strokes' : draw + 1 < chars.length ? 'Next' : 'Close'}</button>
      </div>
      {w.hint && <p class="hint">{w.hint}</p>}
      <Also w={w} />
      <div class="example"><Zh tokens={w.ex.zh} mark={w.w} pinyin={s.set.pinyin === 'tap' ? undefined : true} /><p class="en">{w.ex.en}</p>
        {s.set.sound && hasClip(w.ex.zh.join('')) && <button class="chip small" onClick={() => void say(w.ex.zh.join(''))}><Icon name="sound" /> Sentence</button>}</div>
      <button class="main bottom" onClick={onDone}>{done}</button>
    </div>
  )
}

/** Useful neighbours of a word that aren't on the exam list themselves. */
export function Also({ w }: { w: Word }) {
  const s = useSave()
  if (!w.also) return null
  return <div class="also"><p>Also good to know</p><div class="row">{w.also.map((t) => { const x = extraOf(t); return <button key={t} onClick={() => { if (s.set.sound) void say(wordKey(t)) }}><b lang="zh-CN">{t}</b><span class="py">{joinPy(x.py)}</span><small>{x.en}</small></button> })}</div></div>
}

const PRAISE = [['好！', 'hǎo', 'Good!'], ['对！', 'duì', 'Correct!'], ['很好！', 'hěn hǎo', 'Very good!']]
function Praise({ n }: { n: number }) {
  const [zh, py, en] = PRAISE[n % PRAISE.length]
  return <span class="praise"><b lang="zh-CN">{zh}</b><small><span class="py">{py}</span> {en}</small></span>
}

function Ask({ task, res, onSettle, onSwap }: { task: Task; res: Result; onSettle: (right: boolean, note?: string) => void; onSwap: () => void }) {
  const s = useSave()
  const [chosen, setChosen] = useState<string | null>(null)
  const choose = (o: string) => { if (res || chosen) return; setChosen(o); onSettle(o === task.right) }
  const w = task.w, heard = task.kind === 'ear' || (task.kind === 'order' && s.set.sound)
  useEffect(() => { if (heard) { const id = setTimeout(() => void say(heardKey(task)), 250); return () => clearTimeout(id) } }, [])
  useEffect(() => {
    if (!task.opts) return
    const f = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (task.opts![i] && !e.ctrlKey && !e.metaKey) choose(task.opts![i]) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  const young = (s.cups[w.w]?.s ?? 0) < 1
  const pyHint = (o: string) => { const x = byWord.get(o); return res && x ? pyOf(x) : '' }

  if (task.kind === 'order') return <TrayOrder task={task} res={res} onSettle={onSettle} />
  if (task.kind === 'build') return <Build task={task} res={res} onSettle={onSettle} />
  if (task.kind === 'write') return <Write task={task} res={res} onSettle={onSettle} onSwap={onSwap} />
  return (
    <>
      <div class="bubble">
        {task.kind === 'mean' && <><p class="ask">What does it mean?</p><p class={`prompt zh${w.w.length > 3 ? ' long' : ''}`} lang="zh-CN">{w.w}</p>{(young || res) && <p class="py">{pyOf(w)}</p>}</>}
        {task.kind === 'pin' && <><p class="ask">How is it said?</p><p class={`prompt zh${w.w.length > 3 ? ' long' : ''}`} lang="zh-CN">{w.w}</p><p class="en">{w.en}</p></>}
        {task.kind === 'char' && <><p class="ask">Which one is it?</p><p class="prompt en">{w.en}</p></>}
        {task.kind === 'gap' && <><p class="ask">What’s missing?</p><Zh tokens={w.ex.zh} hide={res ? undefined : w.w} mark={w.w} /><p class="en">{w.ex.en}</p></>}
        {task.kind === 'ear' && <><p class="ask">What did they say?</p><div class="row"><button class="ear" aria-label="Play again" onClick={() => void say(wordKey(w.w))}><Icon name="sound" /></button><button class="ear small" aria-label="Play slowly" onClick={() => void say(wordKey(w.w), 0.7)}><Icon name="slow" /></button></div>{res && <p class="py">{pyOf(w)} · {w.en}</p>}</>}
      </div>
      <div class={`opts k-${task.kind}`}>
        {task.opts!.map((o, i) => (
          <button key={o} class={`opt${res ? (o === task.right ? ' right' : o === chosen ? ' wrong' : ' dim') : ''}`} disabled={!!res} onClick={() => choose(o)}>
            <kbd>{i + 1}</kbd>
            {task.kind === 'mean' || task.kind === 'pin' ? <span class={task.kind === 'pin' ? 'py' : ''}>{o}</span> : <span lang="zh-CN" class="zh">{o}{res && <small class="py">{pyHint(o)}</small>}</span>}
          </button>
        ))}
      </div>
    </>
  )
}

const TRAY = ['茶', '水', '豆浆', '包子', '豆腐', '苹果', '面包', '饺子']
function TrayOrder({ task, res, onSettle }: { task: Task; res: Result; onSettle: (right: boolean, note?: string) => void }) {
  const s = useSave(), o = task.order!
  const [tray, setTray] = useState<Record<string, number>>({})
  const menu = TRAY.filter((x) => canOrder(x, s))
  const total = Object.values(tray).reduce((a, b) => a + b, 0)
  const add = (x: string, by: number) => { if (res) return; if (s.set.sound) fx.put(); buzz(8); setTray((t) => ({ ...t, [x]: Math.max(0, Math.min(9, (t[x] ?? 0) + by)) })) }
  const serve = () => onSettle(menu.every((x) => (tray[x] ?? 0) === (o.want[x] ?? 0)))
  return (
    <>
      <div class="bubble">
        <p class="ask">Make the order</p><Zh tokens={o.zh} />{res && <p class="en">{o.en}</p>}
        {s.set.sound && <button class="chip small" onClick={() => void say(o.zh.join(''))}><Icon name="sound" /> Again</button>}
      </div>
      <div class="menu">
        {menu.map((x) => { const n = tray[x] ?? 0, want = o.want[x] ?? 0; return (
          <div key={x} class={`dish${n ? ' on' : ''}${res ? (n === want ? (n ? ' right' : ' dim') : ' wrong') : ''}`}>
            <button class="add" disabled={!!res} onClick={() => add(x, 1)} aria-label={`Add ${x}`}><Food name={x} /><span lang="zh-CN" class="zh">{x}</span></button>
            {n > 0 && !res && <button class="less" onClick={() => add(x, -1)} aria-label={`Take one ${x} off`}>−</button>}
            {(n > 0 || (res && want > 0)) && <b class="count">{n}{res && n !== want ? ` → ${want}` : ''}</b>}
          </div>) })}
      </div>
      {!res && <button class="main bottom" disabled={!total} onClick={serve}>Serve</button>}
    </>
  )
}

function Build({ task, res, onSettle }: { task: Task; res: Result; onSettle: (right: boolean, note?: string) => void }) {
  const [put, setPut] = useState<number[]>([])
  const tiles = task.tiles!, target = task.w.ex.zh.filter((t) => /[\u4e00-\u9fff]/.test(t))
  const go = (list: number[]) => { setPut(list); if (list.length === tiles.length) onSettle(sameSentence(list.map((i) => tiles[i]), target)) }
  return (
    <>
      <div class="bubble"><p class="ask">Say it in Chinese</p><p class="prompt en sentence">{task.w.ex.en}</p>{res && <Zh tokens={task.w.ex.zh} mark={task.w.w} />}</div>
      <div class={`strip${res ? (res.right ? ' right' : ' wrong') : ''}`} aria-label="Your sentence">{put.map((i) => <button key={i} class="tile" disabled={!!res} lang="zh-CN" onClick={() => setPut(put.filter((x) => x !== i))}>{tiles[i]}</button>)}</div>
      <div class="tiles">{tiles.map((t, i) => <button key={i} class={`tile${put.includes(i) ? ' used' : ''}`} disabled={!!res || put.includes(i)} lang="zh-CN" onClick={() => go([...put, i])}>{t}</button>)}</div>
    </>
  )
}

function Write({ task, res, onSettle, onSwap }: { task: Task; res: Result; onSettle: (right: boolean, note?: string) => void; onSwap: () => void }) {
  const chars = [...task.w.w], s = useSave()
  const [i, setI] = useState(0)
  const bad = useRef(0)
  const outline = (s.cups[task.w.w]?.s ?? 0) < 4
  return (
    <>
      <div class="bubble slim"><p class="ask">{outline ? 'Trace it' : 'Write it from memory'}</p><p class="prompt en">{task.w.en}</p><p class="py">{pyOf(task.w)}{chars.length > 1 ? ` · ${i + 1} of ${chars.length}` : ''}</p></div>
      <div class="writebox"><Strokes key={i} char={chars[i]} mode="trace" size={232} outline={outline}
        onFail={onSwap}
        onDone={(m) => { bad.current += m; if (i + 1 < chars.length) setTimeout(() => setI(i + 1), 450); else onSettle(bad.current <= 4 * chars.length) }} /></div>
      {!res && <button class="ghost bottom" onClick={onSwap}>Skip writing</button>}
    </>
  )
}

function Feedback({ task, res, onNext }: { task: Task; res: NonNullable<Result>; onNext: () => void }) {
  const w = task.w
  return (
    <div class={`feedback ${res.right ? 'good' : 'bad'}`} role="status" onClick={res.right ? onNext : undefined}>
      {res.right
        ? <p class="fbline">{res.mended ? <b>Mended with gold</b> : <Praise n={task.id} />} {res.note ?? ''}<span class="gain">+{fmt(res.coins)} <Coin /></span></p>
        : <>
          {task.kind === 'order' || task.kind === 'build'
            ? <p class="fbline"><b>Not quite.</b> {task.kind === 'order' ? 'Compare the counts with the order.' : 'Here is the order it goes in.'}</p>
            : <p class="fbline"><b class="zh" lang="zh-CN">{w.w}</b> <span class="py">{pyOf(w)}</span> {w.en}</p>}
          {w.hint && task.kind !== 'order' && task.kind !== 'build' && <p class="small">{w.hint}</p>}
          {res.cracked && <p class="small">This cup cracked. Get it right next time and it’s mended with gold, worth more than before.</p>}
          {res.note && <p class="small">{res.note}</p>}
          <button class="main" onClick={onNext}>Continue</button>
        </>}
    </div>
  )
}

function Summary({ t, onEnd }: { t: Tally; onEnd: (story?: number) => void }) {
  const s = useSave(), now = Date.now(), story = unreadStory(s)
  const show = [...new Set([...t.mended, ...t.up, ...t.met])].slice(0, 12)
  const first = s.days[dayKey(now)] === 1
  const rate = known(s).reduce((a, w) => a + cupIncome(s, s.cups[w.w], now), 0) * globalMult(s)
  return (
    <div class="summary">
      <p class="eyebrow">Shift over</p>
      <h1>{first ? 'That’s today done' : 'Another good shift'}</h1>
      <p class="bigcoins"><Coin /> +{fmt(t.coins)}</p>
      <dl class="stats">
        <div><dt>Right</dt><dd>{t.right} of {t.total}</dd></div><div><dt>Best streak</dt><dd>{t.best}</dd></div><div><dt>Shop earns</dt><dd>{fmt(rate)} an hour</dd></div>
      </dl>
      {show.length > 0 && <div class="cuprow">{show.map((w) => <figure key={w}><CupArt cup={s.cups[w]} word={w} /><figcaption>{t.mended.includes(w) ? 'mended' : t.up.includes(w) ? TIERS[tierOf(s.cups[w].s)].name.toLowerCase() : 'new'}</figcaption></figure>)}</div>}
      {t.cracked.length > 0 && <p class="small">Cracked today: <span lang="zh-CN" class="zh">{t.cracked.join('、')}</span>. They’ll come back soon so you can mend them.</p>}
      <div class="bottom stack">
        {story && <button class="main" onClick={() => onEnd(story.n)}>Read the new story: <span lang="zh-CN">{story.zh}</span></button>}
        <button class={story ? 'ghost' : 'main'} onClick={() => onEnd()}>Back to the shop</button>
      </div>
    </div>
  )
}
