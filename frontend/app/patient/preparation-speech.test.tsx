// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PreparationSpeech from "./preparation-speech";
const local = { localService: true, lang: "zh-CN" } as SpeechSynthesisVoice;
function setup(voices: SpeechSynthesisVoice[] = [local]) {
  const api = Object.assign(new EventTarget(), { getVoices: vi.fn(() => voices), speak: vi.fn(), cancel: vi.fn() });
  vi.stubGlobal("speechSynthesis", api);
  vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(text: string) { this.text = text; } });
  return api;
}
afterEach(() => { cleanup();vi.unstubAllGlobals();vi.restoreAllMocks(); });
it("starts off, enables only on click and offers mute and replay", async () => {
  const api = setup();await act(async () => { render(<PreparationSpeech text="当前提示" />); });
  expect(api.speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));expect(api.speak).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "重播当前提示" }));expect(api.speak).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "关闭语音提示" }));
  expect(api.cancel).toHaveBeenCalled();expect((screen.getByRole("button", { name: "重播当前提示" }) as HTMLButtonElement).disabled).toBe(true);
});
it("waits for local voiceschanged rather than using an available remote voice", async () => {
  const api = setup([{ ...local, localService: false }]);
  await act(async () => { render(<PreparationSpeech text="当前提示" />); });
  expect(screen.getByText(/未找到本机中文语音/)).toBeTruthy();
  expect((screen.getByRole("button", { name: "开启语音提示" }) as HTMLButtonElement).disabled).toBe(true);
  api.getVoices.mockReturnValue([local]);act(() => { api.dispatchEvent(new Event("voiceschanged")); });
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));expect(api.speak).toHaveBeenCalledOnce();
});
it("stops on hiding, page exit and unmount and requires opt-in again", async () => {
  const api = setup();let view!: ReturnType<typeof render>;
  await act(async () => { view = render(<PreparationSpeech text="当前提示" />); });
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);fireEvent(document, new Event("visibilitychange"));
  expect(screen.getByRole("button", { name: "开启语音提示" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));fireEvent(window, new Event("pagehide"));
  expect(screen.getByRole("button", { name: "开启语音提示" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));view.unmount();expect(api.cancel).toHaveBeenCalledTimes(3);
});
it("keeps text usable when speech fails or is unsupported", async () => {
  const api = setup();let view!: ReturnType<typeof render>;
  await act(async () => { view = render(<PreparationSpeech text="当前提示" />); });
  fireEvent.click(screen.getByRole("button", { name: "开启语音提示" }));
  act(() => { api.speak.mock.calls[0][0].onerror({}); });expect(screen.getByRole("alert").textContent).toContain("语音播放未成功");
  view.unmount();vi.stubGlobal("speechSynthesis", undefined);
  await act(async () => { render(<PreparationSpeech text="当前提示" />); });
  expect(screen.getByText(/当前浏览器不支持语音播报/)).toBeTruthy();
});
