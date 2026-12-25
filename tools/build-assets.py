"""Builds public/: the font subset, stroke data, voice packs and icons.

Needs the downloads described in README.md under .work/. Run from the repo root, after tools/build-content.mjs.
"""
import json, os, re, subprocess, sys, zlib, io, glob
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

W = '.work/'
d = json.load(open('src/data/content.json', encoding='utf8'))
orders = json.load(open('src/data/orders.json', encoding='utf8'))
os.makedirs('public/voice', exist_ok=True)

def font():
    text = ''.join(open(f, encoding='utf8').read() for f in glob.glob('src/**/*', recursive=True) if f.endswith(('.ts', '.tsx', '.json', '.css')))
    chars = {c for c in text if ord(c) > 0x2000} | {chr(c) for c in range(0x20, 0x180)} | set('ǎǐǒǔǖǘǚǜǍǏǑǓ’‘“”…—–·×→−')
    open(W + 'chars.txt', 'w', encoding='utf8').write(''.join(sorted(chars)))
    subprocess.run([sys.executable, '-m', 'fontTools.subset', W + 'wenkai.ttf', f'--text-file={W}chars.txt', '--flavor=woff2', '--layout-features=', '--output-file=public/kai.woff2'], check=True)

def strokes():
    chars = sorted({c for w in d['words'] for c in w['w']})
    out = {}
    for c in chars:
        x = json.load(open(f'node_modules/hanzi-writer-data/{c}.json', encoding='utf8'))
        out[c] = {'strokes': x['strokes'], 'medians': x['medians']}
    json.dump(out, open('public/strokes.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))

def loud(x, sr):
    e = np.abs(x); i = np.where(e > max(.008, e.max() * .02))[0]
    x = x[max(0, i[0] - int(.03 * sr)):i[-1] + int(.09 * sr)].copy(); n = int(.012 * sr)
    x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    v = x[np.abs(x) > .02 * np.abs(x).max()]
    return np.clip(x * min(.12 / np.sqrt((v ** 2).mean()), .95 / np.abs(x).max()), -1, 1)
def read(f):
    x, sr = sf.read(f, dtype='float32'); x = x if x.ndim == 1 else x.mean(1)
    if sr != 24000: g = int(np.gcd(sr, 24000)); x = resample_poly(x, 24000 // g, sr // g)
    return loud(x, 24000)
def mp3(x):
    b = io.BytesIO(); sf.write(b, x, 24000, format='MP3', subtype='MPEG_LAYER_III', compression_level=.62, bitrate_mode='VARIABLE'); return b.getvalue()

def voices():
    made = lambda k: f'{W}out/{zlib.crc32(k.encode()):08x}.wav'
    index, packs, missing = {}, {}, []
    def add(pack, key, f):
        if key in index: return
        if not os.path.exists(f): missing.append(key); return
        b = mp3(read(f)); p = packs.setdefault(pack, bytearray()); index[key] = [pack, len(p), len(b)]; p += b
    # Recorded with another of their readings (zhǐ, huán, liǎo), or not recorded at all: use the plain syllable.
    syllable = {'只': 'zhi1', '还': 'hai2', '了': 'le1', '玩': 'wan2'}
    for w in d['words']:
        rec = f"{W}rec/syl/{syllable[w['w']]}.mp3" if w['w'] in syllable else f"{W}rec/hsk/{w['w']}.mp3"
        add(f"c{w['ch']}", 'w:' + w['w'], rec if os.path.exists(rec) else made('w:' + w['w']))
    for w in d['words']:
        for x in w.get('also', []): rec = f'{W}rec/hsk/{x}.mp3'; add(f"c{w['ch']}", 'w:' + x, rec if os.path.exists(rec) else made('w:' + x))
    for w in d['words']: k = ''.join(w['ex']['zh']); add(f"c{w['ch']}", k, made(k))
    for c in d['chapters']:
        for l in c['lines']: k = ''.join(l['zh']); add(f"c{c['n']}", k, made(k))
    for o in orders: k = ''.join(o['zh']); add('orders', k, made(k))
    syl = re.findall(r"'([a-z]+)'", open('src/data/tones.ts').read())
    for s in syl:
        for t in '1234': add('tones', f't:{s}{t}', f'{W}rec/syl/{s}{t}.mp3')
    for p, b in packs.items(): open(f'public/voice/{p}.bin', 'wb').write(b)
    json.dump(index, open('src/data/audio-index.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(len(index), 'clips', sum(map(len, packs.values())) // 1024, 'KB; missing', len(missing), missing[:8])

for step in sys.argv[1:] or ['voices', 'font', 'strokes']: globals()[step]()
