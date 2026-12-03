"""Face tracking on the room cam (1920x1080) with MediaPipe BlazeFace, by seat (left / middle / right)."""
import subprocess, os, contextlib
import numpy as np

MODEL = '/home/user/clips/models/blaze.tflite'
_det = None
ZONES = [(0, 640), (640, 1180), (1180, 1920)]          # seat x-zones (left, middle, right)
TILES = (0, 560, 1100, 1380)                           # 540x960 tiles: faces read bigger


def _detector():
    global _det
    if _det is None:
        os.environ.setdefault('GLOG_minloglevel', '3')
        import mediapipe as mp
        from mediapipe.tasks.python import vision, BaseOptions
        _det = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(
            base_options=BaseOptions(model_asset_path=MODEL), min_detection_confidence=0.4))
    return _det


def detect(frame):
    """frame: HxWx3 uint8 RGB 1920x1080 -> list of faces {x,y,w,h,kp:[(x,y)*6]} (full-res coords), deduped."""
    import mediapipe as mp
    det = _detector(); out = []
    for x0 in TILES:
        crop = np.ascontiguousarray(frame[0:960, x0:x0 + 540])
        r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=crop))
        for d in r.detections:
            b = d.bounding_box
            f = dict(x=x0 + b.origin_x, y=b.origin_y, w=b.width, h=b.height,
                     kp=[(x0 + k.x * 540, k.y * 960) for k in d.keypoints])
            if f['w'] < 70:            # background people are small: ignore
                continue
            cx = f['x'] + f['w'] / 2
            if any(abs(cx - (g['x'] + g['w'] / 2)) < 60 and abs(f['y'] - g['y']) < 60 for g in out):
                continue
            out.append(f)
    return out


def seat_of(f):
    cx = f['kp'][2][0]
    for i, (a, b) in enumerate(ZONES):
        if a <= cx < b:
            return i
    return None


def track(vod, a, b, fps=10):
    """Per seat: list of (t, face or None) sampled at fps between a and b (t relative to a)."""
    w, h = 1920, 1080
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-ss', f'{a:.3f}', '-i', vod, '-t', f'{b - a:.3f}',
                          '-vf', f'fps={fps}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    seats = {0: [], 1: [], 2: []}; grays = []
    k = 0
    while True:
        buf = p.stdout.read(w * h * 3)
        if len(buf) < w * h * 3:
            break
        fr = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        t = k / fps; k += 1
        found = {}
        for f in detect(fr):
            s = seat_of(f)
            if s is not None and s not in found:
                found[s] = f
        g = fr[::2, ::2].mean(axis=2).astype(np.int16)
        grays.append(g)
        for s in seats:
            seats[s].append((t, found.get(s)))
    p.wait()
    return seats, grays


def mouth_energy(seats, grays):
    """Mouth motion per seat from tracked mouth keypoints (kp[3])."""
    out = {}
    for s, lst in seats.items():
        e, n = 0.0, 0
        for i in range(1, len(lst)):
            f = lst[i][1]
            if f is None:
                continue
            mx, my = f['kp'][3]; fw = f['w']
            x, y, r = int(mx / 2), int(my / 2), max(8, int(fw / 6))
            a = grays[i - 1][max(0, y - r // 2):y + r, max(0, x - r):x + r]
            b = grays[i][max(0, y - r // 2):y + r, max(0, x - r):x + r]
            if a.size and a.shape == b.shape:
                e += float(np.abs(b - a).mean()); n += 1
        out[s] = e / n if n else 0.0
    return out


def median_face(lst):
    fs = [f for _, f in lst if f]
    if not fs:
        return None
    nx = float(np.median([f['kp'][2][0] for f in fs])); ny = float(np.median([f['kp'][2][1] for f in fs]))
    fw = float(np.median([f['w'] for f in fs]))
    return nx, ny, fw


def photo_face(path):
    """Face box (cx, cy, w) in a still photo's own pixels, or None."""
    import mediapipe as mp
    from PIL import Image
    im = Image.open(path).convert('RGB')
    for crop in [(0, 0, im.width, im.height), (0, 0, im.width, im.height // 2), (im.width // 4, 0, im.width * 3 // 4, im.height // 3)]:
        sub = im.crop(crop); s = 640 / max(sub.size)
        sub = sub.resize((max(1, int(sub.width * s)), max(1, int(sub.height * s))))
        r = _detector().detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(sub).copy()))
        if r.detections:
            bb = max(r.detections, key=lambda d: d.bounding_box.width).bounding_box
            return (crop[0] + (bb.origin_x + bb.width / 2) / s, crop[1] + (bb.origin_y + bb.height / 2) / s, bb.width / s)
    return None
