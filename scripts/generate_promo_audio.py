"""Synthesize a clean modern electronic product-launch soundtrack + synced UI SFX (28s stereo WAV) for ThreadDock."""

from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
DURATION = 28.0


def _midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def _soft_pad_chord(
    freqs: list[float],
    dur: float,
    amp: float = 0.16,
    attack: float = 0.25,
    release: float = 0.45,
) -> tuple[np.ndarray, np.ndarray]:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    for idx, f in enumerate(freqs):
        detune = 1.0 + (0.0024 if idx % 2 == 0 else -0.0024)
        sig_l = (
            0.70 * np.sin(2.0 * np.pi * f * t)
            + 0.22 * np.sin(2.0 * np.pi * (f * 2.0) * t + 0.3)
            + 0.08 * np.sin(2.0 * np.pi * (f * 3.0) * t + 0.8)
        )
        sig_r = (
            0.70 * np.sin(2.0 * np.pi * (f * detune) * t + 0.15)
            + 0.22 * np.sin(2.0 * np.pi * (f * detune * 2.0) * t + 0.5)
            + 0.08 * np.sin(2.0 * np.pi * (f * detune * 3.0) * t + 1.0)
        )
        lfo = 0.90 + 0.10 * np.sin(2.0 * np.pi * 0.55 * t + idx)
        left += sig_l * lfo
        right += sig_r * lfo

    left /= max(len(freqs), 1)
    right /= max(len(freqs), 1)

    env = np.ones(n, dtype=np.float64)
    a_n = min(int(attack * SR), n // 2)
    r_n = min(int(release * SR), n // 2)
    if a_n > 0:
        env[:a_n] = 0.5 * (1.0 - np.cos(np.pi * np.arange(a_n) / a_n))
    if r_n > 0:
        env[-r_n:] = 0.5 * (1.0 + np.cos(np.pi * np.arange(r_n) / r_n))

    return left * env * amp, right * env * amp


def _pluck_note(freq: float, dur: float, amp: float = 0.10) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    tone = (
        0.75 * np.sin(2.0 * np.pi * freq * t)
        + 0.25 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t * 14.0)
    )
    env = np.exp(-t * 7.2) * np.minimum(1.0, t / 0.008)
    return tone * env * amp


def _soft_kick(amp: float = 0.22) -> np.ndarray:
    n = int(0.18 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    freq = 48.0 + 96.0 * np.exp(-t * 36.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 18.0) * np.minimum(1.0, t / 0.003)
    return np.sin(phase) * env * amp


def _soft_hat(rng: np.random.Generator, amp: float = 0.028) -> np.ndarray:
    n = int(0.055 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = rng.standard_normal(n)
    hp = np.diff(noise, prepend=0.0)
    hp = np.diff(hp, prepend=0.0)
    env = np.exp(-t * 82.0)
    return hp * env * amp


def _scroll_tick(freq: float = 420.0, amp: float = 0.055) -> np.ndarray:
    n = int(0.028 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.sin(2.0 * np.pi * freq * t) + 0.35 * np.sin(2.0 * np.pi * freq * 1.9 * t)
    return sig * np.exp(-t * 120.0) * np.minimum(1.0, t / 0.002) * amp


def _whoosh(rng: np.random.Generator, dur: float = 0.65, f_start: float = 240.0, f_end: float = 820.0) -> tuple[np.ndarray, np.ndarray]:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f_sweep = f_start + (f_end - f_start) * (t / dur) ** 1.35
    phase = 2.0 * np.pi * np.cumsum(f_sweep) / SR
    shimmer = (0.55 * np.sin(phase) + 0.25 * np.sin(phase * 1.5)) * 0.11
    bell = np.sin(np.pi * t / dur) ** 1.6

    noise = rng.standard_normal(n)
    kernel = np.ones(12) / 12.0
    air = np.convolve(noise, kernel, mode="same") * 0.05 * bell

    pan_l = np.cos(0.5 * np.pi * (t / dur))
    pan_r = np.sin(0.5 * np.pi * (t / dur))
    core = shimmer * bell + air
    return core * (0.45 + 0.55 * pan_l), core * (0.45 + 0.55 * pan_r)


def _ui_click(pitch: float = 1150.0, amp: float = 0.14) -> np.ndarray:
    n = int(0.045 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.sin(2.0 * np.pi * pitch * t) + 0.45 * np.sin(2.0 * np.pi * (pitch * 2.0) * t)
    return sig * np.exp(-t * 95.0) * amp


def _shield_chime() -> tuple[np.ndarray, np.ndarray]:
    n = int(1.05 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sub = np.sin(2.0 * np.pi * (92.0 - 28.0 * (t / 1.05)) * t) * np.exp(-t * 4.5) * 0.20
    chime = (
        0.5 * np.sin(2.0 * np.pi * _midi_to_hz(72) * t)
        + 0.35 * np.sin(2.0 * np.pi * _midi_to_hz(79) * t)
        + 0.25 * np.sin(2.0 * np.pi * _midi_to_hz(83) * t)
    ) * np.exp(-t * 3.8) * np.minimum(1.0, t / 0.015) * 0.15
    return sub + chime, sub + chime * 0.94


def _outro_resolve() -> tuple[np.ndarray, np.ndarray]:
    notes = [_midi_to_hz(m) for m in (60, 64, 67, 71, 74, 79)]
    n = int(3.2 * SR)
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    for i, f in enumerate(notes):
        offset = int(i * 0.070 * SR)
        seg = _pluck_note(f, 2.7, amp=0.095)
        end = min(n, offset + len(seg))
        pan = i / max(len(notes) - 1, 1)
        left[offset:end] += seg[: end - offset] * (1.0 - 0.35 * pan)
        right[offset:end] += seg[: end - offset] * (0.65 + 0.35 * pan)
    return left, right


def _mix_in(
    buf_l: np.ndarray,
    buf_r: np.ndarray,
    start_s: float,
    seg_l: np.ndarray,
    seg_r: np.ndarray | None = None,
) -> None:
    if seg_r is None:
        seg_r = seg_l
    i0 = int(start_s * SR)
    if i0 < 0 or i0 >= len(buf_l):
        return
    i1 = min(len(buf_l), i0 + len(seg_l))
    buf_l[i0:i1] += seg_l[: i1 - i0]
    buf_r[i0:i1] += seg_r[: i1 - i0]


def build_audio(out_path: Path) -> None:
    rng = np.random.default_rng(77)
    total_samples = int(DURATION * SR)
    left = np.zeros(total_samples, dtype=np.float64)
    right = np.zeros(total_samples, dtype=np.float64)

    # Warm SaaS chord progression: Am9 -> Fmaj7 -> Cmaj9 -> G6 -> Am9 -> Fmaj7 -> Cmaj9
    chords = [
        (0.0, 4.3, [45, 52, 57, 60, 64, 71], 0.13),
        (4.2, 5.7, [41, 48, 53, 57, 60, 64], 0.18),
        (9.8, 5.5, [48, 55, 60, 64, 67, 74], 0.18),
        (15.2, 5.5, [43, 50, 55, 59, 64, 67], 0.18),
        (20.6, 3.9, [45, 52, 57, 60, 64, 71], 0.17),
        (24.4, 3.6, [48, 55, 60, 64, 67, 74], 0.19),
    ]
    for start_s, dur_s, midis, amp in chords:
        cl, cr = _soft_pad_chord([_midi_to_hz(m) for m in midis], dur_s, amp=amp)
        _mix_in(left, right, start_s, cl, cr)

    # 122 BPM subtle electronic groove starting right at Hero Reveal (4.20s)
    step_dur = 60.0 / 122.0 / 2.0  # eighth-note pulse (~0.2459s)
    kick = _soft_kick(0.21)
    arp_notes = [64, 67, 71, 72, 74, 72, 71, 67]
    t_cur = 4.20
    step = 0
    while t_cur < 24.4:
        if step % 2 == 0:
            _mix_in(left, right, t_cur, kick, kick)
        else:
            hat = _soft_hat(rng, 0.026)
            _mix_in(left, right, t_cur, hat * 0.9, hat * 1.1)

        if step % 2 == 0 or step % 4 == 3:
            note_hz = _midi_to_hz(arp_notes[step % len(arp_notes)])
            plk = _pluck_note(note_hz, 0.44, amp=0.054)
            pan = 0.35 if step % 2 == 0 else 0.65
            _mix_in(left, right, t_cur, plk * (1.0 - pan * 0.4), plk * (0.6 + pan * 0.4))

        t_cur += step_dur
        step += 1

    # Synced UI SFX matching visual storyboard cues:
    # 0.2s..3.8s: endless scroll friction ticks
    t_tick = 0.35
    tick_idx = 0
    while t_tick < 3.65:
        pitch = 380.0 + (tick_idx % 5) * 45.0
        tk = _scroll_tick(pitch, amp=0.048)
        pan_l = 0.7 if tick_idx % 2 == 0 else 0.5
        _mix_in(left, right, t_tick, tk * pan_l, tk * (1.2 - pan_l))
        t_tick += 0.22 if t_tick < 2.2 else 0.14
        tick_idx += 1

    # 3.6s..4.2s: rising hero transition whoosh
    wl, wr = _whoosh(rng, dur=0.65, f_start=260.0, f_end=920.0)
    _mix_in(left, right, 3.60, wl, wr)

    # 4.25s: Alt+Shift+D double-tap + Side Panel glide
    _mix_in(left, right, 4.25, _ui_click(980.0, 0.12))
    _mix_in(left, right, 4.33, _ui_click(1260.0, 0.14))
    w_panel_l, w_panel_r = _whoosh(rng, dur=0.45, f_start=300.0, f_end=720.0)
    _mix_in(left, right, 4.40, w_panel_l * 0.75, w_panel_r * 0.75)

    # 6.20s: TOC click + 6.45s bright jump confirmation chime
    _mix_in(left, right, 6.20, _ui_click(1180.0, 0.16))
    _mix_in(left, right, 6.45, _pluck_note(_midi_to_hz(79), 0.75, 0.09), _pluck_note(_midi_to_hz(84), 0.75, 0.08))

    # 9.80s: Folders swoosh + 3-note ascending dock triad (10.60, 10.90, 11.20)
    w2l, w2r = _whoosh(rng, dur=0.55, f_start=250.0, f_end=780.0)
    _mix_in(left, right, 9.80, w2l * 0.85, w2r * 0.85)
    _mix_in(left, right, 10.60, _pluck_note(_midi_to_hz(72), 0.55, 0.085))
    _mix_in(left, right, 10.90, _pluck_note(_midi_to_hz(76), 0.55, 0.085))
    _mix_in(left, right, 11.20, _pluck_note(_midi_to_hz(79), 0.70, 0.095))

    # 15.20s: Export swoosh + 16.90s Copy Markdown click + 17.15s sparkle
    w3l, w3r = _whoosh(rng, dur=0.55, f_start=280.0, f_end=840.0)
    _mix_in(left, right, 15.20, w3l * 0.85, w3r * 0.85)
    _mix_in(left, right, 16.90, _ui_click(1240.0, 0.16))
    _mix_in(left, right, 17.15, _pluck_note(_midi_to_hz(76), 0.55, 0.07), _pluck_note(_midi_to_hz(83), 0.65, 0.08))

    # 20.60s / 20.80s: Privacy Bento warm shield chime
    sh_l, sh_r = _shield_chime()
    _mix_in(left, right, 20.65, sh_l, sh_r)

    # 24.40s: Outro major-9 resolution
    out_l, out_r = _outro_resolve()
    _mix_in(left, right, 24.40, out_l, out_r)

    # Global fade-in (0.12s) and smooth fade-out (0.85s) + soft limiter
    fade_in = int(0.12 * SR)
    fade_out = int(0.85 * SR)
    left[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    right[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    left[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)
    right[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

    left = np.tanh(left * 1.12) * 0.90
    right = np.tanh(right * 1.12) * 0.90

    stereo = np.empty((total_samples, 2), dtype=np.int16)
    stereo[:, 0] = np.clip(left * 32767.0, -32767.0, 32767.0).astype(np.int16)
    stereo[:, 1] = np.clip(right * 32767.0, -32767.0, 32767.0).astype(np.int16)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(stereo.tobytes())


if __name__ == "__main__":
    target = Path(__file__).resolve().parent.parent / "promo" / "threaddock_soundtrack.wav"
    build_audio(target)
    print(f"Generated audio: {target}")
