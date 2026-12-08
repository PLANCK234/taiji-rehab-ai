"""1-D filters for angle/coordinate series with unknown (``None``) samples.

Gap policy: filters run inside contiguous valid runs only and never bridge ``None``. Optional
short-gap interpolation is a separate, explicit, flagged step (default: none).
"""

from __future__ import annotations

import math
from collections.abc import Callable, Sequence

from .stats import median, quantile

Series = Sequence[float | None]
FILTER_VERSION = "peak-preserving-filter-v1"


def runs(values: Series) -> list[tuple[int, int]]:
    """Inclusive ``(start, end)`` index pairs of contiguous non-``None`` samples."""
    out, start = [], None
    for index, value in enumerate(list(values) + [None]):
        if value is not None and start is None:
            start = index
        elif value is None and start is not None:
            out.append((start, index - 1))
            start = None
    return out


def median_filter(values: Series, window: int = 5) -> list[float | None]:
    """Legacy round-2 filter: centred median, output only where the full window is valid."""
    half = window // 2
    out: list[float | None] = [None] * len(values)
    for index in range(half, len(values) - half):
        block = values[index - half : index + half + 1]
        if all(v is not None for v in block):
            out[index] = median(block)
    return out


def hampel(
    values: Series,
    *,
    half_window: int = 3,
    n_sigma: float = 3.0,
    min_sigma: float = 2.0,
    confidences: Sequence[float | None] | None = None,
    corroborated: Sequence[bool] | None = None,
) -> tuple[list[float | None], list[str]]:
    """Confidence-weighted, evidence-gated Hampel outlier rejection.

    A sample is an outlier when it deviates from the median of the valid samples in its window
    by more than ``n_sigma_eff * max(1.4826*MAD, min_sigma)``; ``n_sigma_eff`` shrinks for
    low-confidence samples (``n_sigma * min(1, conf/0.9)``). An outlier that independent evidence
    corroborates (e.g. the 2-D angle moves the same way) is kept. Rejected samples become ``None``
    (unknown) and are flagged; they are never replaced by an invented value.
    Flags: ``ok`` | ``rejected`` | ``kept_corroborated`` | ``missing``.
    """
    out: list[float | None] = list(values)
    flags = ["missing" if v is None else "ok" for v in values]
    for index, value in enumerate(values):
        if value is None:
            continue
        window = [
            values[j]
            for j in range(max(0, index - half_window), min(len(values), index + half_window + 1))
            if j != index and values[j] is not None
        ]
        if len(window) < 2:
            continue
        centre = median(window)
        sigma = max(1.4826 * median(abs(v - centre) for v in window), min_sigma)
        conf = 1.0 if confidences is None or confidences[index] is None else confidences[index]
        limit = n_sigma * min(1.0, conf / 0.9) * sigma
        if abs(value - centre) > limit:
            if corroborated is not None and corroborated[index]:
                flags[index] = "kept_corroborated"
            else:
                out[index] = None
                flags[index] = "rejected"
    return out, flags


def _quadratic_fit_at(xs: list[float], ys: list[float], x0: float) -> float:
    if len(xs) < 3:
        return ys[xs.index(x0)] if x0 in xs else sum(ys) / len(ys)
    # least squares on centred x for numerical stability
    us = [x - x0 for x in xs]
    s = [sum(u**p for u in us) for p in range(5)]
    t = [sum(y * u**p for y, u in zip(ys, us)) for p in range(3)]
    matrix = [[s[0], s[1], s[2]], [s[1], s[2], s[3]], [s[2], s[3], s[4]]]
    determinant = _det3(matrix)
    if abs(determinant) < 1e-12:
        return sum(ys) / len(ys)
    replaced = [[t[r], matrix[r][1], matrix[r][2]] for r in range(3)]
    return _det3(replaced) / determinant  # Cramer's rule, coefficient of u**0


def _det3(m) -> float:
    return (
        m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
        - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
        + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    )


def savitzky_golay(values: Series, window: int = 5) -> list[float | None]:
    """Quadratic Savitzky–Golay (local least squares) inside each valid run.

    Interior samples equal the classic SG(window, 2) result; at run edges the available
    neighbours are used (no padding, no bridging of gaps).
    """
    half = window // 2
    out: list[float | None] = [None] * len(values)
    for start, end in runs(values):
        for index in range(start, end + 1):
            low, high = max(start, index - half), min(end, index + half)
            xs = list(range(low, high + 1))
            out[index] = _quadratic_fit_at(
                [float(x) for x in xs], [values[x] for x in xs], float(index)
            )
    return out


def one_euro(
    values: Series, hz: float, *, min_cutoff: float = 1.0, beta: float = 0.05, d_cutoff: float = 1.0
) -> list[float | None]:
    """Causal One-Euro filter (Casiez et al. 2012); state resets at every gap."""

    def alpha(cutoff: float) -> float:
        tau = 1.0 / (2 * math.pi * cutoff)
        return 1.0 / (1.0 + tau * hz)

    out: list[float | None] = [None] * len(values)
    for start, end in runs(values):
        previous = values[start]
        derivative = 0.0
        out[start] = previous
        for index in range(start + 1, end + 1):
            raw_derivative = (values[index] - previous) * hz
            a_d = alpha(d_cutoff)
            derivative = a_d * raw_derivative + (1 - a_d) * derivative
            a = alpha(min_cutoff + beta * abs(derivative))
            previous = a * values[index] + (1 - a) * previous
            out[index] = previous
    return out


def peak_preserving(
    values: Series,
    *,
    confidences=None,
    corroborated=None,
    window: int = 5,
    half_window: int = 3,
    n_sigma: float = 3.0,
    min_sigma: float = 2.0,
):
    """Recommended chain: gated Hampel rejection, then quadratic SG inside valid runs."""
    cleaned, flags = hampel(
        values,
        half_window=half_window,
        n_sigma=n_sigma,
        min_sigma=min_sigma,
        confidences=confidences,
        corroborated=corroborated,
    )
    return savitzky_golay(cleaned, window), flags


def interpolate_short_gaps(
    values: Series, max_gap: int = 0
) -> tuple[list[float | None], list[bool]]:
    """Linear interpolation of interior gaps of at most ``max_gap`` samples (default: none)."""
    out = list(values)
    flags = [False] * len(values)
    valid = [i for i, v in enumerate(values) if v is not None]
    for left, right in zip(valid, valid[1:]):
        gap = right - left - 1
        if 0 < gap <= max_gap:
            for index in range(left + 1, right):
                fraction = (index - left) / (right - left)
                out[index] = values[left] + fraction * (values[right] - values[left])
                flags[index] = True
    return out, flags


def adjacent_difference_p95(values: Series, q: float = 0.95) -> float | None:
    diffs = [abs(b - a) for a, b in zip(values, values[1:]) if a is not None and b is not None]
    return quantile(diffs, q)


def peak_retention(
    raw: Series,
    filtered: Series,
    index_range: tuple[int, int],
    *,
    baseline_half: int = 10,
    search_margin: int = 2,
) -> dict:
    """Amplitude/time retention of the extreme excursion inside ``index_range`` (inclusive).

    Baseline = median of raw valid samples within ``baseline_half`` outside the window. The
    direction is the larger raw deviation; amplitude is |extreme - baseline|.
    """
    start, end = index_range
    around = [
        raw[i]
        for i in range(max(0, start - baseline_half), min(len(raw), end + baseline_half + 1))
        if not start <= i <= end and raw[i] is not None
    ]
    baseline = median(around)
    raw_window = [(i, raw[i]) for i in range(start, end + 1) if raw[i] is not None]
    if baseline is None or not raw_window:
        return {"baseline": baseline, "raw_amplitude": None}
    raw_index, raw_value = max(raw_window, key=lambda item: abs(item[1] - baseline))
    sign = 1 if raw_value >= baseline else -1
    lo, hi = max(0, start - search_margin), min(len(filtered) - 1, end + search_margin)
    candidates = [(i, filtered[i]) for i in range(lo, hi + 1) if filtered[i] is not None]
    result = {
        "baseline": baseline,
        "raw_index": raw_index,
        "raw_amplitude": abs(raw_value - baseline),
    }
    if not candidates:
        result.update(filtered_amplitude=None, amplitude_retention=None, peak_shift_samples=None)
        return result
    filtered_index, filtered_value = max(candidates, key=lambda item: sign * (item[1] - baseline))
    amplitude = max(0.0, sign * (filtered_value - baseline))
    result.update(
        filtered_index=filtered_index,
        filtered_amplitude=amplitude,
        amplitude_retention=amplitude / result["raw_amplitude"]
        if result["raw_amplitude"]
        else None,
        peak_shift_samples=filtered_index - raw_index,
    )
    return result


def holdout_interpolation_errors(
    points: Sequence,
    gap: int,
    distance: Callable[[object, object], float],
    interpolate: Callable[[object, object, float], object],
) -> list[float]:
    """Hide each run of ``gap`` valid samples flanked by valid ones; return the errors."""
    errors = []
    for left in range(len(points) - gap - 1):
        right = left + gap + 1
        if all(points[i] is not None for i in range(left, right + 1)):
            for index in range(left + 1, right):
                estimate = interpolate(points[left], points[right], (index - left) / (right - left))
                errors.append(distance(estimate, points[index]))
    return errors
