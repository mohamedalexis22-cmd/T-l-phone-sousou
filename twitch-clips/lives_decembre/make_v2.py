#!/usr/bin/env python3
"""Clips from the new VODs: fetch only needed HLS segments, transcribe (medium), review, render with 3s hook.
usage: make_v2.py clips_v2.json fetch|dry|render [slug ...]"""
import json, os, re, subprocess, sys
sys.path.insert(0, '/home/user/clips/work')
import render

CL = json.load(open(sys.argv[1]))
mode = sys.argv[2]
only = sys.argv[3:]
D = '/home/user/clips/vods2/clips'
OUT = os.environ.get('CLIP_OUT', '/home/user/T-l-phone-sousou/twitch-clips/output/lives_novembre')
FX = json.load(open('/home/user/clips/vods2/fixes_v2.json')) if os.path.exists('/home/user/clips/vods2/fixes_v2.json') else {}
GF = json.load(open('/home/user/clips/work/fixes_global.json'))
os.makedirs(D, exist_ok=True); os.makedirs(OUT, exist_ok=True)
PROMPT = ("Live Twitch Tekka entre potes, on débat de foot et de tout. Wallah, wesh, frérot, starfoullah, mskn, "
          "la Tekka Cup, tier list.")


def key(c):
    return c['slug']


def merge(words):
    m = []
    for w in words:
        raw = w['w']
        if m and raw and (re.fullmatch(r'\s*[.,!?…;:]+\s*', raw) or (not raw.startswith(' ') and w['s'] - m[-1]['e'] < 0.3)):
            m[-1] = dict(m[-1], w=m[-1]['w'] + raw, e=w['e'])
        else:
            m.append(dict(w))
    return m


SEATS = {'2946482559': [[320, 530], [820, 540], [1620, 460]]}


def find(words, phrase, last=False):
    o = [x for x in (render._norm(t) for t in phrase.split()) if x]
    n = [render._norm(w['w']) for w in words]
    for i in range(len(n) - len(o) + 1):
        if n[i:i + len(o)] == o:
            return words[i + len(o) - 1]['e'] if last else words[i]['s']
    raise SystemExit(f'phrase not found: {phrase}')


model = None
for c in CL:
    k = key(c)
    if only and k not in only:
        continue
    ts, meta, trp = f'{D}/{k}.ts', f'{D}/{k}.meta.json', f'{D}/{k}.json'
    if mode == 'fetch':
        if not os.path.exists(meta):
            r = subprocess.run(['python3', '/home/user/clips/vods2/fetch_range.py', c['vod'], str(c['start'] - 3), str(c['end'] + 3), ts],
                               capture_output=True, text=True)
            json.dump(json.loads(r.stdout.strip().splitlines()[-1]), open(meta, 'w'))
        if not os.path.exists(trp):
            if model is None:
                from faster_whisper import WhisperModel
                model = WhisperModel('medium', device='cpu', compute_type='int8')
            m = json.load(open(meta)); off = m['offset']
            wav = f'/tmp/{k}.wav'
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', ts, '-vn', '-ac', '1', '-ar', '16000', wav], check=True)
            try:
                segs, _ = model.transcribe(wav, language='fr', word_timestamps=True, beam_size=5, initial_prompt=PROMPT, vad_filter=True, condition_on_previous_text=False)
                tr = [{'start': s.start, 'end': s.end, 'text': s.text,
                       'words': [{'s': w.start, 'e': w.end, 'w': w.word} for w in s.words]} for s in segs]
            except Exception as ex:
                print('SKIP', k, ex, flush=True)
                continue
            json.dump(tr, open(trp, 'w'), ensure_ascii=False)
        print('FETCHED', k, flush=True)
        continue
    m = json.load(open(meta)); off = m['offset']
    f = dict(c, **FX.get(k, {}))
    words = merge([w for s in json.load(open(trp)) for w in s['words']])
    start = find(words, f['start_at']) - 0.15 if 'start_at' in f else off
    end = find(words, f['end_after'], last=True) + 0.12 if 'end_after' in f else off + (c['end'] - c['start'])
    hook = None
    if 'hook_at' in f:
        h0 = find(words, f['hook_at']) - 0.1
        h1 = find(words, f['hook_end'], last=True) + 0.25 if 'hook_end' in f else h0 + 2.6
        hook = {'start': h0, 'end': min(max(h1, h0 + (2.8 if f.get('hook_style') == 'impact' else 0)), h0 + 3.5), 'text': f['hook_text']}
    fixes = GF + f.get('fixes', [])
    if mode == 'dry':
        ws = render.apply_fixes([dict(w) for w in words if start <= w['s'] and w['e'] <= end], fixes)
        print(f'=== {k} ({end - start:.0f}s) {f["title"]} hook={hook and round(hook["end"] - hook["start"], 1)}')
        print(' '.join(w['w'].strip() for w in ws), '\n')
        continue
    spec = {'vod': ts, 'transcript': trp, 'start': start, 'end': end, 'title': f['title'], 'fixes': f.get('fixes', []),
            'kind': c.get('kind', 'auto_room'), 'cam_top': c.get('cam_top', [600, 560]), 'cam_bot': c.get('cam_bot', [1400, 1440]),
            'cam_cy': c.get('cam_cy', 640), 'pop2': f.get('pop2', 'TON AVIS EN COMMENTAIRE ?'), 'out': f'{OUT}/{k}.mp4', 'vid': c['vod'], 'screen_box': f.get('screen_box'), 'boxes': f.get('boxes'), 'feed_box': f.get('feed_box'), 'tag': f.get('tag'), 'poll': f.get('poll'), 'hook_style': f.get('hook_style'), 'top_text': f.get('top_text'), 'snap': f.get('snap'), 'quote': f.get('quote'), 'emoji': f.get('emoji'), 'vs': f.get('vs'), 'ov': c.get('ov'), 'bot_cy': c.get('bot_cy'), 'bot_z': c.get('bot_z'), 'seats': SEATS.get(c['vod']) if f.get('solo') else None}
    spec['chat'] = [dict(ch, t=(off + ch['vt'] - (c['start'] - 3)) if 'vt' in ch else find(words, ch['at'])) for ch in f.get('chat', [])]
    spec['gags'] = [dict(g, t=find(words, g['at'], last=g.get('after', False))) for g in f.get('gags', [])]
    spec['skips'] = [[find(words, a) - 0.1, find(words, b, last=True) + 0.15] for a, b in f.get('skip', [])]
    if hook:
        spec['hook'] = hook
    sp = f'{D}/{k}.spec.json'; json.dump(spec, open(sp, 'w'), ensure_ascii=False)
    render.main(sp)
    print('DONE', spec['out'], flush=True)
