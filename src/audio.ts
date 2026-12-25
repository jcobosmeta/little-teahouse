// Voices come in one file per chapter (all clips glued together), so the game needs few downloads and works offline.
import index from './data/audio-index.json'

const INDEX = index as unknown as Record<string, [pack: string, at: number, len: number]>
let ctx: AudioContext | null = null
const packs = new Map<string, Promise<ArrayBuffer>>()
const clips = new Map<string, AudioBuffer>()
let playing: AudioBufferSourceNode | null = null
let token = 0

export function audioCtx() {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') void ctx.resume()
  return ctx
}
const pack = (name: string) => {
  let p = packs.get(name)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}voice/${name}.bin`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() })
    p.catch(() => packs.delete(name))
    packs.set(name, p)
  }
  return p
}
export const hasClip = (key: string) => key in INDEX
export const wordKey = (w: string) => `w:${w}`

export async function clip(key: string): Promise<AudioBuffer | null> {
  const got = clips.get(key)
  if (got) return got
  const e = INDEX[key]
  if (!e) return null
  const buf = await pack(e[0])
  const a = await audioCtx().decodeAudioData(buf.slice(e[1], e[1] + e[2]))
  if (clips.size > 80) clips.delete(clips.keys().next().value!)
  clips.set(key, a)
  return a
}
export const warm = (key: string) => { void clip(key).catch(() => {}) }

export function stop() { token++; try { playing?.stop() } catch { /* already over */ } playing = null }
/** Plays a clip and resolves when it ends. Starting another one cuts this one off. */
export async function say(key: string, rate = 1): Promise<void> {
  stop()
  const mine = token
  let a: AudioBuffer | null = null
  try { a = await clip(key) } catch { return }
  if (!a || mine !== token) return
  const c = audioCtx(), n = c.createBufferSource()
  n.buffer = a; n.playbackRate.value = rate
  n.connect(c.destination)
  playing = n
  return new Promise((done) => { n.onended = () => done(); n.start() })
}

// Small sound effects, made on the spot. Right answers climb a Chinese five-note scale as the streak grows.
const SCALE = [0, 2, 4, 7, 9]
function tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
  const c = audioCtx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len)
}
export const fx = {
  right(streak: number) {
    const n = Math.min(streak, 14), f = 392 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12)
    tone(f, 0, 0.5, 0.13); tone(f * 2, 0, 0.25, 0.05); tone(f * 1.5, 0.07, 0.4, 0.05)
  },
  wrong() { tone(150, 0, 0.22, 0.16, 'triangle'); tone(110, 0.05, 0.25, 0.12, 'triangle') },
  coin() { tone(1175, 0, 0.12, 0.06, 'triangle'); tone(1568, 0.06, 0.25, 0.06, 'triangle') },
  mend() { SCALE.forEach((s, i) => tone(523 * 2 ** (s / 12), i * 0.07, 0.6, 0.07)) },
  put() { tone(660, 0, 0.06, 0.08, 'triangle') },
}
