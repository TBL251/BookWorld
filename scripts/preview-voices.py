"""Lets every Northern and Southern voice read the same two passages, for someone to choose four of them by ear.

  .venv-tts\\Scripts\\python.exe scripts\\preview-voices.py

Writes output\\giong-doc\\index.html, one file that also plays on a phone.
"""
import base64
import json
import time

import numpy as np

from voices import RATE, ROOT, load, speak, write_mp3

GROUPS = [('Nữ miền Bắc', 'Nữ · Bắc'), ('Nam miền Bắc', 'Nam · Bắc'), ('Nữ miền Nam', 'Nữ · Nam'), ('Nam miền Nam', 'Nam · Nam')]
out = ROOT / 'output' / 'giong-doc'
out.mkdir(parents=True, exist_ok=True)
first = lambda ebook: json.loads((ROOT / 'src' / 'data' / 'ebooks' / f'{ebook}.json').read_text('utf-8'))[0]['blocks'][0]
passages = [first('thach-lam-ba-truyen-ngan'), first('truyen-kieu')]

tts = load()
heard = worked = 0.0
sections = []
for title, kind in GROUPS:
    rows = []
    for name, voice in tts._preset_voices.items():
        if not voice['description'].startswith(kind):
            continue
        began = time.time()
        sound = [speak(tts, name, text) for text in passages]
        worked += time.time() - began
        seconds = [len(part) / RATE for part in sound]
        heard += sum(seconds)
        file = out / f'{len(rows) + 1:02}-{kind[:2]}.mp3'
        write_mp3(np.concatenate([sound[0], np.zeros(RATE), sound[1]]), file)
        data = base64.b64encode(file.read_bytes()).decode()
        file.unlink()
        style = voice['description'].split(' · ')[-1]
        rows.append(f'<li><b>{name}</b> <span>{style}</span><audio controls preload="none" src="data:audio/mpeg;base64,{data}"></audio></li>')
        print(f'{title}: {name}, {seconds[0]:.1f} + {seconds[1]:.1f} s', flush=True)
    sections.append(f'<h2>{title}</h2><ul>{"".join(rows)}</ul>')
print(f'{heard:.0f} s of sound in {worked:.0f} s: {worked / heard:.2f} s for each second')

text = '<br><br>'.join(passage.replace('\n', '<br>') for passage in passages)
(out / 'index.html').write_text(f'''<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Chọn giọng đọc</title>
<style>
body {{ max-width: 40rem; margin: auto; padding: 1rem; font: 1rem/1.5 system-ui, sans-serif; color: #14162b; background: #f3f4f8 }}
ul {{ list-style: none; padding: 0 }} li {{ margin: 0 0 1rem; padding: .75rem 1rem; background: #fff }}
li span {{ color: #565a70 }} audio {{ display: block; width: 100%; margin-top: .5rem }}
</style>
<h1>Chọn 4 giọng đọc</h1>
<p>Mỗi nhóm chọn một giọng. Cả nhóm đọc cùng hai đoạn:</p><details><summary>Xem chữ</summary><p>{text}</p></details>
{"".join(sections)}
<script>addEventListener('play', (e) => document.querySelectorAll('audio').forEach((a) => a !== e.target && a.pause()), true)</script>
</html>''', 'utf-8')
print(out / 'index.html')
