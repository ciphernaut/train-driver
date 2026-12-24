# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "scipy", "soundfile", "matplotlib"]
# ///
"""Measure the voice of a steam engine from a recording: a few numbers, not a copy.

  uv run tools/measure_voice.py <audio> --part exhaust|whistle|hiss [--from S] [--to S]
        [--cylinders N] [--source source.json] [--out draft.json] [--spectrogram out.png]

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

TOOL = "tools/measure_voice.py 1"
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


# --- exhaust ---------------------------------------------------------------------------
def find_beats(x, sr):
    """Times of the exhaust beats, seconds. Raises NoSignal if there is no steady beat."""
    if _quiet(x):
        raise NoSignal("no steady beat found: the stretch is silent")
    env = _envelope(x, sr, 250, 5000, 0.015)
    if len(env) < ENV_RATE:
        raise NoSignal("no steady beat found: the stretch is under a second long")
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
    gap = float(np.median(np.diff(beats)))
    rate = 1 / gap

    # One beat, averaged over all of them: energy in step with each peak.
    fine = _envelope(x, sr, 250, 5000, 0.003) ** 2
    before, after = int(0.03 * ENV_RATE), int(0.9 * gap * ENV_RATE)
    rows = [fine[i - before:i + after] for i in (beats * ENV_RATE).astype(int) if i - before >= 0 and i + after <= len(fine)]
    one = np.sqrt(np.mean(rows, axis=0))
    t = (np.arange(len(one)) - before) / ENV_RATE
    top = int(np.argmax(one[:before + int(0.03 * ENV_RATE)]))
    attack = _crossing(t, one, 0.9 * one[top], top, -1) - _crossing(t, one, 0.1 * one[top], top, -1)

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
    between = [(int((b + 0.7 * gap) * sr), int((b + 0.95 * gap) * sr)) for b in beats[:-1]]
    freqs, loud = _mean_spectrum(x, sr, during)
    _, rest = _mean_spectrum(x, sr, between)
    centres, smooth = _third_octave(freqs, np.maximum(loud - rest, loud * 1e-4))
    level_db = 10 * np.log10(np.maximum(smooth, 1e-20))
    peaks, _ = signal.find_peaks(level_db, prominence=3)
    if len(peaks) == 0:
        peaks = np.array([int(np.argmax(level_db))])
    peaks = peaks[level_db[peaks] >= level_db[peaks].max() - 20]
    peaks = sorted(peaks[np.argsort(level_db[peaks])[::-1][:4]], key=lambda i: -level_db[i])
    strongest = level_db[peaks[0]]
    bands = []
    for i in peaks:
        width = _crossing(centres, level_db, level_db[i] - 3, i, 1) - _crossing(centres, level_db, level_db[i] - 3, i, -1)
        bands.append({"hz": round(float(centres[i])), "q": round(float(centres[i] / max(width, 1.0)), 2),
                      "level": round(float(10 ** ((level_db[i] - strongest) / 20)), 2)})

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
    if _quiet(x):
        raise NoSignal("no steady tone found: the stretch is silent")
    x = x.astype(np.float64)
    env = np.abs(signal.hilbert(x))
    k = max(1, int(0.010 * sr))
    env = np.convolve(env, np.ones(k) / k, mode="same")
    level = np.percentile(env, 75)
    on = np.flatnonzero(env >= 0.5 * level)
    start, end = on[0], on[-1]
    if end - start < 0.2 * sr:
        raise NoSignal("no steady tone found: it lasts under a fifth of a second")
    a, b = int(start + 0.2 * (end - start)), int(start + 0.8 * (end - start))
    steady = np.median(env[a:b])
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

    # Pitch as it opens against pitch once steady, on the strongest tone alone.
    f0 = max(partials, key=lambda p: p["level"])["hz"]
    band = signal.sosfiltfilt(signal.butter(2, [f0 * 0.88, f0 * 1.12], btype="band", fs=sr, output="sos"), x)
    inst = np.diff(np.unwrap(np.angle(signal.hilbert(band)))) * sr / (2 * np.pi)
    i0 = int(began * sr)
    early, late = np.median(inst[i0:i0 + int(0.010 * sr)]), np.median(inst[a:b])
    rise = 1200 * np.log2(late / early) if early > 0 and late > 0 else 0.0

    # Breath: what is left when the tones are taken out.
    spec = np.fft.rfft(x[a:b])
    f = np.fft.rfftfreq(b - a, 1 / sr)
    total = np.sum(np.abs(spec) ** 2)
    for p in partials:
        spec[(f > p["hz"] * 0.97) & (f < p["hz"] * 1.03)] = 0
    breath = float(np.sqrt(np.sum(np.abs(spec) ** 2) / total))

    return {"partials": partials, "openS": round(float(opened - began), 3), "riseCents": round(float(rise)),
            "breathLevel": round(breath, 2)}


# --- hiss ------------------------------------------------------------------------------
def measure_hiss(x, sr):
    """Standing steam: the band it fills, at 6 dB below its peak."""
    if _quiet(x):
        raise NoSignal("no hiss found: the stretch is silent")
    freqs, power = signal.welch(x.astype(np.float64), sr, nperseg=min(4096, len(x)))
    centres, smooth = _third_octave(freqs, power, hi=20000.0)
    db = 10 * np.log10(np.maximum(smooth, 1e-30))
    i = int(np.argmax(db))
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
                "  (level of the 250-5000 Hz band; the gap that repeats, then the median gap between peaks)",
                "tone bands (spectrum while a beat sounds, less the spectrum between beats, smoothed to a third of an octave):"]
        out += [f"  {b['hz']} Hz, Q {b['q']}, level {b['level']}" for b in m["bands"]]
        out += [f"attack: {m['attackS']} s (10% to 90% of the peak, on the average of all beats)",
                f"decay: {m['decayS']} s to fall 20 dB (straight line through the average beat's level in dB)",
                f"unevenness: {m['unevenness']} (beats folded {6 if cylinders == 3 else 4} to a turn; strongest place over the rest, less 1)"]
    elif part == "whistle":
        out += ["tones (peaks of the steady middle's spectrum, above 150 Hz, 15 dB clear of the noise around them, within 30 dB of the strongest):"]
        out += [f"  {p['hz']} Hz, level {p['level']}" for p in m["partials"]]
        out += [f"opens in: {m['openS']} s (10% to 90% of its steady level)",
                f"pitch rise: {m['riseCents']} cents (strongest tone, its first 10 ms against its steady pitch)",
                f"breath: {m['breathLevel']} (what is left with the tones taken out, over the whole)"]
    else:
        out += [f"hiss band: {m['lowHz']} to {m['highHz']} Hz (6 dB below the peak of the spectrum, smoothed to a third of an octave)"]
    return "\n".join(out)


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
    ap.add_argument("--source", help="source.json: where the recording came from")
    ap.add_argument("--out", help="write the draft part here")
    ap.add_argument("--spectrogram", help="save a picture of the stretch here, with what was measured drawn on it")
    args = ap.parse_args(argv)
    try:
        try:
            x, sr = load(args.audio)
        except Exception as e:
            raise NoSignal(f"cannot read {args.audio}: {e}") from None
        to_s = args.to_s if args.to_s is not None else round(len(x) / sr, 3)
        x = x[int(args.from_s * sr):int(to_s * sr)]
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
    if args.spectrogram:
        spectrogram(x, sr, args.spectrogram, args.from_s, args.part, m)
    if args.out:
        source = json.loads(Path(args.source).read_text()) if args.source else {"site": "unknown", "id": "unknown"}
        from_s = int(args.from_s) if float(args.from_s).is_integer() else args.from_s
        Path(args.out).write_text(json.dumps(draft_part(args.part, m, source, from_s, to_s), indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
