# /// script
# requires-python = ">=3.10"
# ///
"""Compare two rendered sounds (the .wav files tools/voice-render.sh saves) and say how much they differ.

  uv run tools/same-sound.py <a.wav> <b.wav> [--json-a <a.json> --json-b <b.json>]

Two renders PASS when they have the same length and format, no sample differs by more than one
step, and at most 0.5% of the samples differ at all. If their JSON files are given, the saved
pre-normalisation `peak` values must also agree within 0.1%: the WAV is peak-normalised, so a
change in loudness would otherwise leave every sample the same. Otherwise it prints how much they
differ (including both peaks) and exits 1.

Why not byte for byte: in the baseline, four of the eight renders differed between runs of
unchanged code in 1 to 215 samples out of 264,600 or more, every one by a single step (1/32767),
scattered: rounding noise in Chrome's offline render, not a real difference.
"""
import argparse
import array
import json
import math
import sys
import wave

STEP = 1
MOST = 0.005
PEAK_MOST = 0.001


def read(path):
    with wave.open(path, 'rb') as w:
        params = w.getparams()
        raw = w.readframes(w.getnframes())
    if params.sampwidth == 1:
        samples = [x - 128 for x in raw]
    elif params.sampwidth == 2:
        samples = array.array('h')
        samples.frombytes(raw)
        if sys.byteorder == 'big':
            samples.byteswap()
    elif params.sampwidth == 4:
        samples = array.array('i')
        samples.frombytes(raw)
        if sys.byteorder == 'big':
            samples.byteswap()
    else:
        raise ValueError(f'unsupported sample width: {params.sampwidth} bytes')
    return params, samples


def read_peak(path):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    peak = data.get('peak')
    if isinstance(peak, bool) or not isinstance(peak, (int, float)) or not math.isfinite(peak):
        raise ValueError(f'no finite peak in {path}')
    return float(peak)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('a')
    parser.add_argument('b')
    parser.add_argument('--json-a', help='the recorded render JSON, for its saved peak')
    parser.add_argument('--json-b', help='the new render JSON, for its saved peak')
    args = parser.parse_args()
    if bool(args.json_a) != bool(args.json_b):
        parser.error('give both --json-a and --json-b, or neither')

    try:
        pa, a = read(args.a)
        pb, b = read(args.b)
    except (OSError, wave.Error, ValueError) as e:
        print(f'cannot read a sound: {e}')
        return 1

    if pa[:3] != pb[:3] or len(a) != len(b):
        print(f'sounds differ in length or format: '
              f'{len(a)} samples, {pa.nchannels} channel(s), {pa.sampwidth * 8}-bit, {pa.framerate} Hz'
              f' against {len(b)} samples, {pb.nchannels} channel(s), {pb.sampwidth * 8}-bit, {pb.framerate} Hz')
        return 1

    differing = 0
    largest = 0
    for x, y in zip(a, b):
        d = abs(x - y)
        if d:
            differing += 1
            if d > largest:
                largest = d
    total = len(a)
    share = differing / total if total else 0.0
    ok = largest <= STEP and share <= MOST
    parts = [f'{differing} of {total} samples differ ({share:.6g}); the largest difference is {largest}']

    if args.json_a:
        try:
            peak_a = read_peak(args.json_a)
            peak_b = read_peak(args.json_b)
        except (OSError, ValueError, json.JSONDecodeError) as e:
            parts.append(f'cannot compare peaks: {e}')
            ok = False
        else:
            rel = abs(peak_b - peak_a) / abs(peak_a) if peak_a != 0 else (0.0 if peak_b == 0 else math.inf)
            if rel <= PEAK_MOST:
                parts.append(f'peaks {peak_a} and {peak_b}')
            else:
                parts.append(f'peaks differ by {rel * 100:.3g}%: {peak_a} recorded against {peak_b} now')
                ok = False

    print(f'{"PASS" if ok else "FAIL"}: ' + '; '.join(parts))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
