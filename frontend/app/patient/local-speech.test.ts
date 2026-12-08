import { afterEach, expect, it, vi } from "vitest";
import { localChineseVoice, localSpeechController } from "./local-speech";
const local = { localService: true, lang: "zh-CN", name: "Local" } as SpeechSynthesisVoice;
const remote = { ...local, localService: false };
afterEach(() => vi.useRealTimers());
function setup(voices = [local]) {
  const api = { getVoices: vi.fn(() => voices), speak: vi.fn(), cancel: vi.fn() };
  const make = (text: string) => ({ text } as SpeechSynthesisUtterance);
  const failed = vi.fn(); const controller = localSpeechController(api, make, failed);
  return { api, failed, controller };
}
it("selects only local Chinese voices, preferring Mandarin and rejecting cloud fallback", () => {
  expect(localChineseVoice([remote, { ...local, lang: "en-US" }])).toBeUndefined();
  expect(localChineseVoice([{ ...local, lang: "zh-TW" }, local])).toBe(local);
  const r = setup([remote]);expect(r.controller.enable("提示")).toBe(false);
  expect(r.api.speak).not.toHaveBeenCalled();expect(r.failed).toHaveBeenCalledOnce();
});
it("does not speak before opt-in and uses the selected local voice after opt-in", () => {
  const r = setup();r.controller.update("当前提示");expect(r.api.speak).not.toHaveBeenCalled();
  expect(r.controller.enable("当前提示")).toBe(true);
  expect(r.api.speak.mock.calls[0][0]).toMatchObject({ text: "当前提示", voice: local, lang: "zh-CN" });
  r.controller.update("当前提示");expect(r.api.speak).toHaveBeenCalledOnce();
});
it("keeps only the latest hint under the automatic cooldown and permits explicit replay", () => {
  vi.useFakeTimers();const r = setup();r.controller.enable("A");r.controller.update("B");
  vi.advanceTimersByTime(4000);r.controller.update("C");vi.advanceTimersByTime(3999);
  expect(r.api.speak).toHaveBeenCalledOnce();vi.advanceTimersByTime(1);
  expect(r.api.speak.mock.calls.map(([u]) => u.text)).toEqual(["A", "C"]);
  r.controller.replay("C");expect(r.api.speak.mock.calls.map(([u]) => u.text)).toEqual(["A", "C", "C"]);
});
it("cancels pending and active speech on stop, and ignores late cancelled errors", () => {
  vi.useFakeTimers();const r = setup();r.controller.enable("A");
  const old = r.api.speak.mock.calls[0][0] as SpeechSynthesisUtterance;
  r.controller.update("B");r.controller.stop();old.onerror?.({} as SpeechSynthesisErrorEvent);
  vi.advanceTimersByTime(10000);expect(r.api.speak).toHaveBeenCalledOnce();expect(r.failed).not.toHaveBeenCalled();
  r.controller.replay("B");expect(r.api.speak).toHaveBeenCalledOnce();
});
it("falls back on a speech error without enabling automatic retry", () => {
  const r = setup();r.controller.enable("A");
  const u = r.api.speak.mock.calls[0][0] as SpeechSynthesisUtterance;u.onerror?.({} as SpeechSynthesisErrorEvent);
  expect(r.failed).toHaveBeenCalledOnce();r.controller.update("B");expect(r.api.speak).toHaveBeenCalledOnce();
});
