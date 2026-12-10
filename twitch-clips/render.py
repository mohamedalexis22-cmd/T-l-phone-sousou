#!/usr/bin/env python3
"""Tekka clip renderer: VOD + time range + title -> dynamic vertical clip.

Style: split vertical 1080x1920, purple (#7B2CFF / #2A0A5E) title banner with
progress bar, Tekka logo, twitch pill, word-by-word captions, jump cuts on
silences, alternating punch-in zooms, SFX, popups and a logo outro.

usage: render.py spec.json
spec = {"vod": ..., "transcript": ..., "start": s, "end": e,
        "title": ["LINE 1", "LINE 2"], "out": "clip.mp4"}
"""
import json, os, subprocess, sys, tempfile, random
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
PURPLE, PURPLE_D, WHITE = (123, 44, 255), (42, 10, 94), (255, 255, 255)
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
FONT_BLACK = '/usr/share/fonts/opentype/inter/Inter-Black.otf'
FONT_XB = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
PANEL_H = 960          # each half
BANNER_Y = 830         # banner sits across the seam
CAP_Y = 1520           # captions baseline area (bottom panel)
CHAT_Y = 1110          # chat bubble top (bottom panel, under the banner)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr[-3000:])
        raise SystemExit(f'failed: {cmd[:6]}')
    return r.stdout


def A(p):
    return os.path.join(ASSETS, p)


# ---------------------------------------------------------------- timeline
def speech_segments(words, start, end, gap=0.9, pre=0.15, post=0.3, max_len=4.5):
    ws = [w for w in words if w['s'] >= start and w['e'] <= end]
    if not ws:
        return [(start, end)], []
    segs, cur = [], [ws[0]['s'] - pre, ws[0]['e'] + post]
    for w in ws[1:]:
        if w['s'] - pre <= cur[1] + gap - post:
            cur[1] = w['e'] + post
        else:
            segs.append(cur); cur = [w['s'] - pre, w['e'] + post]
    segs.append(cur)
    segs = [(max(start, a), min(end, b)) for a, b in segs if b - a > 0.25]
    # split long segments at word boundaries so the camera can change
    out = []
    for a, b in segs:
        inner = [w for w in ws if w['s'] >= a and w['e'] <= b]
        cut = a
        for w in inner:
            if w['e'] - cut > max_len and b - w['e'] > 1.2:
                out.append((cut, w['e'])); cut = w['e']
        out.append((cut, b))
    return out, ws


def remap(t, segs):
    acc = 0.0
    for seg in segs:
        a, b = seg[0], seg[1]
        real = seg[2] if len(seg) > 2 else b - a
        if t < a:
            return acc
        if t <= b:
            return acc + min(t - a, real)
        acc += real
    return acc


def probe_dur(p):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).strip())


# ---------------------------------------------------------------- scenes
def scene_kind(vod, t):
    """'screen' (tier list / browser), 'room' (full room cam) or 'match' (broadcast + cam overlay)."""
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', vod, '-frames:v', '1',
                          '-vf', 'scale=192:108', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True).stdout
    if len(raw) < 192 * 108 * 3:
        return 'room'
    px = lambda x, y: raw[(y * 192 + x) * 3:(y * 192 + x) * 3 + 3]
    strip = [sum(px(x, y)) / 3 for y in range(0, 3) for x in range(0, 120)]
    if sum(strip) / len(strip) > 150:
        return 'screen'
    reg = [px(x, y) for y in range(45, 108, 3) for x in range(0, 120, 3)]
    r = sum(p[0] for p in reg) / len(reg); g = sum(p[1] for p in reg) / len(reg); b = sum(p[2] for p in reg) / len(reg)
    return 'room' if (b > g + 12 and (r + g + b) / 3 < 120) else 'match'


CFG = {'pill': ['EN LIVE TOUS LES SOIRS À PARTIR DE 21H', 'twitch.tv/teekkaa_'],
       'outro': ['EN LIVE TOUS LES SOIRS', 'À PARTIR DE 21H', 'twitch.tv/teekkaa_'],
       'pop2': '♥ ENREGISTRE ET LIKE', 'kind': None, 'cam_top': [690, 620], 'cam_bot': [1300, 1380], 'cam_cy': 600}


def panel_filters(kind, variant, box=None):
    """Return (top, bottom) crop filters for a 1920x1080 source -> 1080x960 each."""
    z_top, z_bot = (1.0, 1.18) if variant % 2 == 0 else (1.18, 1.0)
    if kind == 'screen':
        # top: the shared screen (left of the cam overlay); bottom: the cam overlay
        cw, ch = 1215 / z_top, 1080 / z_top
        top = f"crop={cw:.0f}:{ch:.0f}:{max(0, 640 - cw / 2):.0f}:{(1080 - ch) / 2:.0f}"
        if box:  # explicit region of the screen (whole video, or a zoom on the action), letterboxed
            x, y, w, h = box
            top = (f"crop={w}:{h}:{x}:{y},scale={W}:{PANEL_H}:force_original_aspect_ratio=decrease:flags=lanczos,"
                   f"pad={W}:{PANEL_H}:(ow-iw)/2:(oh-ih)/2:color=0x2A0A5E")
        ox, oy, ow = CFG.get('ov') or (1605, 177, 400)
        cw2 = ow / z_bot; ch2 = cw2 / 1.125
        bot = f"crop={cw2:.0f}:{ch2:.0f}:{min(1920 - cw2, ox - cw2 / 2):.0f}:{max(0, oy - ch2 / 2):.0f}"
    elif kind == 'match':
        # reactions only (no broadcast footage): two crops of the cam overlay
        def ov(cx, z):
            cw = 400 / z; ch = cw / 1.125
            x = min(max(1290, cx - cw / 2), 1920 - cw)
            return f"crop={cw:.0f}:{ch:.0f}:{x:.0f}:{max(0, 190 - ch / 2):.0f}"
        top = ov([1480, 1500][variant % 2], z_top)
        bot = ov([1730, 1710][variant % 2], z_bot)
    else:
        def cam(cx, cy, z):
            cw, ch = 1080 / z, 960 / z
            x = min(max(0, cx - cw / 2), 1920 - cw); y = min(max(0, cy - ch / 2), 1080 - ch)
            return f"crop={cw:.0f}:{ch:.0f}:{x:.0f}:{y:.0f}"
        cy = CFG['cam_cy']
        top = cam(CFG['cam_top'][variant % 2], cy if z_top == 1.0 else cy + 30, z_top)
        if CFG.get('bot_cy'):
            bz = max(z_bot, CFG.get('bot_z') or 1.25)
            bot = cam(CFG['cam_bot'][variant % 2], CFG['bot_cy'], bz)
        else:
            bot = cam(CFG['cam_bot'][variant % 2], cy if z_bot == 1.0 else cy + 30, z_bot)
    sc = f"scale={W}:{PANEL_H}:flags=lanczos,setsar=1"
    return f"{top},{sc}", f"{bot},{sc}"


def box_for(a, b):
    m = (a + b) / 2
    for t0, t1, bx in CFG.get('boxes') or []:
        if t0 <= m <= t1:
            return bx
    return CFG.get('screen_box')


def seat_scores(vod, a, b, seats):
    """Mouth-region motion per seat (seat = head centre in 1920x1080): who is talking."""
    import numpy as np
    w, h = 960, 540
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', f'{a:.3f}', '-i', vod, '-t', f'{b - a:.3f}', '-vf', f'fps=10,scale={w}:{h},format=gray',
                          '-f', 'rawvideo', '-'], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8)
    if fr.size < w * h * 2:
        return [0] * len(seats)
    fr = fr[:fr.size // (w * h) * w * h].reshape(-1, h, w).astype(np.int16)
    d = np.abs(np.diff(fr, axis=0))
    out = []
    for sx, sy in seats:
        x, y = sx // 2, (sy + 65) // 2
        out.append(float(d[:, y - 14:y + 14, x - 22:x + 22].mean()))
    return out


GAG_D = 2.6


def apply_gags(path, gags, track, crop, seg_a):
    """Draw a clown nose / crying tears on the tracked face, frame by frame (in place)."""
    import numpy as np
    x0, y0, cwz, chz = crop
    sx, sy = W / cwz, H / chz
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    n = len(raw) // (W * H * 3)
    frames = np.frombuffer(raw, np.uint8)[:n * W * H * 3].reshape(n, H, W, 3)
    tt = [t for t, f in track]
    det = [(tk, f) for tk, f in track if f]
    def face_at(t):
        prv = [d for d in det if d[0] <= t]; nxt = [d for d in det if d[0] > t]
        p = prv[-1] if prv else None; q = nxt[0] if nxt else None
        if p and q and q[0] - p[0] < 0.5:
            u = (t - p[0]) / (q[0] - p[0])
            return {'w': p[1]['w'] * (1 - u) + q[1]['w'] * u,
                    'kp': [(a[0] * (1 - u) + b[0] * u, a[1] * (1 - u) + b[1] * u) for a, b in zip(p[1]['kp'], q[1]['kp'])]}
        best = min([d for d in (p, q) if d], key=lambda d: abs(d[0] - t), default=None)
        return best[1] if best and abs(best[0] - t) < 0.6 else None
    out = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                            '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', path + '.g.mp4'], stdin=subprocess.PIPE)
    for i in range(n):
        t = i / FPS; tv = seg_a + t
        im = None
        for g in gags:
            dt = tv - g['t']
            if not (0 <= dt <= GAG_D):
                continue
            f = face_at(t)
            if not f:
                continue
            if im is None:
                im = Image.fromarray(frames[i]).convert('RGBA')
            ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
            P = lambda p: ((p[0] - x0) * sx, (p[1] - y0) * sy)
            fw = f['w'] * sx
            pop = min(1.0, dt / 0.12)
            if g['type'] == 'clown':
                nx, ny = P(f['kp'][2]); r = fw * 0.16 * pop
                d.ellipse((nx - r * 1.08, ny - r * 0.9, nx + r * 1.08, ny + r * 1.26), fill=(120, 0, 0, 120))
                d.ellipse((nx - r, ny - r, nx + r, ny + r), fill=(230, 20, 30, 255), outline=(150, 0, 10, 255), width=max(2, int(r / 10)))
                d.ellipse((nx - r * 0.55, ny - r * 0.6, nx - r * 0.1, ny - r * 0.2), fill=(255, 255, 255, 200))
            else:
                for e in (0, 1):
                    ex, ey = P(f['kp'][e]); ey += fw * 0.06
                    d.line((ex, ey, ex + (1 if e else -1) * fw * 0.02, ey + fw * 0.55), fill=(150, 210, 255, 110), width=max(4, int(fw * 0.045)))
                    for j in range(3):
                        yy = ey + ((dt * fw * 1.1 + j * fw * 0.22) % (fw * 0.6))
                        r = fw * 0.035
                        d.ellipse((ex - r, yy - r, ex + r, yy + r * 1.5), fill=(120, 200, 255, 235), outline=(255, 255, 255, 230), width=2)
            im.alpha_composite(ov)
        out.stdin.write((np.asarray(im.convert('RGB')) if im is not None else frames[i]).tobytes())
    out.stdin.close(); out.wait()
    os.replace(path + '.g.mp4', path)


def render_segment(vod, a, b, kind, variant, out, audio=True):
    if kind == 'solo':
        nx, ny = CFG['_seat']
        cw, ch = 540, 960
        z = 1.0 if variant % 2 == 0 else 1.12
        cwz, chz = cw / z, ch / z
        x0 = min(max(0, nx - cwz / 2), 1920 - cwz); y0 = min(max(0, ny - 330 / z), 1080 - chz)
        CFG['_crop'] = (x0, y0, cwz, chz)
        fc = (f"[0:v]fps={FPS},crop={cwz:.0f}:{chz:.0f}:{x0:.0f}:{y0:.0f},"
              f"scale={W}:{H}:flags=lanczos,setsar=1,format=yuv420p[v]")
        nf = max(1, round((b - a) * FPS))
        run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-i', vod, '-filter_complex', fc, '-map', '[v]',
             '-frames:v', str(nf), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', out])
        return
    if kind == 'full':
        z = 1.0 if variant % 2 == 0 else 1.12
        fb = CFG.get('feed_box')
        pre = f"crop={fb[2]}:{fb[3]}:{fb[0]}:{fb[1]}," if fb else ''
        fc = (f"[0:v]fps={FPS},{pre}split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
              f"boxblur=30:2,eq=brightness=-0.12[bg];[b]scale={W * z:.0f}:-2,crop={W}:ih[fg];"
              f"[bg][fg]overlay=0:170,setsar=1,format=yuv420p[v]")
    else:
        top, bot = panel_filters(kind, variant, box_for(a, b) if kind == 'screen' else None)
        fc = f"[0:v]fps={FPS},split[a][b];[a]{top}[t];[b]{bot}[u];[t][u]vstack,format=yuv420p[v]"
    nf = max(1, round((b - a) * FPS))
    if audio:
        fc += f";[0:a]atrim=0:{b - a:.3f},aresample=48000,aformat=channel_layouts=stereo[au]"
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-i', vod, '-filter_complex', fc, '-map', '[v]',
           '-frames:v', str(nf), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18']
    if audio:
        cmd += ['-map', '[au]', '-c:a', 'aac', '-b:a', '192k']
    run(cmd + [out])


# ---------------------------------------------------------------- graphics
def rounded(draw, box, r, fill, outline=None, width=0):
    draw.rounded_rectangle(box, r, fill=fill, outline=outline, width=width)


def fit_font(path, text, max_w, size):
    while size > 20:
        f = ImageFont.truetype(path, size)
        if f.getlength(text) <= max_w:
            return f
        size -= 2
    return ImageFont.truetype(path, size)


EMOJI_FONT = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'


def _is_emoji(ch):
    o = ord(ch)
    return o >= 0x1F000 or 0x2600 <= o <= 0x27BF or o in (0xFE0F, 0x200D)


def draw_mixed(im, xy, text, font, fill):
    """Draw text with colour emoji (Noto) mixed in. xy = left, top."""
    d = ImageDraw.Draw(im); x, y = xy
    ef = ImageFont.truetype(EMOJI_FONT, 109)
    size = font.size
    for ch in text:
        if ch in '\ufe0f\u200d':
            continue
        if _is_emoji(ch):
            e = Image.new('RGBA', (140, 140), (0, 0, 0, 0))
            ImageDraw.Draw(e).text((0, 0), ch, font=ef, embedded_color=True)
            e = e.crop(e.getbbox() or (0, 0, 1, 1)).resize((int(size * 1.05), int(size * 1.05)), Image.LANCZOS)
            im.alpha_composite(e, (int(x + 4), int(y + size * 0.05)))
            x += size * 1.05 + 8
        else:
            d.text((x, y), ch, font=font, fill=fill)
            x += font.getlength(ch)


def mixed_len(text, font):
    return sum(font.size * 1.05 + 8 if _is_emoji(c) else (0 if c in '\ufe0f\u200d' else font.getlength(c)) for c in text)


def draw_top_text(im, text):
    """TikTok-native caption box: white rounded box, black bold text, emoji."""
    f = ImageFont.truetype(FONT_XB, 58); maxw = W - 200
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if mixed_len(t, f) > maxw and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    lines.append(cur)
    lh = 78; y0 = 250
    d = ImageDraw.Draw(im)
    for i, ln in enumerate(lines):
        lw = mixed_len(ln, f)
        x0 = W / 2 - lw / 2
        rounded(d, (x0 - 26, y0 + i * lh - 8, x0 + lw + 26, y0 + i * lh + lh - 2), 18, (255, 255, 255, 255))
    for i, ln in enumerate(lines):
        lw = mixed_len(ln, f)
        draw_mixed(im, (W / 2 - lw / 2, y0 + i * lh + 4), ln, f, (0, 0, 0))


def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def make_gag_text(text, path):
    f = ImageFont.truetype(FONT_BLACK, 130)
    tw = mixed_len(text, f)
    im = Image.new('RGBA', (int(tw + 120), 260), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((60, 50), text, font=f, fill=(255, 214, 0), stroke_width=12, stroke_fill=(0, 0, 0))
    im = im.rotate(-6, expand=True, resample=Image.BICUBIC)
    im.save(path)
    return im.size


PLAYERS = '/home/user/clips/assets/players'


def player_crop(img, w, h, face_w, cy=0.42):
    """Crop a still around its face so the face is face_w px wide, centred at (w/2, cy*h)."""
    import faces
    src = os.path.join(PLAYERS, img)
    im = Image.open(src).convert('RGB')
    fc = faces.photo_face(src) or (im.width / 2, im.height / 3, im.width / 3)
    s = face_w / fc[2]
    im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    x0, y0 = fc[0] * s - w / 2, fc[1] * s - cy * h
    out = Image.new('RGB', (w, h), (20, 20, 20))
    out.paste(im, (int(-x0), int(-y0)))
    return out


def make_vs(path, vs):
    """Face-off band: each half shows the player's photo tinted in his colour, name at the bottom, Tekka badge in the middle."""
    bw, bh = W, 400
    im = Image.new('RGBA', (bw, bh + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    hw = bw // 2 - 6
    for i, e in enumerate(vs):
        name, col = e[0], e[1]
        x0 = 0 if i == 0 else bw // 2 + 6
        c = hexrgb(col)
        half = Image.new('RGBA', (hw, bh), c + (255,))
        if len(e) > 2 and e[2]:
            ph = player_crop(e[2], hw, bh, 230, cy=0.40).convert('RGBA')
            # shift face away from the centre badge
            sh = Image.new('RGBA', (hw, bh), c + (255,))
            sh.paste(ph, (-70 if i == 0 else 70, 0))
            half = sh
            grad = Image.new('L', (1, bh)); grad.putdata([int(max(0, (y / bh - 0.45) / 0.55) * 235) for y in range(bh)])
            half.paste(Image.new('RGBA', (hw, bh), c + (255,)), (0, 0), grad.resize((hw, bh)))
        im.alpha_composite(half, (x0, 20))
        f = fit_font(FONT_BLACK, name.upper(), hw - 200, 84)
        cx = x0 + hw / 2 + (-70 if i == 0 else 70)
        d.text((cx, 20 + bh - 58), name.upper(), font=f, fill=WHITE, anchor='mm', stroke_width=6, stroke_fill=(0, 0, 0))
    r = 130; cx, cy = bw / 2, 20 + bh / 2
    d.ellipse((cx - r - 8, cy - r - 8, cx + r + 8, cy + r + 8), fill=WHITE + (255,))
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=PURPLE_D + (255,))
    logo = Image.open(A('logo_white.png')).resize((210, 210), Image.LANCZOS)
    im.alpha_composite(logo, (int(cx - 105), int(cy - 105)))
    im.save(path)
    return im.size


def make_player_pop(path, e):
    """Round portrait with a ring in the player's colour and his name under it."""
    name, col, img = e[0], e[1], e[2]
    D = 300; c = hexrgb(col)
    im = Image.new('RGBA', (D + 80, D + 120), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ph = player_crop(img, D, D, 150, cy=0.45).convert('RGBA')
    m = Image.new('L', (D, D), 0); ImageDraw.Draw(m).ellipse((0, 0, D - 1, D - 1), fill=255)
    d.ellipse((40 - 14, 6, 40 + D + 14, 6 + D + 28), fill=c + (255,))
    d.ellipse((40 - 6, 14, 40 + D + 6, 14 + D + 12), fill=WHITE + (255,))
    im.paste(ph, (40, 20), m)
    f = fit_font(FONT_BLACK, name.upper(), D + 60, 60)
    tw = f.getlength(name.upper())
    d.rounded_rectangle(((D + 80) / 2 - tw / 2 - 22, D + 26, (D + 80) / 2 + tw / 2 + 22, D + 26 + f.size + 26), 14, fill=c + (255,))
    d.text(((D + 80) / 2, D + 26 + (f.size + 26) / 2), name.upper(), font=f, fill=WHITE, anchor='mm', stroke_width=3, stroke_fill=(0, 0, 0))
    im.save(path)
    return im.size


def make_overlay_tiktok(path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    q = CFG['quote'].upper()
    f = fit_font(FONT_BLACK, q, W - 200, 60)
    tw = f.getlength(q)
    by0, by1 = 1160, 1160 + f.size + 52
    d.rectangle((W / 2 - tw / 2 - 40 + 6, by0 + 8, W / 2 + tw / 2 + 40 + 6, by1 + 8), fill=(0, 0, 0, 120))
    d.rectangle((W / 2 - tw / 2 - 40, by0, W / 2 + tw / 2 + 40, by1), fill=PURPLE + (255,))
    d.text((W / 2, (by0 + by1) / 2 + 2), q, font=f, fill=WHITE, anchor='mm')
    if CFG.get('emoji'):
        ef = ImageFont.truetype(FONT_BLACK, 130)
        draw_mixed(im, (W / 2 - tw / 2 - 10, by0 - 150), CFG['emoji'], ef, WHITE)
    logo = Image.open(A('logo_white.png')).resize((170, 170), Image.LANCZOS)
    shadow = Image.new('RGBA', logo.size, (0, 0, 0, 0)); shadow.putalpha(logo.getchannel('A').point(lambda v: v * 0.5))
    im.alpha_composite(shadow, (34, 44)); im.alpha_composite(logo, (30, 40))
    f1 = ImageFont.truetype(FONT_BLACK, 34); f2 = ImageFont.truetype(FONT_XB, 32)
    l1, l2 = CFG['pill']
    tw = max(f1.getlength(l1) + 40, f2.getlength(l2))
    px0 = W / 2 - tw / 2 - 40; px1 = W / 2 + tw / 2 + 40; py0, py1 = H - 214, H - 96
    rounded(d, (px0 + 5, py0 + 7, px1 + 5, py1 + 7), 30, (0, 0, 0, 110))
    rounded(d, (px0, py0, px1, py1), 30, WHITE + (255,))
    lx = W / 2 - (f1.getlength(l1) + 40) / 2
    d.ellipse((lx, py0 + 26, lx + 24, py0 + 50), fill=(255, 59, 92))
    d.text((lx + 40, py0 + 38), l1, font=f1, fill=PURPLE, anchor='lm')
    d.text((W / 2, py0 + 86), l2, font=f2, fill=PURPLE_D, anchor='mm')
    im.save(path)
    return (0, 0, -100)


def make_overlay(title, path):
    if CFG.get('quote'):
        return make_overlay_tiktok(path)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # banner
    bx0, bx1, by0, by1 = 60, W - 60, BANNER_Y, BANNER_Y + 230
    rounded(d, (bx0 + 6, by0 + 8, bx1 + 6, by1 + 8), 22, (0, 0, 0, 110))
    rounded(d, (bx0, by0, bx1, by1), 22, PURPLE + (255,), outline=WHITE + (255,), width=5)
    l1, l2 = title[0].upper(), (title[1].upper() if len(title) > 1 else '')
    f1 = fit_font(FONT_BLACK, l1, bx1 - bx0 - 70, 54)
    d.text((W / 2, by0 + 62), l1, font=f1, fill=WHITE, anchor='mm')
    if l2:
        f2 = fit_font(FONT_BLACK, l2, bx1 - bx0 - 140, 46)
        tw = f2.getlength(l2)
        rounded(d, (W / 2 - tw / 2 - 26, by0 + 100, W / 2 + tw / 2 + 26, by0 + 160), 30, WHITE + (255,))
        d.text((W / 2, by0 + 131), l2, font=f2, fill=PURPLE_D, anchor='mm')
    if CFG.get('top_text'):
        draw_top_text(im, CFG['top_text'])
    # progress track
    d.rounded_rectangle((bx0 + 40, by1 - 40, bx1 - 40, by1 - 32), 4, fill=(255, 255, 255, 170))
    # logo top-left
    logo = Image.open(A('logo_white.png')).resize((190, 190), Image.LANCZOS)
    shadow = Image.new('RGBA', logo.size, (0, 0, 0, 0)); shadow.putalpha(logo.getchannel('A').point(lambda v: v * 0.5))
    im.alpha_composite(shadow, (34, 44)); im.alpha_composite(logo, (30, 40))
    # twitch pill bottom: live schedule + channel
    f1 = ImageFont.truetype(FONT_BLACK, 34)
    f2 = ImageFont.truetype(FONT_XB, 32)
    l1, l2 = CFG['pill']
    tw = max(f1.getlength(l1) + 40, f2.getlength(l2))
    px0 = W / 2 - tw / 2 - 40; px1 = W / 2 + tw / 2 + 40
    py0, py1 = H - 214, H - 96
    rounded(d, (px0 + 5, py0 + 7, px1 + 5, py1 + 7), 30, (0, 0, 0, 110))
    rounded(d, (px0, py0, px1, py1), 30, WHITE + (255,))
    lx = W / 2 - (f1.getlength(l1) + 40) / 2
    d.ellipse((lx, py0 + 26, lx + 24, py0 + 50), fill=(255, 59, 92))
    d.text((lx + 40, py0 + 38), l1, font=f1, fill=PURPLE, anchor='lm')
    d.text((W / 2, py0 + 86), l2, font=f2, fill=PURPLE_D, anchor='mm')
    im.save(path)
    return (bx0 + 40, bx1 - 40, by1 - 36)


def make_dot(path):
    im = Image.new('RGBA', (34, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((2, 2, 32, 32), fill=WHITE, outline=PURPLE_D, width=4)
    im.save(path)


def make_popup(text, path, color=(255, 59, 92)):
    f = ImageFont.truetype(FONT_BLACK, 46)
    tw = f.getlength(text)
    im = Image.new('RGBA', (int(tw + 120), 110), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rounded(d, (6, 10, im.width - 2, im.height - 2), 40, (0, 0, 0, 120))
    rounded(d, (0, 0, im.width - 8, im.height - 12), 40, color + (255,), outline=WHITE + (255,), width=4)
    d.text(((im.width - 8) / 2, (im.height - 12) / 2), text, font=f, fill=WHITE, anchor='mm')
    im.save(path)
    return im.size


CHAT_COLORS = [(255, 200, 61), (185, 138, 255), (0, 214, 143), (255, 105, 180), (64, 196, 255)]


def make_poll(path, q='TON AVIS EN COMMENTAIRE'):
    fq = ImageFont.truetype(FONT_BLACK, 46); fb = ImageFont.truetype(FONT_BLACK, 58)
    w, h = W - 140, 300
    im = Image.new('RGBA', (w + 8, h + 8), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rounded(d, (6, 8, w + 6, h + 8), 30, (0, 0, 0, 120))
    rounded(d, (0, 0, w, h), 30, (24, 24, 27, 240), outline=WHITE + (255,), width=4)
    d.text((w / 2, 60), q, font=fq, fill=WHITE, anchor='mm')
    bw = (w - 3 * 30) / 2
    for i, (lab, col) in enumerate([("D'ACCORD", (0, 196, 120)), ('AVIS NUL', (255, 59, 92))]):
        x0 = 30 + i * (bw + 30)
        rounded(d, (x0, 120, x0 + bw, 260), 24, col + (255,))
        d.text((x0 + bw / 2, 190), lab, font=fit_font(FONT_BLACK, lab, bw - 40, 58), fill=WHITE, anchor='mm')
    im.save(path)
    return im.size


def make_chat_bubble(user, msg, path, k=0):
    """Twitch-chat style message: dark rounded card, coloured username, white bold text."""
    fu = ImageFont.truetype(FONT_BLACK, 50); fm = ImageFont.truetype(FONT_XB, 50)
    maxw = W - 220
    words, lines, cur = msg.split(), [], user + ': '
    first_prefix = fu.getlength(user + ': ')
    for w in words:
        test = (cur + ' ' + w) if cur.strip() and not cur.endswith(': ') else cur + w
        width = (fm.getlength(test[len(user) + 2:]) + first_prefix) if not lines else fm.getlength(test)
        if width > maxw and cur.strip() and not cur.endswith(': '):
            lines.append(cur); cur = w
        else:
            cur = test
    lines.append(cur)
    lh = 64; pad = 34
    tw = max((first_prefix + fm.getlength(lines[0][len(user) + 2:])) if i == 0 else fm.getlength(l) for i, l in enumerate(lines))
    im = Image.new('RGBA', (int(tw + 2 * pad + 8), len(lines) * lh + 2 * pad - 6 + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rounded(d, (6, 8, im.width - 1, im.height - 1), 26, (0, 0, 0, 110))
    rounded(d, (0, 0, im.width - 7, im.height - 9), 26, (24, 24, 27, 238))
    y = pad - 4
    col = CHAT_COLORS[k % len(CHAT_COLORS)]
    for i, l in enumerate(lines):
        if i == 0:
            d.text((pad, y), user + ':', font=fu, fill=col)
            d.text((pad + first_prefix, y), l[len(user) + 2:], font=fm, fill=WHITE)
        else:
            d.text((pad, y), l, font=fm, fill=WHITE)
        y += lh
    im.save(path)
    return im.size


def make_hook_png(lines, path):
    """Big tilted hook text for the first seconds."""
    im = Image.new('RGBA', (W, 520), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    y = 80
    for k, ln in enumerate(lines):
        ln = ln.upper()
        f = fit_font(FONT_BLACK, ln, W - 140, 104 if k == 0 else 84)
        tw = f.getlength(ln)
        if k == 0:
            rounded(d, (W / 2 - tw / 2 - 34, y - 12, W / 2 + tw / 2 + 34, y + f.size + 22), 26, PURPLE + (255,), outline=WHITE + (255,), width=6)
            d.text((W / 2, y + f.size / 2 + 6), ln, font=f, fill=WHITE, anchor='mm')
        else:
            d.text((W / 2, y + f.size / 2 + 6), ln, font=f, fill=WHITE, anchor='mm', stroke_width=9, stroke_fill=PURPLE_D + (255,))
        y += f.size + 60
    im = im.rotate(-3, resample=Image.BICUBIC, expand=False)
    im.save(path)


def make_hook_impact(lines, path):
    im = Image.new('RGBA', (W, 560), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    y = 40
    for k, ln in enumerate(lines):
        ln = ln.upper()
        f = fit_font(FONT_BLACK, ln, W - 110, 74 if k == 0 else 112)
        if k == 0:
            tw = f.getlength(ln)
            rounded(d, (W / 2 - tw / 2 - 30, y - 8, W / 2 + tw / 2 + 30, y + f.size + 22), 18, (0, 0, 0, 215))
            d.text((W / 2, y + f.size / 2 + 7), ln, font=f, fill=(255, 214, 0), anchor='mm')
            y += f.size + 56
        else:
            # wrap long quote on 2 lines
            words = ln.split(); rows = [ln]
            if f.size < 90 and len(words) > 2:
                h = len(words) // 2; rows = [' '.join(words[:h]), ' '.join(words[h:])]
            for r in rows:
                fr = fit_font(FONT_BLACK, r, W - 110, 112)
                d.text((W / 2 + 6, y + fr.size / 2 + 12), r, font=fr, fill=(0, 0, 0, 160), anchor='mm', stroke_width=14, stroke_fill=(0, 0, 0, 160))
                d.text((W / 2, y + fr.size / 2 + 6), r, font=fr, fill=WHITE, anchor='mm', stroke_width=12, stroke_fill=PURPLE_D + (255,))
                y += fr.size + 22
    im.save(path)


def make_rewind_png(path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy = W / 2, H / 2 + 360
    for dx in (-70, 10):
        d.polygon([(cx + dx + 60, cy - 70), (cx + dx + 60, cy + 70), (cx + dx - 30, cy)], fill=WHITE)
    f = ImageFont.truetype(FONT_BLACK, 70)
    d.text((cx, cy + 150), 'ON REMBOBINE', font=f, fill=WHITE, anchor='mm', stroke_width=8, stroke_fill=(0, 0, 0))
    d.text((60, 90), 'REW', font=ImageFont.truetype(FONT_BLACK, 56), fill=WHITE, stroke_width=5, stroke_fill=(0, 0, 0))
    im.save(path)


def make_outro(path):
    import numpy as np
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt((xx - W / 2) ** 2 + ((yy - H / 2 + 120) * 0.8) ** 2) / 1000
    k = np.clip(1 - r, 0, 1)[..., None] ** 1.6
    rgb = np.array(PURPLE_D) * (1 - k) + np.array(PURPLE) * k
    im = Image.fromarray(rgb.astype('uint8'), 'RGB').convert('RGBA')
    d = ImageDraw.Draw(im)
    logo = Image.open(A('logo_white.png')).resize((620, 620), Image.LANCZOS)
    im.alpha_composite(logo, ((W - 620) // 2, (H - 620) // 2 - 120))
    f = ImageFont.truetype(FONT_BLACK, 58)
    d.text((W / 2, H / 2 + 320), CFG['outro'][0], font=f, fill=WHITE, anchor='mm')
    d.text((W / 2, H / 2 + 395), CFG['outro'][1], font=f, fill=WHITE, anchor='mm')
    f2 = ImageFont.truetype(FONT_XB, 42)
    d.text((W / 2, H / 2 + 480), CFG['outro'][2], font=f2, fill=(220, 200, 255), anchor='mm')
    im.convert('RGB').save(path)


# ---------------------------------------------------------------- captions
def ass_time(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'


import re, unicodedata


def _norm(t):
    t = unicodedata.normalize('NFD', t.lower())
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r"[^a-z0-9']", '', t)


def apply_fixes(words, fixes):
    """words: [{'s','e','w'}] (one per spoken word). fixes: [[old phrase, new phrase], ...].
    Matching ignores case/accents/punctuation; new words share the old span's timing."""
    for old, new in fixes:
        o = [_norm(x) for x in old.split()]
        o = [x for x in o if x]
        if not o:
            continue
        i = 0
        while i <= len(words) - len(o):
            if [_norm(w['w']) for w in words[i:i + len(o)]] == o:
                s0, e0 = words[i]['s'], words[i + len(o) - 1]['e']
                tail = re.search(r'[.,!?…]+$', words[i + len(o) - 1]['w'].strip())
                nw = new.split()
                if nw and tail and not re.search(r'[.,!?…]$', nw[-1]):
                    nw[-1] += tail.group(0)
                if not nw:
                    del words[i:i + len(o)]
                    continue
                tot = sum(len(x) for x in nw)
                acc, rep = s0, []
                for x in nw:
                    d = (e0 - s0) * len(x) / tot
                    rep.append({'s': acc, 'e': acc + d, 'w': ' ' + x})
                    acc += d
                words[i:i + len(o)] = rep
                i += len(nw)
            else:
                i += 1
    return words


SWEAR = re.compile(r"^(putain|put1|ptn|merde|merdes|encul[ée]e?s?|enculer|pute|putes|salope|salopes|niqu?e|niquer|niqué|ntm|fdp|b[âa]tard|b[âa]tards|connard|connards|connasse|conne|connes|con|cons|chier|foutre|couilles|bordel|bite|gueule)$", re.I)


def swear(txt):
    core = re.sub(r"^[^\w]+|[^\w]+$", "", txt.lower())
    core = core.split("'")[-1]
    return bool(SWEAR.match(core))


def mask(txt):
    m = re.match(r"^(\W*)(\w)(\w*)(.*)$", txt, re.U)
    if not m:
        return txt
    pre, first, rest, post = m.groups()
    if "'" in txt:
        a, b = txt.rsplit("'", 1)
        return a + "'" + mask(b)
    return pre + first + '*' * len(rest) + post


def make_beep(bleeps, total, path, sr=48000):
    import numpy as np, wave
    n = int((total + 0.5) * sr)
    out = np.zeros(n, dtype=np.float32)
    for a, b in bleeps:
        i0, i1 = int(a * sr), min(n, int(b * sr))
        if i1 <= i0:
            continue
        t = np.arange(i1 - i0) / sr
        env = np.minimum(1, np.minimum(t, t[::-1]) / 0.01)
        out[i0:i1] += 0.16 * np.sin(2 * np.pi * 1000 * t) * env
    pcm = (np.clip(out, -1, 1) * 32767).astype(np.int16)
    st = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(st.tobytes())


def mute_expr(bleeps):
    if not bleeps:
        return ''
    cond = '+'.join(f'between(t,{a:.3f},{b:.3f})' for a, b in bleeps)
    return f"volume=0:enable='{cond}',"


def make_ass(words, segs, path, fixes=()):
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Black,78,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,7,3,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    hl = '{\\3c&HFF2C7B&\\bord11\\fscx114\\fscy114}'
    ws = []
    bleeps = []
    merged = []
    for w in words:
        raw = w['w']
        if merged and raw and (re.fullmatch(r'\s*[.,!?…;:]+\s*', raw) or (not raw.startswith(' ') and w['s'] - merged[-1]['e'] < 0.3)):
            merged[-1] = dict(merged[-1], w=merged[-1]['w'] + raw, e=w['e'])
        else:
            merged.append(dict(w))
    merged = apply_fixes(merged, list(fixes))
    for w in merged:
        txt = w['w'].strip().upper()
        if not txt:
            continue
        if not any(g[0] - 0.05 <= w['s'] <= g[1] for g in segs):
            continue
        s, e = remap(w['s'], segs), remap(w['e'], segs)
        e = max(e, s + 0.12)
        if swear(txt):
            bleeps.append((max(0, s - 0.03), e + 0.03))
            txt = '{\\c&H3B3BFF&}' + mask(txt) + '{\\c&HFFFFFF&}'
        ws.append((s, e, txt))
    groups, cur = [], []
    vis = lambda g: len(' '.join(re.sub(r'\{[^}]*\}', '', w[2]) for w in g))
    for wd in ws:
        if cur and vis(cur + [wd]) > 22:
            groups.append(cur); cur = []
        cur.append(wd)
        if len(cur) == 3 or re.sub(r'\{[^}]*\}', '', wd[2])[-1:] in '.?!,':
            groups.append(cur); cur = []
    if cur:
        groups.append(cur)
    lines = []
    for gi, g in enumerate(groups):
        g_end = groups[gi + 1][0][0] if gi + 1 < len(groups) else g[-1][1] + 0.3
        for i, (s, e, _) in enumerate(g):
            end = g[i + 1][0] if i + 1 < len(g) else min(g_end, e + 0.6)
            parts = []
            for j, (_, _, t) in enumerate(g):
                parts.append((hl + t + '{\\r}') if j == i else t)
            pop = '{\\fad(0,0)\\t(0,80,\\fscx104\\fscy104)\\t(80,160,\\fscx100\\fscy100)}' if i == 0 else ''
            lines.append(f"Dialogue: 0,{ass_time(s)},{ass_time(end)},Cap,,0,0,0,,{{\\pos({W // 2},{CAP_Y})}}{pop}{' '.join(parts)}")
    open(path, 'w').write(hdr + '\n'.join(lines) + '\n')
    return bleeps


def continuous_segments(words, start, end, max_len=4.5, min_len=1.5):
    """No time is removed: split [start, end] into back-to-back pieces (framing changes only),
    boundaries placed in pauses between words and snapped to whole frames."""
    ws = [w for w in words if w['s'] >= start and w['e'] <= end]
    snap = lambda t: start + round((t - start) * FPS) / FPS
    bounds, cut = [start], start
    for i, w in enumerate(ws):
        nxt = ws[i + 1]['s'] if i + 1 < len(ws) else end
        if w['e'] - cut > max_len and end - w['e'] > min_len and nxt - w['e'] > 0.05:
            cut = snap((w['e'] + nxt) / 2); bounds.append(cut)
    if end - cut > max_len * 2:
        t = cut + max_len
        while end - t > min_len:
            bounds.append(snap(t)); t += max_len
    bounds.append(snap(end))
    return [(a, b) for a, b in zip(bounds, bounds[1:]) if b - a > 1 / FPS], ws


REF_DIR = '/home/user/clips/work/refs'


def _small(vod, t):
    import numpy as np
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', vod, '-frames:v', '1',
                          '-vf', 'scale=192:108', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    if len(raw) < 192 * 108 * 3:
        return None
    return np.frombuffer(raw, np.uint8).reshape(108, 192, 3).astype(float)


def detect_layout(vod, t, vid):
    """'room' (full room cam), 'screen' (shared screen + cam overlay top-right) or 'full' (anything else:
    show the whole frame, never a blind crop). Compared against reference frames of the same live."""
    import numpy as np
    a = _small(vod, t)
    try:
        rc = np.load(f'{REF_DIR}/{vid}_cam.npy'); rr = np.load(f'{REF_DIR}/{vid}_room.npy')
    except Exception:
        return 'full' if a is None else scene_kind(vod, t)
    if a is None:
        return 'full'
    if np.abs(a - rr).mean() < 45:
        return 'room'
    if np.abs(a[2:34, 142:180] - rc[2:34, 142:180]).mean() < 45:
        return 'screen'
    return 'full'


# ---------------------------------------------------------------- main
def main(spec_path):
    spec = json.load(open(spec_path))
    for k in ('pill', 'outro', 'kind', 'cam_top', 'cam_bot', 'cam_cy', 'pop2', 'screen_box', 'boxes', 'feed_box', 'tag', 'poll', 'hook_style', 'top_text', 'snap', 'seats', 'quote', 'emoji', 'vs', 'ov', 'bot_cy', 'bot_z'):
        if k in spec:
            CFG[k] = spec[k]
    vod, start, end = spec['vod'], spec['start'], spec['end']
    CFG['_last'] = None
    if 'seats' not in spec: CFG['seats'] = None
    words = [w for seg in json.load(open(spec['transcript'])) for w in seg['words']]
    tmp = tempfile.mkdtemp(prefix='tekka_')
    random.seed(int(start))
    # clean, fully decoded copy of the source: no broken frames when seeking into the .ts
    src = os.path.join(tmp, 'src.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-fflags', '+genpts+discardcorrupt', '-i', vod, '-r', str(FPS),
         '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-g', str(FPS), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', src])
    vod = src
    vod0, words0 = vod, words
    skips = sorted(spec.get('skips') or [])
    if skips:
        kept, t = [], start
        for a, b in skips:
            if a > t: kept.append((t, a))
            t = max(t, b)
        if end > t: kept.append((t, end))
        ins = []
        for a, b in kept:
            ins += ['-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', src]
        fc = ''.join(f"[{i}:v][{i}:a]" for i in range(len(kept))) + f"concat=n={len(kept)}:v=1:a=1[v][a]"
        src2 = os.path.join(tmp, 'src2.mp4')
        run(['ffmpeg', '-loglevel', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-r', str(FPS),
             '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-g', str(FPS), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', src2])
        nw, off = [], 0.0
        for a, b in kept:
            nw += [dict(w, s=w['s'] - a + off, e=w['e'] - a + off) for w in words if a <= w['s'] and w['e'] <= b]
            off += b - a
        vod, words, start, end = src2, nw, 0.0, off
    segs, ws = continuous_segments(words, start, end)
    gags = spec.get('gags') or []
    vid = spec.get('vid', '')

    # 1. segments: continuous time, framing changes + layout detected per piece
    parts, variant, prev_screen = [], 0, None
    for i, (a, b) in enumerate(segs):
        if CFG['kind'] in ('room', 'screen'):
            scr = CFG['kind']
        elif CFG['kind'] == 'feed':
            scr = 'full'
        else:
            ks = [detect_layout(vod, a + (b - a) * q, vid) for q in (0.2, 0.5, 0.8)]
            scr = 'full' if 'full' in ks else max(set(ks), key=ks.count)
        track = None
        if scr == 'room' and CFG.get('seats'):
            import faces
            tr, grays = faces.track(vod, a, b)
            en = faces.mouth_energy(tr, grays)
            forced = [g['seat'] for g in gags if g['t'] < b and g['t'] + GAG_D > a]
            cand = [k for k in en if faces.median_face(tr[k])]
            if cand:
                best = forced[0] if forced and forced[0] in cand else max(cand, key=lambda k: en[k])
                last = CFG.get('_last')
                if not forced and last in cand and en[last] * 1.3 >= en[best]:
                    best = last
                CFG['_last'] = best
                nx, ny, fw = faces.median_face(tr[best])
                CFG['_seat'] = (nx, ny); scr = 'solo'; track = tr[best]
        variant = variant + 1 if scr == prev_screen else 0
        prev_screen = scr
        p = os.path.join(tmp, f'seg{i:03d}.mp4')
        render_segment(vod, a, b, scr, variant, p, audio=False)
        if track is not None:
            mine = [g for g in gags if g['t'] < b and g['t'] + GAG_D > a and g['type'] in ('clown', 'cry')]
            if mine:
                apply_gags(p, mine, track, CFG['_crop'], a)
        parts.append(p)
    lst = os.path.join(tmp, 'list.txt')
    open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    vcat = os.path.join(tmp, 'vcat.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vcat])
    base = os.path.join(tmp, 'base.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', vcat, '-ss', f'{segs[0][0]:.3f}', '-i', vod,
         '-map', '0:v', '-map', '1:a', '-t', f'{segs[-1][1] - segs[0][0]:.3f}', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', base])
    real = [probe_dur(p) for p in parts]
    segs = [(a, b, d) for (a, b), d in zip(segs, real)]
    dur = probe_dur(base)
    cut_times, acc = [], 0.0
    for d in real[:-1]:
        acc += d; cut_times.append(acc)

    # 2. graphics
    ov = os.path.join(tmp, 'overlay.png'); dot = os.path.join(tmp, 'dot.png')
    tx0, tx1, ty = make_overlay(spec['title'], ov); make_dot(dot)
    if CFG.get('quote'):
        Image.new('RGBA', (34, 34), (0, 0, 0, 0)).save(dot)
    pop1 = os.path.join(tmp, 'pop1.png'); pop2 = os.path.join(tmp, 'pop2.png')
    p1 = make_popup('ABONNE-TOI !', pop1)
    p2 = make_popup(CFG['pop2'], pop2, PURPLE)
    outro = os.path.join(tmp, 'outro.png'); make_outro(outro)
    ass = os.path.join(tmp, 'caps.ass')
    gfix = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixes_global.json')))
    global CAP_Y
    CAP_Y = 930 if CFG.get('quote') else 1520
    bleeps = make_ass(ws, segs, ass, gfix + spec.get('fixes', []))
    t_pop1, t_pop2 = (dur + 50, dur + 60) if CFG.get('quote') else (dur * 0.22, dur * 0.62)
    OUT_D = 1.6

    # 3. compose: banner slides in, captions, progress dot, popups, flash on hard cuts
    flash = ''
    flash += ''.join(f"drawbox=x=0:y=0:w=iw:h=ih:color=0x7B2CFF@0.30:t=fill:enable='between(t,{a:.2f},{a + 0.08:.2f})'," for a, b in bleeps)
    pop_in = lambda t0: f"if(lt(t,{t0}+0.12),(t-{t0})/0.12,1)"
    v0 = (f"[0:v]split[za][zb];[zb]crop=iw/1.16:ih/1.16,scale={W}:{H}[zc];[za][zc]overlay=0:0:enable='lt(t,0.5)',{flash}null[v0];"
          if CFG.get('snap') else f"[0:v]{flash}null[v0];")
    fc = v0 + (
        f"[1:v]format=rgba[ovl];"
        f"[v0][ovl]overlay=x='if(lt(t,0.25),-W+W*t/0.25,0)':y=0[v1];"
        f"[v1][2:v]overlay=x='{tx0}+({tx1}-{tx0})*t/{dur:.3f}-17':y={ty - 17}[v2];"
        f"[3:v]format=rgba[pa];[v2][pa]overlay=x='W-w-40':y='150-60*(1-min(1,(t-{t_pop1:.2f})/0.15))':enable='between(t,{t_pop1:.2f},{t_pop1 + 2.4:.2f})'[v3];"
        f"[4:v]format=rgba[pb];[v3][pb]overlay=x='W-w-40':y='150-60*(1-min(1,(t-{t_pop2:.2f})/0.15))':enable='between(t,{t_pop2:.2f},{t_pop2 + 2.4:.2f})'[v4];"
        f"{{CHAT}}[v4c]ass={ass}:fontsdir=/usr/share/fonts/opentype/inter,trim=duration={dur:.3f},setpts=PTS-STARTPTS[v5];"
        f"[5:v]loop=-1:size=1,trim=duration={OUT_D},fps={FPS},format=yuv420p,setsar=1,"
        f"zoompan=z='1.12-0.12*on/{int(OUT_D * FPS)}':d=1:s={W}x{H}:fps={FPS},fade=t=in:d=0.12[o];"
        f"[v5][o]concat=n=2:v=1:a=0,format=yuv420p[v]"
    )
    # chat bubbles (Twitch chat read on stream)
    chats = []; gag_sfx = []
    for k, c in enumerate(spec.get('chat') or []):
        t0 = remap(c['t'], segs); t1 = min(dur - 0.1, t0 + c.get('dur', 3.2))
        if t1 - t0 < 0.8:
            continue
        cp = os.path.join(tmp, f'chat{k}.png'); cw, ch = make_chat_bubble(c.get('user', 'Viewer'), c['msg'], cp, k)
        chats.append((cp, t0, t1, cw, ch))
    for g in gags:
        tg = remap(g['t'], segs)
        if tg is None or tg >= dur - 0.3:
            continue
        snd = {'clown': ('sfx_honk.wav', 0.8), 'cry': ('sfx_cry.wav', 0.6), 'boing': ('sfx_boing2.wav', 0.8)}[g['type']]
        gag_sfx.append((A(snd[0]), tg, snd[1]))
        lab = g.get('text') or {'clown': 'LE CLOWN', 'cry': 'OUINNN', 'boing': 'BOING'}[g['type']]
        gp = os.path.join(tmp, f'gag{len(gag_sfx)}.png'); gw, gh = make_gag_text(lab, gp)
        chats.append((gp, tg, min(dur - 0.1, tg + 1.6), gw, gh, 360))
    if CFG.get('vs'):
        vp = os.path.join(tmp, 'vs.png'); vw, vh = make_vs(vp, CFG['vs'])
        vs_end = min(dur - 0.2, 3.8)
        chats.append((vp, 0.0, vs_end, vw, vh, 1270))
        # pop the player's photo each time he is named after the band is gone
        busy = vs_end
        for w in ws:
            nw = _norm(w['w'])
            for e in CFG['vs']:
                if len(e) < 3 or not e[2] or nw not in [_norm(x) for x in [e[0]] + (e[3] if len(e) > 3 else [])]:
                    continue
                t0 = remap(w['s'], segs)
                if t0 is None or t0 < busy or t0 > dur - 4.0:
                    continue
                pp = os.path.join(tmp, f'pp{len(chats)}.png'); pw, ph = make_player_pop(pp, e)
                chats.append((pp, t0, t0 + 1.4, pw, ph, 1280))
                gag_sfx.append((A('sfx_pop.wav'), t0, 0.5))
                busy = t0 + 2.2
    if CFG.get('poll'):
        pp = os.path.join(tmp, 'poll.png'); pw, ph = make_poll(pp)
        chats.append((pp, max(0.5, dur - 3.6), dur - 0.05, pw, ph))
    # audio: speech + sfx
    sfx = [(A('sfx_boom.wav'), 0.0, 0.7)] if CFG.get('snap') else [(A('sfx_whoosh.wav'), 0.0, 0.45), (A('sfx_impact.wav'), 0.05, 0.3)]
    for k, c in enumerate(cut_times):
        if k % 3 == 1:
            sfx.append((A('sfx_whoosh.wav'), max(0, c - 0.12), 0.16))
    sfx += [(A('sfx_pop.wav'), t_pop1, 0.6), (A('sfx_pop.wav'), t_pop2, 0.6), (A('sfx_impact.wav'), dur, 0.35)]
    sfx += [(A('sfx_pop.wav'), c[1], 0.45) for c in chats if len(c) == 5]
    sfx += gag_sfx
    beep = os.path.join(tmp, 'beep.wav'); make_beep(bleeps, dur + OUT_D, beep)
    sfx.append((beep, 0.0, 1.0))
    inputs = ['-i', base, '-loop', '1', '-i', ov, '-loop', '1', '-i', dot, '-loop', '1', '-i', pop1,
              '-loop', '1', '-i', pop2, '-i', outro]
    for f, _, _ in sfx:
        inputs += ['-i', f]
    base_i = 6 + len(sfx); chain, last = '', 'v4'
    for k, c in enumerate(chats):
        cp, t0, t1, cw, ch = c[:5]
        inputs += ['-loop', '1', '-i', cp]
        y = c[5] if len(c) > 5 else CHAT_Y
        chain += (f"[{base_i + k}:v]format=rgba,fade=t=in:st={t0:.2f}:d=0.15:alpha=1,fade=t=out:st={t1 - 0.2:.2f}:d=0.2:alpha=1[cb{k}];"
                  f"[{last}][cb{k}]overlay=x=(W-w)/2:y='{y}+24*(1-min(1,max(0,(t-{t0:.2f})/0.15)))':enable='between(t,{t0:.2f},{t1:.2f})'[vc{k}];")
        last = f'vc{k}'
    chain += f"[{last}]null[v4c];"
    fc = fc.replace('{CHAT}', chain)
    afc = f"[0:a]{mute_expr(bleeps)}apad=pad_dur={OUT_D},acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-15:TP=-1.5,aresample=48000,aformat=channel_layouts=stereo[sp];"
    labels = ['[sp]']
    for k, (_, t0, vol) in enumerate(sfx):
        ms = int(t0 * 1000)
        lp = '' if k == len(sfx) - 1 else 'lowpass=f=7000,'
        afc += f"[{6 + k}:a]aresample=48000,aformat=channel_layouts=stereo,{lp}volume={vol},adelay={ms}|{ms}[s{k}];"
        labels.append(f'[s{k}]')
    afc += f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=first,alimiter=limit=0.95[a]"
    total = dur + OUT_D
    run(['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-filter_complex', fc + ';' + afc,
         '-map', '[v]', '-map', '[a]', '-t', f'{total:.3f}', '-r', str(FPS),
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
         '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', spec['out']])
    if spec.get('hook'):
        vod, words = vod0, words0
        h = spec['hook']
        hp = os.path.join(tmp, 'hook_raw.mp4')
        kind = CFG['kind'] if CFG['kind'] in ('room', 'screen') else 'full' if CFG['kind'] == 'feed' else detect_layout(vod, (h['start'] + h['end']) / 2, vid)
        render_segment(vod, h['start'], h['end'], kind, 1, hp)
        hd = probe_dur(hp)
        hw = [w for w in words if w['s'] >= h['start'] and w['e'] <= h['end']]
        hass = os.path.join(tmp, 'hook.ass')
        hb = make_ass(hw, [(h['start'], h['end'], hd)], hass, gfix + spec.get('fixes', []))
        hbeep = os.path.join(tmp, 'hbeep.wav'); make_beep(hb, hd, hbeep)
        hpng = os.path.join(tmp, 'hook.png'); make_hook_png(h['text'], hpng)
        if CFG.get('hook_style') == 'impact':
            make_hook_impact(h['text'], hpng)
            rpng = os.path.join(tmp, 'rew.png'); make_rewind_png(rpng)
            mainp = os.path.join(tmp, 'main.mp4'); os.replace(spec['out'], mainp)
            rd = hd / 4
            zp = (f"zoompan=z='if(lt(on,9),1+0.2*on/9,1.2+0.003*(on-9))':"
                  f"x='iw/2-(iw/zoom/2)+if(lt(on,10),22*sin(on*2.4),0)':y='ih/2-(ih/zoom/2)+if(lt(on,10),16*cos(on*3.3),0)':d=1:s={W}x{H}:fps={FPS}")
            hfc = (f"[0:v]{zp},eq=contrast=1.12:saturation=1.3,vignette=PI/5,ass={hass}:fontsdir=/usr/share/fonts/opentype/inter,"
                   f"fade=t=in:st=0:d=0.2:color=white[hz];"
                   f"[1:v]format=rgba[hp];[hz][hp]overlay=x='(W-w)/2':y='640-420*exp(-t*9)*cos(t*22)':shortest=1,"
                   f"trim=duration={hd:.3f},setpts=PTS-STARTPTS,format=yuv420p,setsar=1,split[hv][hr];"
                   f"[hr]reverse,setpts=0.25*PTS,noise=alls=40:allf=t,rgbashift=rh=-16:bh=16,eq=saturation=0.45:brightness=-0.05[rw0];"
                   f"[6:v]format=rgba[rp];[rw0][rp]overlay=0:0:shortest=1,fps={FPS},format=yuv420p,setsar=1[rw];"
                   f"[0:a]{mute_expr(hb)}acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-15:TP=-1.5,aresample=48000,aformat=channel_layouts=stereo,asplit[ha0][hr0];"
                   f"[3:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.55[hs1];"
                   f"[5:a]aresample=48000,aformat=channel_layouts=stereo[hs3];"
                   f"[ha0][hs1][hs3]amix=inputs=3:normalize=0:duration=first,atrim=0:{hd:.3f}[ha];"
                   f"[hr0]anullsink;"
                   f"[7:a]aresample=48000,aformat=channel_layouts=stereo,areverse,volume=0.5,adelay={int(max(0, rd - 0.31) * 1000)}|{int(max(0, rd - 0.31) * 1000)},apad,atrim=0:{rd:.3f}[ra];"
                   f"[2:v]fps={FPS},format=yuv420p,setsar=1[mv];[2:a]aresample=48000,aformat=channel_layouts=stereo[ma];"
                   f"[hv][ha][rw][ra][mv][ma]concat=n=3:v=1:a=1[v][a]")
            run(['ffmpeg', '-loglevel', 'error', '-y', '-i', hp, '-loop', '1', '-i', hpng, '-i', mainp,
                 '-i', A('sfx_impact.wav'), '-i', A('sfx_whoosh.wav'), '-i', hbeep, '-loop', '1', '-i', rpng, '-i', A('sfx_whoosh.wav'),
                 '-filter_complex', hfc, '-map', '[v]', '-map', '[a]', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
                 '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', spec['out']])
            total += hd + rd
            print(f"{spec['out']}: {total:.1f}s (impact hook)")
            import shutil; shutil.rmtree(tmp, ignore_errors=True)
            return spec['out']
        mainp = os.path.join(tmp, 'main.mp4'); os.replace(spec['out'], mainp)
        hfc = (f"[0:v]scale=iw*1.1:-1,crop={W}:{H},ass={hass}:fontsdir=/usr/share/fonts/opentype/inter[hv0];"
               f"[1:v]format=rgba[hp];[hv0][hp]overlay=x='(W-w)/2+8*sin(t*40)*exp(-t*6)':y=640:shortest=1,"
               f"drawbox=x=0:y=0:w=iw:h=ih:color=white@0.85:t=fill:enable='gte(t,{hd - 0.12:.2f})',"
               f"trim=duration={hd:.3f},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[hv];"
               f"[0:a]{mute_expr(hb)}acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-15:TP=-1.5,aresample=48000,aformat=channel_layouts=stereo[ha0];"
               f"[3:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=6000,volume=0.3[hs1];"
               f"[4:a]aresample=48000,aformat=channel_layouts=stereo,lowpass=f=7000,volume=0.25,adelay={int(max(0, hd - 0.35) * 1000)}|{int(max(0, hd - 0.35) * 1000)}[hs2];"
               f"[5:a]aresample=48000,aformat=channel_layouts=stereo[hs3];"
               f"[ha0][hs1][hs2][hs3]amix=inputs=4:normalize=0:duration=first[ha];"
               f"[2:v]fps={FPS},format=yuv420p,setsar=1[mv];[2:a]aresample=48000,aformat=channel_layouts=stereo[ma];"
               f"[hv][ha][mv][ma]concat=n=2:v=1:a=1[v][a]")
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', hp, '-loop', '1', '-i', hpng, '-i', mainp,
             '-i', A('sfx_impact.wav'), '-i', A('sfx_whoosh.wav'), '-i', hbeep, '-filter_complex', hfc,
             '-map', '[v]', '-map', '[a]', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
             '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', spec['out']])
        total += hd
    print(f"{spec['out']}: {total:.1f}s, {len(segs)} cuts (source {end - start:.1f}s)")
    import shutil; shutil.rmtree(tmp, ignore_errors=True)
    return spec['out']


if __name__ == '__main__':
    main(sys.argv[1])
