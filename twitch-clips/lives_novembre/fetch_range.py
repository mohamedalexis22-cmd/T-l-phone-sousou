#!/usr/bin/env python3
"""Download only the HLS segments of a Twitch VOD covering [start, end] (seconds).
usage: fetch_range.py VOD_ID START END OUT.ts  -> prints the offset of START inside OUT.ts"""
import json, os, subprocess, sys, urllib.request

vid, start, end, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
cache = f'/home/user/clips/vods2/m3u8_{vid}.txt'
if not os.path.exists(cache):
    url = subprocess.run(['yt-dlp', '-g', '-f', '1080p/best', f'https://www.twitch.tv/videos/{vid}'],
                         capture_output=True, text=True).stdout.strip().splitlines()[-1]
    open(cache, 'w').write(url)
url = open(cache).read().strip()
base = url.rsplit('/', 1)[0] + '/'
pl = urllib.request.urlopen(url, timeout=60).read().decode()
t, segs, dur = 0.0, [], None
for line in pl.splitlines():
    if line.startswith('#EXTINF:'):
        dur = float(line[8:].split(',')[0])
    elif line and not line.startswith('#') and dur is not None:
        if t + dur > start and t < end:
            segs.append((t, line))
        t += dur; dur = None
if not segs:
    sys.exit('no segments')
with open(out, 'wb') as f:
    for _, name in segs:
        for attempt in range(4):
            try:
                f.write(urllib.request.urlopen(base + name, timeout=60).read()); break
            except Exception:
                if attempt == 3:
                    raise
print(json.dumps({'offset': start - segs[0][0], 'seg_start': segs[0][0]}))
