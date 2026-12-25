#!/usr/bin/env python3
"""Compare two rendered sounds (the .wav files tools/voice-render.sh saves) and say how much they differ.

  uv run tools/same-sound.py <a.wav> <b.wav>

Two renders PASS when they have the same length and format, no sample differs by more than one
step, and at most 0.5% of the samples differ at all; otherwise it prints how many samples differ
and the largest difference and exits 1.

Why not byte for byte: in the baseline, four of the eight renders differed between runs of
unchanged code in 1 to 215 samples out of 264,600 or more, every one by a single step (1/32767),
scattered: rounding noise in Chrome's offline render, not a real difference.
"""
import argparse
import array
import sys
import wave

STEP = 1
MOST = 0.005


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('a')
    parser.add_argument('b')
    args = parser.parse_args()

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
    print(f'{"PASS" if ok else "FAIL"}: {differing} of {total} samples differ ({share:.6g}); '
          f'the largest difference is {largest}')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
