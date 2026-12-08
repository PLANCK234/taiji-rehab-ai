"""Clip loading, per-landmark usability and occlusion/missing segment detection."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from .geometry import LANDMARK_NAMES, MIN_CONFIDENCE, Frame, confidence, in_frame, torso_length
from .stats import median


@dataclass
class Clip:
    clip_id: str
    hz: float
    width: int
    height: int
    times_ms: list[float]
    image: list[Frame]
    world: list[Frame]
    meta: dict = field(default_factory=dict)

    @property
    def dt_ms(self) -> float:
        return 1000.0 / self.hz

    def __len__(self) -> int:
        return len(self.times_ms)

    def median_torso(self, *, image: bool) -> float | None:
        frames = self.image if image else self.world
        return median(
            torso_length(f, image=image, width=self.width, height=self.height) for f in frames
        )


def load_clip(path: Path) -> Clip:
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    frames = payload["frames"]
    return Clip(
        clip_id=payload["clip"]["clip_id"],
        hz=payload["provenance"]["sampling"]["hz"],
        width=payload["video"]["width"],
        height=payload["video"]["height"],
        times_ms=[f["timestamp_ms"] for f in frames],
        image=[f["image_landmarks"] if f["detected"] else None for f in frames],
        world=[f["world_landmarks"] if f["detected"] else None for f in frames],
        meta={"clip": payload["clip"], "provenance": payload["provenance"]},
    )


def point_state(frame: Frame, index: int, threshold: float = MIN_CONFIDENCE) -> str:
    """``no_pose`` | ``low_confidence`` | ``out_of_frame`` | ``ok`` for one image landmark."""
    if frame is None:
        return "no_pose"
    point = frame[index]
    if confidence(point) < threshold:
        return "low_confidence"
    if not in_frame(point):
        return "out_of_frame"
    return "ok"


def missing_segments(clip: Clip, index: int, min_samples: int = 1) -> list[dict]:
    """Maximal runs where an image landmark is not ``ok``; reasons counted inside each run."""
    segments: list[dict] = []
    start = None
    reasons: dict[str, int] = {}
    states = [point_state(frame, index) for frame in clip.image] + ["ok"]
    for position, state in enumerate(states):
        if state != "ok":
            if start is None:
                start, reasons = position, {}
            reasons[state] = reasons.get(state, 0) + 1
        elif start is not None:
            length = position - start
            if length >= min_samples:
                values = [
                    confidence(clip.image[i][index]) if clip.image[i] else None
                    for i in range(start, position)
                ]
                finite = [v for v in values if v is not None]
                segments.append(
                    {
                        "landmark": LANDMARK_NAMES[index],
                        "start_ms": clip.times_ms[start],
                        "end_ms": clip.times_ms[position - 1],
                        "samples": length,
                        "reasons": reasons,
                        "min_confidence": min(finite) if finite else None,
                        "confidence_before": _neighbour_confidence(clip, start - 1, index),
                        "confidence_after": _neighbour_confidence(clip, position, index),
                    }
                )
            start = None
    return segments


def _neighbour_confidence(clip: Clip, position: int, index: int) -> float | None:
    if position < 0 or position >= len(clip) or clip.image[position] is None:
        return None
    return round(confidence(clip.image[position][index]), 3)


def coverage(clip: Clip, index: int) -> float:
    if not len(clip):
        return 0.0
    return sum(point_state(frame, index) == "ok" for frame in clip.image) / len(clip)
