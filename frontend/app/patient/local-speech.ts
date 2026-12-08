export function localChineseVoice(voices: SpeechSynthesisVoice[]) {
  return voices.filter((v) => v.localService === true && /^zh(?:-|_|$)/i.test(v.lang))
    .sort((a, b) => Number(/^zh[-_]CN$/i.test(b.lang)) - Number(/^zh[-_]CN$/i.test(a.lang)))[0];
}

type SpeechApi = Pick<SpeechSynthesis, "getVoices" | "speak" | "cancel">;
export function localSpeechController(api: SpeechApi, create: (text: string) => SpeechSynthesisUtterance, failed: () => void) {
  let enabled = false;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let held: SpeechSynthesisUtterance | null = null;
  let generation = 0;
  let current = "";
  let lastText = "";
  let lastAt = -Infinity;
  function clearPending() { clearTimeout(pending); pending = undefined; }
  function cancelSpeech() { generation++; if (held) { held = null; api.cancel(); } }
  function stop() { enabled = false; clearPending(); cancelSpeech(); lastText = ""; lastAt = -Infinity; }
  function say(text: string) {
    if (!enabled || !text) return;
    try {
      const voice = localChineseVoice(api.getVoices());
      if (!voice) throw new Error("No local Chinese voice");
      cancelSpeech();
      const ticket = generation;
      const utterance = create(text);
      held = utterance; utterance.voice = voice; utterance.lang = voice.lang; utterance.rate = 0.9;
      utterance.onend = () => { if (ticket === generation) held = null; };
      utterance.onerror = () => { if (enabled && ticket === generation) { stop(); failed(); } };
      lastText = text; lastAt = Date.now(); api.speak(utterance);
    } catch { stop(); failed(); }
  }
  return {
    enable(text: string) { stop(); enabled = true; current = text; say(text); return enabled; },
    update(text: string) {
      if (!enabled || current === text) return;
      current = text; clearPending(); cancelSpeech();
      if (!text || text === lastText) return;
      // Keep only the newest hint, at most one automatic utterance every eight seconds.
      pending = setTimeout(() => { pending = undefined; if (enabled && current === text) say(text); }, Math.max(0, 8000 - (Date.now() - lastAt)));
    },
    replay(text: string) { if (enabled) { current = text; clearPending(); say(text); } },
    stop,
  };
}
