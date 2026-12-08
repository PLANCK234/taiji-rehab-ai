// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createLandmarker, type PoseLandmarkerLike } from "../participants/[id]/pose-lab/pose-rendering";
import { usePreparationFraming } from "./use-preparation-framing";
vi.mock("../participants/[id]/pose-lab/pose-rendering", () => ({ createLandmarker: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.mocked(createLandmarker).mockReset(); });
function rig() {
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  let callback: FrameRequestCallback | undefined;
  vi.stubGlobal("requestAnimationFrame", vi.fn((next: FrameRequestCallback) => { callback = next; return 1; }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const v = { readyState: 2, currentTime: 0 } as HTMLVideoElement;
  const ref = { current: v };
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }));
  points[0].y = 0.15; points[31].y = points[32].y = 0.85; points[15].x = 0.3; points[16].x = 0.7;
  const close = vi.fn(); const detectForVideo = vi.fn().mockReturnValue({ landmarks: [points] });
  vi.mocked(createLandmarker).mockResolvedValue({ close, detectForVideo });
  return { ref, close, detectForVideo, elapse: (ms: number) => { clock += ms; },
    tick: (now: number) => act(() => { clock = now; v.currentTime++; callback?.(now); }),
    stalled: (now: number) => act(() => { clock = now; callback?.(now); }) };
}
it("starts only when enabled, stabilizes fresh frames and marks stalled video unknown", async () => {
  const r = rig(); const view = renderHook(({ enabled }) => usePreparationFraming(r.ref, enabled), { initialProps: { enabled: false } });
  expect(createLandmarker).not.toHaveBeenCalled();view.rerender({ enabled: true });
  await waitFor(() => expect(view.result.current.detection.phase).toBe("running"));
  r.tick(100);r.tick(1100);expect(view.result.current.detection.framing).toBe("full");
  r.stalled(3200);expect(view.result.current.detection.framing).toBe("unknown");
  view.unmount();expect(r.close).toHaveBeenCalledOnce();
});
it("closes a model that finishes loading after teardown", async () => {
  const r = rig();let resolve!: (m: PoseLandmarkerLike) => void;
  vi.mocked(createLandmarker).mockReturnValue(new Promise((done) => { resolve = done; }));
  const view = renderHook(() => usePreparationFraming(r.ref, true));
  await waitFor(() => expect(createLandmarker).toHaveBeenCalledOnce());view.unmount();
  await act(async () => { resolve({ close: r.close, detectForVideo: r.detectForVideo }); });
  expect(r.close).toHaveBeenCalledOnce();expect(r.detectForVideo).not.toHaveBeenCalled();
});
it("preserves preview on model failure, supports retry and releases failed inference", async () => {
  const r = rig();vi.mocked(createLandmarker).mockRejectedValueOnce(new Error("model unavailable"));
  const view = renderHook(() => usePreparationFraming(r.ref, true));
  await waitFor(() => expect(view.result.current.detection.phase).toBe("error"));
  act(() => view.result.current.retry());await waitFor(() => expect(view.result.current.detection.phase).toBe("running"));
  r.detectForVideo.mockImplementationOnce(() => { throw new Error("inference failed"); });r.tick(100);
  expect(view.result.current.detection.phase).toBe("error");expect(r.close).toHaveBeenCalledOnce();
});

it("revokes old direction on mirror change and restabilizes using the same preview orientation", async () => {
  const r = rig();
  const p = Array.from({ length: 33 }, () => ({ x: 0.3, y: 0.5, z: 0, visibility: 0.9 }));
  p[0].y = 0.15; p[31].y = p[32].y = 0.85; p[15].x = 0.1; p[16].x = 0.5;
  r.detectForVideo.mockReturnValue({ landmarks: [p] });
  const view = renderHook(({ mirrored }) => usePreparationFraming(r.ref, true, mirrored), { initialProps: { mirrored: false } });
  await waitFor(() => expect(view.result.current.detection.phase).toBe("running"));
  r.tick(100); r.tick(1100); expect(view.result.current.detection.framing).toBe("screen-right");
  view.rerender({ mirrored: true }); expect(view.result.current.detection.framing).toBe("unknown");
  await waitFor(() => expect(createLandmarker).toHaveBeenCalledTimes(2));
  expect(r.close).toHaveBeenCalledOnce();
  r.tick(1200); r.tick(2200); expect(view.result.current.detection.framing).toBe("screen-left");
  view.unmount(); expect(r.close).toHaveBeenCalledTimes(2);
});
it("leaves a cooldown after slow inference instead of monopolizing every animation frame", async () => {
  const r = rig();
  const result = r.detectForVideo.getMockImplementation()!();
  r.detectForVideo.mockImplementation(() => { r.elapse(500); return result; });
  const view = renderHook(() => usePreparationFraming(r.ref, true));
  await waitFor(() => expect(view.result.current.detection.phase).toBe("running"));
  r.tick(100); expect(r.detectForVideo).toHaveBeenCalledTimes(1);
  r.tick(601); r.tick(650); r.tick(699); expect(r.detectForVideo).toHaveBeenCalledTimes(1);
  r.tick(700); expect(r.detectForVideo).toHaveBeenCalledTimes(2);
  view.unmount();
});

it("times out a hung model, retries explicitly and closes the late old model", async () => {
  const r = rig();
  vi.useFakeTimers();
  let resolve!: (model: PoseLandmarkerLike) => void;
  vi.mocked(createLandmarker).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  const view = renderHook(() => usePreparationFraming(r.ref, true));
  await act(async () => { await Promise.resolve(); });
  expect(view.result.current.detection.phase).toBe("loading");
  await act(async () => { vi.advanceTimersByTime(30_000); });
  expect(view.result.current.detection.phase).toBe("error");
  const currentClose = vi.fn();
  vi.mocked(createLandmarker).mockResolvedValueOnce({ close: currentClose, detectForVideo: r.detectForVideo });
  await act(async () => { view.result.current.retry(); });
  expect(view.result.current.detection.phase).toBe("running");
  await act(async () => { resolve({ close: r.close, detectForVideo: vi.fn() }); });
  expect(r.close).toHaveBeenCalledOnce();
  expect(currentClose).not.toHaveBeenCalled();
  expect(view.result.current.detection.phase).toBe("running");
  view.unmount();
  expect(currentClose).toHaveBeenCalledOnce();
});
