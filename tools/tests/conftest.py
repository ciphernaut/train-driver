import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))      # tools/, so the tests can import measure_voice
