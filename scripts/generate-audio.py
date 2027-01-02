"""Records the ebooks in the four voices of voices.py, for bookworld-media to give out.

  .venv-tts\\Scripts\\python.exe scripts\\generate-audio.py [--ebook ID] [--voice ID] [--sample-only] [--check] [--out FOLDER]

What is there already is kept: stop it with Ctrl+C and start it again at any time. It begins with what everyone may hear.
--sample-only ends after that. --check records nothing and lists what sounds wrong by its length.
"""
import argparse
import hashlib
import json
import re
import statistics
import time
from pathlib import Path

from voices import RATE, ROOT, VOICES, load, speak, write_mp3

# As in src/services/reading.ts.
SAMPLE_BLOCKS = 12
FREE = 'thach-lam-ba-truyen-ngan'
# About 40 seconds and 240 KB, so that a listener never waits for long.
LONGEST = 600
# A model that swallows or repeats words gives itself away by the time it takes.
TOLERANCE = 0.4
TAKES = 3

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument('--ebook')
args.add_argument('--voice', choices=list(VOICES))
args.add_argument('--sample-only', action='store_true')
args.add_argument('--check', action='store_true')
args.add_argument('--out', type=Path, default=ROOT / 'deploy' / 'media-data' / 'audio')
args = args.parse_args()

mark = lambda data: hashlib.sha256(data).hexdigest()[:8]


def split(text):
    """Ends of sentences first, then commas, then spaces, like splitForSpeech in src/services/speech.ts. Lines stay lines."""
    parts = []
    rest = text.strip()
    while len(rest) > LONGEST:
        head = rest[:LONGEST]
        ends = [max((found.end() for found in re.finditer(end, head)), default=0) for end in (r'[.!?…]["”)]?(?=\s)', r'[,;:](?=\s)', r'\S(?=\s)')]
        cut = next((end for end in ends if end > LONGEST / 4), LONGEST)
        parts.append(rest[:cut].strip())
        rest = rest[cut:].strip()
    return [*parts, rest]


class Recordings:
    """One ebook: its paragraphs, and the list of what has been recorded."""

    def __init__(self, ebook):
        self.ebook = ebook
        chapters = json.loads((ROOT / 'src' / 'data' / 'ebooks' / f'{ebook}.json').read_text('utf-8'))
        # Separators such as "* * *" have nothing to say.
        self.blocks = {f'c{c}-b{b}': text for c, chapter in enumerate(chapters) for b, text in enumerate(chapter['blocks']) if re.search(r'[^\W\d_]', text)}
        for text in self.blocks.values():
            parts = split(text)
            assert ''.join(''.join(parts).split()) == ''.join(text.split()) and max(map(len, parts)) <= LONGEST, text
        self.folder = args.out / ebook
        self.list = self.folder / 'manifest.json'
        self.voices = json.loads(self.list.read_text('utf-8'))['voices'] if self.list.exists() else {}

    def is_open(self, key):
        chapter, block = map(int, re.findall(r'\d+', key))
        return self.ebook == FREE or (chapter == 0 and block < SAMPLE_BLOCKS)

    def has(self, voice, key):
        entry = self.voices.get(voice, {}).get(key)
        return bool(entry) and entry['text'] == mark(self.blocks[key].encode()) and all((self.folder / voice / part['file']).exists() for part in entry['parts'])

    def save(self, voice, key, parts):
        self.voices.setdefault(voice, {})[key] = {'text': mark(self.blocks[key].encode()), 'parts': parts}
        temporary = self.list.with_suffix('.tmp')
        temporary.write_text(json.dumps({'voices': self.voices}, separators=(',', ':')), 'utf-8')
        # On Windows a file that someone is reading cannot be replaced for a moment.
        for tries in range(20):
            try:
                return temporary.replace(self.list)
            except PermissionError:
                time.sleep(0.2)
        raise SystemExit(f'{self.list} is held by another program')

    def record_part(self, tts, voice, key, number):
        samples = speak(tts, VOICES[voice], split(self.blocks[key])[number])
        folder = self.folder / voice
        folder.mkdir(parents=True, exist_ok=True)
        draft = folder / f'{key}-{number}.mp3'
        write_mp3(samples, draft)
        # Named after its sound: another take is another address, and may be kept for ever.
        file = f'{key}-{number}-{mark(draft.read_bytes())}.mp3'
        draft.replace(folder / file)
        return {'file': file, 'seconds': round(len(samples) / RATE, 1)}

    def record(self, tts, voice, key):
        self.save(voice, key, [self.record_part(tts, voice, key, number) for number in range(len(split(self.blocks[key])))])

    def doubtful(self, voice):
        """Parts that take much longer or shorter than their letters let expect, as (key, number, how far off)."""
        parts = [
            (key, number, len(text), part['seconds'])
            for key in self.voices.get(voice, {}) if self.has(voice, key)
            for number, (text, part) in enumerate(zip(split(self.blocks[key]), self.voices[voice][key]['parts']))
        ]
        if len(parts) < 10:
            return []
        pace = statistics.median(seconds / letters for _, _, letters, seconds in parts if letters >= 60)
        off = [(key, number, seconds / (letters * pace) - 1, abs(seconds - letters * pace)) for key, number, letters, seconds in parts]
        # A word or two may rest for a second without anything being wrong.
        return [(key, number, share) for key, number, share, seconds in off if abs(share) > TOLERANCE and seconds > 1.5]

    def sweep(self, voice):
        """Takes away sounds that nothing names any more."""
        named = {part['file'] for entry in self.voices.get(voice, {}).values() for part in entry['parts']}
        for file in (self.folder / voice).glob('*.mp3'):
            if file.name not in named:
                file.unlink()


books = [Recordings(path.stem) for path in sorted((ROOT / 'src' / 'data' / 'ebooks').glob('*.json')) if args.ebook in (None, path.stem)]
if not books:
    raise SystemExit(f'No such ebook: {args.ebook}')
voices = [args.voice] if args.voice else list(VOICES)

if not args.check:
    jobs = [(book, voice, key) for open_ in (True, False) for book in books for voice in voices for key in book.blocks if book.is_open(key) is open_ and not book.has(voice, key)]
    if args.sample_only:
        jobs = [job for job in jobs if job[0].is_open(job[2])]
    letters = sum(len(book.blocks[key]) for book, _, key in jobs)
    print(f'{len(jobs)} paragraphs to record, {letters:,} letters', flush=True)
    tts = load() if jobs else None
    began, done = time.time(), 0
    for number, (book, voice, key) in enumerate(jobs, 1):
        book.record(tts, voice, key)
        done += len(book.blocks[key])
        left = (time.time() - began) / done * (letters - done) / 60
        print(f'[{number}/{len(jobs)}] {book.ebook} {voice} {key}, {left:.0f} min left', flush=True)
    for book in books:
        for voice in voices:
            for key, number, _ in book.doubtful(voice) if tts else []:
                for _ in range(TAKES):
                    parts = [*book.voices[voice][key]['parts']]
                    parts[number] = book.record_part(tts, voice, key, number)
                    book.save(voice, key, parts)
                    if (key, number) not in [found[:2] for found in book.doubtful(voice)]:
                        break
            book.sweep(voice)

print('\nListen to these:')
for book in books:
    for voice in voices:
        ready = sum(book.has(voice, key) for key in book.blocks)
        print(f'{book.ebook} {voice}: {ready} of {len(book.blocks)} paragraphs')
        for key, number, share in book.doubtful(voice):
            print(f"  {share:+.0%} {book.folder / voice / book.voices[voice][key]['parts'][number]['file']}")
