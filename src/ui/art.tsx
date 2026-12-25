// Everything drawn in the game: cups, food, people. Plain SVG so it stays sharp and light on an older phone.
import { tierOf, type Cup } from '../engine/srs'

const INK = '#22302f'
const GLAZE = [
  { a: '#b98a68', b: '#9a6d4f', rim: '#cfa585', ink: '#4a2f20' },
  { a: '#8a5a44', b: '#6c4231', rim: '#a87358', ink: '#f7e9da' },
  { a: '#a9cdbd', b: '#83b09d', rim: '#cde4d9', ink: '#1f4038' },
  { a: '#f4f8fa', b: '#d5e0e8', rim: '#ffffff', ink: '#1f4f94' },
  { a: '#d9d3bf', b: '#bdb59b', rim: '#ece7d6', ink: '#3f3a2a' },
  { a: '#7fc4a0', b: '#4c9d78', rim: '#c5ecd6', ink: '#0d3d2a' },
]
const SEAMS = ['M14 20 L20 29 L17 36 L25 45', 'M50 20 L44 30 L48 38 L41 50', 'M31 19 L34 27 L29 33']

export function CupArt({ cup, word, cold }: { cup?: Cup; word: string; cold?: boolean }) {
  if (!cup)
    return (
      <svg viewBox="0 0 64 62" class="cup" aria-hidden="true">
        <path d="M9 19 H55 C55 38 48 54 40 55 H24 C16 54 9 38 9 19 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 4" opacity=".45" />
      </svg>
    )
  const t = tierOf(cup.s), g = GLAZE[t], size = word.length === 1 ? 21 : word.length === 2 ? 15.5 : 11.5
  return (
    <svg viewBox="0 0 64 62" class={`cup${cold ? ' cold' : ''}`} aria-hidden="true">
      <ellipse cx="32" cy="57.5" rx="17" ry="2.6" fill={INK} opacity=".18" />
      <path d="M9 19 H55 C55 38 48 54 40 55 H24 C16 54 9 38 9 19 Z" fill={g.a} />
      <path d="M42 19 H55 C55 38 48 54 40 55 H33 C41 50 43 34 42 19 Z" fill={g.b} opacity=".75" />
      <ellipse cx="32" cy="19" rx="23" ry="5.6" fill={g.rim} />
      <ellipse cx="32" cy="19.6" rx="19.6" ry="4" fill={cold ? '#7d7a63' : '#b8792e'} />
      {t === 1 && <path d="M10 26 C22 30 42 30 54 26" stroke={g.rim} stroke-width="1.6" fill="none" opacity=".8" />}
      {t === 3 && <path d="M12.5 49 C20 46 22 52 29 49.5 S 40 46 51 48.5 M10.5 26 C20 29.5 44 29.5 53.5 26" stroke="#2f66b5" stroke-width="1.5" fill="none" />}
      {t === 4 && <path d="M12 30 L21 27 L27 33 L37 26 L45 32 L54 27 M16 42 L23 39 L30 45 L39 40 L49 43 M21 27 L23 39 M37 26 L39 40 M27 33 L30 45" stroke="#8b8161" stroke-width=".7" fill="none" opacity=".8" />}
      {t === 5 && <path d="M14 26 C15 38 19 46 24 50" stroke="#e9fff3" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".75" />}
      {SEAMS.slice(0, Math.min(3, cup.gold)).map((d) => <path key={d} d={d} stroke="#e8b83a" stroke-width="2.3" fill="none" stroke-linejoin="round" stroke-linecap="round" />)}
      <text x="32" y={36.5 + size / 2.7} text-anchor="middle" font-size={size} fill={g.ink} class="zh" lang="zh-CN">{word}</text>
      {!!cup.crack && <path d="M27 17 L31 26 L25 34 L34 42 L30 54" stroke="#1b1512" stroke-width="2" fill="none" stroke-linejoin="round" />}
    </svg>
  )
}

export const Food = ({ name }: { name: string }) => (
  <svg viewBox="0 0 48 48" class="food" aria-hidden="true">{FOOD[name]}</svg>
)
const cupShape = (fill: string, liquid: string) => (
  <>
    <path d="M8 15 H40 C40 30 35 41 30 42 H18 C13 41 8 30 8 15 Z" fill={fill} />
    <ellipse cx="24" cy="15" rx="16" ry="4.2" fill="#fff" /><ellipse cx="24" cy="15.4" rx="13.4" ry="3" fill={liquid} />
  </>
)
const FOOD: Record<string, preact.JSX.Element> = {
  茶: <>{cupShape('#a9cdbd', '#b8792e')}</>,
  水: <><path d="M12 8 H36 L33 42 H15 Z" fill="#dcecf3" /><path d="M13 17 H35 L33 42 H15 Z" fill="#8fc4dd" /><path d="M17 20 L18.5 38" stroke="#fff" stroke-width="2" stroke-linecap="round" /></>,
  豆浆: <><path d="M12 8 H36 L33 42 H15 Z" fill="#dfe7ea" /><path d="M12.8 14 H35.2 L33 42 H15 Z" fill="#f3e4bd" /><path d="M13 14 H35" stroke="#e8e0cc" stroke-width="1.5" /></>,
  包子: <><path d="M5 34 C5 20 15 12 24 12 S43 20 43 34 C43 39 36 40 24 40 S5 39 5 34 Z" fill="#f7ecd7" /><path d="M24 13 C21 18 15 19 12 25 M24 13 C23 19 20 22 20 28 M24 13 C25 19 28 22 28 28 M24 13 C27 18 33 19 36 25" stroke="#cfb58d" stroke-width="1.8" fill="none" stroke-linecap="round" /><circle cx="24" cy="13" r="2.6" fill="#e9d6b3" /></>,
  豆腐: <><path d="M6 20 L25 12 L43 19 L24 28 Z" fill="#fffaf0" /><path d="M6 20 L24 28 V41 L6 32 Z" fill="#eadfc6" /><path d="M43 19 L24 28 V41 L43 31 Z" fill="#dccfb1" /><path d="M20 18 L24 16 M26 21 L31 19" stroke="#5f9a5b" stroke-width="2.6" stroke-linecap="round" /></>,
  苹果: <><path d="M24 15 C29 10 41 11 41 24 C41 35 33 43 28 42 C25 41.300 23 41.300 20 42 C15 43 7 35 7 24 C7 11 19 10 24 15 Z" fill="#d8412f" /><path d="M24 15 C24 10 26 7 29 5" stroke="#5b3a29" stroke-width="2.4" fill="none" stroke-linecap="round" /><path d="M26 10 C30 5 36 6 37 7 C35 12 30 12 26 10 Z" fill="#5f9a5b" /></>,
  面包: <><path d="M5 25 C5 15 14 12 24 12 S43 15 43 25 C43 28 41 29 41 31 V36 C41 38 40 39 38 39 H10 C8 39 7 38 7 36 V31 C7 29 5 28 5 25 Z" fill="#d99a4e" /><path d="M15 17 L19 24 M23 15.500 L27 23 M31 16 L35 23" stroke="#f3cf95" stroke-width="2.6" stroke-linecap="round" /></>,
  饺子: <><path d="M4 32 C6 17 15 12 24 12 S42 17 44 32 C38 38 10 38 4 32 Z" fill="#f6ead0" /><path d="M6 27 C10 24 11 20 13 17.500 C16 18 18 15 20 13.500 C22 15 26 15 28 13.500 C30 15 32 18 35 17.500 C37 20 38 24 42 27" stroke="#c9ae80" stroke-width="2" fill="none" stroke-linejoin="round" /></>,
}

// ---- People. A few parts, mixed. ----
export type Mood = 'plain' | 'glad' | 'puzzled'
interface Look { skin: string; hair: string; top: string; style: 'long' | 'short' | 'bun' | 'old' | 'kid' | 'bob'; extra?: 'glasses' | 'coat' | 'scarf' | 'cap' }
const CAST: Record<string, Look> = {
  你: { skin: '#e8b892', hair: '#2a2321', top: '#2f6f63', style: 'short' },
  小雨: { skin: '#f0c5a0', hair: '#2b2028', top: '#e0a02f', style: 'long' },
  王先生: { skin: '#e2b48f', hair: '#c9ccc9', top: '#4b5a68', style: 'old', extra: 'glasses' },
  李医生: { skin: '#ecbf9a', hair: '#1f1b1d', top: '#f2f5f4', style: 'bun', extra: 'coat' },
  乐乐: { skin: '#f2c7a2', hair: '#2a2321', top: '#d8412f', style: 'kid' },
  小雪: { skin: '#efc6a6', hair: '#352522', top: '#7a5c9c', style: 'bob', extra: 'scarf' },
  老人: { skin: '#dca983', hair: '#8f8f8c', top: '#7b5a3c', style: 'old', extra: 'cap' },
}
const CROWD: Look[] = [
  { skin: '#ecbf9a', hair: '#1f1b1d', top: '#3f7fa6', style: 'short' }, { skin: '#c98f68', hair: '#17120f', top: '#5f9a5b', style: 'bob' },
  { skin: '#f0c5a0', hair: '#5a3825', top: '#c25f7c', style: 'long' }, { skin: '#e2b48f', hair: '#1f1b1d', top: '#d07a2d', style: 'short', extra: 'glasses' },
  { skin: '#a86f4c', hair: '#17120f', top: '#e9c46a', style: 'bun' }, { skin: '#ecbf9a', hair: '#2a2321', top: '#44617e', style: 'kid', extra: 'cap' },
]
export const REGULARS = Object.keys(CAST)
const lookOf = (who: string): Look => CAST[who] ?? CROWD[[...who].reduce((a, c) => a + c.charCodeAt(0), 0) % CROWD.length]

/** Head and shoulders, 120 by 120. */
export function PersonParts({ who, mood = 'plain' }: { who: string; mood?: Mood }) {
  const l = lookOf(who), h = l.hair
  return (
    <>
      {l.style === 'long' && <path d="M30 50 C28 20 92 20 90 50 L94 96 H26 Z" fill={h} />}
      {l.style === 'bob' && <path d="M31 48 C28 20 92 20 89 48 L91 72 H29 Z" fill={h} />}
      {l.style === 'bun' && <circle cx="60" cy="17" r="11" fill={h} />}
      <path d="M14 122 C14 96 32 88 48 86 H72 C88 88 106 96 106 122 Z" fill={l.top} />
      {l.extra === 'coat' && <path d="M48 86 L60 104 L72 86 L78 88 L64 122 H56 L42 88 Z" fill="#9db7b0" />}
      <path d="M51 74 H69 V88 C69 96 51 96 51 88 Z" fill={l.skin} /><path d="M51 78 C56 85 64 85 69 78 V84 C64 89 56 89 51 84 Z" fill="#000" opacity=".12" />
      <path d="M36 50 C36 30 84 30 84 50 C84 70 74 81 60 81 S36 70 36 50 Z" fill={l.skin} />
      <circle cx="35.500" cy="55" r="5" fill={l.skin} /><circle cx="84.500" cy="55" r="5" fill={l.skin} />
      {(l.style === 'short' || l.style === 'kid') && <path d="M34 50 C30 18 90 18 86 50 C82 44 80 39 76 37 C64 43 48 42 43 37 C39 41 36 45 34 50 Z" fill={h} />}
      {l.style === 'kid' && <path d="M57 24 C56 17 62 14 66 16 C62 18 62 21 64 25 Z" fill={h} />}
      {(l.style === 'long' || l.style === 'bob' || l.style === 'bun') && <path d="M33 54 C29 18 91 18 87 54 C84 46 80 40 70 35 C62 42 46 44 40 42 C37 45 35 49 33 54 Z" fill={h} />}
      {l.style === 'old' && <path d="M33 54 C31 40 34 32 42 28 C40 36 38 46 37 54 Z M87 54 C89 40 86 32 78 28 C80 36 82 46 83 54 Z M42 30 C48 24 72 24 78 30 C70 28 50 28 42 30 Z" fill={h} />}
      {l.extra === 'cap' && <path d="M35 40 C35 18 85 18 85 40 C70 35 50 35 35 40 Z M33 41 C48 34 78 34 98 44 C80 40 50 40 33 41 Z" fill="#3d4c58" />}
      {l.extra === 'scarf' && <path d="M44 82 C52 90 68 90 76 82 L80 92 C66 101 54 101 40 92 Z M66 94 L78 92 L82 116 H70 Z" fill="#d8412f" />}
      {mood === 'glad'
        ? <path d="M45 56 C47 52 51 52 53 56 M67 56 C69 52 73 52 75 56" stroke={INK} stroke-width="2.6" fill="none" stroke-linecap="round" />
        : <><circle cx="49" cy="56" r="2.900" fill={INK} /><circle cx="71" cy="56" r="2.900" fill={INK} /></>}
      {mood === 'puzzled' && <path d="M43 47 L53 49 M67 45 L77 43" stroke={INK} stroke-width="2.200" stroke-linecap="round" />}
      {l.extra === 'glasses' && <g fill="none" stroke="#3b3431" stroke-width="1.900"><circle cx="49" cy="56" r="8" /><circle cx="71" cy="56" r="8" /><path d="M57 55 H63" /></g>}
      {mood === 'glad' ? <path d="M52 67 C55 74 65 74 68 67 Z" fill="#9c3b33" /> : mood === 'puzzled' ? <path d="M55 71 C58 68 63 71 66 69" stroke={INK} stroke-width="2.300" fill="none" stroke-linecap="round" /> : <path d="M54 68 C57 71 63 71 66 68" stroke={INK} stroke-width="2.300" fill="none" stroke-linecap="round" />}
      <ellipse cx="42" cy="65" rx="4.500" ry="2.600" fill="#e0705a" opacity=".35" /><ellipse cx="78" cy="65" rx="4.500" ry="2.600" fill="#e0705a" opacity=".35" />
    </>
  )
}
export const Person = ({ who, mood }: { who: string; mood?: Mood }) => (
  <svg viewBox="0 0 120 122" class="person" aria-hidden="true"><PersonParts who={who} mood={mood} /></svg>
)

export const Coin = () => (
  <svg viewBox="0 0 24 24" class="coin" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#e8b83a" /><circle cx="12" cy="12" r="8.200" fill="none" stroke="#b9872044" stroke-width="1.500" /><rect x="8.500" y="8.500" width="7" height="7" rx="1" fill="#8c6414" /></svg>
)
type IconName = 'sound' | 'quiet' | 'close' | 'gear' | 'check' | 'lock' | 'mic' | 'pen' | 'slow' | 'next'
const ICON: Record<IconName, string> = {
  sound: 'M4 9 H8 L13 5 V19 L8 15 H4 Z M16 9 C17.500 10.500 17.500 13.500 16 15 M18.500 6.500 C21.500 9.500 21.500 14.500 18.500 17.500',
  quiet: 'M4 9 H8 L13 5 V19 L8 15 H4 Z M16.500 9.500 L21.500 14.500 M21.500 9.500 L16.500 14.500',
  close: 'M6 6 L18 18 M18 6 L6 18', check: 'M5 13 L10 18 L19 7', next: 'M9 5 L16 12 L9 19',
  gear: 'M4 7 H13 M17 7 H20 M15 5 V9 M4 17 H7 M11 17 H20 M9 15 V19 M4 12 H16 M20 12 H20.100 M18 10 V14',
  lock: 'M7 11 V8 C7 4.500 17 4.500 17 8 V11 M5.500 11 H18.500 V20 H5.500 Z',
  mic: 'M12 3.500 C9.500 3.500 9 5 9 7 V11 C9 13 9.500 14.500 12 14.500 S15 13 15 11 V7 C15 5 14.500 3.500 12 3.500 Z M6 11 C6 19 18 19 18 11 M12 17.500 V21',
  pen: 'M5 19 L6 15 L16 5 L19 8 L9 18 Z M14 7 L17 10', slow: 'M12 5 A7 7 0 1 1 5 12 M12 8 V12 L15 14',
}
export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d={ICON[name]} fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round" /></svg>
)
