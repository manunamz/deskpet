# Reads lines of JSON from Deskpet and answers with one WAV per sentence. Run as: python -I -c <this> <model> <voices> <folder>
import json, os, queue, re, sys, threading, wave

import numpy as np
from kokoro_onnx import Kokoro

model, voices, folder = sys.argv[1:4]
kokoro = Kokoro(model, voices)
RATE = 24000
jobs = queue.Queue()
latest = 0


def listen():
    global latest
    for line in sys.stdin:
        job = json.loads(line)
        latest = job["id"]
        if job.get("text"):
            jobs.put(job)
    os._exit(0)  # Deskpet is gone


def tell(**o):
    print(json.dumps(o), flush=True)


def sentences(text):
    out = []
    for s in re.split(r"(?<=[.!?…])\s+", text):
        # A lone "Oh!" is synthesized better with company, but the first sentence goes out alone to start sooner.
        if len(out) > 1 and len(out[-1]) + len(s) < 60:
            out[-1] += " " + s
        elif s.strip():
            out.append(s)
    return out


def shape(a, pitch, robot):
    if pitch != 1:
        a = np.interp(np.arange(0, len(a) - 1, pitch), np.arange(len(a)), a)
    if robot:
        n = int(RATE * 0.008)
        a = np.concatenate([a, np.zeros(n * 3)])
        wet = a.copy()
        for i, g in ((1, 0.6), (2, 0.4), (3, 0.25)):
            wet[n * i:] += g * a[:-n * i]
        a = wet * (0.8 + 0.2 * np.sin(2 * np.pi * 55 * np.arange(len(wet)) / RATE))
    peak = np.abs(a).max(initial=0)
    return a * (0.9 / peak) if peak > 0.9 else a


def say(job):
    blend, pitch = job["blend"], job.get("pitch", 1)
    total = sum(blend.values())
    style = sum(kokoro.get_voice_style(n) * (w / total) for n, w in blend.items()).astype(np.float32)
    lang = "en-gb" if next(iter(blend)).startswith("b") else "en-us"
    for n, s in enumerate(sentences(job["text"])):
        if job["id"] != latest:
            return
        # Raising the pitch shortens the clip, so it is spoken that much slower first.
        a, _ = kokoro.create(s, voice=style, speed=min(2, max(0.5, job.get("speed", 1) / pitch)), lang=lang)
        if not len(a):
            continue
        a = shape(np.asarray(a, dtype=np.float64), pitch, job.get("robot"))
        path = os.path.join(folder, f"{job['id']}-{n}.wav")
        with wave.open(path, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes((np.clip(a, -1, 1) * 32767).astype("<i2").tobytes())
        tell(id=job["id"], file=path)
    tell(id=job["id"], end=True)


threading.Thread(target=listen, daemon=True).start()
while True:
    job = jobs.get()
    try:
        say(job)
    except Exception as e:
        tell(id=job["id"], error=str(e))
