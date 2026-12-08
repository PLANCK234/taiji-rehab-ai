"use client";

import { useEffect, useState, type RefObject } from "react";
import { createLandmarker, type PoseLandmarkerLike } from "../participants/[id]/pose-lab/pose-rendering";
import { preparationFraming, stableFraming, type FramingState } from "./preparation-framing";

type Detection = { phase: "idle" | "loading" | "running" | "error"; framing: FramingState; mirrored: boolean };
export function usePreparationFraming(video: RefObject<HTMLVideoElement | null>, enabled: boolean, mirrored = false) {
  const [attempt, setAttempt] = useState(0);
  const [detection, setDetection] = useState<Detection>({ phase: "idle", framing: "unknown", mirrored });
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let frame = 0;
    let loadDeadline: ReturnType<typeof setTimeout> | undefined;
    let model: PoseLandmarkerLike | undefined;
    let lastInference = -Infinity;
    let lastVideoTime = -1;
    let lastFresh = performance.now();
    const stabilize = stableFraming();
    const publish = (framing: FramingState) => setDetection((old) => old.phase === "running" && old.framing === framing && old.mirrored === mirrored
      ? old : { phase: "running", framing, mirrored });
    function release() { clearTimeout(loadDeadline); cancelAnimationFrame(frame); model?.close(); model = undefined; }
    function tick(now: number) {
      if (stopped || !model) return;
      const element = video.current;
      try {
        if (element && element.readyState >= 2 && element.currentTime !== lastVideoTime && now - lastInference >= 100) {
          lastVideoTime = element.currentTime;
          const result = model.detectForVideo(element, now);
          // Leave a real idle interval after slow synchronous inference so UI actions can run.
          // Counting from its start would immediately infer again on an overloaded device.
          lastInference = lastFresh = performance.now();
          publish(stabilize(preparationFraming(result.landmarks?.[0], mirrored), now));
        } else if (now - lastFresh >= 2000) publish(stabilize("unknown", now));
        frame = requestAnimationFrame(tick);
      } catch {
        release(); setDetection({ phase: "error", framing: "unknown", mirrored });
      }
    }
    // Defer the loading state as well as model creation so teardown can cancel both.
    void Promise.resolve().then(async () => {
      if (stopped) return;
      setDetection({ phase: "loading", framing: "unknown", mirrored });
      // A hung asset/model request must not leave the phone permanently loading.
      // Invalidate this attempt; an uncancellable late model is closed below.
      loadDeadline = setTimeout(() => {
        stopped = true;
        release();
        setDetection({ phase: "error", framing: "unknown", mirrored });
      }, 30_000);
      try {
        const loaded = await createLandmarker({ live: true });
        if (stopped) { loaded.close(); return; }
        clearTimeout(loadDeadline);
        model = loaded; lastFresh = performance.now();
        publish("unknown"); frame = requestAnimationFrame(tick);
      } catch { clearTimeout(loadDeadline); if (!stopped) setDetection({ phase: "error", framing: "unknown", mirrored }); }
    });
    return () => { stopped = true; release(); };
  }, [enabled, attempt, video, mirrored]);
  return { detection: !enabled ? { phase: "idle" as const, framing: "unknown" as const }
    : detection.mirrored !== mirrored ? { phase: "loading" as const, framing: "unknown" as const } : detection,
  retry: () => setAttempt((n) => n + 1) };
}
