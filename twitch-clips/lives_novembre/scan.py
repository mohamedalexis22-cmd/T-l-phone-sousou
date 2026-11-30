#!/usr/bin/env python3
"""Fast batched Whisper scan of a long VOD audio -> transcript json + txt."""
import json, sys, time
from faster_whisper import WhisperModel, BatchedInferencePipeline
src, out = sys.argv[1], sys.argv[2]
model = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else 'small', device='cpu', compute_type='int8', cpu_threads=4)
pipe = BatchedInferencePipeline(model=model)
t = time.time()
segs, info = pipe.transcribe(src, language='fr', batch_size=16, word_timestamps=True,
                             initial_prompt="Live Twitch Tekka entre potes, foot, débats. Wallah, wesh, frérot.")
res = []
for s in segs:
    res.append({'start': s.start, 'end': s.end, 'text': s.text,
                'words': [{'s': w.start, 'e': w.end, 'w': w.word} for w in (s.words or [])]})
json.dump(res, open(out, 'w'), ensure_ascii=False)
with open(out.replace('.json', '.txt'), 'w') as f:
    for s in res:
        f.write(f"[{int(s['start'])//3600}:{int(s['start'])%3600//60:02d}:{int(s['start'])%60:02d}] {s['text'].strip()}\n")
print('FINISHED', src, len(res), f'{time.time()-t:.0f}s', flush=True)
