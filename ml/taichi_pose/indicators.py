"""Candidate technical indicators (NOT norms, scores or clinical thresholds).

All spatial values are normalised by the clip's median image torso length (shoulder midpoint to
hip midpoint, aspect-correct pixels) so they are unit-free "torso lengths" (TL). Unknown samples
stay ``None`` and are excluded from every statistic; each indicator reports its valid denominator.
"""

from __future__ import annotations

import math
from collections.abc import Sequence

from .filters import runs, savitzky_golay
from .geometry import JOINTS, Frame, angle_2d, angle_3d, confidence, in_frame, midpoint, usable
from .quality import Clip
from .stats import median, quantile, robust_range

INDICATOR_VERSION = "taichi-candidate-indicators-v1"
Point2 = tuple[float, float] | None


def image_torso_scale(clip: Clip, frames: Sequence[Frame]) -> float | None:
    values = []
    for frame in frames:
        if frame is None:
            continue
        shoulder, hip = midpoint(frame[11], frame[12]), midpoint(frame[23], frame[24])
        if shoulder and hip:
            values.append(
                math.hypot(
                    (shoulder[0] - hip[0]) * clip.width, (shoulder[1] - hip[1]) * clip.height
                )
            )
    return median(values)


def point_series(clip: Clip, frames: Sequence[Frame], index: int) -> list[Point2]:
    out: list[Point2] = []
    for frame in frames:
        point = None if frame is None else frame[index]
        out.append(
            (point[0] * clip.width, point[1] * clip.height)
            if usable(point) and in_frame(point)
            else None
        )
    return out


def pelvis_series(clip: Clip, frames: Sequence[Frame]) -> list[Point2]:
    out: list[Point2] = []
    for frame in frames:
        centre = None if frame is None else midpoint(frame[23], frame[24])
        out.append(None if centre is None else (centre[0] * clip.width, centre[1] * clip.height))
    return out


def relative(points: Sequence[Point2], origin: Sequence[Point2], scale: float) -> list[Point2]:
    return [
        None if p is None or o is None else ((p[0] - o[0]) / scale, (p[1] - o[1]) / scale)
        for p, o in zip(points, origin)
    ]


def path_length(points: Sequence[Point2]) -> float:
    """Sum of step lengths between consecutive valid samples only (never across a gap)."""
    return sum(
        math.dist(a, b) for a, b in zip(points, points[1:]) if a is not None and b is not None
    )


def smooth_points(points: Sequence[Point2], window: int = 5) -> list[Point2]:
    xs = savitzky_golay([None if p is None else p[0] for p in points], window)
    ys = savitzky_golay([None if p is None else p[1] for p in points], window)
    return [None if x is None else (x, y) for x, y in zip(xs, ys)]


def speed(points: Sequence[Point2], hz: float) -> list[float | None]:
    """Central-difference speed inside valid runs (one-sided at run ends)."""
    out: list[float | None] = [None] * len(points)
    for start, end in runs([None if p is None else 0.0 for p in points]):
        if end == start:
            continue
        for i in range(start, end + 1):
            a, b = max(start, i - 1), min(end, i + 1)
            out[i] = math.dist(points[a], points[b]) * hz / (b - a)
    return out


def crossings(values: Sequence[float | None], hysteresis: float) -> list[int]:
    """Indices where the sign of ``values`` flips with hysteresis; the state resets at gaps."""
    events, state = [], 0
    previous_valid = None
    for index, value in enumerate(values):
        if value is None:
            state, previous_valid = 0, None
            continue
        new_state = 1 if value > hysteresis else -1 if value < -hysteresis else state
        if state and new_state and new_state != state and previous_valid is not None:
            events.append(index)
        if new_state:
            state = new_state
        previous_valid = index
    return events


def _valid_fraction(values: Sequence) -> float:
    return sum(v is not None for v in values) / len(values) if values else 0.0


def yunshou(clip: Clip, frames: Sequence[Frame] | None = None, hysteresis: float = 0.05) -> dict:
    frames = clip.image if frames is None else frames
    scale = image_torso_scale(clip, frames)
    pelvis = pelvis_series(clip, frames)
    result: dict = {
        "indicator_version": INDICATOR_VERSION,
        "torso_px": scale,
        "samples": len(frames),
    }
    if not scale:
        return result
    duration_s = len(frames) / clip.hz
    for side, index in (("left", 15), ("right", 16)):
        rel = relative(point_series(clip, frames, index), pelvis, scale)
        result[f"{side}_wrist_valid_fraction"] = _valid_fraction(rel)
        result[f"{side}_wrist_x_p95_p05"] = robust_range(p[0] for p in rel if p)
        result[f"{side}_wrist_y_p95_p05"] = robust_range(p[1] for p in rel if p)
        result[f"{side}_wrist_x_range"] = robust_range((p[0] for p in rel if p), 0.0, 1.0)
        result[f"{side}_wrist_path_tl"] = path_length(rel)
        result[f"{side}_wrist_path_smoothed_tl"] = path_length(smooth_points(rel))
        result[f"{side}_wrist_path_tl_per_s"] = path_length(rel) / duration_s
    pelvis_x = [None if p is None else p[0] / scale for p in pelvis]
    result["pelvis_valid_fraction"] = _valid_fraction(pelvis_x)
    result["pelvis_lateral_p95_p05"] = robust_range(pelvis_x)
    result["pelvis_path_tl"] = path_length(
        [None if p is None else (p[0] / scale, p[1] / scale) for p in pelvis]
    )
    difference = wrist_height_difference(clip, frames, scale)
    result["wrist_height_crossings"] = len(crossings(difference, hysteresis))
    result["wrist_height_hysteresis_tl"] = hysteresis
    return result


def wrist_height_difference(
    clip: Clip, frames: Sequence[Frame], scale: float
) -> list[float | None]:
    """(left wrist y - right wrist y) / torso; positive = left wrist lower in the image."""
    left, right = point_series(clip, frames, 15), point_series(clip, frames, 16)
    return [None if a is None or b is None else (a[1] - b[1]) / scale for a, b in zip(left, right)]


def joint_series(
    clip: Clip,
    frames_image: Sequence[Frame],
    frames_world: Sequence[Frame],
    joint: str,
    *,
    image: bool,
) -> list[float | None]:
    a, b, c = JOINTS[joint]
    out: list[float | None] = []
    for fi, fw in zip(frames_image, frames_world):
        if fi is None or fw is None:
            out.append(None)
        elif image:
            out.append(angle_2d(fi[a], fi[b], fi[c], clip.width, clip.height))
        else:
            # world angle additionally requires the image points to be in frame and visible
            visible = all(usable(fi[i]) and in_frame(fi[i]) for i in (a, b, c))
            out.append(angle_3d(fw[a], fw[b], fw[c]) if visible else None)
    return out


def visible_side(frames: Sequence[Frame], index_left: int, index_right: int) -> str:
    def score(index):
        return (
            median(confidence(f[index]) for f in frames if f is not None and f[index] is not None)
            or 0.0
        )

    return "left" if score(index_left) > score(index_right) else "right"


def torso_lean(clip: Clip, frames_image: Sequence[Frame], frames_world: Sequence[Frame]):
    """Angle (deg) of hip-mid -> shoulder-mid from vertical: image (pixels) and world."""
    lean_image, lean_world = [], []
    for fi, fw in zip(frames_image, frames_world):
        shoulder_i = None if fi is None else midpoint(fi[11], fi[12])
        hip_i = None if fi is None else midpoint(fi[23], fi[24])
        if shoulder_i and hip_i:
            dx, dy = (
                (shoulder_i[0] - hip_i[0]) * clip.width,
                (shoulder_i[1] - hip_i[1]) * clip.height,
            )
            lean_image.append(math.degrees(math.atan2(abs(dx), -dy)))
        else:
            lean_image.append(None)
        shoulder_w = None if fw is None else midpoint(fw[11], fw[12], 3)
        hip_w = None if fw is None else midpoint(fw[23], fw[24], 3)
        if shoulder_w and hip_w:
            v = [shoulder_w[i] - hip_w[i] for i in range(3)]
            norm = math.hypot(*v)
            lean_world.append(
                math.degrees(math.acos(max(-1, min(1, -v[1] / norm)))) if norm else None
            )
        else:
            lean_world.append(None)
    return lean_image, lean_world


def step_candidates(
    speeds: Sequence[float | None], hz: float, fraction: float = 0.6, min_separation_s: float = 0.5
) -> list[int]:
    """Local speed maxima above ``fraction * P90`` separated by ``min_separation_s``."""
    p90 = quantile(speeds, 0.9)
    if not p90:
        return []
    threshold = fraction * p90
    peaks = []
    for i in range(1, len(speeds) - 1):
        s = speeds[i]
        if s is None or speeds[i - 1] is None or speeds[i + 1] is None:
            continue
        if s >= threshold and s >= speeds[i - 1] and s > speeds[i + 1]:
            peaks.append(i)
    selected: list[int] = []
    for i in sorted(peaks, key=lambda j: -speeds[j]):
        if all(abs(i - j) >= min_separation_s * hz for j in selected):
            selected.append(i)
    return sorted(selected)


def louxi(
    clip: Clip,
    frames_image: Sequence[Frame] | None = None,
    frames_world: Sequence[Frame] | None = None,
    fraction: float = 0.6,
) -> dict:
    frames_image = clip.image if frames_image is None else frames_image
    frames_world = clip.world if frames_world is None else frames_world
    scale = image_torso_scale(clip, frames_image)
    side = visible_side(frames_image, 25, 26)
    result: dict = {
        "indicator_version": INDICATOR_VERSION,
        "torso_px": scale,
        "visible_side": side,
        "samples": len(frames_image),
    }
    if not scale:
        return result
    for s in ("left", "right"):
        for label, image in (("2d", True), ("3d", False)):
            series = joint_series(clip, frames_image, frames_world, f"{s}_knee", image=image)
            result[f"{s}_knee_{label}_valid_fraction"] = _valid_fraction(series)
            result[f"{s}_knee_{label}_p95_p05"] = robust_range(series)
            result[f"{s}_knee_{label}_p05"] = quantile(series, 0.05)
    for s, index in (("left", 27), ("right", 28)):
        ankle = smooth_points(point_series(clip, frames_image, index))
        sp = [None if v is None else v / scale for v in speed(ankle, clip.hz)]
        result[f"{s}_ankle_speed_p90_tl_s"] = quantile(sp, 0.9)
        result[f"{s}_ankle_speed_median_tl_s"] = median(sp)
        result[f"{s}_ankle_step_candidates"] = len(step_candidates(sp, clip.hz, fraction))
        result[f"{s}_ankle_valid_fraction"] = _valid_fraction(sp)
    lean_image, lean_world = torso_lean(clip, frames_image, frames_world)
    result["torso_lean_2d_median"] = median(lean_image)
    result["torso_lean_2d_p95_p05"] = robust_range(lean_image)
    result["torso_lean_3d_median"] = median(lean_world)
    result["torso_lean_3d_p95_p05"] = robust_range(lean_world)
    result["step_fraction_of_p90"] = fraction
    return result
