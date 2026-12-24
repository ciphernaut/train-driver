"""Tests for tools/measure_voice.py, on signals made here with known numbers.

Run: uv run --with pytest --with numpy --with scipy --with soundfile --with matplotlib \
       pytest tools/tests -q -p no:cacheprovider --basetemp=scratch/pytest
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf
from scipy import signal

from measure_voice import NoSignal, draft_part, load, measure_exhaust, measure_hiss, measure_whistle

TOOL = Path(__file__).resolve().parents[1] / "measure_voice.py"
SOURCE = {"site": "Freesound", "id": "1", "url": "https://example.invalid/1", "title": "t", "author": "a",
          "licence": "CC0 1.0", "retrieved": "2026-12-25", "file": "original"}


def chuffs(sr=44100, rate=5.0, bands=((400, 1.0), (1800, 0.4)), decay20=0.08, secs=6.0, uneven=0.2, seed=1):
    """Exhaust beats: bursts of band-passed noise every 1/rate s, rising in 5 ms and falling 20 dB
    in decay20 s, every fourth one (1 + uneven) louder, over steady noise 30 dB below the beats."""
    rng = np.random.default_rng(seed)
    n = int(sr * secs)
    tone = np.zeros(n)
    for hz, level in bands:
        b, a = signal.iirpeak(hz, 4, fs=sr)                       # peak gain 1, so `level` is the band's peak level;
        # sharp enough that two bands are two humps (at Q 1.5 the second is only a shoulder on the first)
        tone += level * signal.lfilter(b, a, rng.standard_normal(n))
    env = np.zeros(n)
    t = np.arange(int(sr * 1.5)) / sr
    shape = np.where(t < 0.005, t / 0.005, 10 ** (-(t - 0.005) / decay20))
    for k, at in enumerate(np.arange(0.2, secs - 0.05, 1 / rate)):
        i = int(at * sr)
        m = min(len(shape), n - i)
        env[i:i + m] += shape[:m] * (1 + uneven if k % 4 == 0 else 1)
    x = tone * env
    floor = rng.standard_normal(n)
    x += floor * (np.sqrt(np.mean((tone * shape.max()) ** 2)) / np.sqrt(np.mean(floor ** 2))) * 10 ** (-30 / 20)
    return (0.5 * x / np.abs(x).max()).astype(np.float32)


def chime(sr=44100, partials=((440, 1.0), (554, 0.7), (659, 0.5)), open_s=0.12, rise_cents=80, secs=2.0, breath=0.15, seed=2):
    """A chime whistle: steady tones that open in open_s (10% to 90% of level) and start
    rise_cents flat, with a breath of noise through them."""
    rng = np.random.default_rng(seed)
    n = int(sr * secs)
    t = np.arange(n) / sr
    ramp = open_s / 0.8                                            # linear 0..1, so 10%..90% takes open_s
    level = np.clip(t / ramp, 0, 1) * np.clip((secs - t) / 0.2, 0, 1)
    cents = -rise_cents * np.clip(1 - t / ramp, 0, 1)
    x = np.zeros(n)
    for hz, amp in partials:
        x += amp * np.sin(2 * np.pi * np.cumsum(hz * 2 ** (cents / 1200)) / sr)
    b, a = signal.iirpeak(partials[0][0] * 3, 0.8, fs=sr)
    x += breath * signal.lfilter(b, a, rng.standard_normal(n))
    x *= level
    return (0.5 * x / np.abs(x).max()).astype(np.float32)


def hissing(sr=44100, low=3000, high=9000, secs=3.0, seed=3):
    sos = signal.butter(4, [low, high], btype="band", fs=sr, output="sos")
    x = signal.sosfilt(sos, np.random.default_rng(seed).standard_normal(int(sr * secs)))
    return (0.3 * x / np.abs(x).max()).astype(np.float32)


def numbers(v):
    if isinstance(v, bool): return 0
    if isinstance(v, (int, float)): return 1
    if isinstance(v, dict): return sum(numbers(x) for x in v.values())
    if isinstance(v, list): return sum(numbers(x) for x in v)
    return 0


# --- exhaust ---------------------------------------------------------------------
def test_exhaust_is_recovered():
    m = measure_exhaust(chuffs(), 44100, cylinders=2)
    assert abs(m["beatsPerS"] / 5.0 - 1) < 0.03
    assert abs(m["bands"][0]["hz"] / 400 - 1) < 0.10 and m["bands"][0]["level"] == 1
    high = [b for b in m["bands"][1:] if abs(b["hz"] / 1800 - 1) < 0.10]
    assert high and abs(high[0]["level"] - 0.4) < 0.15
    assert abs(m["decayS"] / 0.08 - 1) < 0.25 and m["atBeatsPerS"] == m["beatsPerS"]
    assert abs(m["unevenness"] - 0.2) < 0.08
    assert 0.002 < m["attackS"] < 0.015
    assert len(m["bands"]) <= 4 and all(b["q"] > 0 for b in m["bands"])


def test_other_speeds_and_tones_are_recovered():
    m = measure_exhaust(chuffs(rate=2.5, bands=((700, 1.0),), decay20=0.15, secs=10, uneven=0.0), 44100)
    assert abs(m["beatsPerS"] / 2.5 - 1) < 0.03
    assert abs(m["bands"][0]["hz"] / 700 - 1) < 0.10
    assert abs(m["decayS"] / 0.15 - 1) < 0.25
    assert m["unevenness"] < 0.1


def test_48k_gives_the_same_answer():
    m = measure_exhaust(chuffs(sr=48000), 48000)
    assert abs(m["beatsPerS"] / 5.0 - 1) < 0.03 and abs(m["bands"][0]["hz"] / 400 - 1) < 0.10


def test_three_cylinders_fold_by_six():
    # every sixth beat louder: evenness is only seen when the beats are folded six to a turn
    sr, x = 44100, chuffs(rate=6.0, secs=8, uneven=0.0)
    for k, at in enumerate(np.arange(0.2, 8 - 0.05, 1 / 6.0)):
        if k % 6 == 0:
            i = int(at * sr); x[i:i + int(sr / 6.0)] *= 1.3
    assert measure_exhaust(x, sr, cylinders=3)["unevenness"] > 0.2


def test_silence_and_too_short_say_so():
    for x in (np.zeros(44100 * 3, np.float32), chuffs(secs=0.3)):
        with pytest.raises(NoSignal):
            measure_exhaust(x, 44100)
    with pytest.raises(NoSignal):
        measure_exhaust(hissing(), 44100)                          # steady noise has no beat
    with pytest.raises(NoSignal):
        measure_whistle(np.zeros(44100, np.float32), 44100)
    with pytest.raises(NoSignal):
        measure_whistle(hissing(), 44100)                          # and no tone
    with pytest.raises(NoSignal):
        measure_hiss(np.zeros(44100, np.float32), 44100)


# --- whistle and hiss ----------------------------------------------------------------
def test_whistle_is_recovered():
    m = measure_whistle(chime(), 44100)
    assert len(m["partials"]) >= 3
    for got, want in zip(m["partials"][:3], (440, 554, 659)):
        assert abs(got["hz"] / want - 1) < 0.005
    assert [p["level"] for p in m["partials"][:3]][0] == 1
    assert abs(m["partials"][1]["level"] - 0.7) < 0.1 and abs(m["partials"][2]["level"] - 0.5) < 0.1
    assert abs(m["openS"] - 0.12) < 0.03 and abs(m["riseCents"] - 80) < 25 and len(m["partials"]) <= 8
    assert 0.02 < m["breathLevel"] < 0.6


def test_a_pure_whistle_has_little_breath_and_no_rise():
    m = measure_whistle(chime(partials=((800, 1.0),), rise_cents=0, breath=0.0), 44100)
    assert len(m["partials"]) == 1 and abs(m["partials"][0]["hz"] / 800 - 1) < 0.005
    assert abs(m["riseCents"]) < 10 and m["breathLevel"] < 0.05


def test_hiss_band():
    m = measure_hiss(hissing(), 44100)
    assert abs(m["lowHz"] / 3000 - 1) < 0.15 and abs(m["highHz"] / 9000 - 1) < 0.15


# --- files, drafts and the command line ----------------------------------------------
def test_load_averages_stereo(tmp_path):
    x = chuffs(secs=2)
    sf.write(tmp_path / "st.wav", np.column_stack([x, -x * 0.5]), 44100)
    y, sr = load(tmp_path / "st.wav")
    assert sr == 44100 and y.ndim == 1 and len(y) == len(x)
    assert np.allclose(y, x * 0.25, atol=1e-3)


def test_mp3_is_read(tmp_path):
    sf.write(tmp_path / "c.mp3", chuffs(), 44100)
    y, sr = load(tmp_path / "c.mp3")
    assert abs(measure_exhaust(y, sr)["beatsPerS"] / 5.0 - 1) < 0.03


def test_draft_names_its_recording():
    d = draft_part("exhaust", measure_exhaust(chuffs(), 44100), SOURCE, 1.0, 5.5)
    assert d["exhaust"]["measured"] == {"recording": "freesound-1", "fromS": 1.0, "toS": 5.5, "notes": ""}
    assert d["recordings"]["freesound-1"]["licence"] == "CC0 1.0" and "id" not in d["recordings"]["freesound-1"]
    assert "beatsPerS" not in d["exhaust"] and d["exhaust"]["atBeatsPerS"] > 0


def test_draft_stays_small():
    parts = [draft_part("exhaust", measure_exhaust(chuffs(), 44100), SOURCE, 0, 6)["exhaust"],
             draft_part("whistle", measure_whistle(chime(), 44100), SOURCE, 0, 2)["whistle"],
             draft_part("hiss", measure_hiss(hissing(), 44100), SOURCE, 0, 3)["hiss"]]
    assert sum(numbers(p) for p in parts) <= 60


def run(*args):
    return subprocess.run([sys.executable, str(TOOL), *map(str, args)], capture_output=True, text=True)


def test_stereo_file_and_cli(tmp_path):
    x = chuffs(secs=8)
    sf.write(tmp_path / "st.wav", np.column_stack([x, x]), 44100)
    (tmp_path / "source.json").write_text(json.dumps(SOURCE))
    r = run(tmp_path / "st.wav", "--part", "exhaust", "--from", 1, "--to", 7.5, "--source", tmp_path / "source.json",
            "--out", tmp_path / "draft.json", "--spectrogram", tmp_path / "ex.png")
    assert r.returncode == 0, r.stderr
    d = json.loads((tmp_path / "draft.json").read_text())
    assert d["exhaust"]["measured"]["recording"] == "freesound-1"
    assert d["exhaust"]["measured"]["fromS"] == 1 and d["exhaust"]["measured"]["toS"] == 7.5
    assert d["recordings"]["freesound-1"]["licence"] == "CC0 1.0"
    assert abs(d["exhaust"]["atBeatsPerS"] / 5.0 - 1) < 0.03
    assert (tmp_path / "ex.png").stat().st_size > 5000
    assert "beats" in r.stdout and "5." in r.stdout                # the report says what it found, and how


def test_cli_on_silence_exits_1_without_traceback(tmp_path):
    sf.write(tmp_path / "quiet.wav", np.zeros(44100 * 2, np.float32), 44100)
    for part in ("exhaust", "whistle", "hiss"):
        r = run(tmp_path / "quiet.wav", "--part", part)
        assert r.returncode == 1 and "Traceback" not in r.stderr and r.stderr.strip() and r.stdout.strip() == ""


def test_cli_on_a_missing_or_broken_file_exits_1_without_traceback(tmp_path):
    (tmp_path / "junk.wav").write_bytes(b"not audio at all")
    for path in (tmp_path / "gone.wav", tmp_path / "junk.wav"):
        r = run(path, "--part", "exhaust")
        assert r.returncode == 1 and "Traceback" not in r.stderr and r.stderr.strip()
