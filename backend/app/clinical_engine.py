"""Deterministic expert rules and seeded, frozen-outcome regression candidates."""

import hashlib
import json
import math
import random

from app.clinical_schemas import PolicyConfig


def digest(value):
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    ).hexdigest()


def configuration_errors(config: PolicyConfig) -> list[str]:
    errors = []
    ceiling = 12 if config.score_type == "sppb_total" else 100
    if not config.bands or any(b.lower is None or b.upper is None for b in config.bands):
        return ["分级边界尚未配置"]
    ordered = sorted(config.bands, key=lambda b: b.lower)
    if ordered[0].lower != 0 or ordered[-1].upper != ceiling:
        errors.append("分级边界需覆盖完整评分范围")
    for index, band in enumerate(ordered):
        if config.score_type == "sppb_total" and any(
            value != int(value) for value in (band.lower, band.upper)
        ):
            errors.append("SPPB分级边界必须为整数")
        if band.lower > band.upper:
            errors.append("分级下界超过上界")
        if index and (
            band.lower != ordered[index - 1].upper + (1 if config.score_type == "sppb_total" else 0)
        ):
            errors.append("分级边界存在重叠或空隙")
    if config.score_type == "taiji_quality" and (
        config.pose_intercept is None or not config.pose_terms
    ):
        errors.append("太极动作评分权重尚未配置")
    for template in config.templates:
        if not template.doses or any(
            dose.lower is None or dose.upper is None or dose.value is None
            for dose in template.doses.values()
        ):
            errors.append(f"动作模板{template.code}剂量配置不完整")
        if any(not flag or len(flag) > 80 for flag in template.exclusion_flags):
            errors.append("禁忌条件代码不能为空或超过80字")
    return errors


def score_pose(config: PolicyConfig, result: dict) -> float | None:
    if config.pose_intercept is None or not config.pose_terms:
        return None
    value = config.pose_intercept
    for term in config.pose_terms:
        metric = result.get("metrics", {}).get(term.joint, {}).get(term.metric)
        if metric is None:
            return None
        value += term.weight * metric
    return round(max(0.0, min(100.0, value)), 6)


def decide(config: PolicyConfig, score: float | None, flags: dict) -> dict:
    result = {
        "marker": "DEMO_ONLY",
        "evidence_type": "MODEL_CANDIDATE",
        "rule_evidence_type": "DEMO_RULE" if config.origin == "SIMULATION" else "CLINICAL_RULE",
        "origin": config.origin,
        "score_type": config.score_type,
        "score": score,
        "functional_level": None,
        "quality_grade": None,
        "stage": None,
        "status": "unknown",
        "plans": [],
        "reasons": [],
    }
    errors = configuration_errors(config)
    if errors:
        result["reasons"] = errors
        return result
    if score is None:
        result["reasons"] = ["评分来源缺失或尚未确认"]
        return result
    bands = sorted(config.bands, key=lambda b: b.lower, reverse=True)
    band = next((b for b in bands if b.lower <= score <= b.upper), None)
    if band is None:
        result["reasons"] = ["分数不在配置范围内"]
        return result
    result["functional_level" if config.score_type == "sppb_total" else "quality_grade"] = (
        band.grade
    )
    result["stage"] = band.stage
    unknown = blocked = False
    for template in config.templates:
        if band.grade not in template.grades:
            continue
        if any(flags.get(flag) is True for flag in template.exclusion_flags):
            blocked = True
            continue
        if any(flags.get(flag) is None for flag in template.exclusion_flags):
            unknown = True
            continue
        result["plans"].append(template.model_dump(mode="json"))
    if result["plans"]:
        result["status"] = "generated"
    else:
        result["status"] = "unknown" if unknown else "blocked"
        result["reasons"] = [
            "禁忌条件尚未记录"
            if unknown
            else "匹配动作被禁忌条件排除"
            if blocked
            else "该等级尚无适用动作模板"
        ]
    return result


def fit_regression(rows: list[dict], seed: int, alpha: float, split: str) -> dict:
    """Rows are DB-derived, immutable baseline/followup pairs, never client labels."""
    groups = sorted({r["participant_id"] for r in rows})
    if len(groups) < 3:
        raise ValueError("至少需要3个不同对象进行训练/验证/测试隔离")
    if split == "grouped_temporal":
        groups.sort(key=lambda g: min(r["feature_at"] for r in rows if r["participant_id"] == g))
    else:
        random.Random(seed).shuffle(groups)
    test_count = max(1, len(groups) // 5)
    val_count = max(1, len(groups) // 5)
    split_groups = {
        "train": groups[: -(test_count + val_count)],
        "validation": groups[-(test_count + val_count) : -test_count],
        "test": groups[-test_count:],
    }
    partitions = {
        key: [r for r in rows if r["participant_id"] in ids] for key, ids in split_groups.items()
    }
    if split == "grouped_temporal":
        for a, b in (("train", "validation"), ("validation", "test")):
            if max(r["outcome_at"] for r in partitions[a]) >= min(
                r["feature_at"] for r in partitions[b]
            ):
                raise ValueError("时间队列重叠；需先前队列结局早于下一队列基线")
    means, scales, observed = [], [], []
    for index in range(2):
        values = [
            r["features"][index] for r in partitions["train"] if r["features"][index] is not None
        ]
        mean = sum(values) / len(values) if values else 0.0
        scale = math.sqrt(sum((x - mean) ** 2 for x in values) / len(values)) if values else 1.0
        means.append(mean)
        scales.append(scale or 1.0)
        observed.append(bool(values))

    def features(row):
        values = [value if observed[i] else None for i, value in enumerate(row["features"])]
        return (
            [1.0]
            + [(x - means[i]) / scales[i] if x is not None else 0.0 for i, x in enumerate(values)]
            + [float(x is None) for x in values]
        )

    train = [(features(r), r["target"]) for r in partitions["train"]]
    weights = [random.Random(seed + i).uniform(-0.01, 0.01) for i in range(5)]
    initial = weights[:]
    # Conservative normalized step for the empirical feature norm (not a clinical parameter).
    norm = max(sum(x * x for x in vector) for vector, _ in train)
    step = 0.1 / (norm + alpha + 1)
    for _ in range(1000):
        gradient = [0.0] * len(weights)
        for vector, target in train:
            residual = sum(w * x for w, x in zip(weights, vector)) - target
            for i, x in enumerate(vector):
                gradient[i] += 2 * residual * x / len(train)
        weights = [
            w - step * (g + (2 * alpha * w if i else 0.0))
            for i, (w, g) in enumerate(zip(weights, gradient))
        ]
    baseline = sum(r["target"] for r in partitions["train"]) / len(train)
    metrics = {}
    for name, subset in partitions.items():
        errors = [
            abs(sum(w * x for w, x in zip(weights, features(r))) - r["target"]) for r in subset
        ]
        metrics[name] = {
            "n": len(subset),
            "participants": len(split_groups[name]),
            "mae": sum(errors) / len(errors),
            "baseline_mae": sum(abs(r["target"] - baseline) for r in subset) / len(subset),
        }
    return {
        "algorithm_version": "clinical-ridge-gd-v1",
        "evidence_type": "MODEL_CANDIDATE",
        "marker": "DEMO_ONLY",
        "validation_scope": "synthetic_only",
        "target": "followup_sppb_delta",
        "seed": seed,
        "alpha": alpha,
        "initial_weights": initial,
        "weights": weights,
        "means": means,
        "scales": scales,
        "observed_features": observed,
        "feature_names": ["baseline_sppb", "planned_minutes"],
        "split": split,
        "split_groups": split_groups,
        "metrics": metrics,
        "snapshot_sha256": digest(rows),
        "loss": "mean_squared_error_plus_l2_no_intercept_penalty",
        "iterations": 1000,
        "learning_rate": step,
        "baseline_prediction": baseline,
        "temporal_claim": split == "grouped_temporal",
    }


def predict(model: dict, features: list[float | None]) -> float:
    features = [
        value if model["observed_features"][i] else None for i, value in enumerate(features)
    ]
    vector = (
        [1.0]
        + [
            (x - model["means"][i]) / model["scales"][i] if x is not None else 0.0
            for i, x in enumerate(features)
        ]
        + [float(x is None) for x in features]
    )
    return sum(w * x for w, x in zip(model["weights"], vector))


def evaluation(items: list[dict], *, subgroups=True) -> dict:
    grades = ["I", "II", "III", "IV"]
    valid = [r for r in items if r["prediction"] is not None]
    result = {
        "marker": "DEMO_ONLY",
        "validation_scope": "synthetic_only",
        "evidence_type": "MODEL_CANDIDATE",
        "n": len(items),
        "assessable": len(valid),
        "assessable_rate": len(valid) / len(items),
        "metrics": None,
        "subgroups": {},
    }
    if valid and isinstance(valid[0]["reference"], dict):
        agreement = 0
        exact = 0
        errors = {}
        incompatible = 0
        for row in valid:
            reference, prediction = row["reference"], row["prediction"]
            same = reference["code"] == prediction["code"]
            agreement += same
            matched = same and reference["doses"].keys() == prediction["doses"].keys()
            for name, dose in reference["doses"].items():
                predicted = prediction["doses"].get(name) if same else None
                if predicted is None or predicted["unit"] != dose["unit"]:
                    incompatible += 1
                    matched = False
                    continue
                difference = abs(predicted["value"] - dose["value"])
                errors.setdefault((name, dose["unit"]), []).append(difference)
                matched = matched and difference == 0
            exact += matched
        result["metrics"] = {
            "template_agreement": agreement / len(valid),
            "exact_plan_agreement": exact / len(valid),
            "dose_errors": [
                {"name": name, "unit": unit, "n": len(values), "mae": sum(values) / len(values)}
                for (name, unit), values in sorted(errors.items())
            ],
            "dose_missing_or_incompatible": incompatible,
            "rule_violation_decisions": sum(bool(r.get("rule_violations")) for r in valid),
        }
    elif valid and isinstance(valid[0]["reference"], str):
        matrix = [
            [sum(r["reference"] == a and r["prediction"] == b for r in valid) for b in grades]
            for a in grades
        ]
        correct = sum(matrix[i][i] for i in range(4))
        n, z = len(valid), 1.95996398454
        p = correct / n
        centre = (p + z * z / (2 * n)) / (1 + z * z / n)
        half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
        f1s = []
        for i in range(4):
            denom = sum(matrix[i]) + sum(row[i] for row in matrix)
            if denom:
                f1s.append(2 * matrix[i][i] / denom)
        observed = sum(matrix[i][j] * (i - j) ** 2 for i in range(4) for j in range(4)) / n
        expected = sum(
            sum(matrix[i]) * sum(row[j] for row in matrix) * (i - j) ** 2
            for i in range(4)
            for j in range(4)
        ) / (n * n)
        result["metrics"] = {
            "accuracy": p,
            "accuracy_ci95": [centre - half, centre + half],
            "macro_f1_present_classes": sum(f1s) / len(f1s),
            "weighted_kappa": 1 - observed / expected if expected else None,
            "confusion_matrix": matrix,
            "labels": grades,
        }
    elif valid:
        errors = [r["prediction"] - r["reference"] for r in valid]
        result["metrics"] = {
            "mae_seconds": sum(abs(e) for e in errors) / len(errors),
            "mean_error_seconds": sum(errors) / len(errors),
        }
    for scenario in sorted({r["scenario"] for r in items}) if subgroups else []:
        subset = [r for r in items if r["scenario"] == scenario]
        available = [r for r in subset if r["prediction"] is not None]
        result["subgroups"][scenario] = {
            "n": len(subset),
            "assessable": len(available),
            "status": "measured" if available else "unverified",
            "metrics": evaluation(subset, subgroups=False)["metrics"],
        }
    return result
