"""The voices of VieNeu-TTS v3 Turbo, and how their sound becomes an MP3. For preview-voices.py and generate-audio.py."""
import ctypes
import functools
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Before huggingface_hub is imported: the model goes into the folder that holds everything else.
os.environ.setdefault('HF_HOME', str(ROOT / '.venv-tts' / 'hf'))
os.environ.setdefault('HF_HUB_DISABLE_TELEMETRY', '1')

# Both Apache-2.0. Pinned: another revision may sound different from the recordings that are there.
MODEL = ('pnnbao-ump/VieNeu-TTS-v3-Turbo', 'b5daee790bf7f94da74232259b4d8388dd2b80a7')
CODEC = ('OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX', 'ceff0d0749bfb3fa2d61149794ec6feef0d1e1ae')

# The four of the site, as in src/services/speech.ts, and who reads for each. Chosen by ear on 2027-01-02, from preview-voices.py.
VOICES = {
    'nu-bac': 'Ngọc Huyền',
    'nam-bac': 'Thiện Minh',
    'nu-nam': 'Thục Đoan',
    'nam-nam': 'Đức Trí',
}

RATE = 48_000
# Seconds between two lines of verse. The model itself would rest for 0.7, which drags.
LINE_REST = 0.5


def load():
    """The model on the processor. fp32, because int8 garbles the sound without VNNI."""
    if sys.platform == 'win32':
        # The site is served from this machine too, and comes first.
        ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
    from huggingface_hub import snapshot_download

    model = snapshot_download(MODEL[0], revision=MODEL[1], allow_patterns=['onnx_update/*'])
    codec = snapshot_download(CODEC[0], revision=CODEC[1], allow_patterns=['*.onnx', '*.data', '*.json'])

    import vieneu_utils.core_utils as utils
    import vieneu._v3_turbo_engine.onnx_runtime_lite as lite
    from vieneu.v3turbo import V3TurboVieNeuTTS

    utils.V3_GAP_SILENCE['para'] = LINE_REST
    # The class has no way to name the folder of the codec, and would fetch the newest one.
    lite.OnnxV3LiteEngine = functools.partial(lite.OnnxV3LiteEngine, codec_dir=codec)
    return V3TurboVieNeuTTS(backbone_repo=model, onnx_dir=str(Path(model) / 'onnx_update'), backend='onnx')


def speak(tts, voice, text):
    """One paragraph as 48 kHz samples. Every line break is a rest."""
    return tts.infer(text, voice=voice, apply_watermark=False)


def write_mp3(samples, path):
    """48 kbit/s, mono, as loud as the others. The file appears only once it is whole."""
    temporary = path.with_suffix('.tmp')
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
         '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', str(temporary)],
        input=samples.astype('float32').tobytes(), check=True)
    temporary.replace(path)
