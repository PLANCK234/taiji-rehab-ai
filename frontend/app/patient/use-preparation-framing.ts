"use client";

import { useEffect, useState, type RefObject } from "react";
import { createLandmarker, type PoseLandmarkerLike } from "../participants/[id]/pose-lab/pose-rendering";
import { preparationFraming, stableFraming, type FramingState } from "./preparation-framing";

type Detection = { phase: "idle" | "loading" | "running" | "error"; framing: FramingState };
export function usePreparationFraming(video: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [detection, setDetection] = useState<Detection>({ phase: "idle", framing: "unknown" });
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let frame = 0;
    let model: PoseLandmarkerLike | undefined;
    let lastInference = -Infinity;
    let lastVideoTime = -1;
    let lastFresh = performance.now();
    const stabilize = stableFraming();
    const publish = (framing: FramingState) => setDetection((old) => old.phase === "running" && old.framing === framing
      ? old : { phase: "running", framing });
    function release() { cancelAnimationFrame(frame); model?.close(); model = undefined; }
    function tick(now: number) {
      if (stopped || !model) return;
      const element = video.current;
      try {
        if (element && element.readyState >= 2 && element.currentTime !== lastVideoTime && now - lastInference >= 100) {
          lastInference = now; lastVideoTime = element.currentTime; lastFresh = now;
          const result = model.detectForVideo(element, now);
          publish(stabilize(preparationFraming(result.landmarks?.[0]), now));
        } else if (now - lastFresh >= 2000) publish(stabilize("unknown", now));
        frame = requestAnimationFrame(tick);
      } catch {
        release(); setDetection({ phase: "error", framing: "unknown" });
      }
    }
    // Defer the loading state as well as model creation so teardown can cancel both.
    void Promise.resolve().then(async () => {
      if (stopped) return;
      setDetection({ phase: "loading", framing: "unknown" });
      try {
        const loaded = await createLandmarker({ live: true });
        if (stopped) { loaded.close(); return; }
        model = loaded; lastFresh = performance.now();
        publish("unknown"); frame = requestAnimationFrame(tick);
      } catch { if (!stopped) setDetection({ phase: "error", framing: "unknown" }); }
    });
    return () => { stopped = true; release(); };
  }, [enabled, attempt, video]);
  return { detection: enabled ? detection : { phase: "idle" as const, framing: "unknown" as const }, retry: () => setAttempt((n) => n + 1) };
}
