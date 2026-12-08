"""One-to-one event matcher (precision / recall / time error) for future human labels.

Usage once labels exist::

    python -m ml.taichi_pose.matcher --labels labels.csv --candidates candidates.csv \
        --tolerance-ms 300 [--annotator A1]

Both CSVs need columns ``clip_id,event_type,time_ms``. Matching is per (clip, event type),
one-to-one, within ``tolerance_ms``; among maximum-cardinality matchings the one with the
smallest total absolute time error is chosen (exact dynamic programme; in 1-D an optimal
matching never needs crossing pairs). Unmatched events are kept in the output.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from collections.abc import Sequence
from pathlib import Path

from .stats import mean, median, quantile

MATCHER_VERSION = "event-matcher-v1"


def match_events(predicted: Sequence[float], reference: Sequence[float], tolerance: float) -> dict:
    p = sorted(predicted)
    r = sorted(reference)
    n, m = len(p), len(r)
    # best[i][j] = (matches, -total_error) for p[i:], r[j:]
    best = [[(0, 0.0)] * (m + 1) for _ in range(n + 1)]
    choice = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            options = [(best[i + 1][j], 1), (best[i][j + 1], 2)]
            error = abs(p[i] - r[j])
            if error <= tolerance:
                matched = best[i + 1][j + 1]
                options.append(((matched[0] + 1, matched[1] - error), 3))
            value, move = max(options, key=lambda item: (item[0][0], item[0][1]))
            best[i][j], choice[i][j] = value, move
    pairs, i, j = [], 0, 0
    while i < n and j < m:
        move = choice[i][j]
        if move == 3:
            pairs.append((p[i], r[j]))
            i, j = i + 1, j + 1
        elif move == 1:
            i += 1
        else:
            j += 1
    used_p = [a for a, _ in pairs]
    used_r = [b for _, b in pairs]
    unmatched_p = _remove(p, used_p)
    unmatched_r = _remove(r, used_r)
    errors = [a - b for a, b in pairs]
    tp = len(pairs)
    precision = tp / n if n else None
    recall = tp / m if m else None
    f1 = (
        2 * precision * recall / (precision + recall)
        if precision is not None and recall is not None and precision + recall > 0
        else None
    )
    return {
        "matcher_version": MATCHER_VERSION,
        "tolerance": tolerance,
        "true_positive": tp,
        "false_positive": n - tp,
        "false_negative": m - tp,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "count_difference": n - m,
        "pairs": pairs,
        "signed_error_mean": mean(errors),
        "abs_error_median": median(abs(e) for e in errors),
        "abs_error_p95": quantile([abs(e) for e in errors], 0.95),
        "unmatched_predicted": unmatched_p,
        "unmatched_reference": unmatched_r,
    }


def _remove(values: list[float], used: list[float]) -> list[float]:
    remaining = list(values)
    for value in used:
        remaining.remove(value)
    return remaining


def _read(path: Path, annotator: str | None = None) -> dict:
    grouped: dict = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            if annotator and row.get("annotator_id") not in (None, "", annotator):
                continue
            if not row.get("time_ms"):
                continue
            grouped[(row["clip_id"], row["event_type"])].append(float(row["time_ms"]))
    return grouped


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="One-to-one event matching")
    parser.add_argument("--labels", type=Path, required=True)
    parser.add_argument("--candidates", type=Path, required=True)
    parser.add_argument("--tolerance-ms", type=float, default=300.0)
    parser.add_argument("--annotator", default=None)
    args = parser.parse_args(argv)
    labels, candidates = _read(args.labels, args.annotator), _read(args.candidates)
    report = []
    for key in sorted(set(labels) | set(candidates)):
        result = match_events(candidates.get(key, []), labels.get(key, []), args.tolerance_ms)
        result.update(clip_id=key[0], event_type=key[1])
        report.append(result)
    json.dump(report, sys.stdout, ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
