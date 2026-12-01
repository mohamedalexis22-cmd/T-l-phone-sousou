#!/usr/bin/env python3
"""Pick many candidate clip windows per VOD from laughter/energy bursts, avoiding used ranges.
usage: cands.py OUT.json VID:N ..."""
import json, subprocess, sys
import numpy as np
out = sys.argv[1]
used = {}
for f in ['clips_v2.json', 'clips_v3.json']:
    for c in json.load(open(f'/home/user/clips/vods2/{f}')):
        used.setdefault(c['vod'], []).append((c['start'], c['end']))
extra = json.loads(open('/home/user/clips/vods2/extra_used.json').read()) if False else {}
res = []
for arg in sys.argv[2:]:
    vid, N = arg.split(':'); N = int(N)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'/home/user/clips/vods2/audio_{vid}.mp4', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    p = np.frombuffer(raw, np.int16).astype(np.float32); n = len(p) // 4000
    r = 20 * np.log10(np.sqrt((p[:n * 4000].reshape(n, 4000) ** 2).mean(1)) + 1)
    del p
    sm = np.convolve(r, np.ones(6) / 6, 'same'); base = np.convolve(r, np.ones(240) / 240, 'same')
    sc = sm - base
    segs = json.load(open(f'/home/user/clips/vods2/tr_{vid}.json'))
    ws = np.array([w['s'] for s in segs for w in s['words']])
    picked = []
    for i in np.argsort(-sc):
        t = i * 0.5
        a, b = t - 38, t + 8
        if a < 30: continue
        if any(a < ub + 5 and b > ua - 5 for ua, ub in used.get(vid, [])): continue
        if any(abs(t - q) < 55 for q in picked): continue
        dens = ((ws >= a) & (ws < b)).sum()
        if dens < 50: continue
        picked.append(t)
        if len(picked) >= N: break
    for t in sorted(picked):
        res.append({'vod': vid, 'slug': f'x{vid[-3:]}_{int(t)}', 'start': int(t - 38), 'end': int(t + 8), 'title': ['', '']})
    print(vid, len(picked), flush=True)
json.dump(res, open(out, 'w'), indent=1)
