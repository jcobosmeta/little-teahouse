import css from '../src/style.css?raw'
import { describe, expect, it } from 'vitest'

describe('styles', () => {
  // A modifier such as .feedback.good must not also be a component of its own: its layout would leak in.
  it('keeps layout classes and modifiers apart', () => {
    const rules = css.split('}').map((r) => r.split('{')).filter((r) => r.length >= 2).map((r) => ({ sel: r[r.length - 2].trim(), body: r[r.length - 1] }))
    const layout = new Set<string>()
    for (const r of rules) {
      const alone = r.sel.match(/^\.([\w-]+)$/)
      if (alone && /display: grid|(^|;| )width: \d+px/.test(r.body)) layout.add(alone[1])
    }
    expect(layout.size).toBeGreaterThan(20)
    for (const r of rules) for (const m of r.sel.match(/\.[\w-]+(\.[\w-]+)+/g) ?? []) {
      for (const c of m.split('.').slice(2)) expect(layout.has(c), `.${c} in ${m}`).toBe(false)
    }
  })
})
