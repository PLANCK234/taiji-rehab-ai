"""Left/right identity-continuity guard (detector + candidate corrector).

For every detected frame the guard compares *keeping* the model's left/right labels with
*swapping* them, for the whole body (mirror, judged on torso/face points only) and for each limb
(arm/leg, either from the elbow/knee down or from the wrist/ankle down). The cost of a
hypothesis is the visibility-weighted, velocity-aware continuity error of image (pixels) and
world (metres) points against their predicted positions from the already-guarded history, each
normalised by the clip's median torso length, plus a world segment-length consistency term.
With only two labels per pair the minimum-cost assignment (Hungarian on a 2x2 cost matrix) is
the cheaper of keep/swap, so it is evaluated directly.

Outputs never overwrite the source: ``guard_clip`` returns the original frames untouched, a
separate candidate stream, and per-frame decisions with costs and a confidence. Frames where the
labelled points jump implausibly and no swap explains the jump are marked ``unresolved`` and the
limb's distal points are set to ``None`` (unknown) in the candidate stream instead of guessed.
"""

from __future__ import annotations

import copy
import math
from dataclasses import dataclass, field

from .geometry import Frame, confidence, torso_length
from .quality import Clip
from .stats import mad, median

GUARD_VERSION = "lr-continuity-guard-v1"
MIRROR_CORE_PAIRS = ((1, 4), (2, 5), (3, 6), (7, 8), (9, 10), (11, 12), (23, 24))
ALL_PAIRS = (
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
LIMBS = {
    "legs": {
        "pairs": ((25, 26), (27, 28), (29, 30), (31, 32)),
        "anchors": ((23, 25), (24, 26), (25, 27), (26, 28)),
        "hypotheses": {
            "swap_from_knee": ((25, 26), (27, 28), (29, 30), (31, 32)),
            "swap_from_ankle": ((27, 28), (29, 30), (31, 32)),
        },
    },
    "arms": {
        "pairs": ((13, 14), (15, 16), (17, 18), (19, 20), (21, 22)),
        "anchors": ((11, 13), (12, 14), (13, 15), (14, 16)),
        "hypotheses": {
            "swap_from_elbow": ((13, 14), (15, 16), (17, 18), (19, 20), (21, 22)),
            "swap_from_wrist": ((15, 16), (17, 18), (19, 20), (21, 22)),
        },
    },
}


@dataclass(frozen=True)
class GuardConfig:
    swap_ratio: float = 0.5  # swap must cost <= ratio * keep cost
    adaptive_k: float = 6.0  # jump threshold = median + k * 1.4826 * MAD of keep costs
    floor: float = 0.12  # minimum jump threshold (torso lengths)
    swap_plausible_factor: float = 1.5  # accepted swap cost must be <= factor * threshold
    anatomy_weight: float = 1.0
    velocity_damping: float = 0.5
    max_history_gap: int = 5  # samples; older history gives no prediction (unknown)
    min_confidence: float = 0.5
    mask_unresolved: bool = True
    laterality_weight: float = 1.0  # legs only, world body frame
    max_swap_s: float = 1.0  # longer candidate swaps are reverted and flagged for review


@dataclass
class _Track:
    image: tuple[float, float] | None = None
    world: tuple[float, float, float] | None = None
    t: int | None = None
    prev_image: tuple[float, float] | None = None
    prev_world: tuple[float, float, float] | None = None
    prev_t: int | None = None


@dataclass
class GuardResult:
    version: str
    config: GuardConfig
    thresholds: dict[str, float]
    original_image: list[Frame]
    original_world: list[Frame]
    candidate_image: list[Frame]
    candidate_world: list[Frame]
    decisions: list[dict | None]
    segments: list[dict] = field(default_factory=list)


def _swap(frame: list, pairs) -> list:
    out = list(frame)
    for left, right in pairs:
        out[left], out[right] = out[right], out[left]
    return out


class _Predictor:
    def __init__(
        self, scale_image: float, scale_world: float, config: GuardConfig, width: int, height: int
    ):
        self.tracks = [_Track() for _ in range(33)]
        self.scale_image, self.scale_world = scale_image, scale_world
        self.config, self.width, self.height = config, width, height

    def _predict(self, index: int, t: int):
        track = self.tracks[index]
        if track.t is None or t - track.t > self.config.max_history_gap:
            return None, None
        gap = t - track.t
        damping = self.config.velocity_damping
        has_velocity = track.prev_t is not None and track.t - track.prev_t == 1
        image = track.image
        world = track.world
        if has_velocity and image and track.prev_image:
            image = tuple(
                image[i] + damping * gap * (image[i] - track.prev_image[i]) for i in range(2)
            )
        if has_velocity and world and track.prev_world:
            world = tuple(
                world[i] + damping * gap * (world[i] - track.prev_world[i]) for i in range(3)
            )
        return image, world

    def point_cost(
        self, observed_image, observed_world, slot: int, t: int
    ) -> tuple[float, float] | None:
        """(normalised distance, weight) of an observed point assigned to label ``slot``."""
        if observed_image is None and observed_world is None:
            return None
        weight = confidence(observed_image if observed_image is not None else observed_world)
        if weight <= 0:
            return None
        predicted_image, predicted_world = self._predict(slot, t)
        terms = []
        if predicted_image is not None and observed_image is not None:
            terms.append(
                math.hypot(
                    observed_image[0] * self.width - predicted_image[0],
                    observed_image[1] * self.height - predicted_image[1],
                )
                / self.scale_image
            )
        if predicted_world is not None and observed_world is not None:
            terms.append(math.dist(observed_world[:3], predicted_world) / self.scale_world)
        if not terms:
            return None
        return sum(terms) / len(terms), weight

    def update(self, image: Frame, world: Frame, t: int) -> None:
        if image is None or world is None:
            return
        for index in range(33):
            point_image, point_world = image[index], world[index]
            if point_image is None or confidence(point_image) < self.config.min_confidence:
                continue
            track = self.tracks[index]
            track.prev_image, track.prev_world, track.prev_t = track.image, track.world, track.t
            track.image = (point_image[0] * self.width, point_image[1] * self.height)
            track.world = tuple(point_world[:3]) if point_world is not None else None
            track.t = t


def _assignment_cost(predictor: _Predictor, image: list, world: list, pairs, swapped, t: int):
    total = weight_sum = 0.0
    for left, right in pairs:
        targets = (
            ((right, left), (left, right))
            if (left, right) in swapped
            else ((left, left), (right, right))
        )
        for source, slot in targets:
            cost = predictor.point_cost(image[source], world[source], slot, t)
            if cost is not None:
                total += cost[0] * cost[1]
                weight_sum += cost[1]
    return None if weight_sum == 0 else total / weight_sum


def _anatomy_cost(world: list, anchors, reference: dict, swapped) -> float:
    mapping = {}
    for left, right in swapped:
        mapping[left], mapping[right] = right, left
    errors = []
    for proximal, distal in anchors:
        a = world[mapping.get(proximal, proximal)]
        b = world[mapping.get(distal, distal)]
        expected = reference.get((proximal, distal))
        if a is None or b is None or not expected:
            continue
        errors.append(abs(math.dist(a[:3], b[:3]) / expected - 1.0))
    return sum(errors) / len(errors) if errors else 0.0


def _reference_lengths(clip: Clip) -> dict:
    reference = {}
    for limb in LIMBS.values():
        for proximal, distal in limb["anchors"]:
            values = [
                math.dist(f[proximal][:3], f[distal][:3])
                for f in clip.world
                if f is not None and confidence(f[proximal]) >= 0.5 and confidence(f[distal]) >= 0.5
            ]
            reference[(proximal, distal)] = median(values)
    # left/right segments share one reference (symmetry); keeps a mislabelled side from biasing it
    for limb in LIMBS.values():
        anchors = limb["anchors"]
        for first, second in ((anchors[0], anchors[1]), (anchors[2], anchors[3])):
            values = [v for v in (reference[first], reference[second]) if v]
            shared = sum(values) / len(values) if values else None
            reference[first] = reference[second] = shared
    return reference


def _scales(clip: Clip) -> tuple[float, float]:
    image = median(
        torso_length(f, image=True, width=clip.width, height=clip.height) for f in clip.image
    )
    world = median(torso_length(f, image=False) for f in clip.world)
    return image or 1.0, world or 1.0


def _keep_cost_distribution(
    clip: Clip, config: GuardConfig, scale_image, scale_world, reference, hip_width
):
    predictor = _Predictor(scale_image, scale_world, config, clip.width, clip.height)
    costs: dict[str, list[float]] = {"mirror": [], "legs": [], "arms": []}
    for t, (image, world) in enumerate(zip(clip.image, clip.world)):
        if image is None or world is None:
            continue
        mirror = _assignment_cost(predictor, image, world, MIRROR_CORE_PAIRS, (), t)
        if mirror is not None:
            costs["mirror"].append(mirror)
        for name, limb in LIMBS.items():
            cost = _limb_cost(
                predictor, image, world, name, limb, (), t, reference, hip_width, config
            )
            if cost is not None:
                costs[name].append(cost)
        predictor.update(image, world, t)
    thresholds = {}
    for name, values in costs.items():
        centre, spread = median(values), mad(values)
        thresholds[name] = (
            config.floor
            if centre is None
            else max(config.floor, centre + config.adaptive_k * 1.4826 * (spread or 0.0))
        )
    return thresholds


def _laterality_cost(world: list, pairs, swapped, hip_width: float | None) -> float:
    """History-independent body-frame side check for legs (world landmarks).

    Projects each labelled left/right point on the world hip axis (left hip minus right hip);
    a left-labelled leg point lying on the right side of its partner costs the overlap in hip
    widths. Prevents the guard from producing legs swapped relative to their own hips.
    """
    left_hip, right_hip = world[23], world[24]
    if left_hip is None or right_hip is None or not hip_width:
        return 0.0
    axis = [left_hip[i] - right_hip[i] for i in range(3)]
    norm = math.hypot(*axis)
    if norm == 0:
        return 0.0
    axis = [a / norm for a in axis]
    mapping = {}
    for left, right in swapped:
        mapping[left], mapping[right] = right, left
    errors = []
    for left, right in pairs:
        a, b = world[mapping.get(left, left)], world[mapping.get(right, right)]
        if a is None or b is None:
            continue
        separation = sum((a[i] - b[i]) * axis[i] for i in range(3))
        errors.append(max(0.0, -separation) / hip_width)
    return sum(errors) / len(errors) if errors else 0.0


def _hip_width(clip: Clip) -> float | None:
    return median(
        math.dist(f[23][:3], f[24][:3])
        for f in clip.world
        if f is not None and confidence(f[23]) >= 0.5 and confidence(f[24]) >= 0.5
    )


def _limb_cost(predictor, image, world, name, limb, swapped, t, reference, hip_width, config):
    cost = _assignment_cost(predictor, image, world, limb["pairs"], swapped, t)
    if cost is None:
        return None
    cost += config.anatomy_weight * _anatomy_cost(world, limb["anchors"], reference, swapped)
    if name == "legs":
        cost += config.laterality_weight * _laterality_cost(
            world, limb["pairs"], swapped, hip_width
        )
    return cost


def guard_clip(clip: Clip, config: GuardConfig = GuardConfig()) -> GuardResult:
    """Run the guard with lock-in protection.

    A candidate swap that persists longer than ``config.max_swap_s`` is not trusted (the guarded
    history may have locked onto a wrong labelling, or the person really turned): those frames
    are re-run with the model's labels kept and marked ``review_long_swap`` for human review.
    """
    scales = _scales(clip)
    reference = _reference_lengths(clip)
    hip_width = _hip_width(clip)
    thresholds = _keep_cost_distribution(clip, config, *scales, reference, hip_width)
    forced: dict[str, set[int]] = {"mirror": set(), "legs": set(), "arms": set()}
    limit = max(1, round(config.max_swap_s * clip.hz))
    for _ in range(8):
        candidate_image, candidate_world, decisions = _guard_pass(
            clip, config, thresholds, reference, hip_width, scales, forced
        )
        changed = False
        for part in forced:
            for start, end in _swap_runs(decisions, part):
                if end - start + 1 > limit:
                    forced[part].update(range(start, end + 1))
                    changed = True
        if not changed:
            break
    segments = decision_segments(clip, decisions)
    result = GuardResult(
        GUARD_VERSION,
        config,
        thresholds,
        list(clip.image),
        list(clip.world),
        candidate_image,
        candidate_world,
        decisions,
    )
    result.segments = segments
    return result


def _guard_pass(clip, config, thresholds, reference, hip_width, scales, forced):
    predictor = _Predictor(*scales, config, clip.width, clip.height)
    candidate_image: list[Frame] = []
    candidate_world: list[Frame] = []
    decisions: list[dict | None] = []
    for t, (image, world) in enumerate(zip(clip.image, clip.world)):
        if image is None or world is None:
            candidate_image.append(None)
            candidate_world.append(None)
            decisions.append(None)
            continue
        image, world = list(image), list(world)
        record: dict = {}
        # whole-body mirror, judged on torso/face points only
        keep = _assignment_cost(predictor, image, world, MIRROR_CORE_PAIRS, (), t)
        swap = _assignment_cost(predictor, image, world, MIRROR_CORE_PAIRS, MIRROR_CORE_PAIRS, t)
        record["mirror"] = _decide(
            keep,
            {"mirror": swap},
            thresholds["mirror"],
            config,
            masks=False,
            forced=t in forced["mirror"],
        )
        if record["mirror"]["decision"] == "swap":
            image, world = _swap(image, ALL_PAIRS), _swap(world, ALL_PAIRS)
        for name, limb in LIMBS.items():
            args = (predictor, image, world, name, limb)
            tail = (t, reference, hip_width, config)
            keep = _limb_cost(*args, (), *tail)
            options = {
                hypothesis: _limb_cost(*args, pairs, *tail)
                for hypothesis, pairs in limb["hypotheses"].items()
            }
            decision = _decide(
                keep,
                options,
                thresholds[name],
                config,
                masks=config.mask_unresolved,
                forced=t in forced[name],
            )
            record[name] = decision
            if decision["decision"] == "swap":
                pairs = limb["hypotheses"][decision["hypothesis"]]
                image, world = _swap(image, pairs), _swap(world, pairs)
            elif decision["decision"] == "unresolved" and config.mask_unresolved:
                for left, right in limb["pairs"]:
                    for index in (left, right):
                        image[index] = None
                        world[index] = None
        candidate_image.append(image)
        candidate_world.append(world)
        decisions.append(record)
        predictor.update(image, world, t)
    return candidate_image, candidate_world, decisions


def _decide(
    keep, options: dict, threshold: float, config: GuardConfig, masks: bool, forced: bool = False
) -> dict:
    record = {
        "decision": "keep",
        "hypothesis": None,
        "keep_cost": keep,
        "best_cost": None,
        "confidence": None,
        "threshold": threshold,
    }
    if keep is None:
        record["decision"] = "no_history"
        return record
    valid = {name: cost for name, cost in options.items() if cost is not None}
    if valid:
        best_name = min(valid, key=valid.get)
        record["best_cost"] = valid[best_name]
        record["hypothesis"] = best_name
    if keep <= threshold:
        record["hypothesis"] = None
        return record
    best = record["best_cost"]
    if forced:
        record["decision"] = "review_long_swap"
        return record
    if (
        best is not None
        and best <= config.swap_ratio * keep
        and best <= config.swap_plausible_factor * threshold
    ):
        record["decision"] = "swap"
        record["confidence"] = round(1.0 - best / keep, 4)
    else:
        record["decision"] = "unresolved"
        record["masked"] = masks
    return record


REPORTED = ("swap", "unresolved", "review_long_swap")


def _swap_runs(decisions: list[dict | None], part: str) -> list[tuple[int, int]]:
    """Consecutive frames with a ``swap`` decision for ``part`` (any hypothesis)."""
    out, start = [], None
    for t, record in enumerate(decisions + [None]):
        active = record is not None and record[part]["decision"] == "swap"
        if active and start is None:
            start = t
        elif not active and start is not None:
            out.append((start, t - 1))
            start = None
    return out


def decision_segments(clip: Clip, decisions: list[dict | None]) -> list[dict]:
    """Merge consecutive non-keep decisions per part into reportable segments."""
    segments = []
    for part in ("mirror", "legs", "arms"):
        current = None
        for t, record in enumerate(decisions + [None]):
            state = None
            if record is not None and record[part]["decision"] in REPORTED:
                state = (record[part]["decision"], record[part]["hypothesis"])
            if current is not None and (
                state is None or state != current["state"] or t != current["end"] + 1
            ):
                segments.append(
                    {
                        "part": part,
                        "decision": current["state"][0],
                        "hypothesis": current["state"][1],
                        "start_index": current["start"],
                        "end_index": current["end"],
                        "start_ms": clip.times_ms[current["start"]],
                        "end_ms": clip.times_ms[current["end"]],
                        "samples": current["end"] - current["start"] + 1,
                        "max_keep_cost": round(max(current["keep"]), 4),
                        "min_confidence": min(current["conf"]) if current["conf"] else None,
                    }
                )
                current = None
            if state is not None:
                if current is None:
                    current = {"state": state, "start": t, "end": t, "keep": [], "conf": []}
                current["end"] = t
                current["keep"].append(record[part]["keep_cost"])
                if record[part]["confidence"] is not None:
                    current["conf"].append(record[part]["confidence"])
    return sorted(segments, key=lambda s: (s["start_ms"], s["part"]))


def inject_swap(clip: Clip, start: int, end: int, pairs) -> Clip:
    """Return a copy with labels swapped on samples ``start..end`` (inclusive), for evaluation."""
    out = copy.deepcopy(clip)
    for t in range(start, end + 1):
        if out.image[t] is not None:
            out.image[t] = _swap(list(out.image[t]), pairs)
            out.world[t] = _swap(list(out.world[t]), pairs)
    return out
