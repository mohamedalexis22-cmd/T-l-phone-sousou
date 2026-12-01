import sys, urllib.request, subprocess, os, json
from concurrent.futures import ThreadPoolExecutor
vid, step = sys.argv[1], int(sys.argv[2])
u = open(f'/home/user/clips/vods2/m3u8_{vid}.txt').read().strip().replace('chunked', '360p30')
base = u.rsplit('/', 1)[0] + '/'
pl = urllib.request.urlopen(u, timeout=60).read().decode()
t, segs, dur = 0.0, [], None
for line in pl.splitlines():
    if line.startswith('#EXTINF:'): dur = float(line[8:].split(',')[0])
    elif line and not line.startswith('#') and dur is not None:
        segs.append((t, line)); t += dur; dur = None
od = f'/home/user/clips/vods2/scan/{vid}'; os.makedirs(od, exist_ok=True)
def job(i):
    t, name = segs[i]
    jp = f'{od}/{int(t):05d}.jpg'
    if os.path.exists(jp): return
    for a in range(3):
        try:
            data = urllib.request.urlopen(base + name, timeout=30).read(); break
        except Exception:
            data = None
    if not data: return
    p = subprocess.run(['ffmpeg', '-loglevel', 'quiet', '-i', '-', '-frames:v', '1', '-vf', 'scale=320:-1', '-f', 'image2', jp], input=data)
with ThreadPoolExecutor(8) as ex: list(ex.map(job, range(0, len(segs), step)))
print(vid, len(os.listdir(od)))
