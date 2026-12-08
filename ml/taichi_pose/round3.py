"""Round-3 offline analysis over frozen keypoints (private data; outputs stay in private-data/).

    python -m ml.taichi_pose.round3 --keypoints private-data/coach-pose-2026-12-06/keypoints \
        --out private-data/coach-pose-2026-12-06/round3 [--quick]

Produces CSV tables and ``summary.json``. Everything here is technical feasibility evidence on
one coach: no accuracy, norms, thresholds or clinical meaning. Without independent ground truth
any correctness claim is "未验证".
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

from . import evaluation, events, filters, identity, indicators
from .geometry import INDEX, JOINTS, LANDMARK_NAMES, confidence
from .quality import Clip, coverage, load_clip, missing_segments
from .stats import coefficient_of_variation, mean, median, quantile, robust_range, stdev

CLIPS = [f"V{i:02d}" for i in range(1, 10)]
KEY_LANDMARKS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]


def group_of(clip: Clip) -> str:
    meta = clip.meta["clip"]
    return f"{meta['action']}-{meta['view']}"


def write_csv(path: Path, rows: list[dict]) -> None:
    if not rows:
        path.write_text("", encoding="utf-8")
        return
    fields = list(dict.fromkeys(key for row in rows for key in row))
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: _fmt(v) for k, v in row.items()})


def _fmt(value):
    if isinstance(value, float):
        return f"{value:.4f}" if math.isfinite(value) else ""
    if value is None:
        return ""
    if isinstance(value, (dict, list, tuple)):
        return json.dumps(value, ensure_ascii=False)
    return value


def angle_series(clip: Clip, joint: str, *, image: bool, frames_image=None, frames_world=None):
    return indicators.joint_series(
        clip,
        clip.image if frames_image is None else frames_image,
        clip.world if frames_world is None else frames_world,
        joint,
        image=image,
    )


# --- A. extraction ----------------------------------------------------------------------------


def extraction_rows(clips10: dict, clips30: dict) -> list[dict]:
    rows = []
    for cid in CLIPS:
        for hz, clip in ((10, clips10[cid]), (30, clips30.get(cid))):
            if clip is None:
                continue
            all_angles = 0
            for t in range(len(clip)):
                values = [angle_series_point(clip, joint, t) for joint in JOINTS]
                all_angles += all(v is not None for v in values)
            rows.append(
                {
                    "clip_id": cid,
                    "group": group_of(clip),
                    "hz": hz,
                    "samples": len(clip),
                    "pose_detected": sum(f is not None for f in clip.image),
                    "ten_angles_available": all_angles,
                    "ten_angles_fraction": all_angles / len(clip),
                    "input_sha256": clip.meta["clip"]["input_sha256"][:16],
                }
            )
    return rows


def angle_series_point(clip: Clip, joint: str, t: int):
    a, b, c = JOINTS[joint]
    fi, fw = clip.image[t], clip.world[t]
    if fi is None:
        return None
    from .geometry import angle_3d, in_frame, usable

    if not all(usable(fi[i]) and in_frame(fi[i]) for i in (a, b, c)):
        return None
    return angle_3d(fw[a], fw[b], fw[c])


# --- B/C. identity and occlusion ----------------------------------------------------------------


def identity_rows(clips: dict, hz: int, config: identity.GuardConfig):
    frame_rows, segment_rows, results = [], [], {}
    for cid, clip in clips.items():
        result = identity.guard_clip(clip, config)
        results[cid] = result
        counts = Counter()
        detected = 0
        for decision in result.decisions:
            if decision is None:
                continue
            detected += 1
            for part in ("mirror", "legs", "arms"):
                counts[(part, decision[part]["decision"])] += 1
        row = {"clip_id": cid, "group": group_of(clip), "hz": hz, "detected_frames": detected}
        for part in ("mirror", "legs", "arms"):
            for name in ("swap", "unresolved", "review_long_swap"):
                row[f"{part}_{name}"] = counts[(part, name)]
        row.update({f"threshold_{k}": v for k, v in result.thresholds.items()})
        frame_rows.append(row)
        for segment in result.segments:
            segment_rows.append(
                {
                    "clip_id": cid,
                    "hz": hz,
                    **{k: v for k, v in segment.items() if k not in ("start_index", "end_index")},
                }
            )
    return frame_rows, segment_rows, results


def focus_rows(clip: Clip, result: identity.GuardResult, start_ms: float, end_ms: float):
    rows = []
    for t, time in enumerate(clip.times_ms):
        if not start_ms <= time <= end_ms:
            continue
        row = {"clip_id": clip.clip_id, "time_ms": time}
        for side in ("left", "right"):
            joint = f"{side}_knee"
            row[f"{joint}_3d_orig"] = angle_series_point(clip, joint, t)
            row[f"{joint}_2d_orig"] = indicators.joint_series(
                clip, clip.image[t : t + 1], clip.world[t : t + 1], joint, image=True
            )[0]
            cand = indicators.joint_series(
                clip,
                result.candidate_image[t : t + 1],
                result.candidate_world[t : t + 1],
                joint,
                image=False,
            )[0]
            row[f"{joint}_3d_candidate"] = cand
        frame = clip.image[t]
        for name in ("left_ankle", "right_ankle", "left_knee", "right_knee"):
            point = None if frame is None else frame[INDEX[name]]
            row[f"{name}_px"] = (
                None
                if point is None
                else (round(point[0] * clip.width, 1), round(point[1] * clip.height, 1))
            )
            row[f"{name}_conf"] = None if point is None else round(confidence(point), 3)
        decision = result.decisions[t]
        if decision:
            for part in ("mirror", "legs", "arms"):
                d = decision[part]
                row[f"{part}_decision"] = d["decision"]
                row[f"{part}_hypothesis"] = d["hypothesis"]
                row[f"{part}_keep_cost"] = d["keep_cost"]
                row[f"{part}_best_cost"] = d["best_cost"]
        rows.append(row)
    return rows


def occlusion_rows(clips: dict, min_samples: int = 3):
    seg_rows, cov_rows = [], []
    for cid, clip in clips.items():
        cov = {"clip_id": cid, "group": group_of(clip)}
        for index in KEY_LANDMARKS:
            cov[LANDMARK_NAMES[index]] = coverage(clip, index)
            for segment in missing_segments(clip, index, min_samples):
                seg_rows.append({"clip_id": cid, **segment})
        cov_rows.append(cov)
    return seg_rows, cov_rows


# --- D. injections ------------------------------------------------------------------------------


def injection_rows(clips: dict, config, lengths=(1, 3, 5, 10), trials=6):
    rows = []
    for cid, clip in clips.items():
        for part in ("legs", "arms", "mirror"):
            for length in lengths:
                seed = int(hashlib.sha256(f"{cid}{part}{length}".encode()).hexdigest()[:8], 16)
                totals = evaluation.swap_injection(clip, part, length, trials, config, seed)
                rows.append(
                    {
                        "clip_id": cid,
                        "group": group_of(clip),
                        "part": part,
                        "length": length,
                        **totals,
                    }
                )
    return rows


def aggregate_injection(rows):
    grouped = defaultdict(Counter)
    for row in rows:
        grouped[(row["part"], row["length"])].update(
            {k: v for k, v in row.items() if isinstance(v, int) and k != "length"}
        )
    out = []
    for (part, length), total in sorted(grouped.items()):
        injected = total["injected_frames"] or 1
        out.append(
            {
                "part": part,
                "length": length,
                "trials": total["trials"],
                "injected_frames": total["injected_frames"],
                "flagged_swap": total["swap"] / injected,
                "correct_hypothesis": total["correct_hypothesis"] / injected,
                "restored_exactly": total["restored"] / injected,
                "unresolved": total["unresolved"] / injected,
                "review_long_swap": total["review_long_swap"] / injected,
                "missed_keep": total["keep"] / injected,
                "new_flags_outside_per_frame": total["new_flags_outside"]
                / max(1, total["outside_frames"]),
            }
        )
    return out


# --- E. 2D vs 3D --------------------------------------------------------------------------------


def angle_comparison_rows(clips: dict):
    rows = []
    for cid, clip in clips.items():
        for joint in JOINTS:
            s3 = angle_series(clip, joint, image=False)
            s2 = angle_series(clip, joint, image=True)
            pairs = [(a, b) for a, b in zip(s3, s2) if a is not None and b is not None]
            diffs = [a - b for a, b in pairs]
            rows.append(
                {
                    "clip_id": cid,
                    "group": group_of(clip),
                    "joint": joint,
                    "valid_3d": sum(v is not None for v in s3) / len(clip),
                    "valid_2d": sum(v is not None for v in s2) / len(clip),
                    "paired": len(pairs),
                    "median_abs_diff": median(abs(d) for d in diffs),
                    "p95_abs_diff": quantile([abs(d) for d in diffs], 0.95),
                    "mean_signed_3d_minus_2d": mean(diffs),
                    "range3d_p95_p05": robust_range(s3),
                    "range2d_p95_p05": robust_range(s2),
                }
            )
    return rows


def aggregate_by_group(rows, keys, values):
    grouped = defaultdict(list)
    for row in rows:
        grouped[tuple(row[k] for k in keys)].append(row)
    out = []
    for key, items in sorted(grouped.items()):
        record = dict(zip(keys, key))
        record["clips"] = len(items)
        for value in values:
            record[f"{value}_median"] = median(item[value] for item in items)
        out.append(record)
    return out


# --- F. filters ---------------------------------------------------------------------------------


def filter_rows(clips: dict):
    rows = []
    for cid, clip in clips.items():
        for joint in JOINTS:
            s3 = angle_series(clip, joint, image=False)
            s2 = angle_series(clip, joint, image=True)
            raw_p95 = filters.adjacent_difference_p95(s3)
            row = {
                "clip_id": cid,
                "group": group_of(clip),
                "joint": joint,
                "valid": sum(v is not None for v in s3),
                "raw_adjdiff_p95": raw_p95,
            }
            for name, run in evaluation.FILTER_CHAINS.items():
                if name == "raw":
                    continue
                out = run(s3, s2, clip.hz)
                p95 = filters.adjacent_difference_p95(out)
                row[f"{name}_adjdiff_p95"] = p95
                row[f"{name}_reduction"] = None if not raw_p95 or p95 is None else 1 - p95 / raw_p95
                row[f"{name}_valid"] = sum(v is not None for v in out)
                row[f"{name}_range_p95_p05"] = robust_range(out)
            row["raw_range_p95_p05"] = robust_range(s3)
            if any(v is not None for v in s3):
                rows.append(row)
    return rows


def path_rows(clips: dict):
    rows = []
    for cid, clip in clips.items():
        scale = indicators.image_torso_scale(clip, clip.image)
        for name in ("left_wrist", "right_wrist", "left_ankle", "right_ankle"):
            points = indicators.point_series(clip, clip.image, INDEX[name])
            norm = [None if p is None else (p[0] / scale, p[1] / scale) for p in points]
            med = filters.median_filter([None if p is None else p[0] for p in norm])
            med_y = filters.median_filter([None if p is None else p[1] for p in norm])
            median_points = [None if x is None or y is None else (x, y) for x, y in zip(med, med_y)]
            sg = indicators.smooth_points(norm)
            # common support: samples valid in every variant
            common = [
                None if any(v[i] is None for v in (norm, median_points, sg)) else i
                for i in range(len(norm))
            ]

            def restricted(series):
                return [series[i] if common[i] is not None else None for i in range(len(series))]

            raw_len = indicators.path_length(restricted(norm))
            rows.append(
                {
                    "clip_id": cid,
                    "group": group_of(clip),
                    "point": name,
                    "raw_path_tl": raw_len,
                    "median5_shortening": None
                    if not raw_len
                    else 1 - indicators.path_length(restricted(median_points)) / raw_len,
                    "sg5_shortening": None
                    if not raw_len
                    else 1 - indicators.path_length(restricted(sg)) / raw_len,
                }
            )
    return rows


def v05_case(clip10: Clip, clip30: Clip | None, joint="left_knee", start=19800, end=20800):
    s3 = angle_series(clip10, joint, image=False)
    s2 = angle_series(clip10, joint, image=True)
    outputs = {name: run(s3, s2, clip10.hz) for name, run in evaluation.FILTER_CHAINS.items()}
    corroborated = evaluation.corroboration(s3, s2)
    _, flags = filters.peak_preserving(s3, corroborated=corroborated)
    rows = []
    for t, time in enumerate(clip10.times_ms):
        if start <= time <= end:
            rows.append(
                {
                    "hz": 10,
                    "time_ms": time,
                    "angle_3d": s3[t],
                    "angle_2d": s2[t],
                    "corroborated_by_2d": corroborated[t],
                    "gated_flag": flags[t],
                    **{name: out[t] for name, out in outputs.items()},
                }
            )
    if clip30 is not None:
        s3_30 = angle_series(clip30, joint, image=False)
        s2_30 = angle_series(clip30, joint, image=True)
        for t, time in enumerate(clip30.times_ms):
            if start <= time <= end:
                rows.append({"hz": 30, "time_ms": time, "angle_3d": s3_30[t], "angle_2d": s2_30[t]})
    # retention of the largest raw excursion in 20.1-20.4 s vs each filter
    index = [t for t, time in enumerate(clip10.times_ms) if 20100 <= time <= 20400]
    window = (index[0], index[-1])
    retention = {}
    for name, out in outputs.items():
        if name == "raw":
            continue
        result = filters.peak_retention(s3, out, window)
        retention[name] = {
            k: result.get(k)
            for k in (
                "raw_amplitude",
                "filtered_amplitude",
                "amplitude_retention",
                "peak_shift_samples",
            )
        }
    adj = {name: filters.adjacent_difference_p95(out) for name, out in outputs.items()}
    return rows, retention, adj


def peak_injection_summary(
    clips: dict, joints=("left_knee", "right_knee", "left_elbow", "right_elbow")
):
    rows = []
    for cid, clip in clips.items():
        for joint in joints:
            s3 = angle_series(clip, joint, image=False)
            s2 = angle_series(clip, joint, image=True)
            seed = int(hashlib.sha256(f"{cid}{joint}".encode()).hexdigest()[:8], 16)
            for row in evaluation.peak_injection(s3, s2, clip.hz, trials=5, seed=seed):
                rows.append({"clip_id": cid, "joint": joint, **row})
    grouped = defaultdict(list)
    for row in rows:
        grouped[(row["kind"], row["width"])].append(row)
    summary = []
    for (kind, width), items in sorted(grouped.items()):
        record = {"kind": kind, "width_sigma_samples": width, "trials": len(items)}
        for name in evaluation.FILTER_CHAINS:
            record[f"{name}_retention_median"] = median(item[name] for item in items)
            record[f"{name}_retention_p05"] = quantile([item[name] for item in items], 0.05)
        record["gated_rejected_centre_fraction"] = mean(
            float(item["gated_rejected_centre"]) for item in items
        )
        summary.append(record)
    return rows, summary


# --- G. gaps ------------------------------------------------------------------------------------


def gap_rows(clips: dict, gaps=(1, 2, 3)):
    rows = []
    for cid, clip in clips.items():
        torso_px = indicators.image_torso_scale(clip, clip.image)
        world_torso = median(filters_torso_world(f) for f in clip.world)
        torso_img_series = [None if f is None else _torso_img(clip, f) for f in clip.image]
        torso_world_series = [None if f is None else filters_torso_world(f) for f in clip.world]
        series = {
            "torso_length_image": [None if v is None else v / torso_px for v in torso_img_series],
            "torso_length_world": [
                None if v is None else v / world_torso for v in torso_world_series
            ],
        }
        for name in ("left_wrist", "right_wrist", "left_ankle", "right_ankle"):
            series[name] = [
                None if p is None else (p[0] / torso_px, p[1] / torso_px)
                for p in indicators.point_series(clip, clip.image, INDEX[name])
            ]
        for name, values in series.items():
            scalar = not isinstance(next((v for v in values if v is not None), 0.0), tuple)
            for gap in gaps:
                if scalar:
                    errors = filters.holdout_interpolation_errors(
                        values, gap, lambda a, b: abs(a - b), lambda a, b, f: a + f * (b - a)
                    )
                else:
                    errors = filters.holdout_interpolation_errors(
                        values,
                        gap,
                        math.dist,
                        lambda a, b, f: (a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])),
                    )
                rows.append(
                    {
                        "clip_id": cid,
                        "group": group_of(clip),
                        "series": name,
                        "gap": gap,
                        "n": len(errors),
                        "p50_error_tl": median(errors),
                        "p95_error_tl": quantile(errors, 0.95),
                    }
                )
    return rows


def _torso_img(clip, frame):
    from .geometry import torso_length

    return torso_length(frame, image=True, width=clip.width, height=clip.height)


def filters_torso_world(frame):
    from .geometry import torso_length

    return None if frame is None else torso_length(frame, image=False)


# --- H. indicators ------------------------------------------------------------------------------


def indicator_rows(clips: dict, guards: dict):
    rows = []
    for cid, clip in clips.items():
        action = clip.meta["clip"]["action"]
        for stream in ("original", "guard_candidate"):
            fi = clip.image if stream == "original" else guards[cid].candidate_image
            fw = clip.world if stream == "original" else guards[cid].candidate_world
            if action == "云手":
                values = indicators.yunshou(clip, fi)
            else:
                values = indicators.louxi(clip, fi, fw)
            rows.append({"clip_id": cid, "group": group_of(clip), "stream": stream, **values})
    return rows


def repeatability_rows(rows):
    grouped = defaultdict(list)
    for row in rows:
        if row["stream"] == "original":
            grouped[row["group"]].append(row)
    out = []
    for group, items in sorted(grouped.items()):
        keys = [
            k
            for k, v in items[0].items()
            if isinstance(v, (int, float)) and not isinstance(v, bool) and k not in ("samples",)
        ]
        for key in keys:
            values = [item.get(key) for item in items]
            if any(v is None for v in values):
                continue
            out.append(
                {
                    "group": group,
                    "indicator": key,
                    "takes": len(values),
                    "values": [round(v, 4) for v in values],
                    "mean": mean(values),
                    "sd": stdev(values),
                    "cv": coefficient_of_variation(values),
                }
            )
    return out


# --- I. events ----------------------------------------------------------------------------------


def event_rows(clips: dict):
    sensitivity, candidates = [], []
    for cid, clip in clips.items():
        action = clip.meta["clip"]["action"]
        scale = indicators.image_torso_scale(clip, clip.image)
        if action == "云手":
            difference = indicators.wrist_height_difference(clip, clip.image, scale)
            smooth = filters.savitzky_golay(difference)
            for label, series in (("raw", difference), ("sg5", smooth)):
                for h in (0.0, 0.02, 0.05, 0.1, 0.2):
                    idx = indicators.crossings(series, h)
                    sensitivity.append(
                        {
                            "clip_id": cid,
                            "event": "wrist_height_exchange",
                            "smoothing": label,
                            "parameter": f"hysteresis_tl={h}",
                            "count": len(idx),
                        }
                    )
                    if label == "sg5" and h == 0.05:
                        candidates += _candidate_rows(clip, "wrist_height_exchange", idx)
            for side, index in (("left", 15), ("right", 16)):
                pts = indicators.smooth_points(indicators.point_series(clip, clip.image, index))
                sp = [None if v is None else v / scale for v in indicators.speed(pts, clip.hz)]
                for fraction in (0.2, 0.3, 0.4):
                    idx = events.troughs_below(sp, fraction, int(0.5 * clip.hz))
                    sensitivity.append(
                        {
                            "clip_id": cid,
                            "event": f"{side}_wrist_deceleration_min",
                            "smoothing": "sg5",
                            "parameter": f"fraction_p90={fraction}",
                            "count": len(idx),
                        }
                    )
                    if fraction == 0.3:
                        candidates += _candidate_rows(clip, f"{side}_wrist_deceleration_min", idx)
        else:
            side = indicators.visible_side(clip.image, 25, 26)
            for label, image in (("3d", False), ("2d", True)):
                series = filters.savitzky_golay(angle_series(clip, f"{side}_knee", image=image))
                for prominence in (5, 10, 20, 30):
                    idx = events.local_extrema(
                        series, kind="min", prominence=prominence, min_separation=int(0.5 * clip.hz)
                    )
                    sensitivity.append(
                        {
                            "clip_id": cid,
                            "event": f"{side}_knee_min_{label}",
                            "smoothing": "sg5",
                            "parameter": f"prominence_deg={prominence}",
                            "count": len(idx),
                        }
                    )
                    if prominence == 20 and label == "2d":
                        candidates += _candidate_rows(clip, f"{side}_knee_min", idx)
            for s, index in (("left", 27), ("right", 28)):
                pts = indicators.smooth_points(indicators.point_series(clip, clip.image, index))
                sp = [None if v is None else v / scale for v in indicators.speed(pts, clip.hz)]
                for fraction in (0.4, 0.6, 0.8):
                    troughs = events.troughs_below(sp, fraction, int(0.5 * clip.hz))
                    steps = indicators.step_candidates(sp, clip.hz, fraction)
                    sensitivity.append(
                        {
                            "clip_id": cid,
                            "event": f"{s}_ankle_speed_trough",
                            "smoothing": "sg5",
                            "parameter": f"fraction_p90={fraction}",
                            "count": len(troughs),
                        }
                    )
                    sensitivity.append(
                        {
                            "clip_id": cid,
                            "event": f"{s}_ankle_step_peak",
                            "smoothing": "sg5",
                            "parameter": f"fraction_p90={fraction}",
                            "count": len(steps),
                        }
                    )
                    if fraction == 0.6:
                        candidates += _candidate_rows(clip, f"{s}_ankle_step_peak", steps)
                        candidates += _candidate_rows(clip, f"{s}_ankle_speed_trough", troughs)
    return sensitivity, candidates


def _candidate_rows(clip, event_type, indices):
    return [
        {
            "clip_id": clip.clip_id,
            "event_type": event_type,
            "time_ms": clip.times_ms[i],
            "source": events.EVENT_VERSION,
        }
        for i in indices
    ]


# --- J. annotation templates ----------------------------------------------------------------------

EVENT_TEMPLATE_HEADER = [
    "clip_id",
    "annotator_id",
    "event_type",
    "side",
    "time_ms",
    "start_ms",
    "end_ms",
    "repeat_index",
    "visibility",
    "confidence",
    "note",
]
IDENTITY_TEMPLATE_HEADER = [
    "clip_id",
    "annotator_id",
    "window_start_ms",
    "window_end_ms",
    "review_reason",
    "time_ms",
    "landmark_group",
    "model_left_label_is_true_left",
    "visibility",
    "occluded_by",
    "note",
]
ANGLE_TEMPLATE_HEADER = [
    "clip_id",
    "annotator_id",
    "time_ms",
    "joint",
    "sampling_reason",
    "reference_angle_2d_deg",
    "measurement_tool",
    "visibility",
    "note",
]


def merge_windows(windows: list[dict]) -> list[dict]:
    """Merge overlapping review windows per clip, keeping every distinct reason."""
    merged: list[dict] = []
    for window in sorted(windows, key=lambda w: (w["clip_id"], w["window_start_ms"])):
        last = merged[-1] if merged else None
        if (
            last
            and last["clip_id"] == window["clip_id"]
            and (window["window_start_ms"] <= last["window_end_ms"])
        ):
            last["window_end_ms"] = max(last["window_end_ms"], window["window_end_ms"])
            reasons = last["review_reason"].split("|")
            if window["review_reason"] not in reasons:
                last["review_reason"] = "|".join(reasons + [window["review_reason"]])
        else:
            merged.append(dict(window))
    return merged


def annotation_templates(out: Path, clips: dict, segments, occlusions) -> None:
    write_csv(out / "annotation_events_template.csv", [dict.fromkeys(EVENT_TEMPLATE_HEADER, "")])
    identity_windows = []
    for segment in segments:
        if segment["hz"] != 10:
            continue
        identity_windows.append(
            {
                "clip_id": segment["clip_id"],
                "annotator_id": "",
                "window_start_ms": max(0, segment["start_ms"] - 400),
                "window_end_ms": segment["end_ms"] + 400,
                "review_reason": f"guard_{segment['part']}_{segment['decision']}",
            }
        )
    for occ in occlusions:
        if occ["samples"] >= 10 and occ["landmark"] in (
            "left_wrist",
            "right_wrist",
            "left_ankle",
            "right_ankle",
        ):
            identity_windows.append(
                {
                    "clip_id": occ["clip_id"],
                    "annotator_id": "",
                    "window_start_ms": max(0, occ["start_ms"] - 400),
                    "window_end_ms": occ["end_ms"] + 400,
                    "review_reason": f"occlusion_{occ['landmark']}",
                }
            )
    rows = [
        {**dict.fromkeys(IDENTITY_TEMPLATE_HEADER, ""), **w}
        for w in merge_windows(identity_windows)
    ]
    write_csv(out / "annotation_identity_review.csv", rows)
    angle_rows = []
    for cid, clip in clips.items():
        joints = (
            ["left_elbow", "right_elbow"]
            if clip.meta["clip"]["action"] == "云手"
            else ["left_knee", "right_knee"]
        )
        for time in clip.times_ms:
            if time % 2000 == 0:  # ordinary frames every 2 s, by rule, not by anomaly
                for joint in joints:
                    angle_rows.append(
                        {
                            **dict.fromkeys(ANGLE_TEMPLATE_HEADER, ""),
                            "clip_id": cid,
                            "time_ms": time,
                            "joint": joint,
                            "sampling_reason": "rule_every_2s",
                        }
                    )
    for cid, time, joint in (
        ("V08", 15300, "right_knee"),
        ("V08", 15400, "right_knee"),
        ("V05", 20200, "left_knee"),
        ("V05", 20300, "left_knee"),
        ("V01", 6300, "right_knee"),
        ("V01", 6400, "right_knee"),
        ("V08", 15500, "right_knee"),
        ("V08", 15700, "right_knee"),
    ):
        angle_rows.append(
            {
                **dict.fromkeys(ANGLE_TEMPLATE_HEADER, ""),
                "clip_id": cid,
                "time_ms": time,
                "joint": joint,
                "sampling_reason": "known_anomaly",
            }
        )
    write_csv(out / "annotation_angle_reference.csv", angle_rows)


# --- K. runtime comparison ---


def runtime_comparison_rows(clips: dict, other: dict):
    """Same media times, two runtimes: angle (3D/2D) and image-landmark pixel differences."""
    rows = []
    for cid, clip in clips.items():
        peer = other.get(cid)
        if peer is None:
            continue
        index = {round(t): i for i, t in enumerate(peer.times_ms)}
        common = [(i, index[round(t)]) for i, t in enumerate(clip.times_ms) if round(t) in index]
        for joint in JOINTS:
            for label, image in (("3d", False), ("2d", True)):
                a = angle_series(clip, joint, image=image)
                b = angle_series(peer, joint, image=image)
                diffs = [
                    abs(a[i] - b[j]) for i, j in common if a[i] is not None and b[j] is not None
                ]
                rows.append(
                    {
                        "clip_id": cid,
                        "group": group_of(clip),
                        "item": f"{joint}_{label}",
                        "paired": len(diffs),
                        "median_abs": median(diffs),
                        "p95_abs": quantile(diffs, 0.95),
                        "max_abs": max(diffs, default=None),
                    }
                )
        for name in (
            "left_wrist",
            "right_wrist",
            "left_ankle",
            "right_ankle",
            "left_knee",
            "right_knee",
        ):
            pa = indicators.point_series(clip, clip.image, INDEX[name])
            pb = indicators.point_series(peer, peer.image, INDEX[name])
            diffs = [
                math.dist(pa[i], pb[j])
                for i, j in common
                if pa[i] is not None and pb[j] is not None
            ]
            rows.append(
                {
                    "clip_id": cid,
                    "group": group_of(clip),
                    "item": f"{name}_px",
                    "paired": len(diffs),
                    "median_abs": median(diffs),
                    "p95_abs": quantile(diffs, 0.95),
                    "max_abs": max(diffs, default=None),
                }
            )
    return rows


# --- main -----------------------------------------------------------------------------------------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Round-3 offline pose analysis")
    parser.add_argument("--keypoints", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--quick", action="store_true", help="fewer injection trials")
    parser.add_argument(
        "--compare",
        type=Path,
        default=None,
        help="another runtime's keypoint dir (10 Hz) for a cross-runtime table",
    )
    args = parser.parse_args(argv)
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    clips10 = {cid: load_clip(args.keypoints / f"{cid}_10hz.json") for cid in CLIPS}
    clips30 = {
        cid: load_clip(args.keypoints / f"{cid}_30hz.json")
        for cid in CLIPS
        if (args.keypoints / f"{cid}_30hz.json").exists()
    }
    config = identity.GuardConfig()
    summary: dict = {
        "guard_version": identity.GUARD_VERSION,
        "guard_config": vars(config),
        "filter_version": filters.FILTER_VERSION,
        "indicator_version": indicators.INDICATOR_VERSION,
        "event_version": events.EVENT_VERSION,
        "provenance": clips10["V01"].meta["provenance"],
    }

    write_csv(out / "extraction_summary.csv", extraction_rows(clips10, clips30))

    id_rows, seg_rows, guards10 = identity_rows(clips10, 10, config)
    id_rows30, seg_rows30, guards30 = identity_rows(clips30, 30, config)
    write_csv(out / "identity_frames.csv", id_rows + id_rows30)
    write_csv(out / "identity_segments.csv", seg_rows + seg_rows30)
    focus = focus_rows(clips10["V08"], guards10["V08"], 14600, 16600)
    if "V08" in guards30:
        focus += focus_rows(clips30["V08"], guards30["V08"], 14600, 16600)
    write_csv(out / "identity_focus_V08.csv", focus)
    write_csv(
        out / "identity_focus_V04.csv", focus_rows(clips10["V04"], guards10["V04"], 3200, 5000)
    )

    occ_rows, cov_rows = occlusion_rows(clips10)
    write_csv(out / "occlusion_segments.csv", occ_rows)
    write_csv(out / "landmark_coverage.csv", cov_rows)

    inj_rows = injection_rows(clips10, config, trials=2 if args.quick else 6)
    write_csv(out / "identity_injection_by_clip.csv", inj_rows)
    inj_summary = aggregate_injection(inj_rows)
    write_csv(out / "identity_injection_summary.csv", inj_summary)
    summary["identity_injection"] = inj_summary

    cmp_rows = angle_comparison_rows(clips10)
    write_csv(out / "angle_2d_vs_3d.csv", cmp_rows)
    cmp_group = aggregate_by_group(
        cmp_rows,
        ["group", "joint"],
        [
            "median_abs_diff",
            "p95_abs_diff",
            "range3d_p95_p05",
            "range2d_p95_p05",
            "valid_3d",
            "valid_2d",
        ],
    )
    write_csv(out / "angle_2d_vs_3d_by_group.csv", cmp_group)

    f_rows = filter_rows(clips10)
    write_csv(out / "filter_adjacent_difference.csv", f_rows)
    summary["filter_reduction_median"] = {
        name: median(r[f"{name}_reduction"] for r in f_rows)
        for name in ("median5", "sg5", "one_euro", "gated_hampel_sg")
    }
    summary["filter_valid_retained_median"] = {
        name: median(r[f"{name}_valid"] / r["valid"] for r in f_rows if r["valid"])
        for name in ("median5", "sg5", "one_euro", "gated_hampel_sg")
    }
    p_rows = path_rows(clips10)
    write_csv(out / "filter_path_shortening.csv", p_rows)
    v05_rows, v05_retention, v05_adj = v05_case(clips10["V05"], clips30.get("V05"))
    write_csv(out / "filter_case_V05_left_knee.csv", v05_rows)
    summary["v05_case"] = {"retention": v05_retention, "adjacent_difference_p95": v05_adj}
    v08_rows, v08_retention, v08_adj = v05_case(
        clips10["V08"], clips30.get("V08"), "right_knee", 14800, 16000
    )
    write_csv(out / "filter_case_V08_right_knee.csv", v08_rows)
    pk_rows, pk_summary = peak_injection_summary(clips10)
    write_csv(out / "filter_peak_injection.csv", pk_rows)
    write_csv(out / "filter_peak_injection_summary.csv", pk_summary)
    summary["peak_injection"] = pk_summary

    g_rows = gap_rows(clips10)
    write_csv(out / "gap_holdout.csv", g_rows)
    write_csv(
        out / "gap_holdout_summary.csv",
        aggregate_by_group(g_rows, ["series", "gap"], ["p50_error_tl", "p95_error_tl"]),
    )

    ind_rows = indicator_rows(clips10, guards10)
    write_csv(out / "indicators.csv", ind_rows)
    rep_rows = repeatability_rows(ind_rows)
    write_csv(out / "repeatability.csv", rep_rows)

    sens, cands = event_rows(clips10)
    write_csv(out / "event_sensitivity.csv", sens)
    write_csv(out / "event_candidates.csv", cands)

    if args.compare is not None:
        other = {
            cid: load_clip(args.compare / f"{cid}_10hz.json")
            for cid in CLIPS
            if (args.compare / f"{cid}_10hz.json").exists()
        }
        rt_rows = runtime_comparison_rows(clips10, other)
        write_csv(out / "runtime_comparison.csv", rt_rows)
        write_csv(
            out / "runtime_comparison_by_group.csv",
            aggregate_by_group(rt_rows, ["group", "item"], ["median_abs", "p95_abs"]),
        )
        summary["runtime_comparison_against"] = str(args.compare.name)

    annotation_templates(out, clips10, seg_rows, occ_rows)
    (out / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=1, default=str) + "\n", encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
