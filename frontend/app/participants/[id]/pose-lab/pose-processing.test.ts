import { describe, expect, it } from "vitest";
import {
  ALL_LEFT_RIGHT_PAIRS, DEFAULT_POSE_PROCESSING, GUARD_LIMBS, corroboratedBy2d, createPoseFrame, gatedHampel,
  guardLeftRightContinuity, peakPreservingFilter, processPoseFrames, savitzkyGolay, type PoseFrame, type PosePoint,
} from "./pose-analysis";

// Synthetic stick figure (same geometry as ml/tests/pose_synthetic.py); no real person data.
const BASE: Array<[number, number]> = [
  [0.5, 0.25], [0.51, 0.24], [0.515, 0.24], [0.52, 0.24], [0.49, 0.24], [0.485, 0.24], [0.48, 0.24],
  [0.53, 0.25], [0.47, 0.25], [0.51, 0.27], [0.49, 0.27], [0.56, 0.33], [0.44, 0.33], [0.6, 0.42],
  [0.4, 0.42], [0.62, 0.5], [0.38, 0.5], [0.625, 0.52], [0.375, 0.52], [0.62, 0.53], [0.38, 0.53],
  [0.615, 0.51], [0.385, 0.51], [0.54, 0.55], [0.46, 0.55], [0.56, 0.7], [0.44, 0.7], [0.57, 0.85],
  [0.43, 0.85], [0.565, 0.87], [0.435, 0.87], [0.585, 0.88], [0.415, 0.88],
];
const ARM = new Set([13, 15, 17, 19, 21]);

function figure(seconds: number, kneeBend = 0.02) {
  const phase = (2 * Math.PI * seconds) / 4;
  const image: PosePoint[] = BASE.map(([baseX, baseY], index) => {
    let x = baseX;
    let y = baseY;
    if (ARM.has(index)) y += 0.06 * Math.sin(phase) * (index !== 13 ? 1 : 0.5);
    else if (ARM.has(index - 1)) y -= 0.06 * Math.sin(phase) * (index !== 14 ? 1 : 0.5);
    if (index === 25) x += kneeBend;
    if (index === 26) x -= kneeBend;
    return { x, y, z: 0, visibility: 0.99, presence: 0.99 };
  });
  const world = image.map((point) => ({ ...point, x: (point.x - 0.5) * 2, y: (point.y - 0.55) * 2 }));
  return { image, world };
}

function clip(count = 100) {
  return Array.from({ length: count }, (_, index) => {
    const { image, world } = figure(index / 10);
    return createPoseFrame(index * 100, image, world);
  });
}

function injectSwap(frames: PoseFrame[], start: number, end: number, pairs: ReadonlyArray<readonly [number, number]>) {
  return frames.map((frame, index) => {
    if (index < start || index > end || !frame.detected) return frame;
    const swap = (points: PosePoint[]) => {
      const out = [...points];
      for (const [left, right] of pairs) [out[left], out[right]] = [out[right], out[left]];
      return out;
    };
    return createPoseFrame(frame.timestampMs, swap(frame.landmarks), swap(frame.worldLandmarks));
  });
}

describe("round-3 left/right continuity guard", () => {
  it("raises no flag on a clean synthetic clip", () => {
    const result = guardLeftRightContinuity(clip(), 1280, 720, 10);
    expect(result.decisions.every((record) => record === null
      || Object.values(record).every((decision) => decision.decision === "keep" || decision.decision === "no_history"))).toBe(true);
  });

  it.each([
    ["legs", GUARD_LIMBS.legs.hypotheses.swap_from_knee],
    ["arms", GUARD_LIMBS.arms.hypotheses.swap_from_wrist],
  ] as const)("detects and reverses a known %s swap without touching the input", (part, pairs) => {
    const clean = clip();
    const faulty = injectSwap(clean, 40, 44, pairs);
    const snapshot = JSON.stringify(faulty);
    const result = guardLeftRightContinuity(faulty, 1280, 720, 10);
    const flagged = result.decisions.flatMap((record, index) => record?.[part].decision === "swap" ? [index] : []);
    expect(flagged).toEqual([40, 41, 42, 43, 44]);
    expect(JSON.stringify(faulty)).toBe(snapshot);
    for (const index of [40, 44]) {
      expect(result.candidateFrames[index].landmarks).toEqual(clean[index].landmarks);
      expect(result.candidateFrames[index].angles).toEqual(clean[index].angles);
    }
  });

  it("detects a whole-body mirror", () => {
    const result = guardLeftRightContinuity(injectSwap(clip(), 30, 31, ALL_LEFT_RIGHT_PAIRS), 1280, 720, 10);
    const flagged = result.decisions.flatMap((record, index) => record?.mirror.decision === "swap" ? [index] : []);
    expect(flagged).toEqual([30, 31]);
  });

  it("marks an unexplained jump unknown instead of guessing", () => {
    const frames = clip();
    const image = [...frames[50].landmarks];
    const world = [...frames[50].worldLandmarks];
    for (const index of [26, 28, 30, 32]) {
      image[index] = { x: 0.9, y: 0.1, z: 0, visibility: 0.99, presence: 0.99 };
      world[index] = { x: 0.8, y: -0.9, z: 0, visibility: 0.99, presence: 0.99 };
    }
    frames[50] = createPoseFrame(5000, image, world);
    const result = guardLeftRightContinuity(frames, 1280, 720, 10);
    expect(result.decisions[50]?.legs.decision).toBe("unresolved");
    expect(result.candidateFrames[50].angles.right_knee).toBeNull();
    expect(frames[50].landmarks[26].x).toBe(0.9);
  });

  it("keeps missed detections missing", () => {
    const frames = clip();
    frames[10] = createPoseFrame(1000);
    const result = guardLeftRightContinuity(frames, 1280, 720, 10);
    expect(result.decisions[10]).toBeNull();
    expect(result.candidateFrames[10].detected).toBe(false);
  });
});

describe("round-3 peak-preserving angle filter", () => {
  const series = () => {
    let seed = 3;
    const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 3; };
    const values: (number | null)[] = Array.from({ length: 120 }, (_, i) => 120 + 10 * Math.sin(i / 6) + noise());
    [12, 30, 40, 30, 12].forEach((height, offset) => { values[58 + offset] = (values[58 + offset] as number) + height; });
    values[90] = (values[90] as number) + 45;
    return values;
  };

  it("keeps a corroborated multi-sample peak and turns an isolated spike into unknown", () => {
    const values = series();
    const corroborated = values.map((_, index) => index >= 57 && index <= 63);
    const result = peakPreservingFilter(values, corroborated);
    expect(result.flags[90]).toBe("rejected");
    expect(result.values[90]).toBeNull();
    const baseline = 120 + 10 * Math.sin(60 / 6);
    expect((result.values[60] as number) - baseline).toBeGreaterThan(0.85 * 40);
  });

  it("never bridges gaps and preserves linear motion", () => {
    const values = [1, 2, 3, null, 5, 6, 7, 8, 9, null, null, 12];
    const smoothed = savitzkyGolay(values);
    expect(smoothed[3]).toBeNull();
    expect(smoothed[9]).toBeNull();
    expect(smoothed[5]).toBeCloseTo(6);
  });

  it("lets corroborating evidence override rejection and shrinks the limit for low confidence", () => {
    const values = Array.from({ length: 20 }, () => 10 as number | null);
    values[10] = 60;
    expect(gatedHampel(values).values[10]).toBeNull();
    expect(gatedHampel(values, { corroborated: values.map((_, i) => i === 10) }).flags[10]).toBe("kept_corroborated");
    const mild = [10, 11, 9, 10, 10, 15, 10, 11, 9, 10];
    expect(gatedHampel(mild).flags[5]).toBe("ok");
    expect(gatedHampel(mild, { confidences: mild.map((_, i) => i === 5 ? 0.3 : 1) }).flags[5]).toBe("rejected");
  });

  it("requires the 2-D angle to move the same way for corroboration", () => {
    const flat = Array.from({ length: 9 }, () => 100);
    const spike3d = flat.map((value, i) => i === 4 ? 140 : value);
    expect(corroboratedBy2d(spike3d, flat.map((value, i) => i === 4 ? 125 : value))[4]).toBe(true);
    expect(corroboratedBy2d(spike3d, flat)[4]).toBe(false);
    expect(corroboratedBy2d(spike3d, flat.map((value, i) => i === 4 ? 80 : value))[4]).toBe(false);
  });
});

describe("round-3 processing options", () => {
  it("defaults both candidate options off and then leaves the stream untouched", () => {
    expect(DEFAULT_POSE_PROCESSING).toEqual({ lrContinuityGuard: false, peakPreservingAngleFilter: false });
    const frames = clip(20);
    const processed = processPoseFrames(frames, { width: 1280, height: 720, sampleHz: 10 });
    expect(processed.candidate).toBe(frames);
    expect(processed.guardDecisions).toBeNull();
    expect(processed.versions).toEqual({ guard: null, filter: null });
  });

  it("returns versioned candidate outputs side by side with the original when enabled", () => {
    const frames = injectSwap(clip(), 40, 42, GUARD_LIMBS.legs.hypotheses.swap_from_knee);
    const processed = processPoseFrames(frames, { width: 1280, height: 720, sampleHz: 10 },
      { lrContinuityGuard: true, peakPreservingAngleFilter: true });
    expect(processed.original).toBe(frames);
    expect(processed.versions).toEqual({ guard: "lr-continuity-guard-v1", filter: "peak-preserving-filter-v1" });
    expect(processed.guardDecisions?.[41]?.legs.decision).toBe("swap");
    expect(processed.filteredAngles?.left_knee).toHaveLength(frames.length);
  });
});
