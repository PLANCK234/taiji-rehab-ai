// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createLandmarker, type PoseLandmarkerLike } from "../participants/[id]/pose-lab/pose-rendering";
import { usePreparationFraming } from "./use-preparation-framing";
vi.mock("../participants/[id]/pose-lab/pose-rendering", () => ({ createLandmarker: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.mocked(createLandmarker).mockReset(); });
function rig() {
  let callback: FrameRequestCallback | undefined;
  vi.stubGlobal("requestAnimationFrame", vi.fn((next: FrameRequestCallback) => { callback = next; return 1; }));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const v = { readyState: 2, currentTime: 0 } as HTMLVideoElement;
  const ref = { current: v };
  const close = vi.fn(); const detectForVideo = vi.fn().mockReturnValue({ landmarks: [Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }))] });
  vi.mocked(createLandmarker).mockResolvedValue({ close, detectForVideo });
  return { ref, close, detectForVideo, tick: (now: number) => act(() => { v.currentTime++; callback?.(now); }), stalled: (now: number) => act(() => { callback?.(now); }) };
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
