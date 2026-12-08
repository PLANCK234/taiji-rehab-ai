"use client";

import { useEffect, useRef, useState } from "react";
import { localChineseVoice, localSpeechController } from "./local-speech";

type Availability = "checking" | "ready" | "unavailable" | "unsupported";
export default function PreparationSpeech({ text }: { text: string }) {
  const controller = useRef<ReturnType<typeof localSpeechController> | null>(null);
  const refresh = useRef<(() => void) | null>(null);
  const [availability, setAvailability] = useState<Availability>("checking");
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const api = window.speechSynthesis;
    if (!api || typeof SpeechSynthesisUtterance === "undefined") {
      queueMicrotask(() => { if (alive) setAvailability("unsupported"); });
      return () => { alive = false; };
    }
    const speech = localSpeechController(api, (value) => new SpeechSynthesisUtterance(value), () => {
      if (alive) { setEnabled(false); setError("语音播放未成功，文字提示仍可使用。请检查设备音量，或重新开启语音。"); }
    });
    controller.current = speech;
    const readVoices = () => {
      if (!alive) return;
      let available = false;
      try { available = !!localChineseVoice(api.getVoices()); } catch { /* Text remains available. */ }
      setAvailability(available ? "ready" : "unavailable");
      if (!available) { speech.stop(); setEnabled(false); }
    };
    refresh.current = readVoices;
    queueMicrotask(readVoices); api.addEventListener("voiceschanged", readVoices);
    const stop = () => { speech.stop(); if (alive) setEnabled(false); };
    const hidden = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hidden); window.addEventListener("pagehide", stop);
    return () => {
      alive = false; speech.stop(); controller.current = null; refresh.current = null;
      api.removeEventListener("voiceschanged", readVoices);
      document.removeEventListener("visibilitychange", hidden); window.removeEventListener("pagehide", stop);
    };
  }, []);
  useEffect(() => { controller.current?.update(text); }, [text]);

  return <div role="group" aria-label="准备语音提示">
    <div className="button-row">
      <button type="button" disabled={availability !== "ready" || !text} aria-pressed={enabled} onClick={() => {
        setError("");
        if (enabled) { controller.current?.stop(); setEnabled(false); }
        else setEnabled(controller.current?.enable(text) ?? false);
      }}>{enabled ? "关闭语音提示" : "开启语音提示"}</button>
      <button type="button" disabled={!enabled || !text} onClick={() => controller.current?.replay(text)}>重播当前提示</button>
      {availability === "unavailable" ? <button type="button" onClick={() => refresh.current?.()}>重新检查本机语音</button> : null}
    </div>
    <p role="status">{availability === "checking" ? "正在检查本机中文语音…" : availability === "unsupported"
      ? "当前浏览器不支持语音播报，请查看文字提示。" : availability === "unavailable"
        ? "未找到本机中文语音，请查看文字提示；可在设备系统中安装中文语音后重新检查。"
        : enabled ? "语音提示已开启；状态变化时播报，不连续重复。" : "语音提示已关闭，可主动开启。"}</p>
    {error ? <p role="alert">{error}</p> : null}
    <p className="note">只选用浏览器标记为本机的中文语音，不使用麦克风或云端语音接口；关闭摄像头、切步或离开页面时停止播报。</p>
  </div>;
}
