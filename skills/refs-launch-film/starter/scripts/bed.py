#!/usr/bin/env python3
# /// script
# requires-python = ">=3.9"
# dependencies = ["numpy"]
# ///
"""bed.py: placeholder tempo guide (pad, pulse, hits) timed to the reference's measured grid.
Placeholder tempo guide only — do not post synthesized audio; replace with a licensed track before final encode.

    uv run scripts/bed.py                       (or: python3 scripts/bed.py, with numpy installed)
    uv run scripts/bed.py --key "E minor" --bpm 96 --out audio/bed.wav

From timeline.json:
  audio.tempo   confidence >= 0.5: a soft pulse (bass, muted pluck, shaker) on the reference's own beats, chords
                on the downbeats. Below 0.5 there is no trustworthy pulse, so the bed is ambient: no beat, chords
                move on the picture changes instead.
  audio.key     used when its confidence >= 0.5; otherwise D, minor for a dark film and major for a bright one.
  audio.cues    soft hits on the cue frames (impact, bell, swell or click by cue kind), strongest and near-cut first.
  audio.energy  the bed's level follows the reference's energy map; the opening and closing fades follow the picture.
Writes a 48 kHz 24-bit stereo WAV the length of the film. Next: scripts/master.sh audio/bed.wav audio/master.wav x
Everything is synthesised here from sine partials and noise: no samples, no borrowed loops or melodies.
"""
import argparse
import json
import math
import os
import re
import sys
import wave

import numpy as np

SR = 48000
KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPLIT = {"cut", "dip_to_dark", "flash", "reframe"}
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]

# Progressions: (name, degree above the key's root, open voicing above the chord's root). Open voicings
# (root, fifth, then the colour tones an octave up) stay consonant and wide, like a pianist's spread chords.
PROGRESSIONS = {
    "minor": [("i7", 0, [0, 7, 10, 15]), ("VImaj7", 8, [0, 7, 11, 16]), ("III add9", 3, [0, 7, 14, 16]), ("VII", 10, [0, 7, 12, 16])],
    "major": [("I add9", 0, [0, 7, 14, 16]), ("V add9", 7, [0, 7, 14, 16]), ("vi7", 9, [0, 7, 10, 15]), ("IVmaj7", 5, [0, 7, 11, 16])],
}


# ----------------------------------------------------------------------------------------------------- timeline
def load_timeline(path):
    with open(path) as f:
        d = json.load(f)
    if "shots" not in d and isinstance(d.get("timeline"), dict):
        d = d["timeline"]  # the whole get_blueprint answer
    if not d or not d.get("shots"):
        sys.exit(f"bed.py: {path} has no shots (is the film measured yet?)")
    return d


def film_length(t):
    v = t.get("video") or {}
    fps = v.get("fps") or 30
    if v.get("frames"):
        return v["frames"] / fps
    return v.get("duration_s") or max(s.get("end", 0) for s in t["shots"])


def picture_changes(t):
    fps = (t.get("video") or {}).get("fps") or 30
    out = []
    for i, s in enumerate(t["shots"]):
        start = s["start_frame"] / fps if "start_frame" in s else s.get("start", 0)
        if i > 0:
            out.append(start)
        for c in s.get("internal_changes") or []:
            if c.get("type") in SPLIT:
                half = (c.get("frames") or 0) / fps / 2 if c["type"] in ("dip_to_dark", "flash") else 0
                out.append(c["t"] + half)
    return sorted(out)


def parse_key(name):
    m = re.match(r"\s*([A-Ga-g])\s*([#b♯♭]?)\s*(maj(?:or)?|m(?:in(?:or)?)?)?", name or "")
    if not m:
        return None
    root = (NOTE[m.group(1).upper()] + {"#": 1, "♯": 1, "b": -1, "♭": -1}.get(m.group(2), 0)) % 12
    q = (m.group(3) or "").lower()
    return root, ("minor" if q.startswith("m") and not q.startswith("maj") else "major")


def output_fps(t):
    try:
        with open(os.path.join(KIT, "brand.json")) as f:
            fps = ((json.load(f).get("output") or {}).get("fps"))
        if fps:
            return float(fps)
    except (OSError, ValueError):
        pass
    return float((t.get("video") or {}).get("fps") or 30)


# ----------------------------------------------------------------------------------------------------- dsp bits
def midi_hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def at(sec):
    return int(round(sec * SR))


def fft_filter(x, lo=None, hi=None, order=2):
    """Zero-phase Butterworth-shaped band filter in the frequency domain (x: (..., n))."""
    n = x.shape[-1]
    spec = np.fft.rfft(x, axis=-1)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if hi:
        g /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        with np.errstate(divide="ignore"):
            g /= np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
    return np.fft.irfft(spec * g, n, axis=-1)


def convolve(x, ir):
    n = x.shape[-1] + ir.shape[-1]
    size = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size, axis=-1) * np.fft.rfft(ir, size, axis=-1), size, axis=-1)[..., : x.shape[-1]]


def smooth(env, seconds):
    """One-pole-like smoothing by convolving with a normalised exponential kernel (both directions)."""
    k = np.exp(-np.arange(int(seconds * SR * 4)) / (seconds * SR))
    k /= k.sum()
    y = np.convolve(env, k, mode="full")[: len(env)]
    y = np.convolve(y[::-1], k, mode="full")[: len(env)][::-1]
    return y


def pan(sig, p):
    """Equal-power pan, p in [-1, 1]."""
    a = (p + 1) * math.pi / 4
    return np.stack([sig * math.cos(a), sig * math.sin(a)])


class Mix:
    def __init__(self, n):
        self.n = n
        self.dry = np.zeros((2, n))
        self.send = np.zeros((2, n))

    def add(self, stereo, start, send=0.0):
        i0 = at(start)
        j0, j1 = max(i0, 0), min(i0 + stereo.shape[1], self.n)
        if j1 <= j0:
            return
        seg = stereo[:, j0 - i0 : j1 - i0]
        self.dry[:, j0:j1] += seg
        if send:
            self.send[:, j0:j1] += seg * send


def edge(sig, fade_in=0.004, fade_out=0.02):
    """Raised-cosine edges so no layer starts or stops on a click."""
    n = sig.shape[-1]
    a, b = min(n // 2, at(fade_in)), min(n // 2, at(fade_out))
    if a > 1:
        sig[..., :a] *= np.sin(np.linspace(0, math.pi / 2, a)) ** 2
    if b > 1:
        sig[..., n - b :] *= np.cos(np.linspace(0, math.pi / 2, b)) ** 2
    return sig


# ----------------------------------------------------------------------------------------------------- voices
def voice(key_root, degree, shape):
    """Chord root placed between A2 and G#3, the open shape stacked above it."""
    pc = (key_root + degree) % 12
    base = 45 + ((pc - 9) % 12)
    return [base + x for x in shape], pc


def pad_chord(midis, dur, rng, bright):
    """Warm detuned pad: three voices per note (-7, 0, +7 cents), soft partials under a moving low-pass."""
    n = at(dur)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for m in midis:
        for cents, p in ((-7, -0.55), (0, 0.0), (7, 0.55)):
            f0 = midi_hz(m) * 2 ** (cents / 1200)
            drift = 1 + 0.0012 * np.sin(2 * math.pi * rng.uniform(0.08, 0.2) * t + rng.uniform(0, 6.3))
            ph = 2 * math.pi * np.cumsum(f0 * drift) / SR + rng.uniform(0, 6.3)
            sig = np.zeros(n)
            for h in range(1, 11):
                if h * f0 > 9000:
                    break
                g = h ** -1.7 / np.sqrt(1 + (h * f0 / bright) ** 4)
                sig += g * np.sin(h * ph)
            out += pan(sig, p) / 3
    return out / max(1, len(midis))


def bass_tone(midi, dur, decay):
    n = at(dur)
    t = np.arange(n) / SR
    f = midi_hz(midi)
    env = np.minimum(1, t / 0.008) * np.exp(-t / decay)
    sig = (np.sin(2 * math.pi * f * t) + 0.25 * np.sin(4 * math.pi * f * t)) * env
    return edge(sig, 0.002, 0.03)


def pluck(midi, rng, vel):
    """Muted pluck: harmonic partials, higher ones dying faster."""
    n = at(0.6)
    t = np.arange(n) / SR
    f = midi_hz(midi)
    sig = np.zeros(n)
    for h in range(1, 7):
        sig += (0.6 ** (h - 1)) * np.exp(-t * (6 + 9 * h)) * np.sin(2 * math.pi * f * h * t + rng.uniform(0, 6.3))
    return edge(sig * np.minimum(1, t / 0.003) * vel, 0.001, 0.05)


def shaker(rng):
    n = at(0.09)
    t = np.arange(n) / SR
    sig = fft_filter(rng.standard_normal(n), lo=5500, hi=11000) * np.exp(-t / 0.018)
    return edge(sig, 0.002, 0.01)


def impact(rng, strength):
    n = at(1.6)
    t = np.arange(n) / SR
    f = 40 + 26 * np.exp(-t / 0.06)
    boom = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.55) * np.minimum(1, t / 0.004)
    thump = fft_filter(rng.standard_normal(n), hi=900) * np.exp(-t / 0.07)
    return edge((boom + 0.5 * thump) * strength, 0.002, 0.2)


def bell(midi, strength, rng):
    """Soft glassy bell: slightly inharmonic partials with long, staggered decays."""
    n = at(4.0)
    t = np.arange(n) / SR
    f = midi_hz(midi)
    sig = np.zeros(n)
    for ratio, amp, dec in ((1, 1, 1.6), (2.0, 0.42, 1.0), (3.01, 0.2, 0.6), (4.16, 0.1, 0.4), (5.43, 0.05, 0.3)):
        sig += amp * np.exp(-t / dec) * np.sin(2 * math.pi * f * ratio * t + rng.uniform(0, 6.3))
    return edge(sig * np.minimum(1, t / 0.005) * strength, 0.001, 0.3)


def swell(length, rng, strength):
    """Noise swell that opens up and peaks at its end (the cue time)."""
    n = at(length)
    x = np.linspace(0, 1, n)
    dark = fft_filter(rng.standard_normal(n), lo=300, hi=1500)
    lit = fft_filter(rng.standard_normal(n), lo=1500, hi=7000)
    sig = (dark * (1 - x) + lit * x) * x ** 2.2
    return edge(sig * strength, 0.05, 0.03)


def click(strength):
    n = at(0.04)
    t = np.arange(n) / SR
    return edge(np.sin(2 * math.pi * 2300 * t) * np.exp(-t / 0.004) * strength, 0.0005, 0.005)


def make_ir(rng, seconds=3.0, predelay=0.02):
    n = at(seconds)
    t = np.arange(n) / SR
    decay = np.exp(-6.91 * t / seconds)
    ir = rng.standard_normal((2, n)) * decay
    ir = fft_filter(ir, lo=120, hi=3800, order=1)  # a darker, warmer tail
    for ms, g in ((7, 0.5), (13, 0.35), (19, 0.28), (29, 0.2), (41, 0.14)):
        ir[0, at(ms / 1000)] += g
        ir[1, at((ms + 3) / 1000)] += g
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    return np.concatenate([np.zeros((2, at(predelay))), ir], axis=1)


# ----------------------------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description="Original music bed timed to timeline.json")
    ap.add_argument("--timeline", default=os.path.join(KIT, "timeline.json"))
    ap.add_argument("--out", default=os.path.join(KIT, "audio", "bed.wav"))
    ap.add_argument("--key", help='override the key, e.g. "E minor", "Bb major"')
    ap.add_argument("--bpm", type=float, help="force a pulse at this tempo (grid starts on the first picture change)")
    ap.add_argument("--ambient", action="store_true", help="no pulse, even when the reference has a confident tempo")
    ap.add_argument("--min-confidence", type=float, default=0.5)
    ap.add_argument("--fps", type=float, help="frame grid for the hits (default: brand.json output fps, else the reference's)")
    ap.add_argument("--max-hits", type=int, help="cap on cue hits (default: one per ~2.2 s of film)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()

    t = load_timeline(a.timeline)
    rng = np.random.default_rng(a.seed)
    dur = film_length(t)
    n = at(dur)
    audio = t.get("audio") or {}
    tempo = audio.get("tempo") or {}
    fps = a.fps or output_fps(t)

    # key
    kmeta = audio.get("key") or {}
    key = parse_key(a.key) if a.key else None
    why = "from --key" if key else ""
    if not key and (kmeta.get("confidence") or 0) >= a.min_confidence:
        key = parse_key(kmeta.get("name", ""))
        why = f"measured, conf {kmeta.get('confidence'):.2f}"
    if not key:
        luma = [(s.get("luma") or {}).get("mean") for s in t["shots"]]
        luma = [x for x in luma if x is not None]
        mean = float(np.mean(luma)) if luma else 0.3
        key = (2, "minor" if mean < 0.25 else "major")
        kc = kmeta.get("confidence")
        why = f"default (measured key {'conf %.2f' % kc if kc is not None else 'missing'}; film luma {mean:.2f} → {key[1]})"
    root, mode = key

    # grid
    changes = [c for c in picture_changes(t) if 0.3 < c < dur - 0.3]
    period = None
    beats, downbeats = [], []
    if a.bpm:
        period = 60 / a.bpm
        anchor = changes[0] if changes else 0.0
        b = anchor
        while b - period >= 0:
            b -= period
        beats = list(np.arange(b, dur, period))
        downbeats = [x for i, x in enumerate(beats) if (i - beats.index(min(beats, key=lambda y: abs(y - anchor)))) % 4 == 0]
    elif not a.ambient and tempo.get("bpm") and (tempo.get("confidence") or 0) >= a.min_confidence:
        period = tempo.get("beat_period_s") or 60 / tempo["bpm"]
        beats = sorted(tempo.get("beats") or [tempo.get("first_downbeat_s") or 0.0])
        while beats[0] - period >= 0:
            beats.insert(0, beats[0] - period)
        while beats[-1] + period < dur:
            beats.append(beats[-1] + period)
        db0 = (tempo.get("downbeats") or [tempo.get("first_downbeat_s") or beats[0]])[0]
        i0 = min(range(len(beats)), key=lambda i: abs(beats[i] - db0))
        downbeats = [b for i, b in enumerate(beats) if (i - i0) % 4 == 0]
    pulse = bool(beats)

    # chord changes: downbeats when there is a pulse (one chord per bar), else the picture changes
    if pulse:
        bounds = [0.0] + [d for d in downbeats if 0.4 < d < dur - 0.4]
        if len(bounds) > 2 and bounds[1] < 2.4 * period:
            bounds.pop(1)  # a short pickup before the first downbeat joins the first bar
    else:
        bounds = [0.0]
        for c in changes:
            if c - bounds[-1] >= 1.6:
                bounds.append(c)
        # fill long stretches so the harmony keeps breathing
        filled = [bounds[0]]
        for b in bounds[1:] + [dur]:
            while b - filled[-1] > 5.0:
                filled.append(filled[-1] + (b - filled[-1]) / math.ceil((b - filled[-1]) / 4.0))
            filled.append(b)
        bounds = filled[:-1]
    prog = PROGRESSIONS[mode]
    chords = []
    for i, b0 in enumerate(bounds):
        b1 = bounds[i + 1] if i + 1 < len(bounds) else dur
        name, degree, shape = prog[i % len(prog)]
        if i == len(bounds) - 1 and len(bounds) > 2:
            name, degree, shape = prog[0]  # resolve home for the ending / end card
        midis, cpc = voice(root, degree, shape)
        chords.append((b0, b1, name, midis, cpc))

    mix = Mix(n)

    # energy follow: the reference's level map, softened to ±~4 dB, plus the picture's fades
    env = np.ones(n)
    en = audio.get("energy") or {}
    if en.get("rms_db"):
        db = np.array(en["rms_db"], dtype=float)
        db = np.clip((db - db.max()) * 0.35, -9, 0)
        step = en.get("step_s") or 0.5
        xs = np.arange(len(db)) * step + step / 2
        env = 10 ** (np.interp(np.arange(n) / SR, xs, db) / 20)
        env = smooth(env, 0.35)
    shots = t["shots"]
    tin = shots[0].get("transition_in") or {}
    tout = shots[-1].get("transition_out") or {}
    vfps = (t.get("video") or {}).get("fps") or 30
    fade_in = (tin.get("frames") or 0) / vfps if (tin.get("fade") or "").endswith("black") or tin.get("type") == "fade_from_black" else 0.0
    fade_out = (tout.get("frames") or 0) / vfps if "fade" in (tout.get("type") or "") else 0.0
    tt = np.arange(n) / SR
    env *= np.clip(tt / max(0.08, fade_in * 0.8), 0, 1) ** 1.5
    env *= np.clip((dur - tt) / max(1.2, fade_out + 0.3), 0, 1) ** 1.2

    # pad (+ a low drone that holds the floor), crossfading chord to chord
    bright = 1500.0 if mode == "minor" else 2100.0
    pad = np.zeros((2, n))
    for i, (b0, b1, name, midis, _) in enumerate(chords):
        attack = max(0.6, min(2.0, fade_in)) if i == 0 else 0.9
        start = max(0.0, b0 - (0.0 if i == 0 else 0.35))
        length = (b1 - start) + 1.8
        sig = pad_chord(midis, length, rng, bright)
        m = sig.shape[1]
        tl = np.arange(m) / SR
        e = np.minimum(1, tl / attack) ** 2
        e *= np.where(tl < (b1 - start), 1.0, np.exp(-(tl - (b1 - start)) / 0.7))
        sig *= e
        j0 = at(start)
        j1 = min(n, j0 + m)
        pad[:, j0:j1] += sig[:, : j1 - j0]
    drone_m = 36 + root  # the key's root in octave 2: a pedal that sits under every chord of the progression
    drone = np.zeros(n)
    for m_, g in ((drone_m, 1.0), (drone_m + 7, 0.45), (drone_m + 12, 0.25)):
        drone += g * np.sin(2 * math.pi * midi_hz(m_) * tt + rng.uniform(0, 6.3))
    drone *= (0.08 if pulse else 0.16) * (1 + 0.15 * np.sin(2 * math.pi * 0.11 * tt))
    pad += np.stack([drone, drone]) * 0.7

    # air: quiet filtered noise that leans into each picture change
    air = fft_filter(rng.standard_normal((2, n)), lo=2500, hi=9000)
    air_env = np.full(n, 0.018)
    for c in changes:
        k = (tt > c - 0.7) & (tt <= c)
        air_env[k] += 0.06 * ((tt[k] - (c - 0.7)) / 0.7) ** 3
    pad += air * air_env

    # pulse: bass on beats, muted pluck on eighths, shaker on the off-eighths, pad ducks a little on each beat
    if pulse:
        duck = np.ones(n)
        chord_at = lambda x: next((c for c in reversed(chords) if c[0] <= x + 1e-6), chords[0])
        for i, b in enumerate(beats):
            _, _, _, midis, cpc = chord_at(b)
            down = any(abs(b - d) < 1e-3 for d in downbeats)
            bm = 36 + cpc if cpc <= 8 else 24 + cpc  # bass between A1 and G#2
            mix.add(pan(bass_tone(bm, period * 0.95, period * 0.45) * (0.3 if down else 0.22), 0), b)
            k = (tt >= b) & (tt < b + period)
            duck[k] *= 1 - 0.22 * np.exp(-(tt[k] - b) / 0.11)
            for half in (0, 1):
                x = b + half * period / 2
                if x >= dur:
                    continue
                tones = midis + [midis[0] + 12]
                note = tones[(2 * i + half) % len(tones)] + 12
                mix.add(pan(pluck(note, rng, rng.uniform(0.85, 1.0)) * 0.10, 0.35 if half else -0.35), x, send=0.25)
                if half:
                    mix.add(pan(shaker(rng) * 0.05, 0.2), x)
        pad *= duck

    mix.dry += pad * env * 0.5
    mix.send += pad * env * 0.5 * 0.45

    # hits on the cue frames
    cues = [c for c in (audio.get("cues") or []) if c.get("t") is not None and 0 <= c["t"] < dur]
    cap = a.max_hits if a.max_hits is not None else max(2, int(dur / 2.2 + 0.5))
    picked = []
    for c in sorted(cues, key=lambda c: (not c.get("near_cut"), -(c.get("strength") or 0.5))):
        if len(picked) >= cap:
            break
        if (c.get("strength") is not None and c["strength"] < 0.4) or any(abs(c["t"] - p["t"]) < 0.75 for p in picked):
            continue
        picked.append(c)
    picked.sort(key=lambda c: c["t"])
    hits = []
    for k, c in enumerate(picked):
        frame = math.floor(c["t"] * fps + 0.5 + 1e-7)  # same rounding as the templates (JS Math.round), not banker's
        th = frame / fps  # on the frame grid of your render
        s = 0.6 + 0.4 * (c.get("strength") or 0.7)
        kind = c.get("kind") or "unknown"
        _, _, _, midis, _ = next((ch for ch in reversed(chords) if ch[0] <= th + 1e-6), chords[0])
        top = sorted(midis)[-1 - (k % 2)] + 12  # bells alternate between the chord's two top tones
        if kind in ("whoosh", "riser"):
            ln = min(1.6, max(0.35, c.get("dur_s") or 0.8))
            mix.add(pan(swell(ln, rng, s * 0.16), rng.uniform(-0.3, 0.3)), th - ln, send=0.35)
        elif kind == "click":
            mix.add(pan(click(s * 0.18), 0.1), th, send=0.15)
        elif kind == "tonal":
            mix.add(pan(bell(top, s * 0.17, rng), rng.uniform(-0.4, 0.4)), th, send=0.7)
        else:
            mix.add(pan(impact(rng, s * 0.45), 0), th, send=0.3)
            mix.add(pan(bell(top - 12, s * 0.08, rng), 0.2), th, send=0.6)
        hits.append((th, frame, kind, c.get("strength")))

    # reverb, master bus
    wet = convolve(mix.send, make_ir(rng))
    out = mix.dry + wet * 0.55
    out = fft_filter(out, lo=30, order=2)
    out[:, : at(0.01)] *= np.linspace(0, 1, at(0.01))
    out[:, -at(0.03) :] *= np.linspace(1, 0, at(0.03))
    peak = np.abs(out).max()
    out = np.tanh(1.2 * out / peak) / math.tanh(1.2) * 10 ** (-3 / 20) if peak > 0 else out

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    ints = np.ascontiguousarray(np.round(np.clip(out.T, -1, 1) * 8388607).astype("<i4"))
    with wave.open(a.out, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(ints.view(np.uint8).reshape(-1, 4)[:, :3].tobytes())

    # report
    keyname = f"{NAMES[root]} {mode}"
    if pulse:
        grid = f"pulse at {60 / period:.1f} bpm" + (" (--bpm)" if a.bpm else f", measured conf {tempo.get('confidence', 0):.2f}")
    else:
        grid = "ambient, no pulse" + (
            "" if a.ambient else f" (tempo conf {tempo.get('confidence') or 0:.2f} < {a.min_confidence})" if tempo.get("bpm") else " (no tempo measured)"
        )
    print(f"bed.py  {a.out}  {dur:.3f} s · 48 kHz 24-bit stereo")
    print(f"  key     {keyname} ({why})")
    print(f"  grid    {grid}")
    print("  chords  " + "  ".join(f"{b0:.2f}s {nm}" for b0, _, nm, _, _ in chords))
    print(f"  hits    {len(hits)} of {len(cues)} cues, on frames @{fps:g}:")
    for th, fr, kind, st in hits:
        print(f"          {th:7.3f} s  f{fr:<5d} {kind:<7s} strength {st if st is not None else '?'}")
    print("  next    scripts/master.sh audio/bed.wav audio/master.wav x")


if __name__ == "__main__":
    main()
