"""Small stdlib statistics helpers; ``None`` inputs are skipped, empty results are ``None``."""

from __future__ import annotations

import math
from collections.abc import Iterable, Sequence


def clean(values: Iterable[float | None]) -> list[float]:
    return [v for v in values if v is not None and not math.isnan(v)]


def quantile(values: Iterable[float | None], q: float) -> float | None:
    """Linear-interpolated quantile (same as numpy's default ``linear`` method)."""
    data = sorted(clean(values))
    if not data:
        return None
    position = (len(data) - 1) * q
    low = math.floor(position)
    high = math.ceil(position)
    return data[low] + (data[high] - data[low]) * (position - low)


def median(values: Iterable[float | None]) -> float | None:
    return quantile(values, 0.5)


def mean(values: Iterable[float | None]) -> float | None:
    data = clean(values)
    return sum(data) / len(data) if data else None


def stdev(values: Iterable[float | None]) -> float | None:
    data = clean(values)
    if len(data) < 2:
        return None
    centre = sum(data) / len(data)
    return math.sqrt(sum((v - centre) ** 2 for v in data) / (len(data) - 1))


def coefficient_of_variation(values: Sequence[float | None]) -> float | None:
    centre, spread = mean(values), stdev(values)
    if centre is None or spread is None or centre == 0:
        return None
    return spread / abs(centre)


def robust_range(
    values: Iterable[float | None], low: float = 0.05, high: float = 0.95
) -> float | None:
    data = clean(values)
    if not data:
        return None
    return quantile(data, high) - quantile(data, low)


def mad(values: Iterable[float | None]) -> float | None:
    data = clean(values)
    centre = median(data)
    return None if centre is None else median(abs(v - centre) for v in data)


def icc_3_1(matrix: Sequence[Sequence[float]]) -> float | None:
    """ICC(3,1) consistency for an ``n targets x k repeats`` complete matrix.

    Only meaningful when targets carry genuine between-target variance (e.g. different people
    or different, comparable units); callers must document what the targets are.
    """
    n = len(matrix)
    if n < 2:
        return None
    k = len(matrix[0])
    if k < 2 or any(len(row) != k for row in matrix):
        return None
    grand = sum(sum(row) for row in matrix) / (n * k)
    row_means = [sum(row) / k for row in matrix]
    col_means = [sum(matrix[i][j] for i in range(n)) / n for j in range(k)]
    ss_rows = k * sum((m - grand) ** 2 for m in row_means)
    ss_cols = n * sum((m - grand) ** 2 for m in col_means)
    ss_total = sum((matrix[i][j] - grand) ** 2 for i in range(n) for j in range(k))
    ss_error = ss_total - ss_rows - ss_cols
    ms_rows = ss_rows / (n - 1)
    ms_error = ss_error / ((n - 1) * (k - 1))
    denominator = ms_rows + (k - 1) * ms_error
    return None if denominator == 0 else (ms_rows - ms_error) / denominator
