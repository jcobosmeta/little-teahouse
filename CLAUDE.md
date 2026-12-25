# Little Teahouse

HSK 1 learning game for the owner's phone (Oppo A74 5G, Android, Chrome, installed as a web app). README.md has the layout and credits.

- The owner starts from about zero, plays in short sessions, often in public with the sound off, and likes incremental games. Reading comes first; speaking is optional.
- Don't call the project "One Cup" or "Two Cups" (unfortunate association). The phrases are fine inside the game.
- Every push to `main` is published by `.github/workflows/pages.yml`, so run `npm test` and `npm run build` first.
- Saves live in the player's localStorage (`teahouse-save`). Never break them: add fields with defaults in `freshSave`, and don't rename words in `content/` without a migration, since cups are stored by word.
- Words may only be used from the chapter that teaches them. `node tools/build-content.mjs` enforces it; rerun it after editing `content/` and commit `src/data/`.
- New or changed sentences need new audio: `.work/` (not in git) holds the voice model and scripts, then `tools/build-assets.py`. Check every clip with speech recognition, and single characters for the right reading (只 zhī, 还 hái, 了 le).
- After adding Chinese text anywhere, rebuild the font (`tools/build-assets.py font`): it only holds the characters in use.
- The whole game should stay well under 200 MB. It is about 10 MB.
- Commit messages: plain, one line of what changed.
