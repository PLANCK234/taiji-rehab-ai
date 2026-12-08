import { getOverview } from "../../api/index";
import { messageOf } from "../../api/errors";
import { cachedOverview, rememberItems, rememberOverview } from "../../utils/session";
import { lightHaptic, toastInfo } from "../../utils/ui";
import { patientItems } from "../../utils/view-model";
import type { LibraryItem } from "../../utils/view-model";

/**
 * Local guided session over the patient's published actions. Nothing is written to the
 * server here; the patient's own report is submitted on the feedback page.
 */

let timer: number | null = null;

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

Page({
  data: {
    state: "loading" as string,
    errorMessage: "",
    items: [] as LibraryItem[],
    index: 0,
    current: null as LibraryItem | null,
    paused: false,
    elapsed: 0,
    clockText: "00:00",
    progress: 0,
    confirmStop: false,
    isLast: false,
  },

  onLoad() {
    this.load();
  },

  onShow() {
    wx.setKeepScreenOn({ keepScreenOn: true });
    if (this.data.state === "running" && !this.data.paused) this.startTimer();
  },

  onHide() {
    this.stopTimer();
    wx.setKeepScreenOn({ keepScreenOn: false });
  },

  onUnload() {
    this.stopTimer();
    wx.setKeepScreenOn({ keepScreenOn: false });
  },

  async load() {
    this.setData({ state: "loading", errorMessage: "" });
    try {
      let overview = cachedOverview();
      if (!overview || overview.kind !== "patient") {
        overview = await getOverview();
        rememberOverview(overview);
      }
      const items = overview.kind === "patient" && overview.consent_current ? patientItems(overview) : [];
      if (items.length === 0) {
        this.setData({ state: "empty" });
        return;
      }
      rememberItems(items);
      this.setData({ state: "running", items });
      this.show(0);
      this.startTimer();
    } catch (error) {
      this.setData({ state: "error", errorMessage: messageOf(error) });
    }
  },

  show(index: number) {
    const items = this.data.items;
    this.setData({
      index,
      current: items[index],
      isLast: index === items.length - 1,
      progress: Math.round((index / items.length) * 100),
    });
  },

  startTimer() {
    this.stopTimer();
    timer = setInterval(() => {
      const elapsed = this.data.elapsed + 1;
      this.setData({ elapsed, clockText: clock(elapsed) });
    }, 1000) as unknown as number;
  },

  stopTimer() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  },

  onTogglePause() {
    const paused = !this.data.paused;
    this.setData({ paused });
    if (paused) this.stopTimer();
    else this.startTimer();
    lightHaptic();
    toastInfo(paused ? "已暂停" : "继续训练");
  },

  onPrevious() {
    if (this.data.index === 0) return;
    this.show(this.data.index - 1);
    lightHaptic();
  },

  onNext() {
    lightHaptic();
    if (this.data.isLast) {
      this.finish(false);
      return;
    }
    this.show(this.data.index + 1);
  },

  onAskStop() {
    this.setData({ confirmStop: true });
  },

  onCancelStop() {
    this.setData({ confirmStop: false });
  },

  onConfirmStop() {
    this.finish(true);
  },

  finish(stopped: boolean) {
    this.stopTimer();
    const minutes = Math.floor(this.data.elapsed / 60);
    const completed = stopped ? this.data.index : this.data.items.length;
    wx.redirectTo({
      url: `/pages/feedback/feedback?minutes=${minutes}&completed=${completed}&total=${this.data.items.length}&stopped=${stopped ? 1 : 0}`,
    });
  },

  onRetry() {
    this.load();
  },

  onBack() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: "/pages/today/today" }) });
  },
});
