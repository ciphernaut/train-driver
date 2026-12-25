# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""Compare two pictures (the .png files tools/shot.sh saves) and say how much they differ.

  uv run tools/same-picture.py <a.png> <b.png> [--most <share>]

Prints the share of pixels that differ by more than 2 in 255, and the largest difference, and
exits 1 if that share is above --most (default 0: any such pixel fails). Small differences can
come from the encoder alone; tools/baseline.sh keeps how much is allowed in most.txt.
"""
import argparse
import math
import sys

import numpy as np
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('a')
parser.add_argument('b')
parser.add_argument('--most', type=float, default=0, help='the share of differing pixels allowed')
args = parser.parse_args()
if not math.isfinite(args.most):
    parser.error('--most must be a finite number')

a = np.asarray(Image.open(args.a).convert('RGB'), dtype=np.int16)
b = np.asarray(Image.open(args.b).convert('RGB'), dtype=np.int16)
if a.shape != b.shape:
    print(f'pictures differ in size: {a.shape} against {b.shape}')
    sys.exit(1)
diff = np.abs(a - b).max(axis=2)          # the worst of a pixel's three channels
share = float((diff > 2).mean())
largest = int(diff.max())
print(f'{share:.6g} of pixels differ by more than 2 in 255; the largest difference is {largest}')
sys.exit(1 if share > args.most else 0)
