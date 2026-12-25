import { useEffect, useRef } from 'preact/hooks'
import type HanziWriter from 'hanzi-writer'

type CharData = { strokes: string[]; medians: number[][][] }
let all: Promise<Record<string, CharData>> | null = null
const strokes = () => (all ??= fetch(`${import.meta.env.BASE_URL}strokes.json`).then((r) => { if (!r.ok) throw new Error('strokes'); return r.json() }).catch((e) => { all = null; throw e }))

/** One character: plays its stroke order, or lets you trace it with a finger. */
export function Strokes({ char, mode, size = 220, outline = true, onDone, onFail }: { char: string; mode: 'show' | 'trace'; size?: number; outline?: boolean; onDone?: (mistakes: number) => void; onFail?: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const done = useRef(onDone), fail = useRef(onFail)
  done.current = onDone; fail.current = onFail
  useEffect(() => {
    let writer: HanziWriter | null = null, gone = false
    const el = box.current!
    el.innerHTML = ''
    Promise.all([import('hanzi-writer'), strokes()]).then(([m, data]) => {
      if (gone) return
      if (!data[char]) throw new Error('no strokes')
      writer = m.default.create(el, char, {
        width: size, height: size, padding: 10, strokeColor: '#22302f', radicalColor: '#2f6f63', outlineColor: '#cddad3', drawingColor: '#d8412f', drawingWidth: 26,
        highlightColor: '#e8b83a', showOutline: outline, showCharacter: false, showHintAfterMisses: 2, delayBetweenStrokes: 180, strokeAnimationSpeed: 1.4, leniency: 1.25,
        charDataLoader: () => data[char] as never,
      })
      if (mode === 'show') void writer.animateCharacter()
      else void writer.quiz({ onComplete: (r) => done.current?.(r.totalMistakes) })
    }).catch(() => { if (!gone) fail.current?.() })
    return () => { gone = true; try { writer?.cancelQuiz() } catch { /* already finished */ } el.innerHTML = '' }
  }, [char, mode, size, outline])
  return <div class={`strokes ${mode}`} style={{ width: size, height: size }}><svg class="grid" viewBox="0 0 100 100" aria-hidden="true"><path d="M1 1 H99 V99 H1 Z M50 1 V99 M1 50 H99" fill="none" stroke="#d8412f" stroke-width=".7" stroke-dasharray="3 2" opacity=".55" /></svg><div ref={box} /></div>
}
