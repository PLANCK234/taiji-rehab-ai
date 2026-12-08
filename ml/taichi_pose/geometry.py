"""Landmark geometry shared by the round-3 pose algorithms (stdlib only).

A point is a list/tuple ``[x, y, z, visibility, presence]``; visibility/presence may be ``None``
(treated as 1.0, matching the web lab default). A missing frame/point is ``None`` (unknown).
"""

from __future__ import annotations

import math
from collections.abc import Sequence

Point = Sequence[float | None]
Frame = Sequence[Point] | None

MIN_CONFIDENCE = 0.5
LANDMARK_NAMES = (
    "nose",
    "left_eye_inner",
    "left_eye",
    "left_eye_outer",
    "right_eye_inner",
    "right_eye",
    "right_eye_outer",
    "left_ear",
    "right_ear",
    "mouth_left",
    "mouth_right",
    "left_shoulder",
    "right_shoulder",
    "left_elbow",
    "right_elbow",
    "left_wrist",
    "right_wrist",
    "left_pinky",
    "right_pinky",
    "left_index",
    "right_index",
    "left_thumb",
    "right_thumb",
    "left_hip",
    "right_hip",
    "left_knee",
    "right_knee",
    "left_ankle",
    "right_ankle",
    "left_heel",
    "right_heel",
    "left_foot_index",
    "right_foot_index",
)
INDEX = {name: index for index, name in enumerate(LANDMARK_NAMES)}
LEFT_RIGHT_PAIRS = (
    (1, 4),
    (2, 5),
    (3, 6),
    (7, 8),
    (9, 10),
    (11, 12),
    (13, 14),
    (15, 16),
    (17, 18),
    (19, 20),
    (21, 22),
    (23, 24),
    (25, 26),
    (27, 28),
    (29, 30),
    (31, 32),
)
JOINTS = {
    "left_shoulder": (13, 11, 23),
    "right_shoulder": (14, 12, 24),
    "left_elbow": (11, 13, 15),
    "right_elbow": (12, 14, 16),
    "left_hip": (11, 23, 25),
    "right_hip": (12, 24, 26),
    "left_knee": (23, 25, 27),
    "right_knee": (24, 26, 28),
    "left_ankle": (25, 27, 31),
    "right_ankle": (26, 28, 32),
}


def confidence(point: Point | None) -> float:
    if point is None:
        return 0.0
    visibility = 1.0 if point[3] is None else point[3]
    presence = 1.0 if len(point) < 5 or point[4] is None else point[4]
    return min(visibility, presence)


def usable(point: Point | None, threshold: float = MIN_CONFIDENCE) -> bool:
    return point is not None and confidence(point) >= threshold


def in_frame(point: Point | None) -> bool:
    return point is not None and 0.0 <= point[0] <= 1.0 and 0.0 <= point[1] <= 1.0


def _angle(first: Sequence[float], second: Sequence[float]) -> float | None:
    first_length = math.hypot(*first)
    second_length = math.hypot(*second)
    if first_length == 0 or second_length == 0:
        return None
    cosine = sum(a * b for a, b in zip(first, second)) / (first_length * second_length)
    return math.degrees(math.acos(max(-1.0, min(1.0, cosine))))


def angle_3d(
    a: Point | None, b: Point | None, c: Point | None, threshold: float = MIN_CONFIDENCE
) -> float | None:
    """Unsigned vertex angle at ``b`` from world landmarks (metres)."""
    if not all(usable(p, threshold) for p in (a, b, c)):
        return None
    return _angle([a[i] - b[i] for i in range(3)], [c[i] - b[i] for i in range(3)])


def angle_2d(
    a: Point | None,
    b: Point | None,
    c: Point | None,
    width: float,
    height: float,
    threshold: float = MIN_CONFIDENCE,
    require_in_frame: bool = True,
) -> float | None:
    """Unsigned vertex angle in aspect-correct pixel space from image landmarks."""
    points = (a, b, c)
    if not all(usable(p, threshold) for p in points):
        return None
    if require_in_frame and not all(in_frame(p) for p in points):
        return None
    return _angle(
        [(a[0] - b[0]) * width, (a[1] - b[1]) * height],
        [(c[0] - b[0]) * width, (c[1] - b[1]) * height],
    )


def joint_angle(
    frame: Frame, joint: str, *, image: bool = False, width: float = 1.0, height: float = 1.0
) -> float | None:
    if frame is None:
        return None
    a, b, c = (frame[i] for i in JOINTS[joint])
    return angle_2d(a, b, c, width, height) if image else angle_3d(a, b, c)


def pixel(point: Point | None, width: float, height: float) -> tuple[float, float] | None:
    return None if point is None else (point[0] * width, point[1] * height)


def midpoint(
    a: Point | None, b: Point | None, dims: int = 2, threshold: float = MIN_CONFIDENCE
) -> tuple[float, ...] | None:
    if not (usable(a, threshold) and usable(b, threshold)):
        return None
    return tuple((a[i] + b[i]) / 2 for i in range(dims))


def torso_length(
    frame: Frame, *, image: bool, width: float = 1.0, height: float = 1.0
) -> float | None:
    """Shoulder-midpoint to hip-midpoint distance (pixels for image, metres for world)."""
    if frame is None:
        return None
    dims = 2 if image else 3
    shoulder = midpoint(frame[11], frame[12], dims)
    hip = midpoint(frame[23], frame[24], dims)
    if shoulder is None or hip is None:
        return None
    scale = (width, height) if image else (1.0, 1.0, 1.0)
    return math.hypot(*[(shoulder[i] - hip[i]) * scale[i] for i in range(dims)])


def distance(
    a: Point | None, b: Point | None, dims: int, scale: Sequence[float] = (1.0, 1.0, 1.0)
) -> float | None:
    if a is None or b is None:
        return None
    return math.hypot(*[(a[i] - b[i]) * scale[i] for i in range(dims)])
