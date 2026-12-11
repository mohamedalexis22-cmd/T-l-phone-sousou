"""Style 'aéré' : plein écran vertical qui suit celui qui parle, typo cinétique (mots empilés qui
apparaissent un par un, tailles variées, mot clé en couleur), aucun bandeau ni UI.
Usage: python3 render_aere.py spec.json   (même spec que render.py)"""
import json, os, sys, re, tempfile, shutil
from PIL import Image, ImageDraw, ImageFont
import render as R
from render import run, A, W, H, FPS

FONT = '/usr/share/fonts/opentype/inter/Inter-Black.otf'
BOX_X, BOX_W, BOX_TOP, BOX_MAXH = 66, 780, 1040, 580
ACCENT = 'FF6BA6'            # ASS BGR of #A66BFF (violet clair, lisible sur fond sombre)
_fonts = {}


def font(px):
    if px not in _fonts:
        _fonts[px] = ImageFont.truetype(FONT, px)
    return _fonts[px]


def width(txt, px):
    return font(px).getlength(txt)


def ass_fs(px):
    a, d = font(px).getmetrics()
    return a + d


# ------------------------------------------------------------------ framing
def pick_speakers(vod, segs):
    """For each segment: (face_x, face_y) of whoever talks most (mouth motion), sticky."""
    import faces
    out, last = [], None
    for a, b in segs:
        tr, grays = faces.track(vod, a, b, fps=8)
        en = faces.mouth_energy(tr, grays)
        cand = {k: faces.median_face(tr[k]) for k in en if faces.median_face(tr[k])}
        if not cand:
            out.append(last[1] if last else None); continue
        best = max(cand, key=lambda k: en[k])
        if last and last[0] in cand and en[last[0]] * 1.25 >= en[best]:
            best = last[0]
        last = (best, cand[best][:2])
        out.append(cand[best][:2])
    fill = next((p for p in out if p), (960, 400))
    return [p or fill for p in out]


def render_vertical(vod, a, b, face, z, out):
    fx, fy = face
    ch = 1080 / z; cw = ch * 9 / 16
    x = min(max(0, fx - cw / 2), 1920 - cw)
    y = min(max(0, fy - ch * 0.30), 1080 - ch)       # face in the upper third
    fc = f"[0:v]fps={FPS},crop={cw:.0f}:{ch:.0f}:{x:.0f}:{y:.0f},scale={W}:{H}:flags=lanczos,setsar=1,format=yuv420p[v]"
    nf = max(1, round((b - a) * FPS))
    run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-i', vod, '-filter_complex', fc, '-map', '[v]',
         '-frames:v', str(nf), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', out])


def render_wide(vod, a, b, out):
    """Whole room (16:9) in the upper half over a blurred, darkened fill: shows everybody's reaction."""
    fc = (f"[0:v]fps={FPS},split[a][b];[a]scale=-2:{H},crop={W}:{H},boxblur=28:2,eq=brightness=-0.18[bg];"
          f"[b]scale={W}:-2:flags=lanczos[fg];[bg][fg]overlay=0:300,setsar=1,format=yuv420p[v]")
    nf = max(1, round((b - a) * FPS))
    run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-i', vod, '-filter_complex', fc, '-map', '[v]',
         '-frames:v', str(nf), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', out])


# ------------------------------------------------------------------ kinetic captions
SMALL = {'ET', 'DE', 'LE', 'LA', 'LES', 'UN', 'JE', 'TU', 'IL', 'ON', 'À', 'A', 'EN', 'DU', 'DES', 'SE', 'NE', 'CE',
         'QUE', 'QUI', 'MAIS', 'OU', 'Y', "C'EST", "J'AI", 'MON', 'MA', 'TON', 'TA', 'SON', 'SA', 'AU', 'PAS', 'EST'}


def words_for(words, segs, fixes):
    merged = []
    for w in words:
        raw = w['w']
        if merged and raw and (re.fullmatch(r'\s*[.,!?…;:]+\s*', raw) or (not raw.startswith(' ') and w['s'] - merged[-1]['e'] < 0.3)):
            merged[-1] = dict(merged[-1], w=merged[-1]['w'] + raw, e=w['e'])
        else:
            merged.append(dict(w))
    merged = R.apply_fixes(merged, list(fixes))
    out, bleeps = [], []
    for w in merged:
        txt = w['w'].strip().upper()
        if not txt or not any(g[0] - 0.05 <= w['s'] <= g[1] for g in segs):
            continue
        s, e = R.remap(w['s'], segs), R.remap(w['e'], segs)
        e = max(e, s + 0.12)
        sw = bool(R.swear(txt))
        if sw:
            bleeps.append((max(0, s - 0.03), e + 0.03)); txt = R.mask(txt)
        out.append(dict(s=s, e=e, t=txt, sw=sw))
    return out, bleeps


def phrases(ws):
    out, cur = [], []
    for i, w in enumerate(ws):
        if cur and (w['s'] - cur[-1]['e'] > 0.55 or len(cur) >= 6):
            out.append(cur); cur = []
        cur.append(w)
        if re.sub(r'[^.?!,…]', '', w['t'][-1:]) and len(cur) >= 2:
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return out


def layout(ph):
    """Greedy lines: a short word sticks to the next one; each line is scaled to fill the box width."""
    lines, cur = [], []
    for w in ph:
        clean = re.sub(r'[.,!?…;:]+$', '', w['t'])
        w['c'] = clean
        cur.append(w)
        joined = ' '.join(x['c'] for x in cur)
        if len(joined) >= 7 or (clean not in SMALL and len(cur) >= 1 and len(clean) >= 4):
            lines.append(cur); cur = []
    if cur:
        if lines and len(' '.join(x['c'] for x in cur)) <= 4:
            lines[-1] += cur
        else:
            lines.append(cur)
    out = []
    for ln in lines:
        txt = ' '.join(x['c'] for x in ln)
        px = int(min(250, max(90, BOX_W / max(1, width(txt, 100)) * 100)))
        out.append((ln, px))
    return out


def make_kinetic(ws, path, keywords=()):
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: K,Inter Black,100,&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,-1,0,1,0,5,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    kw = {k.upper() for k in keywords}
    ev = []
    phs = phrases(ws)
    for pi, ph in enumerate(phs):
        lay = layout(ph)
        # keep the block in its box: drop to a new block when too tall
        blocks, cur, hgt = [], [], 0
        for ln, px in lay:
            lh = px * 0.92
            if cur and hgt + lh > BOX_MAXH:
                blocks.append(cur); cur, hgt = [], 0
            cur.append((ln, px)); hgt += lh
        if cur:
            blocks.append(cur)
        nxt = phs[pi + 1][0]['s'] if pi + 1 < len(phs) else ph[-1]['e'] + 0.8
        long_w = max((w for w in ph if len(w['c']) >= 6), key=lambda w: len(w['c']), default=None) if len(ph) >= 3 else None
        for bi, blk in enumerate(blocks):
            b_end = blocks[bi + 1][0][0][0]['s'] if bi + 1 < len(blocks) else min(nxt, ph[-1]['e'] + 1.2)
            y = BOX_TOP
            for ln, px in blk:
                fs = ass_fs(px); x = BOX_X
                for w in ln:
                    hot = w['sw'] or w['c'] in kw or re.search(r'\d', w['c']) or w is long_w
                    col = '\\c&H3B3BFF&' if w['sw'] else ('\\3c&HFF2C7B&\\bord9\\shad0' if hot else '')
                    s = w['s']
                    anim = (f"\\fad(70,0)\\org({x:.0f},{y + px * 0.5:.0f})\\fscx125\\fscy125"
                            f"\\t(0,110,\\fscx100\\fscy100)")
                    ev.append(f"Dialogue: 1,{R.ass_time(s)},{R.ass_time(b_end)},K,,0,0,0,,"
                              f"{{\\an7\\pos({x:.0f},{y - px * 0.18:.0f})\\fs{fs}{col}{anim}}}{w['c']}")
                    x += width(w['c'] + ' ', px)
                y += px * 0.92
    open(path, 'w').write(hdr + '\n'.join(ev) + '\n')


def make_mark(path):
    """Small watermark (logo + handle), bottom-left, like a TikTok mark."""
    im = Image.new('RGBA', (560, 90), (0, 0, 0, 0))
    lg = Image.open(A('logo_white.png')).convert('RGBA'); lg.thumbnail((76, 76))
    im.alpha_composite(lg, (0, (90 - lg.height) // 2))
    d = ImageDraw.Draw(im)
    f1 = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 30)
    f2 = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 24)
    for dx, dy, c in ((2, 2, (0, 0, 0, 140)), (0, 0, (255, 255, 255, 235))):
        d.text((92 + dx, 12 + dy), 'twitch.tv/teekkaa_', font=f1, fill=c)
        d.text((92 + dx, 50 + dy), 'en live tous les soirs 21h', font=f2, fill=c[:3] + (c[3] * 3 // 4,))
    im.save(path)


def make_shade(path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(900, H):
        a = int(110 * min(1, (y - 900) / 350))
        d.line([(0, y), (W, y)], fill=(10, 4, 24, a))
    im.save(path)


# ------------------------------------------------------------------ main
def build(vod, words, start, end, tmp, tag, fixes, keywords, zoom0=0):
    segs, ws = R.continuous_segments(words, start, end, max_len=4.0)
    spk = pick_speakers(vod, segs)
    parts, prev, z = [], None, zoom0
    for i, ((a, b), f) in enumerate(zip(segs, spk)):
        same = prev is not None and abs(prev[0] - f[0]) < 200
        z = (z + 1) % 2 if same else 0
        prev = f
        p = os.path.join(tmp, f'{tag}{i:03d}.mp4')
        if tag == 'm' and i % 4 == 2:
            render_wide(vod, a, b, p); prev = None
        else:
            render_vertical(vod, a, b, f, [1.0, 1.15][z], p)
        parts.append(p)
    lst = os.path.join(tmp, f'{tag}.txt'); open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    vcat = os.path.join(tmp, f'{tag}_v.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vcat])
    base = os.path.join(tmp, f'{tag}_base.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', vcat, '-ss', f'{segs[0][0]:.3f}', '-i', vod, '-map', '0:v', '-map', '1:a',
         '-t', f'{segs[-1][1] - segs[0][0]:.3f}', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', base])
    real = [R.probe_dur(p) for p in parts]
    segs3 = [(a, b, d) for (a, b), d in zip(segs, real)]
    kws, bleeps = words_for(ws, segs3, fixes)
    ass = os.path.join(tmp, f'{tag}.ass'); make_kinetic(kws, ass, keywords)
    return base, ass, bleeps, R.probe_dur(base)


def main(spec_path):
    spec = json.load(open(spec_path))
    words = [w for seg in json.load(open(spec['transcript'])) for w in seg['words']]
    tmp = tempfile.mkdtemp(prefix='aere_')
    src = os.path.join(tmp, 'src.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-fflags', '+genpts+discardcorrupt', '-i', spec['vod'], '-r', str(FPS),
         '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-g', str(FPS), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', src])
    gfix = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixes_global.json')))
    fixes = gfix + spec.get('fixes', [])
    kw = spec.get('keywords') or []
    vod, start, end = src, spec['start'], spec['end']
    skips = sorted(spec.get('skips') or [])
    if skips:   # same as render.py: concat the kept ranges, shift the words
        kept, t = [], start
        for a, b in skips:
            if a > t: kept.append((t, a))
            t = max(t, b)
        if end > t: kept.append((t, end))
        ins = []
        for a, b in kept:
            ins += ['-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', src]
        fc = ''.join(f"[{i}:v][{i}:a]" for i in range(len(kept))) + f"concat=n={len(kept)}:v=1:a=1[v][a]"
        vod = os.path.join(tmp, 'src2.mp4')
        run(['ffmpeg', '-loglevel', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-r', str(FPS),
             '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-g', str(FPS), '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', vod])
        nw, off = [], 0.0
        for a, b in kept:
            nw += [dict(w, s=w['s'] - a + off, e=w['e'] - a + off) for w in words if a <= w['s'] and w['e'] <= b]
            off += b - a
        mwords, start, end = nw, 0.0, off
    else:
        mwords = words
    base, ass, bleeps, dur = build(vod, mwords, start, end, tmp, 'm', fixes, kw)
    mark = os.path.join(tmp, 'mark.png'); make_mark(mark)
    shade = os.path.join(tmp, 'shade.png'); make_shade(shade)
    beep = os.path.join(tmp, 'beep.wav'); R.make_beep(bleeps, dur, beep)
    ff = '/usr/share/fonts/opentype/inter'
    main_mp4 = os.path.join(tmp, 'main.mp4')
    vfc = (f"[3:v]format=rgba[sh];[0:v][sh]overlay=0:0:shortest=1,ass={ass}:fontsdir={ff}[v0];[1:v]format=rgba[mk];[v0][mk]overlay=56:H-h-150:shortest=1,format=yuv420p[v];"
           f"[0:a]{R.mute_expr(bleeps)}acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-15:TP=-1.5,"
           f"aresample=48000,aformat=channel_layouts=stereo[sp];[2:a]aresample=48000,aformat=channel_layouts=stereo[bp];"
           f"[sp][bp]amix=inputs=2:normalize=0:duration=first[a]")
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', base, '-loop', '1', '-i', mark, '-i', beep, '-loop', '1', '-i', shade, '-filter_complex', vfc,
         '-map', '[v]', '-map', '[a]', '-t', f'{dur:.3f}', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
         '-c:a', 'aac', '-b:a', '192k', main_mp4])
    out = spec['out']
    h = spec.get('hook')
    if h:   # cold open: the punchline, same style, slow push-in, then a white flash into the start
        hb_base, hass, hb, hd = build(src, words, h['start'], h['end'], tmp, 'h', fixes, kw, zoom0=1)
        hbeep = os.path.join(tmp, 'hbeep.wav'); R.make_beep(hb, hd, hbeep)
        hfc = (f"[0:v]scale=iw*1.08:-1,zoompan=z='1+0.0015*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}[sh0];"
               f"[5:v]format=rgba[sh1];[sh0][sh1]overlay=0:0:shortest=1,ass={hass}:fontsdir={ff},fade=t=in:st=0:d=0.15:color=white,"
               f"drawbox=x=0:y=0:w=iw:h=ih:color=white@0.9:t=fill:enable='gte(t,{hd - 0.08:.2f})',format=yuv420p,setsar=1[hv];"
               f"[0:a]{R.mute_expr(hb)}acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-15:TP=-1.5,"
               f"aresample=48000,aformat=channel_layouts=stereo[ha0];[3:a]aresample=48000,aformat=channel_layouts=stereo[hb0];"
               f"[4:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.35,adelay={int(max(0, hd - 0.3) * 1000)}|{int(max(0, hd - 0.3) * 1000)}[hw];"
               f"[ha0][hb0][hw]amix=inputs=3:normalize=0:duration=first[ha];"
               f"[1:v]fps={FPS},format=yuv420p,setsar=1[mv];[1:a]aresample=48000,aformat=channel_layouts=stereo[ma];"
               f"[hv][ha][mv][ma]concat=n=2:v=1:a=1[v][a]")
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', hb_base, '-i', main_mp4, '-i', A('sfx_whoosh.wav'), '-i', hbeep,
             '-i', A('sfx_whoosh.wav'), '-loop', '1', '-i', shade, '-filter_complex', hfc, '-map', '[v]', '-map', '[a]', '-r', str(FPS),
             '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
             '-movflags', '+faststart', out])
        dur += hd
    else:
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', main_mp4, '-c', 'copy', '-movflags', '+faststart', out])
    print(f'{out}: {dur:.1f}s (aéré)')
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1])
