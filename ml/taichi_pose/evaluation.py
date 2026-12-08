"""Semi-synthetic evaluations on real trajectories (known injected faults; not ground truth).

Injected faults test whether an algorithm *recovers a fault we planted*; they cannot show that
the untouched source is correct. Results must be labelled "semi-synthetic injection".
"""

from __future__ import annotations

import copy
import math
import random

from . import filters, identity
from .geometry import confidence
from .quality import Clip

INJECTIONS = {
    "legs": ("swap_from_knee", identity.LIMBS["legs"]["hypotheses"]["swap_from_knee"]),
    "arms": ("swap_from_wrist", identity.LIMBS["arms"]["hypotheses"]["swap_from_wrist"]),
    "mirror": ("mirror", identity.ALL_PAIRS),
}


def _eligible(clip: Clip, start: int, end: int, pairs, margin: int = 3) -> bool:
    if start - margin < 0 or end + margin >= len(clip):
        return False
    for t in range(start - margin, end + margin + 1):
        frame = clip.image[t]
        if frame is None:
            return False
        for left, right in pairs:
            if confidence(frame[left]) < 0.5 or confidence(frame[right]) < 0.5:
                return False
    return True


def swap_injection(
    clip: Clip,
    part: str,
    length: int,
    trials: int,
    config: identity.GuardConfig = identity.GuardConfig(),
    seed: int = 0,
) -> dict:
    """Inject ``trials`` label swaps of ``length`` samples and score the guard per frame."""
    hypothesis, pairs = INJECTIONS[part]
    check_pairs = pairs if part != "mirror" else identity.MIRROR_CORE_PAIRS
    baseline = identity.guard_clip(clip, config)
    rng = random.Random(seed)
    starts = [
        t for t in range(len(clip) - length) if _eligible(clip, t, t + length - 1, check_pairs)
    ]
    totals = {
        "injected_frames": 0,
        "swap": 0,
        "correct_hypothesis": 0,
        "restored": 0,
        "unresolved": 0,
        "review_long_swap": 0,
        "keep": 0,
        "new_flags_outside": 0,
        "outside_frames": 0,
        "trials": 0,
    }
    if not starts:
        return totals
    for _ in range(trials):
        start = rng.choice(starts)
        end = start + length - 1
        faulty = identity.inject_swap(clip, start, end, pairs)
        result = identity.guard_clip(faulty, config)
        totals["trials"] += 1
        for t in range(start, end + 1):
            decision = result.decisions[t][part]
            totals["injected_frames"] += 1
            name = decision["decision"]
            totals[name if name in totals else "keep"] += 1
            if name == "swap" and decision["hypothesis"] == hypothesis:
                totals["correct_hypothesis"] += 1
            restored = all(
                result.candidate_image[t][i] == clip.image[t][i] for pair in pairs for i in pair
            )
            totals["restored"] += restored
        for t, (before, after) in enumerate(zip(baseline.decisions, result.decisions)):
            if start - 1 <= t <= end + 1 or before is None:
                continue  # the frame after an injection legitimately sees a label change
            totals["outside_frames"] += 1
            totals["new_flags_outside"] += any(
                before[p]["decision"] != after[p]["decision"] for p in ("mirror", "legs", "arms")
            )
    return totals


def peak_injection(
    series: list[float | None],
    reference_2d: list[float | None],
    hz: float,
    widths=(1, 2, 3),
    amplitude: float = 30.0,
    trials: int = 20,
    seed: int = 0,
) -> list[dict]:
    """Inject Gaussian peaks (real motion: present in 3-D and 2-D) and 1-sample 3-D-only spikes.

    Returns per-trial amplitude retention for the legacy median and the gated chain.
    """
    rng = random.Random(seed)
    rows = []
    valid = [
        i
        for i in range(10, len(series) - 10)
        if all(series[j] is not None for j in range(i - 8, i + 9))
    ]
    if not valid:
        return rows
    for width in widths:
        for kind in ("peak", "spike"):
            for _ in range(trials):
                centre = rng.choice(valid)
                values = list(series)
                values_2d = list(reference_2d)
                sign = rng.choice((-1, 1))
                for j in range(centre - 8, centre + 9):
                    if kind == "peak":
                        bump = sign * amplitude * math.exp(-0.5 * ((j - centre) / width) ** 2)
                        values[j] += bump
                        if values_2d[j] is not None:
                            values_2d[j] += bump
                    elif j == centre:
                        values[j] += sign * amplitude
                row = {"kind": kind, "width": width if kind == "peak" else 0, "sign": sign}
                for name, run in FILTER_CHAINS.items():
                    clean_out = run(series, reference_2d, hz)
                    injected_out = run(values, values_2d, hz)
                    row[name] = injected_retention(clean_out, injected_out, centre, sign, amplitude)
                row["gated_rejected_centre"] = (
                    FILTER_CHAINS["gated_hampel_sg"](values, values_2d, hz)[centre] is None
                )
                rows.append(row)
    return rows


def _gated(values, values_2d, hz):
    return filters.peak_preserving(values, corroborated=corroboration(values, values_2d))[0]


FILTER_CHAINS = {
    "raw": lambda values, values_2d, hz: list(values),
    "median5": lambda values, values_2d, hz: filters.median_filter(values),
    "sg5": lambda values, values_2d, hz: filters.savitzky_golay(values),
    "one_euro": lambda values, values_2d, hz: filters.one_euro(values, hz),
    "gated_hampel_sg": _gated,
}


def injected_retention(clean_out, injected_out, centre, sign, amplitude, half=1) -> float:
    """Largest signed injected component left within +/-``half`` samples, as a fraction.

    A sample removed (``None``) by the filter contributes 0 (the injection did not survive).
    """
    best = 0.0
    for j in range(centre - half, centre + half + 1):
        if injected_out[j] is None or clean_out[j] is None:
            continue
        best = max(best, sign * (injected_out[j] - clean_out[j]) / amplitude)
    return best


def corroboration(
    values_3d: list[float | None],
    values_2d: list[float | None],
    half_window: int = 3,
    agreement: float = 0.5,
) -> list[bool]:
    """A 3-D excursion is corroborated when the 2-D angle moves the same way by >= half of it."""
    out = []
    for i, value in enumerate(values_3d):
        if value is None or values_2d[i] is None:
            out.append(False)
            continue
        lo, hi = max(0, i - half_window), min(len(values_3d), i + half_window + 1)
        around_3d = [values_3d[j] for j in range(lo, hi) if j != i and values_3d[j] is not None]
        around_2d = [values_2d[j] for j in range(lo, hi) if j != i and values_2d[j] is not None]
        if len(around_3d) < 2 or len(around_2d) < 2:
            out.append(False)
            continue
        d3 = value - sorted(around_3d)[len(around_3d) // 2]
        d2 = values_2d[i] - sorted(around_2d)[len(around_2d) // 2]
        out.append(d3 * d2 > 0 and abs(d2) >= agreement * abs(d3))
    return out


def copy_clip(clip: Clip) -> Clip:
    return copy.deepcopy(clip)
