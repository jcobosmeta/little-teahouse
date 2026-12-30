# Little Teahouse

HSK 1 learning game, made for a mid-range Android phone (Chrome, installed as a web app). README.md has the layout and credits.

- Designed for a beginner, short sessions, and places where the sound is off. Reading comes first; speaking is optional.
- Food in orders, examples and stories is plant-based or left open (baozi, noodles). 牛奶 and 鸡蛋 are taught because they are on the list, with alternatives on their cards, but nobody orders them. Don't draw attention to it.
- Every push to `main` is published by `.github/workflows/pages.yml`, so run `npm test` and `npm run build` first.
- Saves live in the player's localStorage (`teahouse-save`). Never break them: add fields with defaults in `freshSave`, and don't rename words in `content/` without a migration, since cups are stored by word.
- Words may only be used from the chapter that teaches them. `node tools/build-content.mjs` enforces it; rerun it after editing `content/` and commit `src/data/`.
- New or changed sentences need new audio: `.work/` (not in git) holds the voice model and scripts, then `tools/build-assets.py`. Check every clip with speech recognition, and single characters for the right reading (只 zhī, 还 hái, 了 le).
- After adding Chinese text anywhere, rebuild the font (`tools/build-assets.py font`): it only holds the characters in use.
- The whole game should stay well under 200 MB. It is about 10 MB.
- Our own work is MIT (`LICENSE`). Anything borrowed keeps its own licence: list it in the README credits and in `tools/licenses.mjs`, which writes the `licenses.txt` shipped with the game.
- Commit messages: plain, one line of what changed.
