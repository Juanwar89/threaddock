"""Generate crisp PNG icons for ThreadDock using pure Python (no Pillow required)."""

from __future__ import annotations

import math
import os
import struct
import zlib
from pathlib import Path


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    chunk = chunk_type + data
    return (
        struct.pack(">I", len(data))
        + chunk
        + struct.pack(">I", zlib.crc32(chunk) & 0xFFFFFFFF)
    )


def _encode_png(width: int, height: int, pixels: list[tuple[int, int, int, int]]) -> bytes:
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        row_start = y * width
        for x in range(width):
            r, g, b, a = pixels[row_start + x]
            raw.extend((r, g, b, a))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", idat)
        + _png_chunk(b"IEND", b"")
    )


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _clamp01(v: float) -> float:
    return max(0.0, min(1.0, v))


def _blend(
    bg: tuple[int, int, int, int], fg: tuple[int, int, int, int]
) -> tuple[int, int, int, int]:
    fa = fg[3] / 255.0
    ba = bg[3] / 255.0
    out_a = fa + ba * (1.0 - fa)
    if out_a <= 0:
        return (0, 0, 0, 0)
    r = int((fg[0] * fa + bg[0] * ba * (1.0 - fa)) / out_a)
    g = int((fg[1] * fa + bg[1] * ba * (1.0 - fa)) / out_a)
    b = int((fg[2] * fa + bg[2] * ba * (1.0 - fa)) / out_a)
    return (r, g, b, int(out_a * 255))


def _box_sdf(
    px: float, py: float, cx: float, cy: float, half_w: float, half_h: float, radius: float
) -> float:
    dx = abs(px - cx) - (half_w - radius)
    dy = abs(py - cy) - (half_h - radius)
    qx = max(dx, 0.0)
    qy = max(dy, 0.0)
    return math.hypot(qx, qy) + min(max(dx, dy), 0.0) - radius


def render_icon(size: int) -> bytes:
    """Render a crisp anti-aliased ThreadDock icon at `size x size`."""
    pixels: list[tuple[int, int, int, int]] = []
    aa = 1.6 / size

    for y in range(size):
        for x in range(size):
            acc_r = acc_g = acc_b = acc_a = 0.0
            for sy in (0.25, 0.75):
                for sx in (0.25, 0.75):
                    nx = ((x + sx) / size) * 2.0 - 1.0
                    ny = ((y + sy) / size) * 2.0 - 1.0

                    # Outer rounded square background (#0F172A -> #1E1B4B)
                    outer_sdf = _box_sdf(nx, ny, 0.0, 0.0, 0.93, 0.93, 0.35)
                    bg_alpha = _clamp01(-outer_sdf / aa)
                    grad_t = _clamp01((nx + ny + 2.0) / 4.0)
                    bg_r = int(_lerp(15, 30, grad_t))
                    bg_g = int(_lerp(23, 27, grad_t))
                    bg_b = int(_lerp(42, 75, grad_t))
                    color: tuple[int, int, int, int] = (
                        bg_r,
                        bg_g,
                        bg_b,
                        int(bg_alpha * 255),
                    )

                    if bg_alpha > 0.0:
                        # Subtle edge highlight inside rounded border
                        border_band = _clamp01((0.055 - abs(outer_sdf + 0.03)) / (aa * 1.5))
                        if outer_sdf < 0.0 and border_band > 0.0:
                            color = _blend(color, (129, 140, 248, int(border_band * 55)))

                        # Left docked folder sidebar rail (#22D3EE -> #38BDF8)
                        rail_sdf = _box_sdf(nx, ny, -0.40, 0.0, 0.19, 0.56, 0.11)
                        rail_alpha = _clamp01(-rail_sdf / aa)
                        if rail_alpha > 0.0:
                            rt = _clamp01((ny + 0.56) / 1.12)
                            rr = int(_lerp(34, 56, rt))
                            rg = int(_lerp(211, 189, rt))
                            rb = int(_lerp(238, 248, rt))
                            color = _blend(color, (rr, rg, rb, int(rail_alpha * 255)))

                            # Three compact folder slot notches inside the rail
                            for notch_y in (-0.28, 0.0, 0.28):
                                notch_sdf = _box_sdf(
                                    nx, ny, -0.40, notch_y, 0.095, 0.042, 0.03
                                )
                                notch_alpha = _clamp01(-notch_sdf / aa)
                                if notch_alpha > 0.0:
                                    color = _blend(
                                        color, (15, 23, 42, int(notch_alpha * 115))
                                    )

                        # Right TOC index bar 1 (crisp slate-white)
                        bar1_sdf = _box_sdf(nx, ny, 0.28, -0.34, 0.30, 0.095, 0.075)
                        bar1_alpha = _clamp01(-bar1_sdf / aa)
                        if bar1_alpha > 0.0:
                            color = _blend(color, (241, 245, 249, int(bar1_alpha * 245)))

                        # Right TOC index bar 2 (cyan active dot + indigo bar)
                        dot2_sdf = _box_sdf(nx, ny, 0.045, 0.0, 0.065, 0.095, 0.06)
                        dot2_alpha = _clamp01(-dot2_sdf / aa)
                        if dot2_alpha > 0.0:
                            color = _blend(color, (34, 211, 238, int(dot2_alpha * 255)))

                        bar2_sdf = _box_sdf(nx, ny, 0.37, 0.0, 0.21, 0.095, 0.075)
                        bar2_alpha = _clamp01(-bar2_sdf / aa)
                        if bar2_alpha > 0.0:
                            color = _blend(color, (129, 140, 248, int(bar2_alpha * 255)))

                        # Right TOC index bar 3 (muted slate-blue)
                        bar3_sdf = _box_sdf(nx, ny, 0.24, 0.34, 0.26, 0.095, 0.075)
                        bar3_alpha = _clamp01(-bar3_sdf / aa)
                        if bar3_alpha > 0.0:
                            color = _blend(color, (148, 163, 184, int(bar3_alpha * 225)))

                    acc_r += color[0]
                    acc_g += color[1]
                    acc_b += color[2]
                    acc_a += color[3]

            pixels.append(
                (
                    int(acc_r / 4),
                    int(acc_g / 4),
                    int(acc_b / 4),
                    int(acc_a / 4),
                )
            )

    return _encode_png(size, size, pixels)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    icons_dir = root / "extension" / "icons"
    os.makedirs(icons_dir, exist_ok=True)
    for size in (16, 32, 48, 128):
        out_path = icons_dir / f"icon{size}.png"
        out_path.write_bytes(render_icon(size))
        print(f"Generated {out_path}")


if __name__ == "__main__":
    main()
