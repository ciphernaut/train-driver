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


def chuffs(sr=44100, rate=5.0, bands=((400, 1.0), (1800, 0.4)), decay20=0.08, secs=6.0, uneven=0.2, seed=1, gaps=None, q=4,
           attack=0.005, floor_db=-30):
    """Exhaust beats: bursts of band-passed noise every 1/rate s, rising in 5 ms and falling 20 dB
    in decay20 s, every fourth one (1 + uneven) louder, over steady noise 30 dB below the beats.
    `gaps` (seconds, repeated in turn) spaces the beats unevenly instead."""
    rng = np.random.default_rng(seed)
    n = int(sr * secs)
    tone = np.zeros(n)
    for hz, level in bands:
        b, a = signal.iirpeak(hz, q, fs=sr)                       # peak gain 1, so `level` is the band's peak level;
        # at Q 4 two bands are two humps; at Q 1.5 the second is only a shoulder on the first
        tone += level * signal.lfilter(b, a, rng.standard_normal(n))
    env = np.zeros(n)
    t = np.arange(int(sr * 1.5)) / sr
    shape = np.where(t < attack, t / attack, 10 ** (-(t - attack) / decay20))    # a straight rise, so 10% to 90% takes 0.8 of it
    times = np.arange(0.2, secs - 0.05, 1 / rate)
    if gaps:
        times = 0.2 + np.concatenate([[0], np.cumsum(np.resize(gaps, 4000))])
        times = times[times < secs - 0.05]
    for k, at in enumerate(times):
        i = int(at * sr)
        m = min(len(shape), n - i)
        env[i:i + m] += shape[:m] * (1 + uneven if k % 4 == 0 else 1)
    x = tone * env
    floor = rng.standard_normal(n)
    x += floor * (np.sqrt(np.mean((tone * shape.max()) ** 2)) / np.sqrt(np.mean(floor ** 2))) * 10 ** (floor_db / 20)
    return (0.5 * x / np.abs(x).max()).astype(np.float32)


def chime(sr=44100, partials=((440, 1.0), (554, 0.7), (659, 0.5)), open_s=0.12, rise_cents=80, secs=2.0, breath=0.15, seed=2, rise_s=None):
    """A chime whistle: steady tones that open in open_s (10% to 90% of level) and start
    rise_cents flat, with a breath of noise through them. The pitch climbs for as long as
    the level does, or for rise_s if that is given."""
    rng = np.random.default_rng(seed)
    n = int(sr * secs)
    t = np.arange(n) / sr
    ramp = open_s / 0.8                                            # linear 0..1, so 10%..90% takes open_s
    level = np.clip(t / ramp, 0, 1) * np.clip((secs - t) / 0.2, 0, 1)
    cents = -rise_cents * np.clip(1 - t / (rise_s or ramp), 0, 1)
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


def test_a_band_that_is_only_a_shoulder_is_found():
    # Broad bands, as real exhausts have: the upper one makes no hump of its own, only a shoulder.
    m = measure_exhaust(chuffs(q=1.5, secs=10), 44100)
    assert abs(m["bands"][0]["hz"] / 400 - 1) < 0.10 and m["bands"][0]["level"] == 1
    assert abs(m["bands"][0]["q"] / 1.5 - 1) < 0.3
    high = [b for b in m["bands"][1:] if abs(b["hz"] / 1800 - 1) < 0.15]
    assert high and abs(high[0]["level"] - 0.4) < 0.15 and abs(high[0]["q"] / 1.5 - 1) < 0.4


def test_one_band_is_not_split_into_several():
    m = measure_exhaust(chuffs(bands=((700, 1.0),), q=1.5, secs=10, uneven=0.0), 44100)
    assert len(m["bands"]) == 1 and abs(m["bands"][0]["hz"] / 700 - 1) < 0.10 and abs(m["bands"][0]["q"] / 1.5 - 1) < 0.3


def test_a_slow_attack_is_read_in_full():
    # A beat that takes 80 ms to come up: 64 ms from 10% to 90%. The tool once looked only 30 ms back.
    m = measure_exhaust(chuffs(rate=2.0, attack=0.08, decay20=0.12, secs=12), 44100)
    assert abs(m["attackS"] / 0.064 - 1) < 0.25
    m = measure_exhaust(chuffs(rate=1.5, attack=0.15, decay20=0.14, secs=16), 44100)
    assert abs(m["attackS"] / 0.12 - 1) < 0.25


def test_a_sharp_attack_is_still_sharp_over_a_loud_background():
    # Background only 12 dB under the beats: a tenth of the peak is below it, and is never reached.
    m = measure_exhaust(chuffs(floor_db=-12, secs=10), 44100)
    assert 0.002 < m["attackS"] < 0.012


def test_uneven_gaps_do_not_spoil_the_tone_or_the_rate():
    # As the game plays them: beats that fall on frames of 1/60 s, so the gaps are 8, 7, 8, 8, 7, 8 frames.
    frames = [8, 7, 8, 8, 7, 8]
    m = measure_exhaust(chuffs(gaps=[f / 60 for f in frames], decay20=0.05, secs=8), 44100)
    assert abs(m["beatsPerS"] / (60 * len(frames) / sum(frames)) - 1) < 0.01      # the mean rate, not the commonest gap
    assert abs(m["bands"][0]["hz"] / 400 - 1) < 0.10 and m["bands"][0]["level"] == 1
    assert any(abs(b["hz"] / 1800 - 1) < 0.10 for b in m["bands"][1:])
    assert abs(m["decayS"] / 0.05 - 1) < 0.25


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
    for few in (13, 2000):                                         # a handful of samples is nothing to measure
        for fn in (measure_exhaust, measure_whistle, measure_hiss):
            with pytest.raises(NoSignal):
                fn(chuffs()[:few], 44100)


def test_a_whistle_already_sounding_when_the_stretch_begins_is_refused():
    # Its opening is not there to be measured; a wrong opening must not be written down as measured.
    x = chime()
    for late in (0.05, 0.3):
        with pytest.raises(NoSignal, match="already"):
            measure_whistle(x[int(late * 44100):], 44100)


# --- whistle and hiss ----------------------------------------------------------------
def test_whistle_is_recovered():
    m = measure_whistle(chime(), 44100)
    assert len(m["partials"]) >= 3
    for got, want in zip(m["partials"][:3], (440, 554, 659)):
        assert abs(got["hz"] / want - 1) < 0.005
    assert [p["level"] for p in m["partials"][:3]][0] == 1
    assert abs(m["partials"][1]["level"] - 0.7) < 0.1 and abs(m["partials"][2]["level"] - 0.5) < 0.1
    assert abs(m["openS"] - 0.12) < 0.012 and abs(m["riseCents"] - 80) < 25 and len(m["partials"]) <= 8
    assert 0.02 < m["breathLevel"] < 0.6


def test_pitch_rise_is_read_through_the_breath():
    # The climb is read when the whistle is a tenth open: nine tenths of 80 cents is still to come.
    for seed, breath in ((2, 0.15), (5, 0.4), (6, 0.4), (7, 0.6)):
        m = measure_whistle(chime(breath=breath, seed=seed), 44100)
        assert abs(m["riseCents"] - 72) < 12, (seed, breath, m["riseCents"])
    assert abs(measure_whistle(chime(rise_cents=200, open_s=0.2, breath=0.4), 44100)["riseCents"] - 180) < 20


def test_a_pitch_that_climbs_long_after_the_whistle_is_open():
    # As a real one does: open in a twentieth of a second, but two tones flat and a good third of a second climbing.
    m = measure_whistle(chime(partials=((834, 1.0), (1667, 0.16), (2511, 0.13)), open_s=0.04, rise_cents=200, rise_s=0.4, breath=0.25), 44100)
    assert abs(m["openS"] - 0.04) < 0.015
    assert abs(m["riseCents"] - 197) < 20 and abs(m["riseS"] - 0.395) < 0.06
    assert abs(m["partials"][0]["hz"] / 834 - 1) < 0.005


def test_a_stretch_that_ends_while_the_whistle_still_sounds_is_measured():
    # Silence, then a whistle, and the stretch stops in the middle of it (the driver went on to play
    # with the valve), wherever in the wave the cut happens to fall.
    whole = np.concatenate([np.zeros(11025, np.float32), chime(partials=((834, 1.0),), breath=0.05, secs=3.0)])
    for cut in range(70560, 70560 + 53, 4):                         # across one whole wave of the tone
        m = measure_whistle(whole[:cut], 44100)
        assert abs(m["partials"][0]["hz"] / 834 - 1) < 0.005 and abs(m["openS"] - 0.12) < 0.03


def test_a_chime_of_notes_a_tone_apart_is_tracked_on_one_note_not_its_neighbour():
    # Six bells as close as a tone: the climb of the strongest must not be read off the bell below it
    # (which lies within a fifth), whichever of six equals the spectrum calls the strongest.
    notes = (724.4, 569.1, 475.7, 403.4, 350.2, 309.4)
    for seed in (2, 3, 4):
        for strongest in (0, 4, 5):
            partials = tuple((hz, 1.0 if i == strongest else 0.97) for i, hz in enumerate(notes))
            m = measure_whistle(chime(partials=partials, open_s=0.072, rise_cents=113, rise_s=0.151, breath=0.2, seed=seed), 44100)
            assert len(m["partials"]) == 6
            assert abs(m["riseCents"] - 106) < 25 and abs(m["riseS"] - 0.142) < 0.05, (seed, strongest, m["riseCents"], m.get("riseS"))


def test_a_pitch_that_climbs_with_the_level_says_how_long():
    m = measure_whistle(chime(), 44100)                            # 80 cents over a ramp of 0.15 s, read from a tenth open
    assert abs(m["riseS"] - 0.135) < 0.03


def test_a_pure_whistle_has_little_breath_and_no_rise():
    m = measure_whistle(chime(partials=((800, 1.0),), rise_cents=0, breath=0.0), 44100)
    assert len(m["partials"]) == 1 and abs(m["partials"][0]["hz"] / 800 - 1) < 0.005
    assert abs(m["riseCents"]) < 10 and m["breathLevel"] < 0.05 and "riseS" not in m


def test_a_hiss_that_runs_off_the_edge_of_the_recording_has_no_band():
    # Steam that is still loud where the recording stops (22 kHz here, lower in an mp3) has an edge nobody measured.
    rng = np.random.default_rng(5)
    white = (0.2 * rng.standard_normal(3 * 44100)).astype(np.float32)
    above = signal.sosfilt(signal.butter(4, 4000, btype="high", fs=44100, output="sos"), white).astype(np.float32)
    below = signal.sosfilt(signal.butter(4, 2000, btype="low", fs=44100, output="sos"), white).astype(np.float32)
    for x in (white, above, below):
        with pytest.raises(NoSignal, match="edge"):
            measure_hiss(x, 44100)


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


def test_cli_on_a_very_short_stretch_exits_1_without_traceback(tmp_path):
    sf.write(tmp_path / "c.wav", chuffs(), 44100)
    for part in ("exhaust", "whistle", "hiss"):
        r = run(tmp_path / "c.wav", "--part", part, "--from", 1, "--to", 1.0003)
        assert r.returncode == 1 and "Traceback" not in r.stderr and r.stderr.strip() and r.stdout.strip() == "", (part, r.stderr)


def test_cli_on_a_missing_or_broken_file_exits_1_without_traceback(tmp_path):
    (tmp_path / "junk.wav").write_bytes(b"not audio at all")
    for path in (tmp_path / "gone.wav", tmp_path / "junk.wav"):
        r = run(path, "--part", "exhaust")
        assert r.returncode == 1 and "Traceback" not in r.stderr and r.stderr.strip()


# --- comparing our own sound with an entry -------------------------------------------
from measure_voice import compare  # noqa: E402

ENTRY_EXHAUST = {"bands": [{"hz": 400, "q": 1.5, "level": 1}, {"hz": 1800, "q": 1.0, "level": 0.4}],
                 "attackS": 0.006, "decayS": 0.08, "atBeatsPerS": 5, "unevenness": 0.2}


def row(rows, name):
    return next(r for r in rows if r["name"] == name)


def test_compare_exhaust_band_by_band():
    ours = {"beatsPerS": 10.0, "bands": [{"hz": 440, "q": 1.5, "level": 1}], "attackS": 0.006, "decayS": 0.05,
            "atBeatsPerS": 10.0, "unevenness": 0.25}
    rows = compare("exhaust", ENTRY_EXHAUST, ours)
    assert row(rows, "bands[0].hz") == {"name": "bands[0].hz", "want": 400, "got": 440, "diff": 10.0, "unit": "%"}
    assert row(rows, "bands[1].hz")["got"] is None and row(rows, "bands[1].hz")["diff"] is None   # ours has no such band
    d = row(rows, "decayS")                                        # the entry's decay, at the rate ours was beating
    assert d["want"] == 0.04 and d["got"] == 0.05 and d["diff"] == 25.0
    assert row(rows, "attackS")["want"] == 0.003 and row(rows, "attackS")["diff"] == 100.0   # likewise the attack
    assert row(rows, "unevenness")["diff"] == 0.05 and row(rows, "unevenness")["unit"] == ""


def test_compare_scales_a_borrowed_voice():
    ours = {"beatsPerS": 5.0, "bands": [{"hz": 480, "q": 1.5, "level": 1}], "attackS": 0.006, "decayS": 0.08,
            "atBeatsPerS": 5.0, "unevenness": 0.2}
    r = row(compare("exhaust", ENTRY_EXHAUST, ours, scale=1.2), "bands[0].hz")
    assert r["want"] == 480 and r["diff"] == 0.0


def test_compare_whistle_in_cents():
    entry = {"partials": [{"hz": 440, "level": 1}, {"hz": 660, "level": 0.5}], "openS": 0.1, "riseCents": 80, "breathLevel": 0.2}
    ours = {"partials": [{"hz": 446, "level": 1}], "openS": 0.11, "riseCents": 70, "riseS": 0.1, "breathLevel": 0.25}
    rows = compare("whistle", entry, ours)
    assert not any(r["name"] == "riseS" for r in rows)             # the entry gives none, so there is nothing to set ours beside
    assert row(compare("whistle", {**entry, "riseS": 0.4}, {**ours, "riseS": 0.3}), "riseS")["diff"] == -25.0
    r = row(rows, "partials[0].hz")
    assert r["unit"] == "cents" and abs(r["diff"] - 1200 * np.log2(446 / 440)) < 0.5
    assert row(rows, "partials[1].hz")["got"] is None
    assert row(rows, "riseCents")["diff"] == -10 and row(rows, "breathLevel")["diff"] == 0.05


def test_compare_with_a_calculated_whistle_that_gives_only_its_notes():
    entry = {"partials": [{"hz": 440, "level": 1}], "calculated": {"document": "chart"}}
    ours = {"partials": [{"hz": 441, "level": 1}], "openS": 0.07, "riseCents": 110, "riseS": 0.15, "breathLevel": 0.2}
    rows = compare("whistle", entry, ours)
    assert [r["name"] for r in rows] == ["partials[0].hz", "partials[0].level"]   # nothing else to set ours beside


def test_compare_hiss():
    rows = compare("hiss", {"lowHz": 3000, "highHz": 9000}, {"lowHz": 3300, "highHz": 9000})
    assert row(rows, "lowHz")["diff"] == 10.0 and row(rows, "highHz")["diff"] == 0.0


def test_cli_above_leaves_out_a_rumble_under_the_whistle(tmp_path):
    # A diesel idling beside the engine: low noise as loud as the whistle, there before it and after.
    rng = np.random.default_rng(8)
    w = chime(partials=((834, 1.0), (1667, 0.2)), open_s=0.1, rise_cents=0, breath=0.1)
    x = np.concatenate([np.zeros(22050, np.float32), w, np.zeros(22050, np.float32)])
    rumble = signal.sosfilt(signal.butter(4, 280, btype="low", fs=44100, output="sos"), rng.standard_normal(len(x)))
    x = x + (0.25 * rumble / np.abs(rumble).max()).astype(np.float32)
    sf.write(tmp_path / "w.wav", x, 44100)
    plain = run(tmp_path / "w.wav", "--part", "whistle")
    assert plain.returncode == 1 and "already" in plain.stderr           # the rumble passes for a whistle already sounding
    r = run(tmp_path / "w.wav", "--part", "whistle", "--above", "400", "--out", tmp_path / "d.json")
    assert r.returncode == 0, r.stderr
    d = json.loads((tmp_path / "d.json").read_text())["whistle"]
    assert abs(d["partials"][0]["hz"] / 834 - 1) < 0.005 and abs(d["openS"] - 0.1) < 0.03
    assert "400" in d["measured"]["notes"]                              # and the entry says what was left out
    assert "400" in r.stdout


def test_cli_compare_reports_and_exits_0_whatever_the_differences(tmp_path):
    sf.write(tmp_path / "ours.wav", chuffs(rate=5.0, bands=((700, 1.0),), secs=8), 44100)
    entry = {"id": "x", "exhaust": {**ENTRY_EXHAUST, "measured": {"recording": "r"}}}
    (tmp_path / "entry.json").write_text(json.dumps(entry))
    r = run(tmp_path / "ours.wav", "--part", "exhaust", "--compare", tmp_path / "entry.json")
    assert r.returncode == 0, r.stderr
    assert "bands[0].hz" in r.stdout and "400" in r.stdout and "decayS" in r.stdout
    r = run(tmp_path / "ours.wav", "--part", "whistle", "--compare", tmp_path / "entry.json")
    assert r.returncode == 1 and "Traceback" not in r.stderr      # the entry has no whistle to compare with
