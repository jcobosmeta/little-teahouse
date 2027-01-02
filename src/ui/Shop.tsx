import { useEffect, useMemo, useState } from 'preact/hooks'
import { chestFull, chestHours, costOf, incomePerHour, lvl, UPGRADES, waiting, type Upgrade } from '../engine/economy'
import { chapterNow, dayKey, daysThisWeek, dueWords, known, newQuota, nextWords, unreadStory } from '../engine/state'
import { canCheck } from '../engine/place'
import { offer, type Special } from '../engine/shift'
import { WORDS } from '../engine/content'
import { change, fmt, useNow, useSave } from '../game'
import { audioCtx, fx } from '../audio'
import { Coin, Icon } from './art'
import { Room } from './Room'
import { SoundButton } from './Shift'

export function Shop({ choose, onShift, onStory, onCheck, onSettings }: { choose: boolean; onCheck: () => void; onShift: (s: Special) => void; onStory: (n: number) => void; onSettings: () => void }) {
  const s = useSave(), now = useNow(1000)
  const [choosing, setChoosing] = useState(choose)
  const [pop, setPop] = useState<{ n: number; id: number } | null>(null)
  const pile = waiting(s, now), full = chestFull(s, now), rate = incomePerHour(s, now)
  const due = dueWords(s, now).length, fresh = Math.min(newQuota(s, now), nextWords(s, 99).length), story = unreadStory(s)
  const week = daysThisWeek(s, now), doneToday = !!s.days[dayKey(now)]
  const start = known(s).length === 0
  const specials = useMemo(() => offer(s, s.shifts * 7919 + Number(dayKey(now).replaceAll('-', ''))), [choosing])

  const collect = () => {
    if (pile < 1) return
    change((x) => { x.coins += pile; x.earned += pile; x.emptied = Date.now() })
    if (s.set.sound) fx.coin()
    setPop({ n: pile, id: Date.now() })
  }
  const open = () => {
    if (s.set.sound) audioCtx()
    if (start) onShift({ id: 'none', zh: '茶', py: 'chá', en: 'Tea', what: '' })
    else setChoosing(true)
  }
  return (
    <div class="shop">
      <Room s={s} hour={new Date(now).getHours()} />
      <div class="topbar">
        <span class="purse"><Coin /> <b>{fmt(s.coins)}</b>{rate > 0 && <small>{fmt(rate)}/h</small>}</span>
        <span class="grow" /><SoundButton /><button class="iconbtn" aria-label="Settings" onClick={onSettings}><Icon name="gear" /></button>
      </div>
      <div class="under">
        {!start && (
          <button class={`chest${full ? ' full' : ''}`} disabled={pile < 1} onClick={collect}>
            <Coin /><span><b>{pile < 1 ? 'The cups are at work' : `Collect ${fmt(pile)}`}</b><small>{full ? 'The box is full' : `Holds up to ${chestHours(s)} hours of earnings`}</small></span>
            {pop && <i key={pop.id} class="fly">+{fmt(pop.n)}</i>}
          </button>
        )}
        {!start && <div class="week" aria-label="Days with a finished shift this week">
          {week.map((d) => <span key={d.key} class={`${d.done ? 'done' : ''}${d.today ? ' today' : ''}`}><i>{new Date(d.key + 'T12:00').toLocaleDateString('en-US', { weekday: 'narrow' })}</i></span>)}
          <p>{doneToday ? 'Open today. Come back any time.' : `${week.filter((d) => d.done).length} of the last 7 days`}</p>
        </div>}
        <button class="main huge" onClick={open}>
          {start ? 'Open the teahouse' : 'Start a shift'}
          <small>{start ? 'About three minutes' : [due && `${due} ${due === 1 ? 'cup has' : 'cups have'} gone cold`, fresh && `${fresh} new ${fresh === 1 ? 'word' : 'words'}`].filter(Boolean).join(' · ') || 'Practice, nothing is due'}</small>
        </button>
        {canCheck(s) && <button class="chip checkbtn" onClick={onCheck}>{s.checked || !start ? 'Check more words you know' : 'I already know some Chinese'}</button>}
        {story && <button class="storycard" onClick={() => onStory(story.n)}><span class="eyebrow">New story</span><b><span lang="zh-CN" class="zh">{story.zh}</span> {story.en}</b><Icon name="next" /></button>}
        {!start && <InstallCard />}
        {start && <p class="intro">You’ve been given the keys to an old teahouse. Every Chinese word you learn becomes a cup on your shelf, and every cup earns for the shop.</p>}
        {!start && <Market />}
        <p class="foot">Chapter {chapterNow(s)} of 20 · {known(s).length} of {WORDS.length} words</p>
      </div>
      {choosing && (
        <div class="veil" onClick={() => setChoosing(false)}><div class="sheet" onClick={(e) => e.stopPropagation()}>
          <h2>What’s brewing today?</h2><p>Pick one. It lasts for this shift.</p>
          <div class="specials">{specials.map((x) => <button key={x.id} class={`special ${x.id}`} onClick={() => onShift(x)}><b lang="zh-CN" class="zh">{x.zh}</b><span class="py">{x.py}</span><span class="nm">{x.en}</span><small>{x.what}</small></button>)}</div>
        </div></div>
      )}
    </div>
  )
}

// Chrome on Android offers installation through this event; it can fire before the shop is on screen.
type InstallEvent = Event & { prompt(): Promise<void> }
let install: InstallEvent | null = null
const waitingFor = new Set<() => void>()
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as InstallEvent; waitingFor.forEach((f) => f()) })
addEventListener('appinstalled', () => { install = null; waitingFor.forEach((f) => f()) })
function InstallCard() {
  const [, redraw] = useState(0)
  useEffect(() => { const f = () => redraw((n) => n + 1); waitingFor.add(f); return () => { waitingFor.delete(f) } }, [])
  if (!install) return null
  return <button class="storycard" onClick={() => { void install?.prompt(); install = null; redraw((n) => n + 1) }}><span class="eyebrow">Keep it on this device</span><b>Add the teahouse to your home screen</b><Icon name="next" /></button>
}

function Market() {
  const s = useSave(), ch = chapterNow(s)
  const open = UPGRADES.filter((u) => u.ch <= ch && lvl(s, u.id) < u.max).sort((a, b) => costOf(a, lvl(s, a.id)) - costOf(b, lvl(s, b.id)))
  const later = UPGRADES.find((u) => u.ch > ch), owned = UPGRADES.filter((u) => lvl(s, u.id) >= u.max)
  const buy = (u: Upgrade) => {
    const c = costOf(u, lvl(s, u.id))
    if (s.coins < c) return
    // Empty the box first, so a new multiplier never applies to hours already worked.
    change((x) => { const w = waiting(x, Date.now()); x.coins += w - c; x.earned += w; x.emptied = Date.now(); x.up[u.id] = lvl(x, u.id) + 1 })
    if (s.set.sound) fx.mend()
  }
  return (
    <section class="market"><h2>For the shop</h2>
      {open.map((u) => { const l = lvl(s, u.id), c = costOf(u, l); return (
        <button key={u.id} class="ware" disabled={s.coins < c} onClick={() => buy(u)}>
          <span class="zh" lang="zh-CN">{u.zh}</span>
          <span class="txt"><b>{u.en}{u.max > 1 && <small> {l}/{u.max}</small>} <span class="py">{u.py}</span></b><small>{u.what}</small></span>
          <span class="price"><Coin /> {fmt(c)}</span>
        </button>) })}
      {later && <p class="small quietline"><Icon name="lock" /> More arrives in chapter {later.ch}</p>}
      {owned.length > 0 && <p class="small quietline">Complete: {owned.map((u) => u.en).join(', ')}</p>}
    </section>
  )
}
