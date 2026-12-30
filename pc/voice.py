import sys
import json
import base64
import io
import re
import os
from functools import lru_cache
from pathlib import Path

os.environ['HF_HUB_OFFLINE'] = '1'
from supertonic import TTS
import soundfile as sf
import numpy as np


models = Path(os.environ.get('CAFE_MODELS', Path(__file__).resolve().parents[3] / 'work'))
compact = models / 'tts-int8'
model_dir = compact if (compact / 'manifest.json').is_file() and os.environ.get('CAFE_TTS_VARIANT') != 'fp32' else models / 'tts'


def load_engine(directory):
    return TTS(model_dir=directory, auto_download=False, intra_op_num_threads=6, inter_op_num_threads=1)


try:
    engine = load_engine(model_dir)
except Exception as error:
    if model_dir != compact:
        raise
    print(f'Compact TTS load failed: {error}; using original model', file=sys.stderr, flush=True)
    model_dir = models / 'tts'
    engine = load_engine(model_dir)

steps = 5 if model_dir == compact else 4
voices = {voice: engine.get_voice_style(voice) for voice in ('F1', 'F2', 'F3', 'M1', 'M2')}
print(f'TTS ready: {model_dir.name}, {steps} steps', file=sys.stderr, flush=True)


def synthesize(text, voice, speed):
    np.random.seed(77)
    wav, _ = engine.synthesize(text, voices[voice], lang='ko', speed=speed,
                              total_steps=steps, silence_duration=.16, max_chunk_length=95)
    samples = wav.reshape(-1)
    samples = samples / max(1, np.max(abs(samples)) / .96)
    data = io.BytesIO()
    sf.write(data, samples, engine.sample_rate, format='WAV', subtype='PCM_16')
    return base64.b64encode(data.getvalue()).decode()


@lru_cache(maxsize=16)
def cached_speech(text, voice, speed):
    return synthesize(text, voice, speed)


def speak(job):
    text = re.sub(r'https?://\S+', '링크', job['text'])
    text = re.sub(r'[*#_~`<>]|[\U0001F000-\U0001FAFF]', '', text).strip()
    text = re.sub(r'\bAI', '에이아이', text, flags=re.I).replace('GPU', '지피유').replace('%', ' 퍼센트')
    if not text:
        raise ValueError('Empty TTS text')
    generate = cached_speech if len(text) <= 90 else synthesize
    return generate(text, job['voice'], job['speed'])


for line in sys.stdin.buffer:
    try:
        job = json.loads(line)
        print(json.dumps(dict(id=job['id'], audio=speak(job))), flush=True)
    except Exception as error:
        print(repr(error), file=sys.stderr, flush=True)
        print(json.dumps(dict(id=job['id'], error=True)), flush=True)
