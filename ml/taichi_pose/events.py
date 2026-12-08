"""Event *candidates* for phase/count research. Unvalidated; parameters are engineering knobs."""

from __future__ import annotations

from collections.abc import Sequence

from .quality import Clip
from .stats import quantile

EVENT_VERSION = "taichi-event-candidates-v1"


def local_extrema(
    values: Sequence[float | None], *, kind: str, prominence: float, min_separation: int = 1
) -> list[int]:
    """Minima/maxima whose prominence within their valid run is at least ``prominence``.

    Prominence = smaller of the rises to the highest points on either side before a more
    extreme sample or a gap (classic topographic prominence, restricted to the valid run).
    """
    sign = 1 if kind == "max" else -1
    candidates = []
    for i, value in enumerate(values):
        if value is None:
            continue
        left = values[i - 1] if i > 0 else None
        right = values[i + 1] if i + 1 < len(values) else None
        if left is None or right is None:
            continue
        if sign * value > sign * left and sign * value >= sign * right:
            sides = []
            for step in (-1, 1):
                j, reference = i + step, sign * value
                lowest = reference
                while (
                    0 <= j < len(values) and values[j] is not None and sign * values[j] <= reference
                ):
                    lowest = min(lowest, sign * values[j])
                    j += step
                sides.append(reference - lowest)
            if min(sides) >= prominence:
                candidates.append(i)
    selected: list[int] = []
    for i in sorted(candidates, key=lambda j: -sign * values[j]):
        if all(abs(i - j) >= min_separation for j in selected):
            selected.append(i)
    return sorted(selected)


def troughs_below(
    values: Sequence[float | None], fraction: float, min_separation: int
) -> list[int]:
    """Local minima below ``fraction * P90`` (e.g. ankle-speed troughs / wrist deceleration)."""
    p90 = quantile(values, 0.9)
    if not p90:
        return []
    threshold = fraction * p90
    minima = []
    for i in range(1, len(values) - 1):
        v = values[i]
        if v is None or values[i - 1] is None or values[i + 1] is None:
            continue
        if v <= threshold and v < values[i - 1] and v <= values[i + 1]:
            minima.append(i)
    selected: list[int] = []
    for i in sorted(minima, key=lambda j: values[j]):
        if all(abs(i - j) >= min_separation for j in selected):
            selected.append(i)
    return sorted(selected)


def to_times(clip: Clip, indices: Sequence[int]) -> list[float]:
    return [clip.times_ms[i] for i in indices]
