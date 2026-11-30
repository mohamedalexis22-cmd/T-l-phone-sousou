#!/usr/bin/env python3
"""Medium-quality transcription of candidate windows from local VOD audio. usage: hq.py VID START-END ..."""
import sys, subprocess, json
from faster_whisper import WhisperModel
vid = sys.argv[1]
m = WhisperModel('medium', device='cpu', compute_type='int8', cpu_threads=4)
for r in sys.argv[2:]:
    a, b = map(float, r.split('-'))
    wav = f'/tmp/hq_{vid}.wav'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(a), '-i', f'/home/user/clips/vods2/audio_{vid}.mp4', '-t', str(b - a), '-ac', '1', '-ar', '16000', wav])
    segs, _ = m.transcribe(wav, language='fr', vad_filter=True, initial_prompt="Wallah, wesh, frérot, Shams, Tekka, live Twitch.")
    print(f'===== {vid} {int(a)}-{int(b)}', flush=True)
    for s in segs:
        print(f'[{int(a + s.start)}] {s.text.strip()}', flush=True)
