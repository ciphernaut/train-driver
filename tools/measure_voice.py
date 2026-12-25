# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "scipy", "soundfile", "matplotlib"]
# ///
"""Measure the voice of a steam engine from a recording: a few numbers, not a copy.

  uv run tools/measure_voice.py <audio> --part exhaust|whistle|hiss [--from S] [--to S]
        [--cylinders N] [--above HZ] [--source source.json] [--out draft.json] [--spectrogram out.png]
  uv run tools/measure_voice.py <our render.wav> --part P --compare voices/<id>.json [--scale F]

The second form measures the game's own sound (tools/voice-render.sh) and sets its numbers
beside an entry's. It reports the differences and judges nothing.

Prints a report saying how each number was got, and with --out writes a draft of that part of
a catalogue entry (voices/README.md describes the format). The draft is a draft: check it
against the spectrogram, because field recordings have wind, voices and other trains in them.

Recordings stay under scratch/research/sounds/<site>-<id>/, with a source.json beside each
giving site, id, url, title, author, licence, retrieved, file. They are never committed.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal

TOOL = "tools/measure_voice.py 4"      # 2: the attack is read from as far back as half the gap between beats, over what sounds between them; 3: a whistle's climb is read on a tone clear of its neighbours (chimes); 4: --above, and a stretch may stop in the middle of a whistle
ENV_RATE = 1000                   # envelope samples a second


class NoSignal(Exception):
    """There is nothing here of the kind that was asked for."""


def load(path):
    """Read an audio file as mono float32 (channels averaged) and its sample rate."""
    import soundfile as sf
    x, sr = sf.read(str(path), dtype="float32", always_2d=True)
    return x.mean(axis=1), int(sr)


# --- shared pieces ---------------------------------------------------------------------
def _quiet(x):
    return len(x) == 0 or float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) < 1e-5


def _need(x, sr, secs, what):
    """Refuse a stretch too short to hold what is being looked for."""
    if len(x) < secs * sr:
        raise NoSignal(f"{what}: the stretch is {len(x) / sr:.3f} s long, and at least {secs:g} s is needed")


def _envelope(x, sr, lo, hi, window_s):
    """Root-mean-square level of the lo..hi Hz band, ENV_RATE times a second."""
    hi = min(hi, 0.45 * sr)
    y = signal.sosfiltfilt(signal.butter(4, [lo, hi], btype="band", fs=sr, output="sos"), x.astype(np.float64))
    power = np.concatenate([[0.0], np.cumsum(y * y)])
    half = max(1, int(sr * window_s / 2))
    centres = (np.arange(int(len(x) * ENV_RATE / sr)) * sr / ENV_RATE).astype(int)
    a, b = np.clip(centres - half, 0, len(y)), np.clip(centres + half, 0, len(y))
    return np.sqrt((power[b] - power[a]) / np.maximum(b - a, 1))


def _third_octave(freqs, power, lo=80.0, hi=12000.0, per_octave=24):
    """A spectrum smoothed to a third of an octave, on centres spaced evenly by pitch."""
    hi = min(hi, freqs[-1] / 2 ** (1 / 6))
    centres = lo * 2 ** (np.arange(int(np.log2(hi / lo) * per_octave) + 1) / per_octave)
    cum = np.concatenate([[0.0], np.cumsum(power)])
    a = np.searchsorted(freqs, centres / 2 ** (1 / 6))
    b = np.maximum(np.searchsorted(freqs, centres * 2 ** (1 / 6)), a + 1)
    return centres, (cum[b] - cum[a]) / (b - a)


def _crossing(xs, ys, level, start, step):
    """Walk from index `start` by `step` until ys passes below `level`; the place between, by straight line."""
    i = start
    while 0 <= i + step < len(ys) and ys[i + step] >= level:
        i += step
    j = i + step
    if not 0 <= j < len(ys):
        return xs[i]
    f = (ys[i] - level) / (ys[i] - ys[j]) if ys[i] != ys[j] else 0.0
    return xs[i] + f * (xs[j] - xs[i])


def _mean_spectrum(x, sr, spans, nfft=8192):
    """Mean power spectrum of the stretches `spans` (start, end in samples), each windowed."""
    total, count = np.zeros(nfft // 2 + 1), 0
    for a, b in spans:
        seg = x[max(a, 0):min(b, len(x))].astype(np.float64)
        if len(seg) < 64:
            continue
        seg = seg[:nfft] * signal.windows.hann(min(len(seg), nfft))
        total += np.abs(np.fft.rfft(seg, nfft)) ** 2 / np.sum(signal.windows.hann(min(len(seg), nfft)) ** 2)
        count += 1
    return np.fft.rfftfreq(nfft, 1 / sr), total / max(count, 1)


def _fit_bands(centres, power, most=4):
    """The bands that best rebuild a spectrum: [{ hz, q, level }], strongest first.

    Each band has the shape the game's synthesiser gives one (noise through a band-pass filter:
    power a^2 / (1 + q^2 (f/hz - hz/f)^2)), so what is fitted is what will be played. Bands are
    added one at a time where the spectrum stands furthest above the fit, and kept only while
    each makes the fit clearly better: a shoulder on a band is found, ripple is not. Spectrum
    and fit are both smoothed to a third of an octave and compared in dB, down to 30 dB below
    the peak. `centres` must be evenly spaced by pitch, 24 to the octave (_third_octave)."""
    from scipy.optimize import least_squares
    floor = -30.0
    target = 10 * np.log10(np.maximum(power, 1e-30))
    target = np.maximum(target - target.max(), floor)
    fine = centres[0] * 2 ** (np.arange((len(centres) - 1) * 4 + 1) / 96)

    def model(params):
        hz, q, a = np.exp(params.reshape(-1, 3)).T
        x = fine[None, :] / hz[:, None]
        p = np.sum(a[:, None] ** 2 / (1 + (q[:, None] * (x - 1 / x)) ** 2), axis=0)
        p = np.convolve(np.pad(p, 16, mode="edge"), np.ones(33) / 33, mode="valid")      # a third of an octave
        return np.maximum(10 * np.log10(np.maximum(p[::4], 1e-30)), floor)

    def solve(start):
        n = len(start) // 3
        # No band sharper than 6: a spectrum smoothed to a third of an octave cannot show one, and
        # with only a dozen beats to average, anything sharper is ripple.
        lo, hi = np.tile(np.log([centres[0], 0.3, 0.02]), n), np.tile(np.log([centres[-1], 6.0, 3.0]), n)
        r = least_squares(lambda prm: model(prm) - target, np.clip(start, lo + 1e-6, hi - 1e-6), bounds=(lo, hi))
        return r.x, float(np.sqrt(np.mean(r.fun ** 2)))

    params, err = solve(np.log([centres[int(np.argmax(target))], 1.5, 1.0]))
    while len(params) < 3 * most:
        above = target - model(params)
        j = int(np.argmax(above))
        if above[j] < 2:                                           # nothing stands 2 dB clear of the fit
            break
        trial, trial_err = solve(np.concatenate([params, np.log([centres[j], 2.0, max(0.03, 10 ** (target[j] / 20))])]))
        if trial_err > err - 0.5:                                  # and a band must earn its place
            break
        params, err = trial, trial_err
    found = sorted(np.exp(params.reshape(-1, 3)).tolist(), key=lambda b: -b[2])
    top = found[0][2]
    return [{"hz": round(hz), "q": round(q, 2), "level": round(a / top, 2)} for hz, q, a in found if a / top >= 0.05]


# --- exhaust ---------------------------------------------------------------------------
def find_beats(x, sr):
    """Times of the exhaust beats, seconds. Raises NoSignal if there is no steady beat."""
    _need(x, sr, 1, "no steady beat found")
    if _quiet(x):
        raise NoSignal("no steady beat found: the stretch is silent")
    env = _envelope(x, sr, 250, 5000, 0.015)
    e = env - env.mean()
    ac = signal.correlate(e, e, mode="full")[len(e) - 1:]
    lo, hi = int(0.04 * ENV_RATE), min(int(1.5 * ENV_RATE), len(ac) - 1)
    peaks, _ = signal.find_peaks(ac[lo:hi])
    if len(peaks) == 0 or ac[lo:hi][peaks].max() < 0.15 * ac[0]:
        raise NoSignal("no steady beat found: the level does not repeat")
    strong = peaks[ac[lo:hi][peaks] >= 0.8 * ac[lo:hi][peaks].max()]
    period = (strong[0] + lo) / ENV_RATE                           # the shortest gap that repeats nearly as well as any
    spread = np.percentile(env, 95) - np.median(env)
    at, _ = signal.find_peaks(env, distance=max(1, int(0.6 * period * ENV_RATE)), prominence=0.25 * spread)
    if len(at) < 8:
        raise NoSignal(f"no steady beat found: only {len(at)} beats, and 8 are needed")
    if np.median(env[at]) < 2 * np.median(env):
        raise NoSignal("no steady beat found: the beats do not stand 6 dB clear of what is between them")
    return at / ENV_RATE


def measure_exhaust(x, sr, cylinders=2):
    """The exhaust beat: how fast, its tone bands, how sharply it comes and goes, how even it is."""
    beats = find_beats(x, sr)
    gaps = np.diff(beats)
    gap = float(np.median(gaps))
    # The rate is beats counted over time, not the commonest gap: gaps are seldom all alike
    # (and a gap of about two is a beat that was missed, counted as two).
    rate = float(np.sum(np.round(gaps / gap)) / (beats[-1] - beats[0]))

    # One beat, averaged over all of them: energy in step with each peak.
    fine = _envelope(x, sr, 250, 5000, 0.003) ** 2
    before, after = int(min(0.5 * gap, 0.3) * ENV_RATE), int(0.9 * gap * ENV_RATE)
    rows = [fine[i - before:i + after] for i in (beats * ENV_RATE).astype(int) if i - before >= 0 and i + after <= len(fine)]
    if len(rows) < 4:
        raise NoSignal("no steady beat found: too few whole beats in the stretch")
    energy = np.mean(rows, axis=0)
    one = np.sqrt(energy)
    t = (np.arange(len(one)) - before) / ENV_RATE
    near = int(0.03 * ENV_RATE)
    top = before - near + int(np.argmax(one[before - near:before + near]))
    # The rise, from as far back as half the gap to the beat before. A beat comes up out of
    # whatever is sounding between beats (the last beat dying, the background), which may be
    # well above a tenth of its peak: so that is taken off first, and the rise is of the beat alone.
    k = max(1, int(0.010 * ENV_RATE))
    lull = float(np.convolve(energy[:top + 1], np.ones(k) / k, mode="same")[k:max(k + 1, top - k)].min()) if top > 3 * k else float(energy[:top + 1].min())
    alone = np.sqrt(np.maximum(energy - lull, 0))
    attack = _crossing(t, alone, 0.9 * alone[top], top, -1) - _crossing(t, alone, 0.1 * alone[top], top, -1)

    # The fall: a straight line through the level in dB, from the peak down 25 dB or to just above the floor.
    db = 20 * np.log10(np.maximum(one / one[top], 1e-9))
    floor = np.percentile(db[top:], 10)
    stop = max(-25.0, floor + 4.0)
    span = np.arange(top, len(db))
    span = span[:np.argmax(db[span] < stop)] if np.any(db[span] < stop) else span
    if len(span) < 4:
        raise NoSignal("no steady beat found: the beats run into one another")
    slope = np.polyfit(t[span], db[span], 1)[0]
    if slope >= 0:
        raise NoSignal("no steady beat found: the beats do not die away")
    decay = 20 / -slope

    # Tone: the spectrum while a beat sounds, less the spectrum between beats.
    hold = max(0.02, min(decay, 0.6 * gap))
    during = [(int(b * sr), int((b + hold) * sr)) for b in beats]
    lull = max(0.03, 0.3 * gap)                                    # just before each beat: its quietest, however uneven the gaps
    between = [(int((b - lull) * sr), int((b - 0.02) * sr)) for b in beats]
    freqs, loud = _mean_spectrum(x, sr, during)
    _, rest = _mean_spectrum(x, sr, between)
    centres, smooth = _third_octave(freqs, np.maximum(loud - rest, loud * 1e-4))
    bands = _fit_bands(centres, smooth)

    # Evenness: fold the beats by their place in a turn of the wheels.
    coarse = _envelope(x, sr, 250, 5000, 0.015)
    heights = coarse[(beats * ENV_RATE).astype(int)]
    per_turn = 6 if cylinders == 3 else 4
    places = np.array([heights[k::per_turn].mean() for k in range(per_turn)])
    k = int(np.argmax(places))
    uneven = max(0.0, float(places[k] / np.delete(places, k).mean() - 1))

    return {"beatsPerS": round(rate, 2), "bands": bands, "attackS": round(float(attack), 3), "decayS": round(float(decay), 3),
            "atBeatsPerS": round(rate, 2), "unevenness": round(uneven, 2), "_beats": [round(float(b), 3) for b in beats]}


# --- whistle ---------------------------------------------------------------------------
def measure_whistle(x, sr):
    """A whistle: its steady tones, how it opens, how far its pitch climbs, how breathy it is."""
    _need(x, sr, 0.2, "no steady tone found")
    if _quiet(x):
        raise NoSignal("no steady tone found: the stretch is silent")
    x = x.astype(np.float64)
    k = max(1, int(0.020 * sr))                                    # long enough that tones beating together do not show
    # (Padded with silence: the transform treats a stretch as a loop, and one that stops in the
    # middle of a whistle would otherwise leak its end into its start.)
    pad = int(0.25 * sr)
    raw = np.abs(signal.hilbert(np.pad(x, pad))[pad:-pad]) ** 2
    env = np.sqrt(np.convolve(raw, np.ones(k) / k, mode="same"))
    level = np.percentile(env, 75)
    on = np.flatnonzero(env >= 0.5 * level)
    start, end = on[0], on[-1]
    if end - start < 0.2 * sr:
        raise NoSignal("no steady tone found: it lasts under a fifth of a second")
    a, b = int(start + 0.2 * (end - start)), int(start + 0.8 * (end - start))
    steady = np.median(env[a:b])
    if np.sqrt(raw[:max(1, int(0.005 * sr))].mean()) >= 0.1 * steady:
        raise NoSignal("the whistle is already sounding at the start of the stretch (or something a tenth as loud is): "
                       "begin the stretch before the whistle does, or its opening cannot be measured")
    t = np.arange(len(env)) / sr
    first = int(np.argmax(env >= 0.9 * steady))
    opened = _crossing(t, env, 0.9 * steady, first, -1)
    began = _crossing(t, env, 0.1 * steady, first, -1)

    nper = min(4096, b - a)
    freqs, power = signal.welch(x[a:b], sr, nperseg=nper, nfft=max(nper, 16384))
    db = 10 * np.log10(np.maximum(power, 1e-30))
    lowest = np.searchsorted(freqs, 150)
    peaks, _ = signal.find_peaks(db[lowest:], prominence=10)
    peaks += lowest
    # A tone stands well clear of the noise at either side of it; a bump in a hiss does not.
    around = lambda i: np.median(db[np.searchsorted(freqs, freqs[i] / 1.5):np.searchsorted(freqs, freqs[i] * 1.5)])
    peaks = np.array([i for i in peaks if db[i] >= around(i) + 15], dtype=int)
    if len(peaks) == 0:
        raise NoSignal("no steady tone found: nothing stands 15 dB clear of the noise around it")
    peaks = peaks[db[peaks] >= db[peaks].max() - 30]
    peaks = np.sort(peaks[np.argsort(db[peaks])[::-1][:8]])
    partials, top = [], db[peaks].max()
    for i in peaks:
        y0, y1, y2 = db[i - 1], db[i], db[i + 1]
        d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)                   # the true peak lies between the bins
        partials.append({"hz": round(float(freqs[i] + d * (freqs[1] - freqs[0])), 1),
                         "level": round(float(10 ** ((y1 - 0.25 * (y0 - y2) * d - top) / 20)), 2)})
    partials[int(np.argmax([p["level"] for p in partials]))]["level"] = 1

    # Pitch as it opens against pitch once steady, on one tone alone: its place in the spectrum of
    # each 30 ms, every 5 ms, looked for from a fifth below (a whistle climbs to its note), but
    # never nearer another tone than to this one. The tone is the one standing furthest from the
    # others among those at least half as strong as the strongest: the bells of a chime can be 40 Hz
    # apart, which 30 ms cannot tell apart, and all of a whistle's tones climb together.
    alone = lambda p: min([abs(p["hz"] - o["hz"]) for o in partials if o is not p] or [np.inf])
    f0 = max((p for p in partials if p["level"] >= 0.5), key=alone)["hz"]
    below = [p["hz"] for p in partials if p["hz"] < f0]
    above = [p["hz"] for p in partials if p["hz"] > f0]
    lo_hz = max(0.8 * f0, np.sqrt(f0 * max(below))) if below else 0.8 * f0
    hi_hz = min(1.06 * f0, np.sqrt(f0 * min(above))) if above else 1.06 * f0
    n, hop = int(0.030 * sr), int(0.005 * sr)
    nfft = 8 * 2 ** int(np.ceil(np.log2(n)))
    lo_bin, hi_bin = int(np.ceil(lo_hz * nfft / sr)), int(hi_hz * nfft / sr) + 1
    when, cents, weight = [], [], []
    for i in range(max(0, int(began * sr) - n // 2), b - n, hop):
        spec = np.abs(np.fft.rfft(x[i:i + n] * signal.windows.hann(n), nfft))
        j = lo_bin + int(np.argmax(spec[lo_bin:hi_bin]))
        y0, y1, y2 = spec[j - 1], spec[j], spec[j + 1]
        # Between the bins, where this one stands above both its neighbours; at the edge of the
        # range it may not, and then there is no peak to place more finely.
        d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) if y1 > y0 and y1 > y2 else 0.0
        when.append((i + n / 2) / sr - began); cents.append(1200 * np.log2((j + d) * sr / nfft / f0)); weight.append(y1)
    when, cents, weight = np.array(when), np.array(cents), np.array(weight)
    cents -= np.median(cents[when > (a / sr - began)])             # against its own steady pitch
    # It has arrived once it stays within 12 cents of that for 50 ms. Until then: while it opens
    # the tone is faint and the breath is not, so no one moment can be trusted, and a straight
    # line through the climb (each moment weighed by its level) says where it began and how long it took.
    calm = np.array([np.all(np.abs(np.median(cents[k:k + 10].reshape(-1, 5), axis=1)) <= 12) for k in range(len(cents) - 10)])
    arrived = int(np.argmax(calm)) if calm.any() else 0
    rise, rise_s = (-float(np.median(cents[:3])) if len(cents) >= 3 else 0.0), None
    if arrived >= 4:
        slope, at0 = np.polyfit(when[:arrived + 1], cents[:arrived + 1], 1, w=weight[:arrived + 1])
        if slope > 0 and at0 < 0:
            rise, rise_s = -at0, float(np.clip(-at0 / slope, 0.01, 1.5 * when[arrived]))

    # Breath: what is left when the tones are taken out.
    spec = np.fft.rfft(x[a:b] * signal.windows.hann(b - a))        # windowed, or a pure tone spills into the rest
    f = np.fft.rfftfreq(b - a, 1 / sr)
    total = np.sum(np.abs(spec) ** 2)
    for p in partials:
        spec[(f > p["hz"] * 0.97) & (f < p["hz"] * 1.03)] = 0
    breath = float(np.sqrt(np.sum(np.abs(spec) ** 2) / total))

    out = {"partials": partials, "openS": round(float(opened - began), 3), "riseCents": round(float(rise))}
    if rise_s is not None:
        out["riseS"] = round(rise_s, 3)
    return {**out, "breathLevel": round(breath, 2)}


# --- hiss ------------------------------------------------------------------------------
def measure_hiss(x, sr):
    """Standing steam: the band it fills, at 6 dB below its peak."""
    _need(x, sr, 0.25, "no hiss found")
    if _quiet(x):
        raise NoSignal("no hiss found: the stretch is silent")
    freqs, power = signal.welch(x.astype(np.float64), sr, nperseg=min(4096, len(x)))
    centres, smooth = _third_octave(freqs, power, hi=20000.0)
    db = 10 * np.log10(np.maximum(smooth, 1e-30))
    i = int(np.argmax(db))
    for side, part in (("lower", db[:i + 1]), ("upper", db[i:])):
        if part.min() > db[i] - 6:
            raise NoSignal(f"no hiss band found: its {side} edge is off the edge of what the recording holds "
                           f"({centres[0]:.0f} to {centres[-1]:.0f} Hz): the sound is still within 6 dB of its strongest there")
    return {"lowHz": round(float(_crossing(centres, db, db[i] - 6, i, -1))),
            "highHz": round(float(_crossing(centres, db, db[i] - 6, i, 1)))}


MEASURE = {"exhaust": measure_exhaust, "whistle": measure_whistle, "hiss": measure_hiss}


# --- drafts, reports, pictures ---------------------------------------------------------------
def draft_part(part, measured, source, from_s, to_s):
    """One part of a catalogue entry, with where it was measured, and the recording it names."""
    key = f"{str(source.get('site', 'unknown')).lower()}-{source.get('id', 'unknown')}"
    body = {k: v for k, v in measured.items() if k != "beatsPerS" and not k.startswith("_")}
    body["measured"] = {"recording": key, "fromS": from_s, "toS": to_s, "notes": ""}
    return {part: body, "recordings": {key: {k: v for k, v in source.items() if k != "id"}}, "tool": TOOL}


def report(part, m, cylinders):
    """What was found, and how each number was got, in plain words."""
    out = []
    if part == "exhaust":
        out += [f"beats: {m['beatsPerS']} a second, from {len(m['_beats'])} beats",
                "  (peaks in the level of the 250-5000 Hz band, counted over the time they span)",
                "tone bands (the synthesiser's own band shapes, fitted to the spectrum while a beat sounds less the",
                "  spectrum just before each beat; both smoothed to a third of an octave; a band is added only if it betters the fit):"]
        out += [f"  {b['hz']} Hz, Q {b['q']}, level {b['level']}" for b in m["bands"]]
        out += [f"attack: {m['attackS']} s (10% to 90% of the peak, on the average of all beats, with what sounds between beats taken off)",
                f"decay: {m['decayS']} s to fall 20 dB (straight line through the average beat's level in dB)",
                f"unevenness: {m['unevenness']} (beats folded {6 if cylinders == 3 else 4} to a turn; strongest place over the rest, less 1)"]
    elif part == "whistle":
        out += ["tones (peaks of the steady middle's spectrum, above 150 Hz, 15 dB clear of the noise around them, within 30 dB of the strongest):"]
        out += [f"  {p['hz']} Hz, level {p['level']}" for p in m["partials"]]
        out += [f"opens in: {m['openS']} s (10% to 90% of its steady level)",
                f"pitch rise: {m['riseCents']} cents over {m.get('riseS', 'no time to speak of')} s (the strong tone furthest from the others: a line through its pitch",
                "  from a tenth open until it stays within 12 cents of its steady pitch; where the line starts, and how long it takes)",
                f"breath: {m['breathLevel']} (what is left with the tones taken out, over the whole)"]
    else:
        out += [f"hiss band: {m['lowHz']} to {m['highHz']} Hz (6 dB below the peak of the spectrum, smoothed to a third of an octave)"]
    return "\n".join(out)


# --- comparing our own sound with an entry ---------------------------------------------------
def compare(part, entry_part, ours, scale=1.0):
    """Rows of { name, want, got, diff, unit }: an entry's numbers beside the same numbers
    measured from our own sound. `scale` is what a borrowed voice's pitches were multiplied by
    (bands, for an exhaust fitted to another engine's wheels; tones, for a whistle shifted).
    `got` and `diff` are None where ours has nothing to set beside the entry's."""
    rows = []

    def add(name, want, got, unit):
        if got is None:
            diff = None
        elif unit == "%":
            diff = round(100 * (got / want - 1), 1) if want else None
        elif unit == "cents" and name.endswith(".hz"):
            diff = round(1200 * float(np.log2(got / want)), 1)
        else:
            diff = round(got - want, 2)
        rows.append({"name": name, "want": want, "got": got, "diff": diff, "unit": unit})

    def nearest(items, hz, within):
        best = min(items, key=lambda it: abs(np.log(it["hz"] / hz)), default=None)
        return best if best and abs(np.log(best["hz"] / hz)) <= np.log(within) else None

    if part == "exhaust":
        for i, band in enumerate(entry_part["bands"]):
            want_hz = round(band["hz"] * scale)
            got = nearest(ours["bands"], want_hz, 1.5)
            add(f"bands[{i}].hz", want_hz, got and got["hz"], "%")
            add(f"bands[{i}].q", band["q"], got and got["q"], "%")
            add(f"bands[{i}].level", band["level"], got and got["level"], "")
        # A beat is shorter when the beats come faster: the entry's attack and decay, at the rate ours was beating.
        at_ours = entry_part["atBeatsPerS"] / ours["beatsPerS"]
        add("attackS", round(entry_part["attackS"] * at_ours, 3), ours["attackS"], "%")
        add("decayS", round(entry_part["decayS"] * at_ours, 3), ours["decayS"], "%")
        add("unevenness", entry_part["unevenness"], ours["unevenness"], "")
    elif part == "whistle":
        for i, tone in enumerate(entry_part["partials"]):
            want_hz = round(tone["hz"] * scale, 1)
            got = nearest(ours["partials"], want_hz, 1.03)
            add(f"partials[{i}].hz", want_hz, got and got["hz"], "cents")
            add(f"partials[{i}].level", tone["level"], got and got["level"], "")
        # A whistle worked out from its dimensions gives only its notes: nothing else to set ours beside.
        for name, unit in (("openS", "%"), ("riseCents", "cents"), ("riseS", "%"), ("breathLevel", "")):
            if name in entry_part:
                add(name, entry_part[name], ours.get(name), unit)
    else:
        add("lowHz", entry_part["lowHz"], ours["lowHz"], "%")
        add("highHz", entry_part["highHz"], ours["highHz"], "%")
    return rows


def compare_table(rows):
    show = lambda v: "-" if v is None else f"{v:g}"
    lines = [f"{'':22}{'entry':>10}{'ours':>10}{'difference':>14}"]
    for r in rows:
        diff = "-" if r["diff"] is None else f"{r['diff']:+g} {r['unit']}".rstrip()
        lines.append(f"{r['name']:22}{show(r['want']):>10}{show(r['got']):>10}{diff:>14}")
    return "\n".join(lines)


def spectrogram(x, sr, path, offset, part, m):
    """A picture to check the numbers against: the sound, with what was measured drawn on it."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    f, t, s = signal.spectrogram(x, sr, nperseg=2048, noverlap=1536)
    fig, ax = plt.subplots(figsize=(14, 6))
    db = 10 * np.log10(np.maximum(s, 1e-14))
    ax.pcolormesh(t + offset, f, db, vmin=db.max() - 80, vmax=db.max(), shading="auto", cmap="magma")
    ax.set_yscale("log"); ax.set_ylim(60, min(12000, sr / 2)); ax.set_xlabel("seconds"); ax.set_ylabel("Hz")
    ax.set_xlim(offset, t[-1] + offset)
    if m:
        for line in m.get("bands", []) + m.get("partials", []):
            ax.axhline(line["hz"], color="cyan", lw=0.8, alpha=0.8)
            ax.text(t[-1] + offset, line["hz"], f" {line['hz']:g}", color="black", va="center", fontsize=8, clip_on=False)
        for hz in (m.get("lowHz"), m.get("highHz")):
            if hz: ax.axhline(hz, color="cyan", lw=0.8, ls="--")
        for b in m.get("_beats", []):                              # already in the file's own seconds
            ax.plot([b] * 2, [60, 75], color="white", lw=1)
    ax.set_title(f"{Path(path).stem}: {part or 'whole file'}")
    fig.tight_layout(); fig.savefig(str(path), dpi=110); plt.close(fig)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Measure a steam engine's voice from a recording.")
    ap.add_argument("audio")
    ap.add_argument("--part", choices=sorted(MEASURE))
    ap.add_argument("--from", dest="from_s", type=float, default=0.0, help="start of the stretch to measure, seconds")
    ap.add_argument("--to", dest="to_s", type=float, help="end of the stretch, seconds")
    ap.add_argument("--cylinders", type=int, default=2, help="cylinders of the engine recorded (3 folds the beats six to a turn)")
    ap.add_argument("--above", type=float, help="leave out everything below this many Hz first (a diesel idling under a whistle, wind)")
    ap.add_argument("--source", help="source.json: where the recording came from")
    ap.add_argument("--out", help="write the draft part here")
    ap.add_argument("--spectrogram", help="save a picture of the stretch here, with what was measured drawn on it")
    ap.add_argument("--compare", help="an entry (voices/<id>.json): set its numbers beside those measured here")
    ap.add_argument("--scale", type=float, default=1.0, help="with --compare: what the entry's pitches were multiplied by for this engine")
    args = ap.parse_args(argv)
    try:
        try:
            x, sr = load(args.audio)
        except Exception as e:
            raise NoSignal(f"cannot read {args.audio}: {e}") from None
        to_s = args.to_s if args.to_s is not None else round(len(x) / sr, 3)
        x = x[int(args.from_s * sr):int(to_s * sr)]
        if args.above:
            if not 0 < args.above < sr / 2 or len(x) < 64:
                raise NoSignal(f"--above {args.above:g}: needs a frequency under {sr / 2:g} Hz and a stretch to work on")
            x = signal.sosfiltfilt(signal.butter(4, args.above, btype="high", fs=sr, output="sos"), x).astype(x.dtype)
        entry_part = None
        if args.compare:
            entry_part = json.loads(Path(args.compare).read_text()).get(args.part or "")
            if not entry_part:
                raise NoSignal(f"nothing to compare: {args.compare} has no {args.part or 'part named'}")
        if not args.part:
            if not args.spectrogram:
                raise NoSignal("nothing to do: give --part, or --spectrogram for a picture of the whole stretch")
            spectrogram(x, sr, args.spectrogram, args.from_s, None, None)
            return 0
        m = MEASURE[args.part](x, sr, args.cylinders) if args.part == "exhaust" else MEASURE[args.part](x, sr)
        if "_beats" in m:
            m["_beats"] = [round(b + args.from_s, 3) for b in m["_beats"]]
    except NoSignal as e:
        print(str(e), file=sys.stderr)
        return 1
    print(report(args.part, m, args.cylinders))
    if args.above:
        print(f"(everything below {args.above:g} Hz was left out before measuring)")
    if entry_part:
        print()
        print(compare_table(compare(args.part, entry_part, m, args.scale)))
    if args.spectrogram:
        spectrogram(x, sr, args.spectrogram, args.from_s, args.part, m)
    if args.out:
        source = json.loads(Path(args.source).read_text()) if args.source else {"site": "unknown", "id": "unknown"}
        from_s = int(args.from_s) if float(args.from_s).is_integer() else args.from_s
        draft = draft_part(args.part, m, source, from_s, to_s)
        if args.above:
            draft[args.part]["measured"]["notes"] = f"Everything below {args.above:g} Hz was left out before measuring."
        Path(args.out).write_text(json.dumps(draft, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
