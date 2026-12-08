import { MIN_POINT_CONFIDENCE, type PosePoint } from "../participants/[id]/pose-lab/pose-analysis";

export type FramingState = "unknown" | "missing" | "partial" | "full";
// Engineering visibility check only: head, shoulders, arms, hips, knees and feet.
const required = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];
export function preparationFraming(points: PosePoint[] | undefined): FramingState {
  if (!points?.length) return "missing";
  if (points.length !== 33 || points.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)
    || !Number.isFinite(p.visibility) || (p.presence !== undefined && !Number.isFinite(p.presence)))) return "unknown";
  return required.every((i) => {
    const p = points[i];
    return p.visibility! >= MIN_POINT_CONFIDENCE && (p.presence ?? 1) >= MIN_POINT_CONFIDENCE
      && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
  }) ? "full" : "partial";
}

export const framingMessages: Record<FramingState, string> = {
  unknown: "暂时无法确认取景，请保持画面稳定或重试检测。",
  missing: "暂未识别到人体，请检查摄像头方向和光线。",
  partial: "部分身体关键点不可见，请调整手机位置，让头部、双手和双脚进入画面。",
  full: "当前取景条件已满足，可以手动进入训练。",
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
