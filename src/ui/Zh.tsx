import { useState } from 'preact/hooks'
import { glossLine, pyOf, type Word } from '../engine/content'
import { getSave } from '../game'
import { hasClip, say, wordKey } from '../audio'

/** A Chinese sentence. Tap a word for its meaning; pinyin shows above it when the settings call for it. */
export function Zh({ tokens, hide, mark, pinyin }: { tokens: string[]; hide?: string; mark?: string; pinyin?: boolean }) {
  const [open, setOpen] = useState(-1)
  const s = getSave(), g = glossLine(tokens)
  const showPy = (zh: string, w?: Word) => pinyin ?? (s.set.pinyin === 'always' || (s.set.pinyin === 'new' && (!w || (s.cups[zh]?.s ?? 0) < 3)))
  const o = g[open]
  return (
    <div class="zhline">
      <p class="zhtext" lang="zh-CN">
        {g.map((t, i) => t.punct
          ? <span key={i} class="punct">{t.zh}</span>
          : t.zh === hide
            ? <span key={i} class="tok blank"><i>&nbsp;</i><b>　</b></span>
            : (
              <button key={i} type="button" class={`tok${open === i ? ' on' : ''}${t.zh === mark ? ' mark' : ''}`}
                onClick={(e) => { e.stopPropagation(); setOpen(open === i ? -1 : i); if (open !== i && s.set.sound && hasClip(wordKey(t.zh))) void say(wordKey(t.zh)) }}>
                <i lang="zh-Latn">{showPy(t.zh, t.word) || open === i ? t.py : ' '}</i><b>{t.zh}</b>
              </button>
            ))}
      </p>
      {o && <p class="gloss"><b lang="zh-CN">{o.zh}</b> <span class="py">{o.word ? pyOf(o.word) : o.py}</span> {o.en}</p>}
    </div>
  )
}
