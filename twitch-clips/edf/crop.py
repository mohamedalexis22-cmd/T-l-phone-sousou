import json, os, sys
sys.path.insert(0, '/home/user/clips/work')
from PIL import Image
import faces
OVR = json.load(open('ovr.json')) if os.path.exists('ovr.json') else {}
meta = json.load(open('meta.json')); os.makedirs('sq', exist_ok=True)
for n, m in meta.items():
    if not m or not os.path.exists('photos/' + m['file']): continue
    src = 'photos/' + m['file']; im = Image.open(src).convert('RGB'); W, H = im.size
    f = tuple(OVR[n]) if n in OVR else None
    try: f = f or faces.photo_face(src)
    except Exception as e: print('face err', n, e)
    if f: cx, cy, fw = f; s = min(fw * 2.6, W, H)
    else: s = min(W, H); cx, cy = W / 2, s / 2
    x0 = max(0, min(W - s, cx - s / 2)); y0 = max(0, min(H - s, cy - s * 0.45))
    im.crop((int(x0), int(y0), int(x0 + s), int(y0 + s))).resize((600, 600), Image.LANCZOS).save('sq/' + m['file'], quality=90)
    print(n, 'visage' if f else 'centre')
