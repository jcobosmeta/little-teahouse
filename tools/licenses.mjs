// Writes licenses.txt into the published game: our licence, and the notices of everything shipped with it.
import { readFileSync } from 'node:fs'

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim()
const PARTS = [
  ['Little Teahouse (code, sentences, stories and drawings)', () => read('LICENSE')],
  ['Preact', () => read('node_modules/preact/LICENSE')],
  ['Hanzi Writer', () => read('node_modules/hanzi-writer/LICENSE')],
  ['Workbox', () => read('node_modules/workbox-window/LICENSE')],
  ['Word and syllable recordings (part of voice/*.bin)', () => 'Audio-CMN, 2015: Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez.\nhttps://github.com/hugolpz/audio-cmn\nCreative Commons Attribution-ShareAlike 4.0: https://creativecommons.org/licenses/by-sa/4.0/\nTrimmed, levelled and repacked for this game. The changed recordings are under the same licence.'],
  ['Sentence voices (part of voice/*.bin)', () => 'Generated with the Kokoro v1.1-zh voice model (Apache License 2.0).\nhttps://github.com/hexgrad/kokoro'],
  ['Stroke data (strokes.json)', () => 'Make Me a Hanzi, https://github.com/skishore/makemeahanzi, by way of hanzi-writer-data.\nReduced to the characters used in this game.\n\n' + read('licenses/Arphic-Public-License.txt')],
  ['Lettering (kai.woff2)', () => 'A subset of LXGW WenKai, https://github.com/lxgw/LxgwWenKai, holding the characters used in this game.\n\n' + read('licenses/LXGW-WenKai-OFL.txt')],
]
export const licenses = () => ({
  name: 'licenses',
  apply: 'build',
  generateBundle() {
    const line = '='.repeat(72)
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: PARTS.map(([name, text]) => `${line}\n${name}\n${line}\n\n${text()}\n`).join('\n') })
  },
})
