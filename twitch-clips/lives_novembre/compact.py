import re, sys
for line in open(sys.argv[1]):
    m = re.match(r'(\[[^\]]+\]) (.*)', line.strip())
    if not m: continue
    ts, txt = m.groups()
    # collapse phrase repetitions (whisper loops)
    txt = re.sub(r'((?:\b[^.?!]{2,40}[.?!,]\s*))(\1){2,}', r'\1', txt)
    txt = re.sub(r'\b(\w+)( \1\b){2,}', r'\1', txt)
    if len(txt.split()) < 4: continue
    print(ts, txt[:900])
