"""Private round-3 figures (trajectories/curves only, never video frames).

    uv run --project ml/pose_extract python -m ml.taichi_pose.figures \
        --keypoints <dir> --round3 <round3 dir> [--label browser]
"""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

from . import evaluation, identity, indicators
from .quality import load_clip

SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"]  # fixed categorical order
TEXT, GRID = "#333333", "#e3e3e3"


def _axes(plt, title, xlabel, ylabel):
    figure, axis = plt.subplots(figsize=(9, 4.2), dpi=130)
    axis.set_title(title, color=TEXT, fontsize=11, loc="left")
    axis.set_xlabel(xlabel, color=TEXT)
    axis.set_ylabel(ylabel, color=TEXT)
    axis.grid(color=GRID, linewidth=0.8)
    axis.set_axisbelow(True)
    for side in ("top", "right"):
        axis.spines[side].set_visible(False)
    return figure, axis


def _times(clip, start, end):
    return [i for i, t in enumerate(clip.times_ms) if start <= t <= end]


def _plot(axis, xs, ys, label, colour, **kwargs):
    axis.plot(
        xs,
        [float("nan") if v is None else v for v in ys],
        label=label,
        color=colour,
        linewidth=2,
        **kwargs,
    )


def knee_case(plt, clip, joint, start, end, path, title):
    guard = identity.guard_clip(clip)
    idx = _times(clip, start, end)
    xs = [clip.times_ms[i] / 1000 for i in idx]
    s3 = indicators.joint_series(clip, clip.image, clip.world, joint, image=False)
    s2 = indicators.joint_series(clip, clip.image, clip.world, joint, image=True)
    cand = indicators.joint_series(
        clip, guard.candidate_image, guard.candidate_world, joint, image=False
    )
    s3c = [s3[i] for i in idx]
    gated = evaluation.FILTER_CHAINS["gated_hampel_sg"](s3, s2, clip.hz)
    median5 = evaluation.FILTER_CHAINS["median5"](s3, s2, clip.hz)
    figure, axis = _axes(plt, title, "time (s)", "angle (deg)")
    _plot(axis, xs, s3c, "3D original", SERIES[0], marker="o", markersize=4)
    _plot(axis, xs, [s2[i] for i in idx], "2D original", SERIES[1], marker="s", markersize=4)
    _plot(axis, xs, [cand[i] for i in idx], "3D guard candidate", SERIES[2], linestyle="--")
    _plot(axis, xs, [median5[i] for i in idx], "3D median5 (legacy)", SERIES[3])
    _plot(axis, xs, [gated[i] for i in idx], "3D gated Hampel+SG", SERIES[4])
    axis.legend(frameon=False, fontsize=8, ncol=3)
    figure.tight_layout()
    figure.savefig(path)
    plt.close(figure)


def wrist_paths(plt, clip, path):
    scale = indicators.image_torso_scale(clip, clip.image)
    pelvis = indicators.pelvis_series(clip, clip.image)
    figure, axis = _axes(
        plt,
        f"{clip.clip_id} wrist path relative to pelvis (torso lengths)",
        "x / torso",
        "y / torso (down)",
    )
    for colour, (label, index) in zip(SERIES, (("left wrist", 15), ("right wrist", 16))):
        rel = indicators.relative(indicators.point_series(clip, clip.image, index), pelvis, scale)
        axis.plot(
            [p[0] if p else float("nan") for p in rel],
            [p[1] if p else float("nan") for p in rel],
            color=colour,
            linewidth=1.2,
            label=label,
        )
    axis.invert_yaxis()
    axis.set_aspect("equal")
    axis.legend(frameon=False, fontsize=8)
    figure.tight_layout()
    figure.savefig(path)
    plt.close(figure)


def retention_bars(plt, round3: Path, path):
    with (round3 / "filter_peak_injection_summary.csv").open(encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    names = ["median5", "sg5", "one_euro", "gated_hampel_sg"]
    labels = [f"{r['kind']} w={r['width_sigma_samples']}" for r in rows]
    figure, axis = _axes(
        plt,
        "Injected component left after filtering (median; peaks: keep high, spikes: keep low)",
        "",
        "retained fraction",
    )
    width = 0.2
    for k, (name, colour) in enumerate(zip(names, SERIES)):
        values = [float(r[f"{name}_retention_median"]) for r in rows]
        axis.bar(
            [i + (k - 1.5) * width for i in range(len(rows))],
            values,
            width * 0.9,
            color=colour,
            label=name,
        )
    axis.set_xticks(range(len(rows)), labels)
    axis.set_ylim(0, 1.05)
    axis.legend(frameon=False, fontsize=8, ncol=4)
    figure.tight_layout()
    figure.savefig(path)
    plt.close(figure)


def main(argv=None) -> int:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    parser = argparse.ArgumentParser()
    parser.add_argument("--keypoints", type=Path, required=True)
    parser.add_argument("--round3", type=Path, required=True)
    args = parser.parse_args(argv)
    out = args.round3 / "figures"
    out.mkdir(parents=True, exist_ok=True)
    v08 = load_clip(args.keypoints / "V08_10hz.json")
    knee_case(
        plt,
        v08,
        "right_knee",
        14000,
        17000,
        out / "V08_right_knee.png",
        "V08 right knee 14-17 s: original vs guard candidate vs filters",
    )
    v05 = load_clip(args.keypoints / "V05_10hz.json")
    knee_case(
        plt,
        v05,
        "left_knee",
        19000,
        21500,
        out / "V05_left_knee.png",
        "V05 left knee 19-21.5 s: original vs filters",
    )
    v01 = load_clip(args.keypoints / "V01_10hz.json")
    wrist_paths(plt, v01, out / "V01_relative_wrist_paths.png")
    retention_bars(plt, args.round3, out / "peak_injection_retention.png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
