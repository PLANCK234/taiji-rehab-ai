"""Synthetic stick-figure trajectories for taichi_pose tests (no real person data)."""

from __future__ import annotations

import math

from ml.taichi_pose.quality import Clip

BASE = {  # normalised image (x, y) for a front-facing figure; person's left is image right
    0: (0.50, 0.25),
    1: (0.51, 0.24),
    2: (0.515, 0.24),
    3: (0.52, 0.24),
    4: (0.49, 0.24),
    5: (0.485, 0.24),
    6: (0.48, 0.24),
    7: (0.53, 0.25),
    8: (0.47, 0.25),
    9: (0.51, 0.27),
    10: (0.49, 0.27),
    11: (0.56, 0.33),
    12: (0.44, 0.33),
    13: (0.60, 0.42),
    14: (0.40, 0.42),
    15: (0.62, 0.50),
    16: (0.38, 0.50),
    17: (0.625, 0.52),
    18: (0.375, 0.52),
    19: (0.62, 0.53),
    20: (0.38, 0.53),
    21: (0.615, 0.51),
    22: (0.385, 0.51),
    23: (0.54, 0.55),
    24: (0.46, 0.55),
    25: (0.56, 0.70),
    26: (0.44, 0.70),
    27: (0.57, 0.85),
    28: (0.43, 0.85),
    29: (0.565, 0.87),
    30: (0.435, 0.87),
    31: (0.585, 0.88),
    32: (0.415, 0.88),
}
ARM = (13, 15, 17, 19, 21)


def figure(
    t: float, *, period_s: float = 4.0, arm_amplitude: float = 0.06, knee_bend: float = 0.0
) -> tuple[list, list]:
    """Image and world landmarks at time ``t``: wrists swing vertically in antiphase."""
    phase = 2 * math.pi * t / period_s
    image = []
    for index in range(33):
        x, y = BASE[index]
        if index in ARM:
            y += arm_amplitude * math.sin(phase) * (1 if index != 13 else 0.5)
        elif index - 1 in ARM:
            y -= arm_amplitude * math.sin(phase) * (1 if index != 14 else 0.5)
        if index in (25, 26):
            x += knee_bend * (1 if index == 25 else -1)
        image.append([x, y, 0.0, 0.99, 0.99])
    world = [[(p[0] - 0.5) * 2.0, (p[1] - 0.55) * 2.0, 0.0, p[3], p[4]] for p in image]
    return image, world


def synthetic_clip(seconds: float = 10.0, hz: float = 10.0, **kwargs) -> Clip:
    count = int(seconds * hz)
    frames = [figure(i / hz, **kwargs) for i in range(count)]
    return Clip(
        clip_id="SYN",
        hz=hz,
        width=1280,
        height=720,
        times_ms=[round(i * 1000 / hz, 3) for i in range(count)],
        image=[f[0] for f in frames],
        world=[f[1] for f in frames],
    )
