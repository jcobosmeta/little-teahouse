// Finds the melody of a spoken syllable and decides which of the four tones it is closest to.
// Everything runs on the phone; no recording is kept or sent anywhere.

/** Pitch of one short window in Hz, or 0 when it isn't voiced. Normalised autocorrelation. */
export function pitchAt(x: Float32Array, sr: number, lo = 70, hi = 450): number {
  const n = x.length
  let mean = 0
  for (let i = 0; i < n; i++) mean += x[i]
  mean /= n
  let e = 0
  for (let i = 0; i < n; i++) { const v = x[i] - mean; e += v * v }
  if (Math.sqrt(e / n) < 0.006) return 0
  const minLag = Math.floor(sr / hi), maxLag = Math.min(Math.floor(sr / lo), Math.floor(n / 2))
  const c = new Float32Array(maxLag + 2)
  let best = 0
  for (let k = minLag; k <= maxLag; k++) {
    let s = 0, a = 0, b = 0
    for (let i = 0; i + k < n; i++) { const p = x[i] - mean, q = x[i + k] - mean; s += p * q; a += p * p; b += q * q }
    c[k] = s / Math.sqrt(a * b + 1e-12)
    if (c[k] > best) best = c[k]
  }
  if (best < 0.6) return 0
  // The first strong peak is the pitch; later ones are its multiples.
  for (let k = minLag + 1; k < maxLag; k++)
    if (c[k] > best * 0.9 && c[k] >= c[k - 1] && c[k] >= c[k + 1]) {
      const d = (c[k - 1] - c[k + 1]) / (2 * (c[k - 1] - 2 * c[k] + c[k + 1]) || 1)
      return sr / (k + Math.max(-1, Math.min(1, d)))
    }
  return 0
}

export interface Frame { t: number; hz: number; rms: number }
const EDGE = 0.1
/** The longest voiced stretch, with octave slips and breathy edges removed, as semitones. */
export function contour(frames: Frame[]): number[] {
  const loud = Math.max(0, ...frames.map((f) => f.rms))
  let best: Frame[] = [], cur: Frame[] = [], gap = 0
  const flush = () => { if (cur.length > best.length) best = cur; cur = []; gap = 0 }
  for (const f of frames) {
    if (f.hz && f.rms > loud * 0.12) { cur.push(f); gap = 0 } else if (cur.length && ++gap > 5) flush()   // creaky third tones drop out for a moment
  }
  flush()
  if (best.length < 5) return []
  // Quiet edges are consonants and breath, not melody.
  const peak = Math.max(...best.map((f) => f.rms))
  while (best.length > 6 && best[0].rms < peak * EDGE) best.shift()
  while (best.length > 6 && best[best.length - 1].rms < peak * EDGE) best.pop()
  const st = best.map((f) => 12 * Math.log2(f.hz / 100)), mid = [...st].sort((a, b) => a - b)[st.length >> 1]
  for (let i = 0; i < st.length; i++) { while (st[i] - mid > 9) st[i] -= 12; while (mid - st[i] > 11) st[i] += 12 }
  return st.map((_, i) => { const w = st.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return w[w.length >> 1] })
}
export function resample(a: number[], n = 16): number[] {
  return Array.from({ length: n }, (_, i) => { const p = (i * (a.length - 1)) / (n - 1), j = Math.floor(p), f = p - j; return a[j] * (1 - f) + (a[j + 1] ?? a[j]) * f })
}

export interface Verdict { tone: 1 | 2 | 3 | 4; curve: number[] }
// Weights learned from two native speakers. Trained on either one alone, it names the other's tone about 95% of the time.
const W = [[0.498, 0.315, 0.411, 0.293, 0.366, 0.455, 0.669, 0.413, 1.507, -0.809, 0.4, 0.107, -0.711, -1.324, 2.462], [-0.593, -0.585, -0.563, -0.485, -0.213, 0.142, 0.493, 0.58, 0.038, 0.871, -1.189, 0.093, -0.321, -0.026, 0.502], [-0.401, -0.435, -0.557, -0.652, -0.671, -0.674, -0.729, -0.665, 0.139, -0.191, 0.893, -0.12, 0.094, 0.298, -2.662], [0.496, 0.705, 0.709, 0.844, 0.518, 0.077, -0.433, -0.328, -1.684, 0.129, -0.104, -0.08, 0.938, 1.052, -0.302]]

export interface Verdict { tone: 1 | 2 | 3 | 4; p: number[]; curve: number[] }
/** `ref` is the middle of the speaker's own range, in the same semitones as the contour. */
export function classify(st: number[], ref: number): Verdict | null {
  if (st.length < 5) return null
  const z = Array.from({ length: 8 }, (_, i) => { const at = (0.05 + (0.9 * i) / 7) * (st.length - 1), j = Math.floor(at); return st[j] + (at - j) * ((st[j + 1] ?? st[j]) - st[j]) - ref })
  const hi = Math.max(...z), slope = (z[7] - z[1]) / 5, h = z.reduce((a, b) => a + b, 0) / 40
  const f = [...z.map((v) => v / 5), Math.log(st.length / 25), slope * slope, h * h, slope * h, (hi - z[7]) / 5, (hi - Math.min(...z)) / 5, 1]
  const s = W.map((w) => w.reduce((a, v, i) => a + v * f[i], 0)), top = Math.max(...s)
  const e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0), p = e.map((v) => v / sum)
  return { tone: (p.indexOf(Math.max(...p)) + 1) as Verdict['tone'], p, curve: resample(st, 20) }
}
export const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]

/** The textbook shapes, 0 (low) to 1 (high), for drawing. */
export const SHAPE: Record<number, number[]> = { 1: [0.9, 0.9, 0.9, 0.9, 0.9], 2: [0.45, 0.48, 0.6, 0.78, 0.97], 3: [0.42, 0.2, 0.05, 0.12, 0.6], 4: [0.97, 0.85, 0.6, 0.3, 0.05] }

export function framesOf(x: Float32Array, sr: number): Frame[] {
  const win = Math.round(sr * 0.04), hop = Math.round(sr * 0.012), out: Frame[] = []
  for (let i = 0; i + win <= x.length; i += hop) {
    const w = x.subarray(i, i + win)
    let e = 0
    for (let k = 0; k < win; k++) e += w[k] * w[k]
    out.push({ t: i / sr, hz: pitchAt(w, sr), rms: Math.sqrt(e / win) })
  }
  return out
}
