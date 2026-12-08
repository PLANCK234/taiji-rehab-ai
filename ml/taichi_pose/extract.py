"""Frozen-baseline Pose Landmarker extraction for private, authorised coach videos.

Run from the repository root with the isolated extractor environment::

    uv run --project ml/pose_extract python -m ml.taichi_pose.extract \
        --videos private-data/coach-pose-2026-12-06/videos \
        --out private-data/coach-pose-2026-12-06/keypoints --hz 10 --hz 30

Design choices (see docs/testing/POSE_COACH_ROUND3.md):

* Frames are decoded sequentially with OpenCV/FFmpeg and selected by exact presentation
  timestamp, so the media-time grid is ``t_i = i / hz`` and only frames whose PTS equals a
  grid time are analysed (30 fps sources: every 3rd frame at 10 Hz, every frame at 30 Hz).
* A new VIDEO-mode landmarker is created for every clip (per-clip tracking reset), one pose,
  detection/presence/tracking confidence 0.5 (same engineering values as the web lab).
* Both 33 image landmarks (normalised x, y, z, visibility, presence) and 33 world landmarks
  (metres, hip-centred) are stored. A missing pose is ``null``, never zeros.
* The JSON contains no wall-clock values so a re-run is byte-identical when the runtime is.

Private research data only. Output must stay under the git-ignored ``private-data/``.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import platform
import re
import sys
from pathlib import Path

SCHEMA_VERSION = "taichi-pose-keypoints-v1"
MODEL_VARIANT = "MediaPipe Pose Landmarker Full float16 v1"
EXPECTED_MODEL_SHA256 = "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"
CONFIDENCE = {
    "min_pose_detection_confidence": 0.5,
    "min_pose_presence_confidence": 0.5,
    "min_tracking_confidence": 0.5,
}
FILENAME_PATTERN = re.compile(
    r"^P\d+_(?P<action>.+?)_NA_\d{8}_(?P<view>[FS])_(?P<take>\d{2})\.mp4$"
)
DEFAULT_ACTION_ORDER = ("云手", "左右搂膝拗步")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def inventory(video_dir: Path, action_order: tuple[str, ...] = DEFAULT_ACTION_ORDER) -> list[dict]:
    """Map files to V01..Vnn by action order, then view (F before S), then take."""
    rows = []
    for path in sorted(video_dir.glob("*.mp4")):
        match = FILENAME_PATTERN.match(path.name)
        if not match:
            continue
        action = match["action"]
        if action not in action_order:
            raise ValueError(f"unknown action in {path.name}")
        rows.append((action_order.index(action), match["view"], match["take"], path, action))
    rows.sort(key=lambda item: item[:3])
    return [
        {
            "clip_id": f"V{index:02d}",
            "action": action,
            "view": "front" if view == "F" else "side",
            "take": int(take),
            "file": path.name,
        }
        for index, (_, view, take, path, action) in enumerate(rows, start=1)
    ]


def _point(landmark) -> list[float | None]:
    def value(name: str) -> float | None:
        raw = getattr(landmark, name, None)
        return None if raw is None else float(raw)

    return [
        float(landmark.x),
        float(landmark.y),
        float(landmark.z),
        value("visibility"),
        value("presence"),
    ]


def extract_clip(video_path: Path, model_bytes: bytes, hz: int) -> dict:
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    capture = cv2.VideoCapture(str(video_path))
    if not capture.isOpened():
        raise RuntimeError(f"cannot open {video_path.name}")
    fps = capture.get(cv2.CAP_PROP_FPS)
    frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
    width, height = (
        int(capture.get(cv2.CAP_PROP_FRAME_WIDTH)),
        int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT)),
    )
    stride = fps / hz
    if abs(stride - round(stride)) > 1e-9:
        raise ValueError(f"{hz} Hz grid does not align with {fps} fps frames")
    stride = int(round(stride))
    options = vision.PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_buffer=model_bytes, delegate=BaseOptions.Delegate.CPU),
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
        output_segmentation_masks=False,
        **CONFIDENCE,
    )
    frames = []
    frame_index = 0
    with vision.PoseLandmarker.create_from_options(options) as landmarker:  # per-clip reset
        while True:
            ok, bgr = capture.read()
            if not ok:
                break
            if frame_index % stride == 0:
                sample_index = frame_index // stride
                timestamp_ms = round(sample_index * 1000 / hz, 3)
                pts_ms = capture.get(cv2.CAP_PROP_POS_MSEC)
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                result = landmarker.detect_for_video(image, int(round(sample_index * 1000 / hz)))
                detected = bool(result.pose_landmarks) and bool(result.pose_world_landmarks)
                frames.append(
                    {
                        "sample_index": sample_index,
                        "frame_index": frame_index,
                        "timestamp_ms": timestamp_ms,
                        "decoder_pts_ms": round(pts_ms, 3),
                        "detected": detected,
                        "image_landmarks": [_point(p) for p in result.pose_landmarks[0]]
                        if detected
                        else None,
                        "world_landmarks": [_point(p) for p in result.pose_world_landmarks[0]]
                        if detected
                        else None,
                    }
                )
            frame_index += 1
    capture.release()
    return {
        "fps": fps,
        "frame_count_header": frame_count,
        "frames_decoded": frame_index,
        "width": width,
        "height": height,
        "stride": stride,
        "frames": frames,
    }


def runtime_provenance() -> dict:
    import cv2
    import mediapipe as mp

    build = cv2.getBuildInformation()
    ffmpeg_lines = [
        line.strip()
        for line in build.splitlines()
        if re.match(r"\s*(FFMPEG|avcodec|avformat|avutil|swscale):", line)
    ]
    return {
        "python": platform.python_version(),
        "platform": platform.platform(),
        "mediapipe": mp.__version__,
        "opencv": cv2.__version__,
        "opencv_ffmpeg": ffmpeg_lines,
        "delegate": "CPU",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--videos", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument(
        "--model", type=Path, default=Path("frontend/vendor/pose_landmarker_full.task")
    )
    parser.add_argument("--hz", type=int, action="append", default=None)
    parser.add_argument("--clips", nargs="*", default=None, help="subset of clip ids, e.g. V08")
    args = parser.parse_args(argv)
    rates = args.hz or [10]
    model_bytes = args.model.read_bytes()
    model_sha = hashlib.sha256(model_bytes).hexdigest()
    if model_sha != EXPECTED_MODEL_SHA256:
        raise SystemExit(f"model hash mismatch: {model_sha}")
    # LF-normalised so the provenance hash does not depend on git autocrlf checkouts
    script_sha = hashlib.sha256(Path(__file__).read_bytes().replace(b"\r\n", b"\n")).hexdigest()
    runtime = runtime_provenance()
    clips = inventory(args.videos)
    args.out.mkdir(parents=True, exist_ok=True)
    for clip in clips:
        clip["input_sha256"] = sha256_file(args.videos / clip["file"])
    (args.out / "inventory.json").write_text(
        json.dumps(
            {"schema_version": "taichi-pose-inventory-v1", "clips": clips},
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    for clip in clips:
        if args.clips and clip["clip_id"] not in args.clips:
            continue
        for hz in rates:
            result = extract_clip(args.videos / clip["file"], model_bytes, hz)
            payload = {
                "schema_version": SCHEMA_VERSION,
                "clip": clip,
                "provenance": {
                    "model": {
                        "variant": MODEL_VARIANT,
                        "file": args.model.name,
                        "sha256": model_sha,
                    },
                    "runtime": runtime,
                    "options": {"running_mode": "VIDEO", "num_poses": 1, **CONFIDENCE},
                    "tracking_reset": "new landmarker per clip and per rate",
                    "script": "ml/taichi_pose/extract.py",
                    "script_sha256": script_sha,
                    "sampling": {
                        "hz": hz,
                        "frame_stride": result["stride"],
                        "grid": "t_i = i/hz; frame whose PTS equals t_i",
                    },
                },
                "video": {
                    key: result[key]
                    for key in ("fps", "frame_count_header", "frames_decoded", "width", "height")
                },
                "landmark_fields": ["x", "y", "z", "visibility", "presence"],
                "coordinate_notice": (
                    "image: x,y normalised to frame width/height (y down); world: "
                    "metres, hip-centred model space, uncalibrated single camera"
                ),
                "frames": result["frames"],
            }
            target = args.out / f"{clip['clip_id']}_{hz}hz.json"
            target.write_text(
                json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n",
                encoding="utf-8",
            )
            detected = sum(frame["detected"] for frame in result["frames"])
            print(
                f"{clip['clip_id']} {hz}Hz samples={len(result['frames'])} detected={detected}",
                file=sys.stderr,
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
