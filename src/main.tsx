import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { registerSW } from 'virtual:pwa-register'
import type { Special } from './engine/shift'
import { newlyCold, unreadStory } from './engine/state'
import { useNow, useSave } from './game'
import { Check } from './ui/Check'
import { Cups } from './ui/Cups'
import { Settings } from './ui/Settings'
import { Shift } from './ui/Shift'
import { Shop } from './ui/Shop'
import { Stories, Story } from './ui/Stories'
import { Tones } from './ui/Tones'
import './style.css'

type Tab = 'shop' | 'cups' | 'stories' | 'tones'
type Full = { shift: Special } | { story: number } | { check: true } | null
const TABS: [Tab, string, string][] = [['shop', '店', 'Shop'], ['cups', '杯', 'Cups'], ['stories', '书', 'Stories'], ['tones', '声', 'Tones']]

// A new version waits until you are back in the shop, so it never cuts a shift short.
let ready = false, busy = false
const update = registerSW({ immediate: true, onNeedRefresh() { ready = true; refresh() } })
const refresh = () => { if (ready && !busy) void update(true) }
const HOURLY = 3_600_000
let checked = Date.now()
document.addEventListener('visibilitychange', () => {
  if (document.hidden || Date.now() - checked < HOURLY) return
  checked = Date.now()
  void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
})

function App() {
  const s = useSave(), now = useNow(30_000)
  const [tab, setTab] = useState<Tab>('shop'), [full, setFull] = useState<Full>(null), [settings, setSettings] = useState(false)
  const [choose, setChoose] = useState(false)     // open the shop with the specials already showing
  // The phone's back button closes a shift, a story or the settings instead of leaving the game.
  const deep = !!full || settings
  useEffect(() => {
    if (!deep) return
    history.pushState({ deep: true }, '')
    const back = () => { setFull(null); setSettings(false) }
    addEventListener('popstate', back)
    return () => { removeEventListener('popstate', back); if (history.state?.deep) history.back() }
  }, [deep])
  useEffect(() => { scrollTo(0, 0) }, [tab, full])
  useEffect(() => { busy = deep; refresh() }, [deep])
  useEffect(() => { setChoose(false) }, [choose])  // once only: the shop has already read it

  if (full && 'shift' in full) return <Shift special={full.shift} onEnd={(story) => setFull(story ? { story } : null)} />
  if (full && 'story' in full) return <Story n={full.story} onEnd={() => setFull(null)} />
  if (full && 'check' in full) return <Check onEnd={() => setFull(null)} />
  const flag = { shop: false, cups: tab !== 'cups' && newlyCold(s, now), stories: !!unreadStory(s), tones: false }
  return (
    <>
      <main>
        {tab === 'shop' && <Shop choose={choose} onShift={(shift) => setFull({ shift })} onStory={(story) => setFull({ story })} onCheck={() => setFull({ check: true })} onSettings={() => setSettings(true)} />}
        {tab === 'cups' && <Cups onShift={() => { setChoose(true); setTab('shop') }} />}{tab === 'stories' && <Stories onOpen={(story) => setFull({ story })} />}{tab === 'tones' && <Tones />}
      </main>
      <nav class="tabs">{TABS.map(([id, zh, en]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><b lang="zh-CN" class="zh">{zh}</b><span>{en}</span>{flag[id] && <i class="dot" />}</button>)}</nav>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </>
  )
}
render(<App />, document.getElementById('app')!)
void navigator.storage?.persist?.()
