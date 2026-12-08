export type PosePoint = {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
};

export const LANDMARK_NAMES = [
  "nose", "left_eye_inner", "left_eye", "left_eye_outer", "right_eye_inner",
  "right_eye", "right_eye_outer", "left_ear", "right_ear", "mouth_left",
  "mouth_right", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
  "left_wrist", "right_wrist", "left_pinky", "right_pinky", "left_index",
  "right_index", "left_thumb", "right_thumb", "left_hip", "right_hip",
  "left_knee", "right_knee", "left_ankle", "right_ankle", "left_heel",
  "right_heel", "left_foot_index", "right_foot_index",
] as const;
export type LandmarkName = typeof LANDMARK_NAMES[number];
export const MIN_POINT_CONFIDENCE = 0.5;

export const POSE_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [11, 23],
  [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [29, 31],
  [27, 31], [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
];

export const JOINT_DEFINITIONS = {
  left_shoulder: [13, 11, 23], right_shoulder: [14, 12, 24],
  left_elbow: [11, 13, 15], right_elbow: [12, 14, 16],
  left_hip: [11, 23, 25], right_hip: [12, 24, 26],
  left_knee: [23, 25, 27], right_knee: [24, 26, 28],
  left_ankle: [25, 27, 31], right_ankle: [26, 28, 32],
} as const;

export type JointName = keyof typeof JOINT_DEFINITIONS;
export type JointAngles = Record<JointName, number | null>;

export type PoseFrame = {
  timestampMs: number;
  detected: boolean;
  landmarks: PosePoint[];
  worldLandmarks: PosePoint[];
  angles: JointAngles;
};

export type ManualPoseAnnotation = {
  id: string;
  timestampMs: number;
  eventLabel: string;
  repeatIndex: number | null;
  phaseLabel: string;
  referenceJoint: JointName | null;
  manualReferenceAngleDeg: number | null;
  modelReferenceAngleDeg: number | null;
  note: string;
};

export type AngleDifferenceStats = {
  count: number;
  meanAbsoluteDifferenceDeg: number | null;
  medianAbsoluteDifferenceDeg: number | null;
  maximumAbsoluteDifferenceDeg: number | null;
};

export type ManualAngleComparisonSummary = {
  totalAnnotations: number;
  missingManualAngleAnnotations: number;
  missingModelAngleAnnotations: number;
  overall: AngleDifferenceStats;
  byJoint: Partial<Record<JointName, AngleDifferenceStats>>;
};

export type JointRange = { minimum: number; maximum: number; range: number };
export type JointAnglePoint = { timestampMs: number; angleDeg: number };
export type PoseSummary = {
  videoDurationMs: number;
  sampleHz: number;
  sampledFrames: number;
  detectedFrames: number;
  detectionRate: number;
  observedStartMs: number | null;
  observedEndMs: number | null;
  observedDurationMs: number | null;
  longestConsecutiveMissedSamples: number;
  landmarkCoverage: Record<LandmarkName, number>;
  jointAngleCoverage: Record<JointName, number>;
  jointRanges: Partial<Record<JointName, JointRange>>;
};

const blankAngles = (): JointAngles => Object.fromEntries(
  Object.keys(JOINT_DEFINITIONS).map((name) => [name, null]),
) as JointAngles;

function usable(point: PosePoint | undefined) {
  return point !== undefined
    && (point.visibility ?? 1) >= MIN_POINT_CONFIDENCE
    && (point.presence ?? 1) >= MIN_POINT_CONFIDENCE;
}

export function angleDegrees(a: PosePoint, b: PosePoint, c: PosePoint): number | null {
  if (![a, b, c].every(usable)) return null;
  const first = [a.x - b.x, a.y - b.y, a.z - b.z];
  const second = [c.x - b.x, c.y - b.y, c.z - b.z];
  const firstLength = Math.hypot(...first);
  const secondLength = Math.hypot(...second);
  if (firstLength === 0 || secondLength === 0) return null;
  const cosine = first.reduce((sum, value, index) => sum + value * second[index], 0)
    / (firstLength * secondLength);
  return Math.round(Math.acos(Math.max(-1, Math.min(1, cosine))) * 1800 / Math.PI) / 10;
}

export function createPoseFrame(
  timestampMs: number,
  landmarks: PosePoint[] = [],
  worldLandmarks: PosePoint[] = [],
): PoseFrame {
  if (landmarks.length !== 33 || worldLandmarks.length !== 33) {
    return { timestampMs, detected: false, landmarks: [], worldLandmarks: [], angles: blankAngles() };
  }
  const angles = blankAngles();
  for (const [name, [a, b, c]] of Object.entries(JOINT_DEFINITIONS) as
    Array<[JointName, readonly [number, number, number]]>) {
    angles[name] = angleDegrees(worldLandmarks[a], worldLandmarks[b], worldLandmarks[c]);
  }
  return { timestampMs, detected: true, landmarks, worldLandmarks, angles };
}

export function liveFraming(frame: PoseFrame): "missing" | "full" | "one-side" | "partial" {
  if (!frame.detected) return "missing";
  const visibleInFrame = (index: number) => {
    const point = frame.landmarks[index];
    return (point.visibility ?? 1) >= MIN_POINT_CONFIDENCE
      && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
  };
  if ([0, 27, 28, 31, 32].every(visibleInFrame)) return "full";
  const visibleSide = [[11, 23, 25, 27, 31], [12, 24, 26, 28, 32]]
    .some((side) => side.every(visibleInFrame));
  return visibleSide ? "one-side" : "partial";
}

export function summarizePose(frames: PoseFrame[], videoDurationMs: number, sampleHz: number): PoseSummary {
  const detected = frames.filter((frame) => frame.detected);
  const jointRanges: PoseSummary["jointRanges"] = {};
  const jointAngleCoverage = {} as PoseSummary["jointAngleCoverage"];
  for (const name of Object.keys(JOINT_DEFINITIONS) as JointName[]) {
    const values = detected.map((frame) => frame.angles[name]).filter((value): value is number => value !== null);
    jointAngleCoverage[name] = frames.length ? values.length / frames.length : 0;
    if (values.length) {
      const minimum = Math.min(...values);
      const maximum = Math.max(...values);
      jointRanges[name] = { minimum, maximum, range: Math.round((maximum - minimum) * 10) / 10 };
    }
  }
  const first = detected.at(0)?.timestampMs ?? null;
  const last = detected.at(-1)?.timestampMs ?? null;
  const landmarkCoverage = Object.fromEntries(LANDMARK_NAMES.map((name, index) => [name,
    frames.length ? frames.filter((frame) => frame.detected && usable(frame.landmarks[index])).length / frames.length : 0,
  ])) as PoseSummary["landmarkCoverage"];
  let currentMissedSamples = 0;
  let longestConsecutiveMissedSamples = 0;
  for (const frame of frames) {
    currentMissedSamples = frame.detected ? 0 : currentMissedSamples + 1;
    longestConsecutiveMissedSamples = Math.max(longestConsecutiveMissedSamples, currentMissedSamples);
  }
  return {
    videoDurationMs, sampleHz, sampledFrames: frames.length, detectedFrames: detected.length,
    detectionRate: frames.length ? detected.length / frames.length : 0,
    observedStartMs: first, observedEndMs: last,
    observedDurationMs: first === null || last === null ? null : Math.max(0, last - first),
    longestConsecutiveMissedSamples, landmarkCoverage, jointAngleCoverage, jointRanges,
  };
}

function midpoint(a: PosePoint | undefined, b: PosePoint | undefined) {
  return usable(a) && usable(b) ? { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 } : null;
}

export function trajectoryPoint(frame: PoseFrame, target: "pelvis" | "left_wrist" | "right_wrist" | "left_ankle" | "right_ankle") {
  if (!frame.detected) return null;
  if (target === "pelvis") return midpoint(frame.landmarks[23], frame.landmarks[24]);
  const index = { left_wrist: 15, right_wrist: 16, left_ankle: 27, right_ankle: 28 }[target];
  const point = frame.landmarks[index];
  return usable(point) ? { x: point.x, y: point.y } : null;
}

export function nearestPoseFrame(frames: PoseFrame[], timestampMs: number) {
  return frames.reduce<PoseFrame | undefined>((nearest, frame) => (
    nearest === undefined || Math.abs(frame.timestampMs - timestampMs) < Math.abs(nearest.timestampMs - timestampMs)
      ? frame : nearest
  ), undefined);
}

export function jointAngleSegments(frames: PoseFrame[], joint: JointName): JointAnglePoint[][] {
  const segments: JointAnglePoint[][] = [];
  let current: JointAnglePoint[] = [];
  for (const frame of frames) {
    const angle = frame.angles[joint];
    if (angle === null) {
      if (current.length) segments.push(current);
      current = [];
      continue;
    }
    current.push({ timestampMs: frame.timestampMs, angleDeg: angle });
  }
  if (current.length) segments.push(current);
  return segments;
}

export function timelinePositionRatio(timestampMs: number, durationMs: number) {
  if (!Number.isFinite(timestampMs) || !Number.isFinite(durationMs) || durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, timestampMs / durationMs));
}

export function absoluteAngleDifference(manualAngleDeg: number | null, modelAngleDeg: number | null) {
  return manualAngleDeg === null || modelAngleDeg === null
    ? null
    : Math.abs(manualAngleDeg - modelAngleDeg);
}

function angleDifferenceStats(values: number[]): AngleDifferenceStats {
  if (!values.length) return {
    count: 0,
    meanAbsoluteDifferenceDeg: null,
    medianAbsoluteDifferenceDeg: null,
    maximumAbsoluteDifferenceDeg: null,
  };
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    count: sorted.length,
    meanAbsoluteDifferenceDeg: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    medianAbsoluteDifferenceDeg: median,
    maximumAbsoluteDifferenceDeg: sorted.at(-1)!,
  };
}

export function summarizeManualAngleComparisons(annotations: ManualPoseAnnotation[]): ManualAngleComparisonSummary {
  const differences = annotations.map((annotation) => ({
    joint: annotation.referenceJoint,
    value: absoluteAngleDifference(annotation.manualReferenceAngleDeg, annotation.modelReferenceAngleDeg),
  }));
  const byJoint = Object.fromEntries((Object.keys(JOINT_DEFINITIONS) as JointName[]).flatMap((joint) => {
    const values = differences.filter((item) => item.joint === joint && item.value !== null).map((item) => item.value!);
    return values.length ? [[joint, angleDifferenceStats(values)]] : [];
  })) as Partial<Record<JointName, AngleDifferenceStats>>;
  return {
    totalAnnotations: annotations.length,
    missingManualAngleAnnotations: annotations.filter((annotation) => annotation.manualReferenceAngleDeg === null).length,
    missingModelAngleAnnotations: annotations.filter((annotation) => annotation.modelReferenceAngleDeg === null).length,
    overall: angleDifferenceStats(differences.flatMap((item) => item.value === null ? [] : [item.value])),
    byJoint,
  };
}

export function poseComparisonSummaryJson(annotations: ManualPoseAnnotation[]) {
  return JSON.stringify({
    schema_version: "pose-comparison-summary-v1",
    interpretation_notice: "Descriptive technical differences only; no quality or clinical interpretation.",
    summary: summarizeManualAngleComparisons(annotations),
  }, null, 2);
}

export function poseAnalysisJson(frames: PoseFrame[], summary: PoseSummary) {
  return JSON.stringify({
    schema_version: "pose-prototype-v1",
    model: "MediaPipe Pose Landmarker Full float16 v1",
    coordinate_notice: "Single-camera estimates; world depth is not clinically validated or metric-accurate.",
    summary,
    frames,
  }, null, 2);
}

export function poseAnalysisCsv(frames: PoseFrame[]) {
  const joints = Object.keys(JOINT_DEFINITIONS) as JointName[];
  const targets = ["pelvis", "left_wrist", "right_wrist", "left_ankle", "right_ankle"] as const;
  const header = ["timestamp_ms", "detected", ...joints.map((name) => `${name}_angle_deg`),
    ...targets.flatMap((target) => [`${target}_x_normalized`, `${target}_y_normalized`])];
  const rows = frames.map((frame) => {
    const trajectories = targets.flatMap((target) => {
      const point = trajectoryPoint(frame, target);
      return point ? [point.x.toFixed(6), point.y.toFixed(6)] : ["", ""];
    });
    return [frame.timestampMs.toFixed(1), frame.detected ? "1" : "0",
      ...joints.map((name) => frame.angles[name]?.toFixed(1) ?? ""), ...trajectories].join(",");
  });
  return [header.join(","), ...rows].join("\n");
}

export function poseAnnotationTemplateCsv(frames: PoseFrame[]) {
  const header = [
    "timestamp_ms", "model_detected", "manual_event_label", "manual_repeat_index",
    "manual_phase_label", "manual_reference_joint", "manual_reference_angle_deg",
    "model_reference_angle_deg", "absolute_angle_difference_deg", "reviewer_note",
  ];
  const rows = frames.map((frame) => [
    frame.timestampMs.toFixed(1), frame.detected ? "1" : "0", "", "", "", "", "", "", "", "",
  ].join(","));
  return [header.join(","), ...rows].join("\n");
}

function safeCsvCell(value: string | number | null) {
  if (value === null) return "";
  let text = String(value).replace(/\r\n?/g, "\n");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const MANUAL_ANNOTATION_CSV_HEADER = [
  "timestamp_ms", "manual_event_label", "manual_repeat_index", "manual_phase_label",
  "manual_reference_joint", "manual_reference_angle_deg", "model_reference_angle_deg",
  "absolute_angle_difference_deg", "reviewer_note",
];

function parseCsvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') { cell += '"'; index += 1; } else quoted = false;
      } else cell += character;
    } else if (character === '"') {
      if (cell.length) throw new Error("CSV 引号格式无效。");
      quoted = true;
    } else if (character === ",") {
      row.push(cell); cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell); cell = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else cell += character;
  }
  if (quoted) throw new Error("CSV 存在未闭合的引号。");
  row.push(cell);
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function restoredCsvText(value: string) {
  return /^'[=+\-@]/.test(value) ? value.slice(1) : value;
}

export function parsePoseManualAnnotationsCsv(text: string, durationMs: number): ManualPoseAnnotation[] {
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ""));
  if (!rows.length || rows[0].join(",") !== MANUAL_ANNOTATION_CSV_HEADER.join(",")) {
    throw new Error("CSV 表头不匹配，请选择本系统导出的已标注 CSV。");
  }
  return rows.slice(1).map((values, index) => {
    const rowNumber = index + 2;
    if (values.length !== MANUAL_ANNOTATION_CSV_HEADER.length) throw new Error(`CSV 第 ${rowNumber} 行列数不正确。`);
    const timestampMs = Number(values[0]);
    if (!Number.isFinite(timestampMs) || timestampMs < 0 || timestampMs > durationMs) {
      throw new Error(`CSV 第 ${rowNumber} 行时间超出当前视频范围。`);
    }
    const eventLabel = restoredCsvText(values[1]);
    if (!eventLabel.trim()) throw new Error(`CSV 第 ${rowNumber} 行缺少事件标签。`);
    const repeatIndex = values[2] === "" ? null : Number(values[2]);
    if (repeatIndex !== null && (!Number.isInteger(repeatIndex) || repeatIndex <= 0)) {
      throw new Error(`CSV 第 ${rowNumber} 行重复序号必须是正整数。`);
    }
    const referenceJoint = values[4] === "" ? null : values[4] as JointName;
    if (referenceJoint !== null && !(referenceJoint in JOINT_DEFINITIONS)) {
      throw new Error(`CSV 第 ${rowNumber} 行包含未知关节。`);
    }
    const manualReferenceAngleDeg = values[5] === "" ? null : Number(values[5]);
    if (manualReferenceAngleDeg !== null && (!Number.isFinite(manualReferenceAngleDeg)
      || manualReferenceAngleDeg < 0 || manualReferenceAngleDeg > 180)) {
      throw new Error(`CSV 第 ${rowNumber} 行人工角度必须在 0–180 度之间。`);
    }
    if (manualReferenceAngleDeg !== null && referenceJoint === null) {
      throw new Error(`CSV 第 ${rowNumber} 行人工角度缺少对应关节。`);
    }
    return {
      id: `imported-${rowNumber}`,
      timestampMs,
      eventLabel,
      repeatIndex,
      phaseLabel: restoredCsvText(values[3]),
      referenceJoint,
      manualReferenceAngleDeg,
      modelReferenceAngleDeg: null,
      note: restoredCsvText(values[8]),
    };
  }).sort((left, right) => left.timestampMs - right.timestampMs);
}

export function poseManualAnnotationsCsv(annotations: ManualPoseAnnotation[]) {
  const rows = [...annotations].sort((left, right) => left.timestampMs - right.timestampMs).map((annotation) => [
    annotation.timestampMs.toFixed(1), annotation.eventLabel, annotation.repeatIndex,
    annotation.phaseLabel, annotation.referenceJoint, annotation.manualReferenceAngleDeg?.toFixed(1) ?? null,
    annotation.modelReferenceAngleDeg?.toFixed(1) ?? null,
    absoluteAngleDifference(annotation.manualReferenceAngleDeg, annotation.modelReferenceAngleDeg)?.toFixed(1) ?? null,
    annotation.note,
  ].map(safeCsvCell).join(","));
  return [MANUAL_ANNOTATION_CSV_HEADER.join(","), ...rows].join("\n");
}

// ---------------------------------------------------------------------------------------------
// Round-3 candidate processing (ported from ml/taichi_pose; see docs/testing/POSE_COACH_ROUND3.md).
// Both options default OFF: semi-synthetic injections support the mechanics, but real-video
// accuracy is unverified until two independent annotators label identity and peak references.
// The original frames are never modified; processing returns a separate candidate stream.
// ---------------------------------------------------------------------------------------------

export const LR_CONTINUITY_GUARD_VERSION = "lr-continuity-guard-v1";
export const PEAK_PRESERVING_FILTER_VERSION = "peak-preserving-filter-v1";

export type PoseProcessingOptions = {
  /** Left/right identity-continuity guard: flags label swaps and builds a candidate stream. */
  lrContinuityGuard: boolean;
  /** Evidence-gated Hampel rejection + quadratic Savitzky–Golay on candidate joint angles. */
  peakPreservingAngleFilter: boolean;
};
export const DEFAULT_POSE_PROCESSING: PoseProcessingOptions = {
  lrContinuityGuard: false,
  peakPreservingAngleFilter: false,
};

type Pair = readonly [number, number];
export type GuardDecisionKind = "keep" | "swap" | "unresolved" | "review_long_swap" | "no_history";
export type GuardDecision = {
  decision: GuardDecisionKind;
  hypothesis: string | null;
  keepCost: number | null;
  bestCost: number | null;
  confidence: number | null;
};
export type GuardPart = "mirror" | "legs" | "arms";
export type GuardFrameDecisions = Record<GuardPart, GuardDecision> | null;
export type GuardConfig = {
  swapRatio: number; adaptiveK: number; floor: number; swapPlausibleFactor: number;
  anatomyWeight: number; lateralityWeight: number; velocityDamping: number;
  maxHistoryGap: number; minConfidence: number; maskUnresolved: boolean; maxSwapSeconds: number;
};
export const DEFAULT_GUARD_CONFIG: GuardConfig = {
  swapRatio: 0.5, adaptiveK: 6, floor: 0.12, swapPlausibleFactor: 1.5, anatomyWeight: 1,
  lateralityWeight: 1, velocityDamping: 0.5, maxHistoryGap: 5, minConfidence: 0.5,
  maskUnresolved: true, maxSwapSeconds: 1,
};

const MIRROR_CORE_PAIRS: Pair[] = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [23, 24]];
export const ALL_LEFT_RIGHT_PAIRS: Pair[] = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14],
  [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
type Limb = { pairs: Pair[]; anchors: Pair[]; hypotheses: Record<string, Pair[]> };
export const GUARD_LIMBS: Record<"legs" | "arms", Limb> = {
  legs: {
    pairs: [[25, 26], [27, 28], [29, 30], [31, 32]],
    anchors: [[23, 25], [24, 26], [25, 27], [26, 28]],
    hypotheses: {
      swap_from_knee: [[25, 26], [27, 28], [29, 30], [31, 32]],
      swap_from_ankle: [[27, 28], [29, 30], [31, 32]],
    },
  },
  arms: {
    pairs: [[13, 14], [15, 16], [17, 18], [19, 20], [21, 22]],
    anchors: [[11, 13], [12, 14], [13, 15], [14, 16]],
    hypotheses: {
      swap_from_elbow: [[13, 14], [15, 16], [17, 18], [19, 20], [21, 22]],
      swap_from_wrist: [[15, 16], [17, 18], [19, 20], [21, 22]],
    },
  },
};

function pointConfidence(point: PosePoint | undefined) {
  return point === undefined ? 0 : Math.min(point.visibility ?? 1, point.presence ?? 1);
}

function medianOf(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = (sorted.length - 1) / 2;
  return (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2;
}

function swapPoints(points: PosePoint[], pairs: readonly Pair[]) {
  const out = [...points];
  for (const [left, right] of pairs) [out[left], out[right]] = [out[right], out[left]];
  return out;
}

const dist3 = (a: PosePoint, b: PosePoint) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Track = { image: Vec2 | null; world: Vec3 | null; t: number | null;
  prevImage: Vec2 | null; prevWorld: Vec3 | null; prevT: number | null };

class ContinuityPredictor {
  tracks: Track[] = Array.from({ length: 33 }, () => ({
    image: null, world: null, t: null, prevImage: null, prevWorld: null, prevT: null,
  }));

  constructor(private scaleImage: number, private scaleWorld: number, private config: GuardConfig,
    private width: number, private height: number) {}

  private predict(index: number, t: number): { image: Vec2 | null; world: Vec3 | null } {
    const track = this.tracks[index];
    if (track.t === null || t - track.t > this.config.maxHistoryGap) return { image: null, world: null };
    const gap = t - track.t;
    const damping = this.config.velocityDamping;
    const hasVelocity = track.prevT !== null && track.t - track.prevT === 1;
    let image = track.image;
    let world = track.world;
    if (hasVelocity && image && track.prevImage) {
      const [x, y] = image;
      const [px, py] = track.prevImage;
      image = [x + damping * gap * (x - px), y + damping * gap * (y - py)];
    }
    if (hasVelocity && world && track.prevWorld) {
      const [x, y, z] = world;
      const [px, py, pz] = track.prevWorld;
      world = [x + damping * gap * (x - px), y + damping * gap * (y - py), z + damping * gap * (z - pz)];
    }
    return { image, world };
  }

  pointCost(image: PosePoint | undefined, world: PosePoint | undefined, slot: number, t: number) {
    if (image === undefined && world === undefined) return null;
    const weight = pointConfidence(image ?? world);
    if (weight <= 0) return null;
    const predicted = this.predict(slot, t);
    const terms: number[] = [];
    if (predicted.image && image) {
      terms.push(Math.hypot(image.x * this.width - predicted.image[0], image.y * this.height - predicted.image[1])
        / this.scaleImage);
    }
    if (predicted.world && world) {
      terms.push(Math.hypot(world.x - predicted.world[0], world.y - predicted.world[1], world.z - predicted.world[2])
        / this.scaleWorld);
    }
    if (!terms.length) return null;
    return { cost: terms.reduce((sum, value) => sum + value, 0) / terms.length, weight };
  }

  update(image: PosePoint[], world: PosePoint[], t: number) {
    for (let index = 0; index < 33; index += 1) {
      const point = image[index];
      if (point === undefined || pointConfidence(point) < this.config.minConfidence) continue;
      const track = this.tracks[index];
      track.prevImage = track.image; track.prevWorld = track.world; track.prevT = track.t;
      track.image = [point.x * this.width, point.y * this.height];
      const worldPoint = world[index];
      track.world = worldPoint ? [worldPoint.x, worldPoint.y, worldPoint.z] : null;
      track.t = t;
    }
  }
}

function assignmentCost(predictor: ContinuityPredictor, image: PosePoint[], world: PosePoint[],
  pairs: readonly Pair[], swapped: readonly Pair[], t: number) {
  let total = 0;
  let weights = 0;
  const swappedKeys = new Set(swapped.map(([left, right]) => `${left}-${right}`));
  for (const [left, right] of pairs) {
    const targets: Pair[] = swappedKeys.has(`${left}-${right}`)
      ? [[right, left], [left, right]] : [[left, left], [right, right]];
    for (const [source, slot] of targets) {
      const cost = predictor.pointCost(image[source], world[source], slot, t);
      if (cost) { total += cost.cost * cost.weight; weights += cost.weight; }
    }
  }
  return weights === 0 ? null : total / weights;
}

function swapMapping(swapped: readonly Pair[]) {
  const mapping = new Map<number, number>();
  for (const [left, right] of swapped) { mapping.set(left, right); mapping.set(right, left); }
  return mapping;
}

function anatomyCost(world: PosePoint[], anchors: readonly Pair[], reference: Map<string, number | null>,
  swapped: readonly Pair[]) {
  const mapping = swapMapping(swapped);
  const errors: number[] = [];
  for (const [proximal, distal] of anchors) {
    const a = world[mapping.get(proximal) ?? proximal];
    const b = world[mapping.get(distal) ?? distal];
    const expected = reference.get(`${proximal}-${distal}`);
    if (!a || !b || !expected) continue;
    errors.push(Math.abs(dist3(a, b) / expected - 1));
  }
  return errors.length ? errors.reduce((sum, value) => sum + value, 0) / errors.length : 0;
}

/** Legs only: a left-labelled point should not lie on the right of its partner along the hip axis. */
function lateralityCost(world: PosePoint[], pairs: readonly Pair[], swapped: readonly Pair[], hipWidth: number | null) {
  const leftHip = world[23];
  const rightHip = world[24];
  if (!leftHip || !rightHip || !hipWidth) return 0;
  const norm = dist3(leftHip, rightHip);
  if (norm === 0) return 0;
  const unit = [(leftHip.x - rightHip.x) / norm, (leftHip.y - rightHip.y) / norm, (leftHip.z - rightHip.z) / norm];
  const mapping = swapMapping(swapped);
  const errors: number[] = [];
  for (const [left, right] of pairs) {
    const a = world[mapping.get(left) ?? left];
    const b = world[mapping.get(right) ?? right];
    if (!a || !b) continue;
    const separation = (a.x - b.x) * unit[0] + (a.y - b.y) * unit[1] + (a.z - b.z) * unit[2];
    errors.push(Math.max(0, -separation) / hipWidth);
  }
  return errors.length ? errors.reduce((sum, value) => sum + value, 0) / errors.length : 0;
}

type GuardContext = { reference: Map<string, number | null>; hipWidth: number | null; config: GuardConfig };

function limbCost(predictor: ContinuityPredictor, image: PosePoint[], world: PosePoint[], name: "legs" | "arms",
  swapped: readonly Pair[], t: number, context: GuardContext) {
  const limb = GUARD_LIMBS[name];
  const cost = assignmentCost(predictor, image, world, limb.pairs, swapped, t);
  if (cost === null) return null;
  let total = cost + context.config.anatomyWeight * anatomyCost(world, limb.anchors, context.reference, swapped);
  if (name === "legs") {
    total += context.config.lateralityWeight * lateralityCost(world, limb.pairs, swapped, context.hipWidth);
  }
  return total;
}

function decide(keep: number | null, options: Record<string, number | null>, threshold: number,
  config: GuardConfig, forced: boolean): GuardDecision {
  const record: GuardDecision = { decision: "keep", hypothesis: null, keepCost: keep, bestCost: null, confidence: null };
  if (keep === null) return { ...record, decision: "no_history" };
  let bestName: string | null = null;
  let bestCost: number | null = null;
  for (const [name, cost] of Object.entries(options)) {
    if (cost !== null && (bestCost === null || cost < bestCost)) { bestName = name; bestCost = cost; }
  }
  record.bestCost = bestCost;
  record.hypothesis = bestName;
  if (keep <= threshold) return { ...record, hypothesis: null };
  if (forced) return { ...record, decision: "review_long_swap" };
  if (bestCost !== null && bestCost <= config.swapRatio * keep && bestCost <= config.swapPlausibleFactor * threshold) {
    return { ...record, decision: "swap", confidence: Math.round((1 - bestCost / keep) * 10000) / 10000 };
  }
  return { ...record, decision: "unresolved" };
}

function torsoLength(points: PosePoint[], scaleX: number, scaleY: number, scaleZ: number) {
  if (![11, 12, 23, 24].every((index) => usable(points[index]))) return null;
  const mid = (a: PosePoint, b: PosePoint) => [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2];
  const shoulder = mid(points[11], points[12]);
  const hip = mid(points[23], points[24]);
  return Math.hypot((shoulder[0] - hip[0]) * scaleX, (shoulder[1] - hip[1]) * scaleY, (shoulder[2] - hip[2]) * scaleZ);
}

export type ContinuityGuardResult = {
  version: string;
  config: GuardConfig;
  thresholds: Record<GuardPart, number>;
  candidateFrames: PoseFrame[];
  decisions: GuardFrameDecisions[];
};

const GUARD_PARTS = ["mirror", "legs", "arms"] as const;

/** Detects left/right label swaps; never modifies ``frames`` (returns a candidate stream). */
export function guardLeftRightContinuity(frames: PoseFrame[], width: number, height: number, sampleHz: number,
  config: GuardConfig = DEFAULT_GUARD_CONFIG): ContinuityGuardResult {
  const detected = frames.filter((frame) => frame.detected);
  const finite = (values: (number | null)[]) => values.filter((value): value is number => value !== null);
  const scaleImage = medianOf(finite(detected.map((frame) => torsoLength(frame.landmarks, width, height, 0)))) ?? 1;
  const scaleWorld = medianOf(finite(detected.map((frame) => torsoLength(frame.worldLandmarks, 1, 1, 1)))) ?? 1;
  const reference = new Map<string, number | null>();
  for (const limb of Object.values(GUARD_LIMBS)) {
    for (const [proximal, distal] of limb.anchors) {
      reference.set(`${proximal}-${distal}`, medianOf(finite(detected.map((frame) => {
        const a = frame.worldLandmarks[proximal];
        const b = frame.worldLandmarks[distal];
        return pointConfidence(a) >= 0.5 && pointConfidence(b) >= 0.5 ? dist3(a, b) : null;
      }))));
    }
    // left/right segments share one symmetric reference, as in the Python implementation
    const keys = limb.anchors.map(([a, b]) => `${a}-${b}`);
    for (const [one, two] of [[keys[0], keys[1]], [keys[2], keys[3]]]) {
      const values = finite([reference.get(one) ?? null, reference.get(two) ?? null]).filter(Boolean);
      const shared = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
      reference.set(one, shared); reference.set(two, shared);
    }
  }
  const hipWidth = medianOf(finite(detected.map((frame) => (
    pointConfidence(frame.worldLandmarks[23]) >= 0.5 && pointConfidence(frame.worldLandmarks[24]) >= 0.5
      ? dist3(frame.worldLandmarks[23], frame.worldLandmarks[24]) : null))));
  const context: GuardContext = { reference, hipWidth, config };

  // adaptive jump thresholds from the keep-cost distribution of the unguarded stream
  const costs: Record<GuardPart, number[]> = { mirror: [], legs: [], arms: [] };
  const probe = new ContinuityPredictor(scaleImage, scaleWorld, config, width, height);
  frames.forEach((frame, t) => {
    if (!frame.detected) return;
    const mirror = assignmentCost(probe, frame.landmarks, frame.worldLandmarks, MIRROR_CORE_PAIRS, [], t);
    if (mirror !== null) costs.mirror.push(mirror);
    for (const name of ["legs", "arms"] as const) {
      const cost = limbCost(probe, frame.landmarks, frame.worldLandmarks, name, [], t, context);
      if (cost !== null) costs[name].push(cost);
    }
    probe.update(frame.landmarks, frame.worldLandmarks, t);
  });
  const thresholds = {} as Record<GuardPart, number>;
  for (const part of GUARD_PARTS) {
    const centre = medianOf(costs[part]);
    const spread = centre === null ? null : medianOf(costs[part].map((value) => Math.abs(value - centre)));
    thresholds[part] = centre === null
      ? config.floor : Math.max(config.floor, centre + config.adaptiveK * 1.4826 * (spread ?? 0));
  }

  // lock-in protection: candidate swaps longer than maxSwapSeconds are reverted and flagged for review
  const forced: Record<GuardPart, Set<number>> = { mirror: new Set(), legs: new Set(), arms: new Set() };
  const limit = Math.max(1, Math.round(config.maxSwapSeconds * sampleHz));
  let pass = runGuardPass(frames, thresholds, context, forced, [scaleImage, scaleWorld, width, height]);
  for (let iteration = 0; iteration < 8; iteration += 1) {
    let changed = false;
    for (const part of GUARD_PARTS) {
      let start: number | null = null;
      [...pass.decisions, null].forEach((record, t) => {
        const active = record !== null && record[part].decision === "swap";
        if (active && start === null) start = t;
        if (!active && start !== null) {
          if (t - start > limit) {
            for (let index = start; index < t; index += 1) forced[part].add(index);
            changed = true;
          }
          start = null;
        }
      });
    }
    if (!changed) break;
    pass = runGuardPass(frames, thresholds, context, forced, [scaleImage, scaleWorld, width, height]);
  }
  return { version: LR_CONTINUITY_GUARD_VERSION, config, thresholds, ...pass };
}

function runGuardPass(frames: PoseFrame[], thresholds: Record<GuardPart, number>, context: GuardContext,
  forced: Record<GuardPart, Set<number>>, [scaleImage, scaleWorld, width, height]: [number, number, number, number]) {
  const config = context.config;
  const predictor = new ContinuityPredictor(scaleImage, scaleWorld, config, width, height);
  const candidateFrames: PoseFrame[] = [];
  const decisions: GuardFrameDecisions[] = [];
  frames.forEach((frame, t) => {
    if (!frame.detected) { candidateFrames.push(frame); decisions.push(null); return; }
    let image = [...frame.landmarks];
    let world = [...frame.worldLandmarks];
    const keepMirror = assignmentCost(predictor, image, world, MIRROR_CORE_PAIRS, [], t);
    const swapMirror = assignmentCost(predictor, image, world, MIRROR_CORE_PAIRS, MIRROR_CORE_PAIRS, t);
    const mirror = decide(keepMirror, { mirror: swapMirror }, thresholds.mirror, config, forced.mirror.has(t));
    if (mirror.decision === "swap") {
      image = swapPoints(image, ALL_LEFT_RIGHT_PAIRS);
      world = swapPoints(world, ALL_LEFT_RIGHT_PAIRS);
    }
    const record = { mirror } as Record<GuardPart, GuardDecision>;
    for (const name of ["legs", "arms"] as const) {
      const limb = GUARD_LIMBS[name];
      const keep = limbCost(predictor, image, world, name, [], t, context);
      const options: Record<string, number | null> = {};
      for (const [hypothesis, pairs] of Object.entries(limb.hypotheses)) {
        options[hypothesis] = limbCost(predictor, image, world, name, pairs, t, context);
      }
      const decision = decide(keep, options, thresholds[name], config, forced[name].has(t));
      record[name] = decision;
      if (decision.decision === "swap" && decision.hypothesis) {
        image = swapPoints(image, limb.hypotheses[decision.hypothesis]);
        world = swapPoints(world, limb.hypotheses[decision.hypothesis]);
      } else if (decision.decision === "unresolved" && config.maskUnresolved) {
        // unknown, not guessed: zero confidence makes every downstream consumer skip the point
        for (const [left, right] of limb.pairs) {
          for (const index of [left, right]) {
            image[index] = { ...image[index], visibility: 0, presence: 0 };
            world[index] = { ...world[index], visibility: 0, presence: 0 };
          }
        }
      }
    }
    candidateFrames.push(createPoseFrame(frame.timestampMs, image, world));
    decisions.push(record);
    predictor.update(image, world, t);
  });
  return { candidateFrames, decisions };
}

// --- peak-preserving angle filter -------------------------------------------------------------

export type AngleFilterFlag = "ok" | "rejected" | "kept_corroborated" | "missing";

/** Evidence-gated, confidence-weighted Hampel: rejected samples become null (unknown). */
export function gatedHampel(values: (number | null)[], { halfWindow = 3, nSigma = 3, minSigma = 2,
  confidences, corroborated }: { halfWindow?: number; nSigma?: number; minSigma?: number;
  confidences?: (number | null)[]; corroborated?: boolean[] } = {}) {
  const out = [...values];
  const flags: AngleFilterFlag[] = values.map((value) => value === null ? "missing" : "ok");
  values.forEach((value, index) => {
    if (value === null) return;
    const window: number[] = [];
    for (let j = Math.max(0, index - halfWindow); j < Math.min(values.length, index + halfWindow + 1); j += 1) {
      const neighbour = values[j];
      if (j !== index && neighbour !== null) window.push(neighbour);
    }
    if (window.length < 2) return;
    const centre = medianOf(window)!;
    const sigma = Math.max(1.4826 * medianOf(window.map((item) => Math.abs(item - centre)))!, minSigma);
    const confidence = confidences?.[index] ?? 1;
    if (Math.abs(value - centre) > nSigma * Math.min(1, confidence / 0.9) * sigma) {
      if (corroborated?.[index]) flags[index] = "kept_corroborated";
      else { out[index] = null; flags[index] = "rejected"; }
    }
  });
  return { values: out, flags };
}

function determinant3(m: number[][]) {
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
    + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}

function quadraticFitAt(xs: number[], ys: number[], x0: number) {
  const average = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  if (xs.length < 3) return xs.includes(x0) ? ys[xs.indexOf(x0)] : average;
  const us = xs.map((x) => x - x0);
  const s = [0, 1, 2, 3, 4].map((p) => us.reduce((sum, u) => sum + u ** p, 0));
  const t = [0, 1, 2].map((p) => ys.reduce((sum, y, i) => sum + y * us[i] ** p, 0));
  const matrix = [[s[0], s[1], s[2]], [s[1], s[2], s[3]], [s[2], s[3], s[4]]];
  const determinant = determinant3(matrix);
  if (Math.abs(determinant) < 1e-12) return average;
  return determinant3(matrix.map((row, r) => [t[r], row[1], row[2]])) / determinant;
}

/** Quadratic Savitzky–Golay inside contiguous valid runs; never bridges a null gap. */
export function savitzkyGolay(values: (number | null)[], window = 5) {
  const half = Math.floor(window / 2);
  const out: (number | null)[] = values.map(() => null);
  let index = 0;
  while (index < values.length) {
    if (values[index] === null) { index += 1; continue; }
    const start = index;
    while (index < values.length && values[index] !== null) index += 1;
    const end = index - 1;
    for (let i = start; i <= end; i += 1) {
      const xs: number[] = [];
      for (let x = Math.max(start, i - half); x <= Math.min(end, i + half); x += 1) xs.push(x);
      out[i] = quadraticFitAt(xs, xs.map((x) => values[x] as number), i);
    }
  }
  return out;
}

/** A 3-D excursion counts as corroborated when the 2-D angle moves the same way by at least half. */
export function corroboratedBy2d(values3d: (number | null)[], values2d: (number | null)[], halfWindow = 3, agreement = 0.5) {
  const middleValue = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  return values3d.map((value, index) => {
    const value2d = values2d[index] ?? null;
    if (value === null || value2d === null) return false;
    const around3d: number[] = [];
    const around2d: number[] = [];
    for (let j = Math.max(0, index - halfWindow); j < Math.min(values3d.length, index + halfWindow + 1); j += 1) {
      if (j === index) continue;
      const a = values3d[j];
      const b = values2d[j] ?? null;
      if (a !== null) around3d.push(a);
      if (b !== null) around2d.push(b);
    }
    if (around3d.length < 2 || around2d.length < 2) return false;
    const d3 = value - middleValue(around3d);
    const d2 = value2d - middleValue(around2d);
    return d3 * d2 > 0 && Math.abs(d2) >= agreement * Math.abs(d3);
  });
}

export function peakPreservingFilter(values: (number | null)[], corroborated?: boolean[]) {
  const rejected = gatedHampel(values, { corroborated });
  return { values: savitzkyGolay(rejected.values), flags: rejected.flags };
}

/** Image-plane (aspect-correct pixel) joint angle, requiring visible in-frame points. */
export function imageJointAngle(frame: PoseFrame, joint: JointName, width: number, height: number) {
  if (!frame.detected) return null;
  const points = JOINT_DEFINITIONS[joint].map((index) => frame.landmarks[index]);
  if (!points.every((point) => usable(point) && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)) return null;
  const toPixels = (point: PosePoint): PosePoint => ({ ...point, x: point.x * width, y: point.y * height, z: 0 });
  return angleDegrees(toPixels(points[0]), toPixels(points[1]), toPixels(points[2]));
}

export type ProcessedPose = {
  options: PoseProcessingOptions;
  versions: { guard: string | null; filter: string | null };
  original: PoseFrame[];
  candidate: PoseFrame[];
  guardDecisions: GuardFrameDecisions[] | null;
  filteredAngles: Partial<Record<JointName, (number | null)[]>> | null;
  filterFlags: Partial<Record<JointName, AngleFilterFlag[]>> | null;
};

export type ProcessingFlagSummary = {
  guard: Record<GuardPart, Record<"swap" | "unresolved" | "review_long_swap", number>> | null;
  filterRejected: number | null;
  filterKeptCorroborated: number | null;
};

export function summarizePoseProcessing(processed: ProcessedPose): ProcessingFlagSummary {
  let guard: ProcessingFlagSummary["guard"] = null;
  if (processed.guardDecisions) {
    const counts = () => ({ swap: 0, unresolved: 0, review_long_swap: 0 });
    const result = { mirror: counts(), legs: counts(), arms: counts() };
    for (const record of processed.guardDecisions) {
      if (!record) continue;
      for (const part of GUARD_PARTS) {
        const kind = record[part].decision;
        if (kind === "swap" || kind === "unresolved" || kind === "review_long_swap") result[part][kind] += 1;
      }
    }
    guard = result;
  }
  const flags = processed.filterFlags ? Object.values(processed.filterFlags).flat() : null;
  return {
    guard,
    filterRejected: flags ? flags.filter((flag) => flag === "rejected").length : null,
    filterKeptCorroborated: flags ? flags.filter((flag) => flag === "kept_corroborated").length : null,
  };
}

/** Candidate-only export; the original pose-analysis.json export is unchanged. */
export function poseProcessingJson(processed: ProcessedPose) {
  const joints = Object.keys(JOINT_DEFINITIONS) as JointName[];
  return JSON.stringify({
    schema_version: "pose-processing-candidate-v1",
    versions: processed.versions,
    options: processed.options,
    interpretation_notice: "Candidate processing for research review; original frames are exported separately and unchanged. Accuracy on real video is unverified.",
    summary: summarizePoseProcessing(processed),
    frames: processed.original.map((frame, index) => ({
      timestampMs: frame.timestampMs,
      detected: frame.detected,
      originalAngles: frame.angles,
      candidateAngles: processed.candidate[index].angles,
      guard: processed.guardDecisions?.[index] ?? null,
      filteredAngles: processed.filteredAngles
        ? Object.fromEntries(joints.map((joint) => [joint, processed.filteredAngles?.[joint]?.[index] ?? null])) : null,
      filterFlags: processed.filterFlags
        ? Object.fromEntries(joints.map((joint) => [joint, processed.filterFlags?.[joint]?.[index] ?? null])) : null,
    })),
  }, null, 2);
}

/** Applies enabled candidate processing; with both options OFF the candidate equals the original. */
export function processPoseFrames(frames: PoseFrame[], { width, height, sampleHz }: {
  width: number; height: number; sampleHz: number;
}, options: PoseProcessingOptions = DEFAULT_POSE_PROCESSING): ProcessedPose {
  const guard = options.lrContinuityGuard ? guardLeftRightContinuity(frames, width, height, sampleHz) : null;
  const candidate = guard ? guard.candidateFrames : frames;
  let filteredAngles: ProcessedPose["filteredAngles"] = null;
  let filterFlags: ProcessedPose["filterFlags"] = null;
  if (options.peakPreservingAngleFilter) {
    filteredAngles = {};
    filterFlags = {};
    for (const joint of Object.keys(JOINT_DEFINITIONS) as JointName[]) {
      const values3d = candidate.map((frame) => frame.angles[joint]);
      const values2d = candidate.map((frame) => imageJointAngle(frame, joint, width, height));
      const result = peakPreservingFilter(values3d, corroboratedBy2d(values3d, values2d));
      filteredAngles[joint] = result.values;
      filterFlags[joint] = result.flags;
    }
  }
  return {
    options,
    versions: {
      guard: guard ? LR_CONTINUITY_GUARD_VERSION : null,
      filter: options.peakPreservingAngleFilter ? PEAK_PRESERVING_FILTER_VERSION : null,
    },
    original: frames, candidate, guardDecisions: guard ? guard.decisions : null, filteredAngles, filterFlags,
  };
}
