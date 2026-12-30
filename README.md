# Little Teahouse 小茶馆

A small game for learning beginner Chinese (HSK 1, 300 words), made for a phone.

**Play: https://jcobosmeta.github.io/little-teahouse/** (on Android, open it in Chrome and choose *Add to Home screen*; it then works offline)

You reopen an old teahouse. Every word you learn is a teacup that earns for the shop, and its glaze gets finer the longer you remember it. Forget one and it cracks, then you mend it with gold. Customers order in Chinese, and each chapter ends with a short story written only with words you already know.

Already know some Chinese? Before your first shift, a quick check puts the words you know straight on the shelf.

**Work in progress.** It is built for one person's daily habit, and public mostly because that makes the hosting free. You are welcome to play too.

## How it's made

TypeScript, Preact and Vite. No server, no accounts: progress stays on your device.

```
npm install
npm run dev      # play locally
npm test
npm run build
```

- `content/`: the words, example sentences, grammar notes and stories. `node tools/build-content.mjs` checks that every sentence only uses words already taught, and writes `src/data/`.
- `src/engine/`: spaced repetition, shifts, economy, and the tone detector. `src/ui/`: the screens and the drawings.
- `tools/build-assets.py`: font subset, stroke data and voice packs in `public/`.

The Chinese was written with Claude and checked by script, not yet by a native speaker. Corrections are welcome.

## Licence

The code, sentences, stories and drawings are under the [MIT licence](LICENSE): use them as you like, and keep the copyright notice. The borrowed parts below keep their own licences.

## Credits

- Word and syllable recordings: [Audio-CMN](https://github.com/hugolpz/audio-cmn/) (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez. Trimmed, levelled and repacked here; those clips stay under CC BY-SA 4.0.
- Sentence voices: generated with [Kokoro](https://github.com/hexgrad/kokoro) v1.1-zh (Apache 2.0) through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).
- Stroke data: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) ([Arphic Public License](licenses/Arphic-Public-License.txt)), shown with [Hanzi Writer](https://hanziwriter.org) (MIT).
- Lettering: a subset of [LXGW WenKai](https://github.com/lxgw/LxgwWenKai) ([OFL 1.1](licenses/LXGW-WenKai-OFL.txt)).
- Word list checked against [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT) and [hsk-3.0-resources](https://github.com/hskboost/hsk-3.0-resources) (CC BY 4.0).
