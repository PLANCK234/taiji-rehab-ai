import { MIN_POINT_CONFIDENCE, type PosePoint } from "../participants/[id]/pose-lab/pose-analysis";

export type FramingState = "unknown" | "missing" | "partial" | "full" | "back" | "screen-left" | "screen-right" | "camera-height";
// Engineering visibility check only: head, shoulders, arms, hips, knees and feet.
const required = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];
export function preparationFraming(points: PosePoint[] | undefined, mirrored = false): FramingState {
  if (!points?.length) return "missing";
  if (points.length !== 33 || points.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)
    || !Number.isFinite(p.visibility) || p.visibility! < 0 || p.visibility! > 1
    || (p.presence !== undefined && (!Number.isFinite(p.presence) || p.presence < 0 || p.presence > 1))
    || p.x < -0.25 || p.x > 1.25 || p.y < -0.25 || p.y > 1.25)) return "unknown";
  const visible = required.every((i) => {
    const p = points[i];
    return p.visibility! >= MIN_POINT_CONFIDENCE && (p.presence ?? 1) >= MIN_POINT_CONFIDENCE;
  });
  // Occlusion is not evidence of being too close or standing on a particular side.
  if (!visible) return "partial";
  const xs = required.map((i) => mirrored ? 1 - points[i].x : points[i].x);
  const ys = required.map((i) => points[i].y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const width = right - left, height = bottom - top;
  // Engineering image-space margins, not physical distances or clinical thresholds.
  if (width < 0.03 || height < 0.15) return "unknown";
  if (width > 0.85 || height > 0.85) return "back";
  const center = (left + right) / 2;
  if (center < 0.40) return "screen-right";
  if (center > 0.60) return "screen-left";
  if (left < 0.05 || right > 0.95) return "back";
  if (top < 0.05 || bottom > 0.95) return "camera-height";
  return "full";
}

export const framingMessages: Record<FramingState, string> = {
  unknown: "暂时无法确认取景，请保持画面稳定或重试检测。",
  missing: "暂未识别到人体，请检查摄像头方向和光线。",
  partial: "部分身体关键点不可见，请调整手机位置，让头部、双手和双脚进入画面。",
  full: "当前取景条件已满足，可以手动进入训练。",
  back: "身体在画面中占比偏大或靠近边缘，空间允许时请再站远一点。",
  "screen-left": "请向画面标注的左侧稍作调整，让身体居中。",
  "screen-right": "请向画面标注的右侧稍作调整，让身体居中。",
  "camera-height": "头部或双脚靠近画面上下边缘，请调整手机高度或俯仰角度。",
};

export function stableFraming() {
  let candidate: FramingState = "unknown";
  let since = 0;
  let shown: FramingState = "unknown";
  return (next: FramingState, now: number): FramingState => {
    if (next === "unknown") { candidate = shown = "unknown"; since = now; }
    else {
      if (next !== candidate) { candidate = next; since = now; }
      if (now - since >= 1000) shown = candidate;
      // Revoke a full indication immediately; never keep a stale positive during instability.
      else if (next !== shown) shown = "unknown";
    }
    return shown;
  };
}
