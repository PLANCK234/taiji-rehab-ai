// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PatientTaskFeedback from "./task-feedback";
import { createLandmarker, drawSkeleton } from "../participants/[id]/pose-lab/pose-rendering";
vi.mock("../participants/[id]/pose-lab/pose-rendering", () => ({ createLandmarker: vi.fn(), drawSkeleton: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const originalDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
const getUserMedia = vi.fn();
let clock = 0, id = 0;
const frames = new Map<number, FrameRequestCallback>();
const models: { close: ReturnType<typeof vi.fn>; detectForVideo: ReturnType<typeof vi.fn> }[] = [];
beforeEach(() => {
  clock = id = 0; frames.clear(); models.length = 0;
  vi.stubGlobal("isSecureContext", true);
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++id, cb); return id; });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  vi.mocked(createLandmarker).mockImplementation(async () => {
    const model = { close: vi.fn(), detectForVideo: vi.fn().mockReturnValue({ landmarks: [] }) };
    models.push(model); return model;
  });
});
afterEach(() => {
  cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); getUserMedia.mockReset();
  if (originalDevices) Object.defineProperty(navigator, "mediaDevices", originalDevices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});
function media() {
  const track = Object.assign(new EventTarget(), { readyState: "live" as MediaStreamTrackState,
    onended: null as (() => void) | null, stop: vi.fn() });
  track.stop.mockImplementation(() => { track.readyState = "ended"; });
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
  return { stream, track };
}
function portal(version = 7) {
  return <PatientTaskFeedback initialReports={[]} publicationVersion={version} cameraEnabled learning={<p>教学</p>} />;
}
async function prepare() {
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  fireEvent.click(screen.getByLabelText("镜像预览"));
  fireEvent.click(screen.getByRole("button", { name: "打开摄像头" }));
  await screen.findByText("摄像头已打开 · 仅本机预览");
  await waitFor(() => expect(models).toHaveLength(1));
}
async function enterTraining() {
  fireEvent.click(screen.getByRole("button", { name: "3. 训练" }));
  await screen.findByText("已沿用准备时的摄像头画面。确认授权后，点击开始演示任务。");
}
function tick(now: number, video: HTMLVideoElement) {
  act(() => {
    clock = now;
    Object.defineProperty(video, "readyState", { configurable: true, value: 2 });
    video.currentTime += 0.1;
    const current = [...frames.values()]; frames.clear(); current.forEach((cb) => cb(now));
  });
}
it("reuses exactly one camera and mirror, starts only after confirmation, and reports training samples only", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal());
  await prepare();
  tick(100, screen.getByLabelText("本机摄像头预览"));
  await enterTraining();
  expect(models[0].close).toHaveBeenCalledOnce(); expect(models).toHaveLength(1);
  expect(m.track.readyState).toBe("live"); expect(getUserMedia).toHaveBeenCalledOnce();
  const preview = screen.getByLabelText("摄像头预览") as HTMLVideoElement;
  expect(preview.srcObject).toBe(m.stream); expect(preview.parentElement?.style.transform).toBe("scaleX(-1)");
  expect((screen.getByRole("button", { name: "开始演示任务" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("我确认摄像头画面已获授权用于本地技术验证"));
  fireEvent.click(screen.getByRole("button", { name: "开始演示任务" }));
  await waitFor(() => expect(models).toHaveLength(2));
  tick(1000, preview); tick(1200, preview);
  fireEvent.click(screen.getByRole("button", { name: "结束演示任务并填写记录" }));
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models[1].close).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByLabelText(/将本次反馈关联/));
  expect(screen.getByLabelText(/一并提交本次姿态/)).toBeTruthy();
  expect(screen.getByText(/采样 2 次，检出人体 0 次/)).toBeTruthy();
  expect(getUserMedia).toHaveBeenCalledOnce(); expect(drawSkeleton).toHaveBeenCalled();
});
it.each(["1. 学习", "4. 反馈"])("stops the shared preview on %s without automatically reopening", async (step) => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal()); await prepare();
  fireEvent.click(screen.getByRole("button", { name: step }));
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models[0].close).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  expect(screen.queryByText("摄像头已打开 · 仅本机预览")).toBeNull(); expect(getUserMedia).toHaveBeenCalledOnce();
});
it("stops training preview on hidden tab or task replacement and does not start recognition", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); const view = render(portal());
  await prepare(); await enterTraining();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models).toHaveLength(1);
  hidden.mockReturnValue(false); fireEvent(document, new Event("visibilitychange"));
  view.rerender(portal(8));
  expect(getUserMedia).toHaveBeenCalledOnce(); expect(models).toHaveLength(1);
  expect((screen.getByRole("button", { name: "开始演示任务" }) as HTMLButtonElement).disabled).toBe(true);
});
it("invalidates and releases an active prepared stream when the published task changes", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); const view = render(portal());
  await prepare(); await enterTraining(); view.rerender(portal(8));
  await waitFor(() => expect(m.track.stop).toHaveBeenCalledOnce());
  expect(getUserMedia).toHaveBeenCalledOnce(); expect(models).toHaveLength(1);
  expect((screen.getByRole("button", { name: "开始演示任务" }) as HTMLButtonElement).disabled).toBe(true);
});
it("releases permission results arriving after leaving preparation", async () => {
  let resolve!: (stream: MediaStream) => void;
  getUserMedia.mockReturnValue(new Promise<MediaStream>((done) => { resolve = done; }));
  const m = media(); render(portal());
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  fireEvent.click(screen.getByRole("button", { name: "打开摄像头" }));
  fireEvent.click(screen.getByRole("button", { name: "1. 学习" }));
  await act(async () => { resolve(m.stream); });
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models).toHaveLength(0);
});
it("cancels pending preparation permission when entering training before the camera is ready", async () => {
  let resolve!: (stream: MediaStream) => void;
  getUserMedia.mockReturnValue(new Promise<MediaStream>((done) => { resolve = done; }));
  const m = media(); render(portal());
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  fireEvent.click(screen.getByRole("button", { name: "打开摄像头" }));
  fireEvent.click(screen.getByRole("button", { name: "3. 训练" }));
  await act(async () => { resolve(m.stream); });
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  expect(screen.getByText("摄像头已关闭。若之前的权限提示仍在，可关闭或拒绝它。")).toBeTruthy();
});
it("releases a transferred stream even when training playback settles after leaving", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal()); await prepare();
  let settle!: () => void;
  vi.mocked(HTMLMediaElement.prototype.play).mockReturnValueOnce(new Promise<void>((done) => { settle = done; }));
  fireEvent.click(screen.getByRole("button", { name: "3. 训练" }));
  await screen.findByText("正在接续准备时的摄像头画面……");
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  await act(async () => { settle(); });
  expect(m.track.stop).toHaveBeenCalledOnce(); expect(models).toHaveLength(1);
  expect(screen.queryByLabelText("摄像头预览")).toBeNull();
});
it("closes a training model arriving after task interruption without attaching a summary", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal()); await prepare(); await enterTraining();
  let resolve!: (model: { close: () => void; detectForVideo: () => { landmarks: never[] } }) => void;
  vi.mocked(createLandmarker).mockReturnValueOnce(new Promise((done) => { resolve = done; }));
  fireEvent.click(screen.getByLabelText("我确认摄像头画面已获授权用于本地技术验证"));
  fireEvent.click(screen.getByRole("button", { name: "开始演示任务" }));
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  const close = vi.fn(); await act(async () => { resolve({ close, detectForVideo: () => ({ landmarks: [] }) }); });
  expect(close).toHaveBeenCalledOnce(); expect(m.track.stop).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByLabelText(/将本次反馈关联/));
  expect(screen.queryByLabelText(/一并提交本次姿态/)).toBeNull();
});
it("stops preparation on publication replacement while preserving the independent feedback draft", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); const view = render(portal());
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  fireEvent.change(screen.getByLabelText("发生时间（北京时间）"), { target: { value: "2026-12-08T10:00" } });
  await prepare(); view.rerender(portal(8));
  await waitFor(() => expect(m.track.stop).toHaveBeenCalledOnce());
  expect(models[0].close).toHaveBeenCalledOnce();
  expect(screen.queryByText("摄像头已打开 · 仅本机预览")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  expect((screen.getByLabelText("发生时间（北京时间）") as HTMLInputElement).value).toBe("2026-12-08T10:00");
  expect(getUserMedia).toHaveBeenCalledOnce();
});
it("stops on returning to preparation and tolerates a later pagehide", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal()); await prepare(); await enterTraining();
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  expect(m.track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByText("摄像头已打开 · 仅本机预览")).toBeNull();
  expect(getUserMedia).toHaveBeenCalledOnce();
  fireEvent(window, new Event("pagehide")); expect(m.track.stop).toHaveBeenCalledOnce();
});

it("shows an honest zero-sample result when explicitly finishing before the first inference", async () => {
  const m = media(); getUserMedia.mockResolvedValue(m.stream); render(portal()); await prepare(); await enterTraining();
  fireEvent.click(screen.getByLabelText("我确认摄像头画面已获授权用于本地技术验证"));
  fireEvent.click(screen.getByRole("button", { name: "开始演示任务" }));
  await waitFor(() => expect(models).toHaveLength(2));
  fireEvent.click(screen.getByRole("button", { name: "结束演示任务并填写记录" }));
  expect(screen.getByText("本次没有可分析的采样")).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/将本次反馈关联/));
  expect(screen.queryByLabelText(/一并提交本次姿态/)).toBeNull();
  expect(m.track.stop).toHaveBeenCalledOnce();
});
