import { useEffect, useState } from 'preact/hooks'
import { load, store, type Save } from './engine/state'

let save: Save = load(Date.now())
const subs = new Set<() => void>()
export const getSave = () => save
export const storageOk = { ok: true }
/** The only way the save changes: copy, edit, write to the phone, redraw. */
export function change(edit: (s: Save) => void) {
  const next = structuredClone(save)
  edit(next)
  save = next
  storageOk.ok = store(save)
  subs.forEach((f) => f())
}
export function useSave(): Save {
  const [, redraw] = useState(0)
  useEffect(() => { const f = () => redraw((n) => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  return save
}
/** Redraws every `ms`, for anything that counts up while you watch. */
export function useNow(ms = 1000) {
  const [now, set] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => { if (!document.hidden) set(Date.now()) }, ms); return () => clearInterval(id) }, [ms])
  return now
}
export const buzz = (ms: number) => { try { navigator.vibrate?.(ms) } catch { /* not supported */ } }
export const fmt = (n: number) => n < 10_000 ? Math.floor(n).toLocaleString('en-US') : n < 1e6 ? `${(n / 1e3).toFixed(n < 1e5 ? 1 : 0)}k` : `${(n / 1e6).toFixed(2)}M`
