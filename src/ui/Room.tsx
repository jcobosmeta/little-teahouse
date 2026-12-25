import { useMemo, useState } from 'preact/hooks'
import type { Save } from '../engine/state'
import { chapterNow, known } from '../engine/state'
import { lvl } from '../engine/economy'
import { PersonParts } from './art'
import { hasClip, say, wordKey } from '../audio'

const SKY = {
  dawn: ['#f3c6a5', '#9fc3cf'], day: ['#bfe0ea', '#7fb8cf'], dusk: ['#ef9a6b', '#6a6a9c'], night: ['#2c3f66', '#141d38'],
}
const skyNow = (h: number): keyof typeof SKY => (h < 5 || h >= 21 ? 'night' : h < 8 ? 'dawn' : h < 18 ? 'day' : 'dusk')
type Tap = { zh: string; py: string; en: string }

/** The teahouse. It fills up with what you buy and who you've met, and the window follows your real clock. */
export function Room({ s, hour }: { s: Save; hour: number }) {
  const [label, setLabel] = useState<Tap | null>(null)
  const sky = skyNow(hour), [top, bottom] = SKY[sky], dark = sky === 'night' || sky === 'dusk'
  const ch = chapterNow(s), n = known(s).length
  const snow = ch >= 11 && ch <= 13, rain = ch === 8 || ch === 14
  const drops = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: 26 + ((i * 53) % 116), y: 22 + ((i * 37) % 100), d: (i % 7) * 0.4 })), [])
  const show = (t: Tap) => { setLabel(t); if (s.set.sound && hasClip(wordKey(t.zh))) void say(wordKey(t.zh)) }
  const tap = (zh: string, py: string, en: string) => ({ onClick: () => show({ zh, py, en }), class: 'tapme' })
  const wangIn = n >= 30 && !(ch === 15 || ch === 16)
  return (
    <div class="room">
      <svg viewBox="0 -56 400 356" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Your teahouse">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={bottom} /><stop offset="1" stop-color={top} /></linearGradient>
          <clipPath id="moon"><circle cx="84" cy="92" r="60" /></clipPath>
          <radialGradient id="glow"><stop offset="0" stop-color="#ffdf9a" stop-opacity=".75" /><stop offset="1" stop-color="#ffdf9a" stop-opacity="0" /></radialGradient>
        </defs>
        <rect width="400" height="300" fill="#8fb5a6" />
        <path d="M0 196 H400 V300 H0 Z" fill="#6e4a38" /><path d="M0 196 H400 V203 H0 Z" fill="#4c3127" />
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${40 + i * 110} 203 L${i * 150 - 40} 300`} stroke="#5c3c2e" stroke-width="2" />)}
        <path d="M0 -56 H400 V14 H0 Z M176 0 H188 V196 H176 Z" fill="#4c3127" />

        {/* round window */}
        <g>
          <circle cx="84" cy="92" r="67" fill="#4c3127" /><g clip-path="url(#moon)">
            <rect x="20" y="28" width="130" height="130" fill="url(#sky)" />
            {sky === 'night' ? <><circle cx="110" cy="60" r="12" fill="#fff3cf" /><circle cx="105" cy="56" r="11" fill={bottom} /></> : <circle cx="108" cy={sky === 'day' ? 60 : 98} r="12" fill="#fff1c4" />}
            <path d="M20 128 L46 112 L74 126 L96 108 L126 124 L150 116 V160 H20 Z" fill={dark ? '#26324d' : '#7fa3a3'} />
            <path d="M18 138 C30 137 38 131 42 126 H76 C80 131 86 136 98 138 V160 H18 Z M92 144 C104 143 110 138 113 134 H138 C142 138 146 142 156 144 V160 H92 Z" fill={dark ? '#182238' : '#4f7674'} />
            {dark && <><rect x="50" y="143" width="7" height="7" fill="#ffcf70" /><rect x="64" y="143" width="7" height="7" fill="#ffcf70" /><rect x="118" y="148" width="7" height="6" fill="#ffcf70" /></>}
            {ch >= 20 && <path d="M150 40 C126 44 116 58 98 60" stroke="#4c3127" stroke-width="4" fill="none" />}
            {ch >= 20 && [[100, 60], [112, 54], [124, 48], [134, 50], [118, 62]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#f3a9b8" />)}
            {snow && <path d="M18 138 C30 137 38 131 42 126 H76 C80 131 86 136 98 138 L98 141 C84 138 78 132 74 130 H44 C40 134 32 140 18 141 Z" fill="#fff" />}
            {(snow || rain) && drops.map((d) => snow
              ? <circle key={d.x} class="fall slow" style={{ animationDelay: `-${d.d * 2.5}s` }} cx={d.x} cy={d.y - 90} r="2" fill="#fff" />
              : <path key={d.x} class="fall" style={{ animationDelay: `-${d.d / 3}s` }} d={`M${d.x} ${d.y - 90} l-3 10`} stroke="#dcecf3" stroke-width="1.500" />)}
          </g>
          <path d="M84 32 V152 M24 92 H144" stroke="#4c3127" stroke-width="3.500" /><circle cx="84" cy="92" r="60" fill="none" stroke="#6e4a38" stroke-width="3" />
        </g>

        {lvl(s, 'school') > 0 && <g {...tap('汉字', 'hànzì', 'Chinese characters')}><path d="M200 30 H238 V126 H200 Z" fill="#f6f3e6" /><path d="M197 26 H241 V32 H197 Z M197 124 H241 V130 H197 Z" fill="#4c3127" /><text x="219" y="66" font-size="27" text-anchor="middle" class="zh" fill="#22302f">好</text><text x="219" y="102" font-size="27" text-anchor="middle" class="zh" fill="#22302f">茶</text><rect x="224" y="110" width="8" height="8" fill="#d8412f" /></g>}
        {lvl(s, 'screen') > 0 && <g {...tap('电影', 'diànyǐng', 'film')}><path d="M252 24 H390 V88 C360 84 330 92 300 87 S262 90 252 88 Z" fill="#f4f4ee" /><path d="M252 24 H390 V28 H252 Z" fill="#cfd4cb" /><path d="M286 78 C286 60 298 52 306 60 C312 48 330 52 330 66 C336 66 338 72 336 78 Z" fill="#b9c9c6" /></g>}

        {/* shelf of cups, one for every ten words */}
        <g>
          <path d="M252 106 H392 V111 H252 Z M252 146 H392 V151 H252 Z" fill="#4c3127" />
          {Array.from({ length: Math.min(20, Math.ceil(n / 10)) }, (_, i) => {
            const x = 262 + (i % 10) * 13.600, y = i < 10 ? 97 : 137
            return <path key={i} d={`M${x - 5} ${y} H${x + 5} C${x + 5} ${y + 6} ${x + 3} ${y + 9} ${x + 1.500} ${y + 9} H${x - 1.500} C${x - 3} ${y + 9} ${x - 5} ${y + 6} ${x - 5} ${y} Z`} fill={['#cfe4d9', '#f4f8fa', '#b98a68', '#d9d3bf'][i % 4]} />
          })}
        </g>
        {lvl(s, 'clock') > 0 && <g {...tap('钟', 'zhōng', 'clock')}><circle cx="160" cy="50" r="17" fill="#4c3127" /><circle cx="160" cy="50" r="13" fill="#f6f3e6" /><path d={`M160 50 L${160 + 6 * Math.sin((hour / 12) * 6.283)} ${50 - 6 * Math.cos((hour / 12) * 6.283)}`} stroke="#22302f" stroke-width="2.500" stroke-linecap="round" /><path d="M160 50 V40" stroke="#22302f" stroke-width="1.600" /></g>}
        {lvl(s, 'phone') > 0 && <g {...tap('电话', 'diànhuà', 'telephone')}><rect x="196" y="140" width="26" height="34" rx="4" fill="#2c2624" /><circle cx="209" cy="160" r="8" fill="#d9d3bf" /><circle cx="209" cy="160" r="3" fill="#2c2624" /><path d="M193 143 C193 134 225 134 225 143 L220 146 H198 Z" fill="#17120f" /></g>}
        {lvl(s, 'lamp') > 0 && <g {...tap('灯', 'dēng', 'lamp')}>{[214, 330].slice(0, 1 + Number(lvl(s, 'lamp') > 2)).map((x) => <g key={x}>{dark && <circle cx={x} cy="34" r="60" fill="url(#glow)" pointer-events="none" />}<path d={`M${x} 10 V20`} stroke="#22302f" stroke-width="2" /><ellipse cx={x} cy="33" rx="17" ry="13" fill="#d8412f" /><path d={`M${x - 8} 21 H${x + 8} M${x - 8} 45.500 H${x + 8}`} stroke="#e8b83a" stroke-width="3" /><path d={`M${x} 47 V57`} stroke="#e8b83a" stroke-width="2" /></g>)}</g>}

        {lvl(s, 'sign') > 0 && <g {...tap('茶馆', 'cháguǎn', 'teahouse')}><rect x="22" y="2" width="124" height="24" rx="3" fill="#22302f" stroke="#e8b83a" stroke-width="2" /><text x="84" y="21" font-size="19" text-anchor="middle" class="zh" fill="#e8b83a" letter-spacing="7">小茶馆</text></g>}

        {/* table by the window */}
        {wangIn && <g transform="translate(20 124) scale(.72)" {...tap('先生', 'xiānsheng', 'Mr; sir')}><PersonParts who="王先生" mood={ch >= 20 ? 'glad' : 'plain'} /></g>}
        {n >= 300 && s.stories[20] && <g transform="translate(92 126) scale(.7)" {...tap('女儿', 'nǚ’ér', 'daughter')}><PersonParts who="小雪" mood="glad" /></g>}
        <g {...tap('桌子', 'zhuōzi', 'table')}><path d="M8 206 H170 V215 H8 Z" fill="#8f5f45" /><path d="M8 213 H170 V218 H8 Z" fill="#5c3c2e" /><path d="M20 218 H30 V268 H20 Z M148 218 H158 V268 H148 Z" fill="#5c3c2e" /></g>
        {n >= 30 && [62, 116].map((x, i) => <g key={x} {...tap('茶', 'chá', 'tea')}><path d={`M${x - 9} 194 H${x + 9} C${x + 9} 201 ${x + 6} 206 ${x + 3} 206 H${x - 3} C${x - 6} 206 ${x - 9} 201 ${x - 9} 194 Z`} fill={i ? '#f4f8fa' : '#a9cdbd'} /><path class="steam" style={{ animationDelay: `-${i}s` }} d={`M${x - 2} 190 c-4 -5 4 -8 0 -14`} stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" /></g>)}


        {/* counter */}
        <path d="M232 204 H400 V214 H232 Z" fill="#a06b4c" /><path d="M240 214 H400 V300 H240 Z" fill="#5c3c2e" /><path d="M252 226 H314 V288 H252 Z M326 226 H392 V288 H326 Z" fill="none" stroke="#7a5140" stroke-width="2.500" />
        {lvl(s, 'chair') > 0 && <g {...tap('椅子', 'yǐzi', 'chair')}>{[0, 1, 2].slice(0, lvl(s, 'chair')).map((i) => <g key={i} transform={`translate(${254 + i * 48} 246)`}><path d="M3 6 L0 46 H5 L8 6 Z M24 6 L27 46 H32 L29 6 Z M4 24 H28 V28 H4 Z" fill="#7d2219" /><path d="M-2 0 H34 V8 H-2 Z" fill="#c93a29" /></g>)}</g>}
        <g {...tap('茶', 'chá', 'tea')}><path d="M352 176 H384 C392 184 390 204 382 204 H354 C346 204 344 184 352 176 Z" fill="#2f6f63" /><path d="M348 186 L336 178 L341 194 L349 198 M386 182 C400 180 400 200 385 200" stroke="#2f6f63" stroke-width="5" fill="none" /><path d="M354 176 C356 169 380 169 382 176 Z" fill="#26594f" /><circle cx="368" cy="168" r="3.500" fill="#e8b83a" /><path class="steam" d="M336 172 c-4 -6 5 -9 0 -16" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round" /></g>
        {lvl(s, 'fruit') > 0 && <g {...tap('水果', 'shuǐguǒ', 'fruit')}><circle cx="258" cy="191" r="8" fill="#d8412f" /><circle cx="272" cy="188" r="8" fill="#e0a02f" /><circle cx="284" cy="192" r="7.500" fill="#d8412f" /><path d="M244 193 H298 C296 202 288 204 284 204 H258 C254 204 246 202 244 193 Z" fill="#f4f8fa" /><path d="M247 198 H295" stroke="#2f66b5" stroke-width="1.500" /></g>}
        {lvl(s, 'book') > 0 && <g {...tap('书', 'shū', 'book')}><path d="M302 180 H309 V204 H302 Z" fill="#7a5c9c" /><path d="M310 176 H318 V204 H310 Z" fill="#d8412f" /><path d="M319 183 H325 V204 H319 Z" fill="#e8b83a" /></g>}
        {lvl(s, 'plant') > 0 && <g {...tap('花', 'huā', 'flower')}><path d="M182 262 H214 L209 292 H187 Z" fill="#3d6a8f" /><path d="M198 262 C196 244 186 236 184 222 M197 250 C202 238 212 236 214 226" stroke="#5b3a29" stroke-width="3.500" fill="none" />{[[184, 220], [190, 230], [180, 230], [214, 224], [206, 232], [198, 240], [218, 233]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="5" fill="#f3a9b8" />)}</g>}
        {ch >= 9 && <g {...tap('猫', 'māo', 'cat')} transform="translate(60 244)">
          {lvl(s, 'cat') > 0 && <ellipse cx="34" cy="42" rx="42" ry="9" fill="#d8412f" />}
          <path d="M4 40 C2 20 22 12 38 16 C56 18 66 30 62 42 Z" fill="#e0a02f" /><path d="M24 16 L27 25 M34 15 L36 24 M44 17 L44 26" stroke="#b9741c" stroke-width="3" stroke-linecap="round" />
          <path d="M48 26 L49 13 L57 20 H64 L71 13 L73 27 C76 40 48 42 48 26 Z" fill="#e9b04a" /><path d="M54 29 C55 31 58 31 59 29 M64 29 C65 31 68 31 69 29" stroke="#22302f" stroke-width="1.600" fill="none" stroke-linecap="round" /><path d="M60 33 L63 33 L61.500 35 Z" fill="#c25f7c" />
          <path class="tail" d="M8 38 C-10 40 -12 26 -4 24" stroke="#e0a02f" stroke-width="6" fill="none" stroke-linecap="round" />
        </g>}
      </svg>
      {label && <button class="roomlabel" onClick={() => setLabel(null)}><b lang="zh-CN">{label.zh}</b> <span class="py">{label.py}</span> {label.en}</button>}
    </div>
  )
}
