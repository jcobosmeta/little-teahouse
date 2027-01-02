import { useEffect, useState } from 'preact/hooks'
import { CHAPTERS, pyOf, wordsIn, type Word } from '../engine/content'
import { setDone, cupIncome } from '../engine/economy'
import { isDue, TIERS, tierOf } from '../engine/srs'
import { chapterNow, dueWords, known } from '../engine/state'
import { audioCtx, hasClip, say, wordKey } from '../audio'
import { change, fmt, useNow, useSave } from '../game'
import { CupArt, Icon } from './art'
import { Also, Tips } from './Shift'
import { Strokes } from './Strokes'
import { Zh } from './Zh'

export function Cups({ onShift }: { onShift: () => void }) {
  const s = useSave(), now = useNow(30_000), at = chapterNow(s)
  const [open, setOpen] = useState<Word | null>(null)
  const cold = dueWords(s, now).length
  // Having looked is what clears the dot on the tab, also for cups that went cold while you were here.
  useEffect(() => { const look = () => change((x) => { x.looked = Date.now() }); look(); return look }, [])
  const count = TIERS.map((_, i) => known(s).filter((w) => tierOf(s.cups[w.w].s) === i).length)
  return (
    <div class="page cups">
      <h1>Your cups</h1>
      {known(s).length === 0 ? <p class="lead">Every word you learn is a cup. Look after it and its glaze gets finer. The first five are waiting downstairs.</p>
        : <ul class="tiers">{TIERS.map((t, i) => <li key={t.name}><b>{count[i]}</b><span>{t.name}</span></li>)}</ul>}
      {cold > 0 && <button class="storycard coldcard" onClick={() => { if (s.set.sound) audioCtx(); onShift() }}><span class="eyebrow"><i class="dot" /> {cold} {cold === 1 ? 'cup has' : 'cups have'} gone cold</span><b>Warm {cold === 1 ? 'it' : 'them'} up in a shift</b><Icon name="next" /></button>}
      {CHAPTERS.map((c) => {
        const ws = wordsIn(c.n), met = ws.filter((w) => s.cups[w.w]).length
        if (c.n > at + 1) return null
        return (
          <section key={c.n} class="shelf">
            <h2><span lang="zh-CN" class="zh">{c.zh}</span> {c.en}<small>{setDone(s, c.n) ? 'Full set · +10%' : `${met} of 15`}</small></h2>
            <div class="row5">{ws.map((w) => { const cup = s.cups[w.w], off = cup && isDue(cup, now); return (
              <button key={w.w} class="cupbtn" disabled={!cup} aria-label={cup ? `${w.w}, ${w.en}${off ? ', gone cold' : ''}` : 'Not met yet'} onClick={() => setOpen(w)}><CupArt cup={cup} word={w.w} cold={off} />{off && <i class="dot" />}</button>) })}</div>
            {met >= 4 && <details><summary>Notes for this chapter</summary><Tips ch={c.n} /></details>}
          </section>)
      })}
      {known(s).length > 0 && <p class="foot">When all 15 cups of a chapter are celadon or finer, the set is full and everything earns 10% more.</p>}
      {at < 19 && <p class="foot">{20 - at - 1} more shelves after these.</p>}
      {open && <Detail w={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function ago(ms: number) { const h = ms / 3_600_000; return h < 1 ? 'in a few minutes' : h < 24 ? `in ${Math.round(h)} h` : `in ${Math.round(h / 24)} days` }
function Detail({ w, onClose }: { w: Word; onClose: () => void }) {
  const s = useSave(), c = s.cups[w.w], now = Date.now(), t = tierOf(c.s)
  const [draw, setDraw] = useState<number>(-1)
  const [trace, setTrace] = useState(false)
  const chars = [...w.w]
  useEffect(() => { if (s.set.sound) void say(wordKey(w.w)) }, [w])
  return (
    <div class="veil" onClick={onClose}><div class="sheet detail" onClick={(e) => e.stopPropagation()}>
      <button class="iconbtn x" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      <div class="dhead">{draw < 0 ? <CupArt cup={c} word={w.w} cold={isDue(c, now)} /> : <Strokes key={`${draw}${trace}`} char={chars[draw]} mode={trace ? 'trace' : 'show'} size={190} onFail={() => setDraw(-1)} />}
        <div><p class="zh huge2" lang="zh-CN">{w.w}</p><p class="py">{pyOf(w)}</p><p>{w.en}</p></div></div>
      <div class="row">
        {s.set.sound && <button class="chip" onClick={() => void say(wordKey(w.w))}><Icon name="sound" /> Hear it</button>}
        <button class="chip" onClick={() => { setTrace(false); setDraw(draw < 0 || trace ? 0 : draw + 1 < chars.length ? draw + 1 : -1) }}><Icon name="next" /> {!trace && draw >= 0 ? (draw + 1 < chars.length ? 'Next' : 'Close') : 'Strokes'}</button>
        <button class="chip" onClick={() => { setTrace(true); setDraw(draw < 0 || !trace ? 0 : draw + 1 < chars.length ? draw + 1 : -1) }}><Icon name="pen" /> {trace && draw >= 0 ? (draw + 1 < chars.length ? 'Next' : 'Close') : 'Trace'}</button>
      </div>
      {w.hint && <p class="hint">{w.hint}</p>}
      <Also w={w} />
      <div class="example"><Zh tokens={w.ex.zh} mark={w.w} /><p class="en">{w.ex.en}</p>{s.set.sound && hasClip(w.ex.zh.join('')) && <button class="chip small" onClick={() => void say(w.ex.zh.join(''))}><Icon name="sound" /> Sentence</button>}</div>
      <p class="small">{TIERS[t].name}{c.crack ? ', cracked' : ''}{c.gold ? `, ${c.gold} gold ${c.gold === 1 ? 'seam' : 'seams'}` : ''} · earns {fmt(cupIncome(s, c, now))} an hour · {isDue(c, now) ? 'gone cold, waiting for you' : `next review ${ago(c.due - now)}`} · right {c.ok} of {c.ok + c.bad}</p>
    </div></div>
  )
}
