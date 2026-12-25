import { useEffect, useRef, useState } from 'preact/hooks'
import { classify, contour, framesOf, median, SHAPE, type Verdict } from '../engine/pitch'
import { withTone } from '../engine/content'
import { pick } from '../engine/rng'
import { tip } from '../engine/economy'
import { audioCtx, fx, hasClip, say, stop } from '../audio'
import { buzz, change, fmt, getSave, useSave } from '../game'
import { Coin, Icon } from './art'
import { TONE_SYLLABLES } from '../data/tones'

const DESC = ['', 'high and level', 'rising, like asking “huh?”', 'low, with a dip', 'falling, like a firm “no!”']
const path = (v: number[], w = 100, h = 60, pad = 8) => v.map((y, i) => `${i ? 'L' : 'M'}${(pad + (i * (w - 2 * pad)) / (v.length - 1)).toFixed(1)} ${(h - pad - y * (h - 2 * pad)).toFixed(1)}`).join(' ')
const Shape = ({ t }: { t: number }) => <svg viewBox="0 0 100 60" class="shape" aria-hidden="true"><path d={path(SHAPE[t])} fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" /></svg>

export function Tones() {
  const s = useSave()
  const [mode, setMode] = useState<'hear' | 'speak'>('hear')
  return (
    <div class="page tones"><h1>Tones</h1>
      <div class="seg" role="tablist"><button role="tab" aria-selected={mode === 'hear'} onClick={() => setMode('hear')}>Listen</button><button role="tab" aria-selected={mode === 'speak'} onClick={() => setMode('speak')}>Speak</button></div>
      {!s.set.sound ? <div class="card"><p>Tones need sound. You’re in quiet mode at the moment.</p><button class="main" onClick={() => { audioCtx(); change((x) => { x.set.sound = true }) }}>Switch sound on</button></div>
        : mode === 'hear' ? <Hear /> : <Speak />}
    </div>
  )
}

const newQ = (last?: string) => {
  const t = getSave().tones, weak = [1, 2, 3, 4].map((n) => { const [r, a] = t[n] ?? [0, 0]; return 1.2 - (r + 1) / (a + 2) })
  let x = Math.random() * weak.reduce((a, b) => a + b, 0), tone = 1
  for (let i = 0; i < 4; i++) if ((x -= weak[i]) <= 0) { tone = i + 1; break }
  let syl: string
  do syl = pick(TONE_SYLLABLES.filter((q) => hasClip(`t:${q}${tone}`))); while (syl === last)
  return { syl, tone }
}
function Hear() {
  const s = useSave()
  const [q, setQ] = useState(() => newQ())
  const [got, setGot] = useState(0)
  const [run, setRun] = useState(0)
  const [pay, setPay] = useState(0)
  const [started, setStarted] = useState(false)
  useEffect(() => { if (started) void say(`t:${q.syl}${q.tone}`) }, [q, started])
  useEffect(() => () => stop(), [])
  const answer = (t: number) => {
    if (got || !started) return
    const right = t === q.tone, coins = right ? Math.max(1, Math.round(tip(getSave(), Date.now()) * 0.3)) : 0
    setGot(t); setRun(right ? run + 1 : 0); setPay(coins)
    change((x) => { const [r, a] = x.tones[q.tone] ?? [0, 0]; x.tones[q.tone] = [r + Number(right), a + 1]; x.coins += coins; x.earned += coins })
    if (right) fx.right(run + 1); else { fx.wrong(); buzz(40) }
  }
  const next = () => { setGot(0); setQ(newQ(q.syl)) }
  useEffect(() => { if (got && got === q.tone) { const id = setTimeout(next, 900); return () => clearTimeout(id) } }, [got])
  return (
    <>
      <div class="card center">
        {!started ? <><p>Chinese syllables change meaning with their melody. Listen, then pick the shape you heard.</p><button class="main" onClick={() => { audioCtx(); setStarted(true) }}>Start</button></>
          : <><button class="ear" aria-label="Play again" onClick={() => void say(`t:${q.syl}${q.tone}`)}><Icon name="sound" /></button>
            <p class="py big">{got ? withTone(q.syl.replace('yi', 'yi'), q.tone) : q.syl}</p>
            <p class="small tall">{got ? (got === q.tone ? <>Yes. +{fmt(pay)} <Coin /></> : <>It was tone {q.tone}: {DESC[q.tone]}.</>) : run > 2 ? `${run} in a row` : ' '}</p>
            {!!got && got !== q.tone && <div class="row"><button class="chip" onClick={() => void say(`t:${q.syl}${got}`)}>Hear tone {got}</button><button class="chip" onClick={() => void say(`t:${q.syl}${q.tone}`)}>Hear tone {q.tone}</button><button class="chip dark" onClick={next}>Next</button></div>}</>}
      </div>
      <div class="tonegrid">{[1, 2, 3, 4].map((t) => { const [r, a] = s.tones[t] ?? [0, 0]; return (
        <button key={t} class={`tonebtn${got ? (t === q.tone ? ' right' : t === got ? ' wrong' : ' dim') : ''}`} disabled={!started || !!got} onClick={() => answer(t)}><Shape t={t} /><b>Tone {t}</b><small>{a ? `${Math.round((100 * r) / a)}% right` : DESC[t].split(',')[0]}</small></button>) })}</div>
    </>
  )
}

const REF_KEY = 'teahouse-voice'
const refs = (): number[] => { try { return JSON.parse(localStorage.getItem(REF_KEY) ?? '[]') } catch { return [] } }
// How far each tone's middle sits from the middle of a voice, in semitones, measured on the two speakers.
const OFFSET = [0, 2, -3, -6.5, 1.6]
/** The middle of your own voice, learned from your recent tries, so a low and a high voice are judged alike. */
const voiceRef = (now: number[], tone: number) => { const all = [...refs(), median(now) - OFFSET[tone]].slice(-16); try { localStorage.setItem(REF_KEY, JSON.stringify(all)) } catch { /* fine */ } return median(all) }

function Speak() {
  const [i, setI] = useState(0)
  const [syl, setSyl] = useState('ma')
  const [state, setState] = useState<'idle' | 'rec' | 'blocked'>('idle')
  const [v, setV] = useState<Verdict | null | undefined>(undefined)
  const [level, setLevel] = useState(0)
  const mic = useRef<MediaStream | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop(); mic.current?.getTracks().forEach((t) => t.stop()) } }, [])
  const tone = ((i % 4) + 1) as 1 | 2 | 3 | 4

  const record = async () => {
    if (state === 'rec') return
    stop(); setV(undefined)
    const c = audioCtx()
    try { mic.current ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }) } catch { setState('blocked'); return }
    if (!alive.current) { mic.current?.getTracks().forEach((t) => t.stop()); return }
    setState('rec')
    const x = await capture(c, mic.current, setLevel, () => alive.current)
    if (!alive.current) return
    setLevel(0); setState('idle')
    const k = Math.max(1, Math.round(c.sampleRate / 16000)), st = contour(framesOf(thin(x, k), c.sampleRate / k))
    const r = st.length >= 8 ? classify(st, voiceRef(st, tone)) : null
    setV(r)
    if (r && r.p[tone - 1] > 0.25) { fx.right(4); const pay = Math.max(1, Math.round(tip(getSave(), Date.now()) * 0.4)); change((s) => { s.coins += pay; s.earned += pay }) }
  }
  const good = v && v.p[tone - 1] > 0.25
  const move = () => { setV(undefined); setI(i + 1); if (tone === 4) setSyl(pick(TONE_SYLLABLES.filter((q) => q !== syl && [1, 2, 3, 4].every((n) => hasClip(`t:${q}${n}`))))) }
  const curve = v ? (() => { const lo = Math.min(...v.curve), hi = Math.max(...v.curve), span = Math.max(7, hi - lo), mid = (hi + lo) / 2; const flat = SHAPE[v.tone], c = (Math.max(...flat) + Math.min(...flat)) / 2; return v.curve.map((y) => Math.max(0, Math.min(1, (y - mid) / span + c))) })() : null
  return (
    <>
      <div class="card center">
        <p class="py big">{withTone(syl, tone)}</p><p class="small">Tone {tone}: {DESC[tone]}</p>
        <svg viewBox="0 0 200 110" class="voice" role="img" aria-label="Target melody and your melody"><path d="M8 20 H192 M8 55 H192 M8 90 H192" stroke="currentColor" opacity=".12" />
          <path d={path(SHAPE[tone], 200, 110, 20)} fill="none" stroke="#a9cdbd" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" />
          {curve && <path class="mine" pathLength={1} d={path(curve, 200, 110, 20)} fill="none" stroke="#d8412f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />}</svg>
        <p class="small tall">{state === 'blocked' ? 'The microphone is blocked. Allow it for this site in your browser settings.' : state === 'rec' ? 'Listening…' : v === undefined ? 'Hear it, then say it.' : v === null ? 'I couldn’t catch that. Closer to the phone, and hold the vowel a little.' : good ? 'That’s it.' : `Sounded more like tone ${v.tone}, ${DESC[v.tone].split(',')[0]}.`}</p>
        <div class="row"><button class="ear small" aria-label="Hear it" disabled={state === 'rec'} onClick={() => void say(`t:${syl}${tone}`)}><Icon name="sound" /></button>
          <button class={`ear mic${state === 'rec' ? ' on' : ''}`} aria-label="Say it" onClick={record} style={{ '--l': level }}><Icon name="mic" /></button>
          <button class="ear small" aria-label="Next tone" disabled={state === 'rec'} onClick={move}><Icon name="next" /></button></div>
      </div>
      <p class="small">A rough guide, not a judge. Your voice is measured on this phone and never recorded or sent.</p>
    </>
  )
}
/** Averages every k samples into one: 48 kHz becomes 16 kHz, plenty for pitch and a third of the work. */
function thin(x: Float32Array, k: number) {
  if (k <= 1) return x
  const o = new Float32Array(Math.floor(x.length / k))
  for (let i = 0; i < o.length; i++) { let a = 0; for (let j = 0; j < k; j++) a += x[i * k + j]; o[i] = a / k }
  return o
}

const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0 }
  process(i) { const x = i[0][0]; if (x) for (const v of x) { this.b[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0 } } return true }
})`
let tapReady: Promise<void> | null = null
/** Listens until you have said something and gone quiet, or for four seconds. The sound stays in memory. */
async function capture(c: AudioContext, stream: MediaStream, level: (v: number) => void, alive: () => boolean): Promise<Float32Array> {
  tapReady ??= c.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })))
  await tapReady
  const src = c.createMediaStreamSource(stream), node = new AudioWorkletNode(c, 'tap', { numberOfOutputs: 0 }), got: Float32Array[] = []
  src.connect(node)
  let t = 0, spoke = -1, floor = 1
  await new Promise<void>((done) => {
    const giveUp = setTimeout(done, 5000)
    node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      const x = e.data; got.push(x); t += x.length / c.sampleRate
      let s = 0; for (const v of x) s += v * v
      const rms = Math.sqrt(s / x.length)
      floor = Math.min(floor, rms); level(Math.min(1, rms * 8))
      if (rms > Math.max(0.012, floor * 4)) spoke = t
      if (!alive() || t > 4 || (spoke > 0 && t - spoke > 0.4)) { clearTimeout(giveUp); done() }
    }
  })
  node.port.onmessage = null; src.disconnect()
  const all = new Float32Array(got.reduce((a, b) => a + b.length, 0))
  let at = 0; for (const g of got) { all.set(g, at); at += g.length }
  return all
}
