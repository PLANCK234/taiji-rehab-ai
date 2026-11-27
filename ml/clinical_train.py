"""Offline rerun of an exported clinical model snapshot using the backend environment.

Run: backend/.venv/Scripts/python.exe -m ml.clinical_train snapshot.json model.json
The input is the authorized experiment detail response; original data is never modified.
"""

import argparse
import json
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--seed", type=int)
    args = parser.parse_args()
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
    from app.clinical_engine import digest, fit_regression

    document = json.loads(args.snapshot.read_text(encoding="utf-8"))
    rows = document["input_data"]["snapshot"]
    request = document["input_data"]["request"]
    if digest(rows) != document["result"]["snapshot_sha256"]:
        raise ValueError("snapshot hash mismatch")
    result = fit_regression(
        rows,
        args.seed if args.seed is not None else request["seed"],
        request["alpha"],
        request["split"],
    )
    result["horizon_days"] = request["horizon_days"]
    result["tolerance_days"] = request.get("tolerance_days", 0)
    result["model_sha256"] = digest(result)
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(result, output, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False)
    print(f"Candidate saved; snapshot_sha256={result['snapshot_sha256']}")


if __name__ == "__main__":
    main()
