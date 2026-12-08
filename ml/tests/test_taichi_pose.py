import copy
import math
import random

import pytest
from ml.taichi_pose import events, filters, identity, indicators, matcher, stats
from ml.taichi_pose.extract import inventory
from ml.taichi_pose.geometry import angle_2d, angle_3d, joint_angle
from ml.taichi_pose.quality import missing_segments
from ml.taichi_pose.round3 import merge_windows
from ml.tests.pose_synthetic import synthetic_clip


def test_review_windows_merge_overlaps_per_clip_and_keep_reasons():
    def window(clip, start, end, reason):
        return {
            "clip_id": clip,
            "window_start_ms": start,
            "window_end_ms": end,
            "review_reason": reason,
        }

    merged = merge_windows(
        [
            window("V1", 0, 500, "a"),
            window("V1", 400, 900, "b"),
            window("V1", 1000, 1100, "a"),
            window("V2", 0, 5, "a"),
        ]
    )
    assert [tuple(w.values()) for w in merged] == [
        ("V1", 0, 900, "a|b"),
        ("V1", 1000, 1100, "a"),
        ("V2", 0, 5, "a"),
    ]


LEG_PAIRS = identity.LIMBS["legs"]["hypotheses"]["swap_from_knee"]
WRIST_PAIRS = identity.LIMBS["arms"]["hypotheses"]["swap_from_wrist"]


# --- geometry -------------------------------------------------------------------------------


def test_angles_are_unsigned_and_unknown_when_low_confidence():
    a, b, c = [1, 0, 0, 1, 1], [0, 0, 0, 1, 1], [0, 1, 0, 1, 1]
    assert angle_3d(a, b, c) == pytest.approx(90)
    assert angle_3d(a, b, [0, 1, 0, 0.2, 1]) is None
    # aspect-correct pixels: equal normalised offsets on a 16:9 frame are not 45 degrees
    assert angle_2d(
        [0.6, 0.5, 0, 1, 1], [0.5, 0.5, 0, 1, 1], [0.6, 0.6, 0, 1, 1], 1280, 720
    ) == pytest.approx(math.degrees(math.atan2(72, 128)))
    assert (
        angle_2d([1.2, 0.5, 0, 1, 1], [0.5, 0.5, 0, 1, 1], [0.5, 0.6, 0, 1, 1], 1280, 720) is None
    )


# --- identity guard -----------------------------------------------------------------------------


def test_clean_clip_has_no_identity_flags():
    clip = synthetic_clip()
    result = identity.guard_clip(clip)
    assert result.segments == []
    assert result.candidate_image == [list(f) for f in clip.image]


@pytest.mark.parametrize("pairs, part", [(LEG_PAIRS, "legs"), (WRIST_PAIRS, "arms")])
def test_known_swap_is_detected_and_corrected_without_overwriting(pairs, part):
    clean = synthetic_clip(knee_bend=0.02)
    swapped = identity.inject_swap(clean, 40, 44, pairs)
    original_copy = copy.deepcopy(swapped.image)
    result = identity.guard_clip(swapped)
    flagged = [t for t, d in enumerate(result.decisions) if d and d[part]["decision"] == "swap"]
    assert flagged == [40, 41, 42, 43, 44]
    assert all(result.decisions[t][part]["confidence"] > 0.5 for t in flagged)
    assert result.original_image == original_copy  # source never overwritten
    for t in range(len(clean)):
        for index in range(33):
            assert result.candidate_image[t][index] == pytest.approx(clean.image[t][index])
    other = "arms" if part == "legs" else "legs"
    assert not any(d and d[other]["decision"] == "swap" for d in result.decisions)
    assert [s for s in result.segments if s["part"] == part][0]["samples"] == 5


def test_whole_body_mirror_is_detected():
    clean = synthetic_clip()
    swapped = identity.inject_swap(clean, 30, 31, identity.ALL_PAIRS)
    result = identity.guard_clip(swapped)
    flagged = [t for t, d in enumerate(result.decisions) if d and d["mirror"]["decision"] == "swap"]
    assert flagged == [30, 31]
    assert not any(d and d["legs"]["decision"] == "swap" for d in result.decisions)


def test_unexplained_jump_becomes_unknown_not_guessed():
    clip = synthetic_clip(knee_bend=0.02)
    jumped = copy.deepcopy(clip)
    for index in (26, 28, 30, 32):  # right lower limb teleports, no swap explains it
        jumped.image[50][index] = [0.9, 0.1, 0.0, 0.99, 0.99]
        jumped.world[50][index] = [0.8, -0.9, 0.0, 0.99, 0.99]
    result = identity.guard_clip(jumped)
    assert result.decisions[50]["legs"]["decision"] == "unresolved"
    assert result.candidate_image[50][26] is None and result.candidate_image[50][25] is None
    assert result.original_image[50][26] == [0.9, 0.1, 0.0, 0.99, 0.99]
    assert joint_angle(result.candidate_world[50], "right_knee") is None


def test_missing_frames_stay_missing():
    clip = synthetic_clip()
    clip.image[10] = clip.world[10] = None
    result = identity.guard_clip(clip)
    assert result.decisions[10] is None and result.candidate_image[10] is None


# --- filters ------------------------------------------------------------------------------------


def _peak_series(seed=3):
    rng = random.Random(seed)
    values = [120 + 10 * math.sin(i / 6) + rng.gauss(0, 1.5) for i in range(120)]
    for offset, height in zip(range(-2, 3), (12, 30, 40, 30, 12)):  # real 5-sample peak at 60
        values[60 + offset] += height
    values[90] += 45  # isolated 1-sample spike
    return values


def test_peak_preserving_filter_keeps_real_peak_and_rejects_spike():
    values = _peak_series()
    corroborated = [57 <= i <= 63 for i in range(len(values))]
    smoothed, flags = filters.peak_preserving(values, corroborated=corroborated)
    legacy = filters.median_filter(values)
    assert flags[90] == "rejected" and smoothed[90] is None  # rejected -> unknown, not bridged
    new = filters.peak_retention(values, smoothed, (58, 62))
    old = filters.peak_retention(values, legacy, (58, 62))
    assert new["amplitude_retention"] > 0.85
    assert new["amplitude_retention"] > old["amplitude_retention"]
    assert abs(new["peak_shift_samples"]) <= 1
    assert filters.adjacent_difference_p95(smoothed) < filters.adjacent_difference_p95(values)


def test_hampel_rejected_sample_is_unknown_and_flagged():
    values = [10.0] * 20
    values[10] = 60.0
    cleaned, flags = filters.hampel(values)
    assert cleaned[10] is None and flags[10] == "rejected"
    cleaned, flags = filters.hampel(values, corroborated=[i == 10 for i in range(20)])
    assert cleaned[10] == 60.0 and flags[10] == "kept_corroborated"


def test_low_confidence_tightens_hampel_limit():
    values = [10.0, 11.0, 9.0, 10.0, 10.0, 15.0, 10.0, 11.0, 9.0, 10.0]
    assert filters.hampel(values)[1][5] == "ok"
    conf = [1.0] * 10
    conf[5] = 0.3
    assert filters.hampel(values, confidences=conf)[1][5] == "rejected"


def test_filters_never_bridge_gaps():
    values = [1.0, 2.0, 3.0, None, 5.0, 6.0, 7.0, 8.0, 9.0, None, None, 12.0]
    for output in (
        filters.savitzky_golay(values),
        filters.one_euro(values, 10),
        filters.median_filter(values),
        filters.peak_preserving(values)[0],
    ):
        assert output[3] is None and output[9] is None and output[10] is None
    assert filters.savitzky_golay(values)[5] == pytest.approx(6.0)  # linear data is preserved
    assert filters.median_filter(values)[6] == 7.0 and filters.median_filter(values)[2] is None


def test_short_gap_interpolation_is_opt_in_and_flagged():
    values = [0.0, None, 2.0, None, None, 5.0]
    assert filters.interpolate_short_gaps(values)[0] == values
    filled, flags = filters.interpolate_short_gaps(values, max_gap=1)
    assert filled == [0.0, 1.0, 2.0, None, None, 5.0] and flags == [
        False,
        True,
        False,
        False,
        False,
        False,
    ]


def test_holdout_interpolation_error_is_zero_on_linear_motion():
    points = [(float(i), 2.0 * i) for i in range(10)]
    errors = filters.holdout_interpolation_errors(
        points, 1, math.dist, lambda a, b, f: (a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]))
    )
    assert len(errors) == 8 and max(errors) == pytest.approx(0)


# --- indicators and events ------------------------------------------------------------------------


def test_known_period_gives_expected_wrist_height_crossings():
    clip = synthetic_clip(seconds=20, period_s=4.0, arm_amplitude=0.06)
    result = indicators.yunshou(clip)
    # antiphase vertical swing, period 4 s over 20 s -> sign flips every 2 s, 9 interior flips
    assert result["wrist_height_crossings"] == 9
    assert result["left_wrist_valid_fraction"] == 1.0
    assert result["pelvis_lateral_p95_p05"] == pytest.approx(0, abs=1e-9)


def test_crossings_hysteresis_and_gap_reset():
    values = [1, 1, -1, -1, 0.01, -0.01, 1, None, -1, -1]
    assert indicators.crossings(values, 0.05) == [2, 6]


def test_local_minima_with_period_and_prominence():
    angle = [150 - 40 * (0.5 + 0.5 * math.cos(2 * math.pi * i / 30)) for i in range(150)]
    minima = events.local_extrema(angle, kind="min", prominence=10, min_separation=5)
    assert minima == [0 + 30 * k for k in range(1, 5)] or len(minima) == 4
    assert events.local_extrema(angle, kind="min", prominence=50) == []


def test_speed_troughs_and_step_candidates():
    speeds = [abs(math.sin(math.pi * i / 10)) for i in range(61)]
    troughs = events.troughs_below(speeds, 0.4, 5)
    assert troughs == [10, 20, 30, 40, 50]
    assert indicators.step_candidates(speeds, 10, 0.6, 0.5) == [5, 15, 25, 35, 45, 55]


# --- matcher --------------------------------------------------------------------------------------


def test_matcher_is_one_to_one_and_reports_unmatched():
    result = matcher.match_events([100, 120, 500, 900], [110, 480, 2000], tolerance=50)
    assert result["true_positive"] == 2
    assert result["false_positive"] == 2 and result["false_negative"] == 1
    assert result["precision"] == 0.5 and result["recall"] == pytest.approx(2 / 3)
    assert result["unmatched_reference"] == [2000]
    assert sorted(result["unmatched_predicted"]) in ([120, 900], [100, 900])


def test_matcher_maximises_matches_then_minimises_error():
    # greedy nearest would pair 100->105 and leave 140 unmatched; optimum matches both
    result = matcher.match_events([105, 150], [100, 140], tolerance=20)
    assert result["true_positive"] == 2
    assert matcher.match_events([], [1.0], 10)["recall"] == 0
    assert matcher.match_events([], [], 10)["precision"] is None


def test_matcher_on_synthetic_labelled_events_with_jitter():
    rng = random.Random(7)
    truth = [1000.0 * k for k in range(1, 21)]
    predicted = [t + rng.uniform(-150, 150) for t in truth[:-2]] + [10500.0]
    result = matcher.match_events(predicted, truth, tolerance=200)
    assert result["true_positive"] == 18 and result["false_negative"] == 2
    assert result["false_positive"] == 1 and result["abs_error_p95"] <= 150


# --- stats, quality and inventory ---


def test_stats_helpers():
    assert stats.quantile([1, 2, 3, 4], 0.95) == pytest.approx(3.85)
    assert stats.robust_range([None, 1, 2, 3]) == pytest.approx(1.8)
    assert stats.coefficient_of_variation([10, 10, 10]) == 0
    assert stats.icc_3_1([[1, 1.1], [2, 2.1], [3, 3.2]]) > 0.95
    assert stats.mean([]) is None


def test_missing_segments_report_reasons_and_neighbours():
    clip = synthetic_clip(seconds=3)
    for t in range(5, 9):
        clip.image[t][15] = [0.6, 0.5, 0.0, 0.2, 0.9]
    clip.image[9] = None
    segments = missing_segments(clip, 15)
    assert len(segments) == 1
    assert segments[0]["samples"] == 5
    assert segments[0]["reasons"] == {"low_confidence": 4, "no_pose": 1}
    assert segments[0]["confidence_before"] == 0.99


def test_inventory_maps_clip_ids_by_action_view_take(tmp_path):
    for name in (
        "P001_左右搂膝拗步_NA_20261206_S_02.mp4",
        "P001_云手_NA_20261206_F_01.mp4",
        "P001_左右搂膝拗步_NA_20261206_F_01.mp4",
        "notes.mp4",
    ):
        (tmp_path / name).write_bytes(b"")
    rows = inventory(tmp_path)
    assert [(r["clip_id"], r["action"], r["view"], r["take"]) for r in rows] == [
        ("V01", "云手", "front", 1),
        ("V02", "左右搂膝拗步", "front", 1),
        ("V03", "左右搂膝拗步", "side", 2),
    ]
