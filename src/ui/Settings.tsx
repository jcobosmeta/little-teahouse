import { useRef, useState } from 'preact/hooks'
import { parseSave } from '../engine/state'
import { change, getSave, storageOk, useSave } from '../game'
import { Icon } from './art'

function Choice<T extends string | number | boolean>({ name, value, options, onPick, note }: { name: string; value: T; options: [T, string][]; onPick: (v: T) => void; note?: string }) {
  return <fieldset class="choice"><legend>{name}</legend><div class="seg">{options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{l}</button>)}</div>{note && <p class="small">{note}</p>}</fieldset>
}
export function Settings({ onClose }: { onClose: () => void }) {
  const s = useSave(), file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getSave())], { type: 'application/json' })), a = document.createElement('a')
    a.href = url; a.download = `teahouse-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000); setMsg('Saved to your downloads.')
  }
  const restore = async (f?: File) => {
    if (!f) return
    const x = parseSave(await f.text())
    if (!x) { setMsg('That file isn’t a teahouse backup.'); return }
    if (!confirm(`Replace what’s on this phone with the backup? It has ${Object.keys(x.cups).length} words and ${Math.floor(x.coins)} coins.`)) return
    change((v) => { Object.assign(v, x) }); setMsg('Backup restored.')
  }
  return (
    <div class="veil" onClick={onClose}><div class="sheet settings" onClick={(e) => e.stopPropagation()}>
      <button class="iconbtn x" aria-label="Close" onClick={onClose}><Icon name="close" /></button><h2>Settings</h2>
      <Choice name="Sound" value={s.set.sound} options={[[true, 'On'], [false, 'Quiet']]} onPick={(v) => change((x) => { x.set.sound = v })} note="In quiet mode there is no listening. The game remembers, and gives you more of it once the sound is back." />
      <Choice name="Pinyin" value={s.set.pinyin} options={[['always', 'Always'], ['new', 'New words'], ['tap', 'On tap']]} onPick={(v) => change((x) => { x.set.pinyin = v })} note="New words shows it until a word’s cup reaches celadon." />
      <Choice name="New words per shift" value={s.set.pace} options={[[3, '3'], [5, '5'], [8, '8']]} onPick={(v) => change((x) => { x.set.pace = v })} note="Fewer come when a lot of cups need attention." />
      <Choice name="Writing characters" value={s.set.writing} options={[[true, 'Sometimes'], [false, 'Never']]} onPick={(v) => change((x) => { x.set.writing = v })} />
      <fieldset class="choice"><legend>Backup</legend><p class="small">Your progress lives only on this device. Keep a copy now and then, or use one to move to another device.</p>
        <div class="row left"><button class="chip" onClick={save}>Save a copy</button><button class="chip" onClick={() => file.current!.click()}>Restore a copy</button><input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></div>
        {msg && <p role="status">{msg}</p>}{!storageOk.ok && <p class="warn">This browser is refusing to store your progress. Check that you aren’t in a private window.</p>}</fieldset>
      <fieldset class="choice"><legend>Credits</legend><p class="small">Word recordings by Yue Tan and Chen Wang (<a href="https://github.com/hugolpz/audio-cmn">Audio-CMN</a>, CC BY-SA 4.0). Sentences spoken by the <a href="https://github.com/hexgrad/kokoro">Kokoro</a> voice model. Stroke data from <a href="https://github.com/skishore/makemeahanzi">Make Me a Hanzi</a> through <a href="https://hanziwriter.org">Hanzi Writer</a>. Lettering: <a href="https://github.com/lxgw/LxgwWenKai">LXGW WenKai</a>. <a href="https://github.com/jcobosmeta/little-teahouse">Source code</a> (MIT) and <a href="licenses.txt" target="_blank" rel="noopener">all licences</a>.</p></fieldset>
    </div></div>
  )
}
