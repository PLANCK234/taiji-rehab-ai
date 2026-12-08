import { client, createReport, getOverview } from "../../api/index";
import { ApiError, messageOf } from "../../api/errors";
import { newIdempotencyKey } from "../../api/client";
import { cachedOverview, clearSession, rememberOverview } from "../../utils/session";
import { buildReport } from "../../utils/feedback-form";
import type { FeedbackForm } from "../../utils/feedback-form";
import { toastSuccess } from "../../utils/ui";
import { borgAnchor, isStaffRole } from "../../utils/view-model";

/** One idempotency key per distinct payload: retries of the same submission never duplicate. */
let pendingKey = "";
let pendingBody = "";

Page({
  data: {
    state: "loading" as string,
    errorMessage: "",
    summary: "",
    publicationVersion: null as number | null,
    observedAt: "",
    activity: "" as FeedbackForm["activity"],
    minutesText: "",
    rpe: null as number | null,
    rpeSlider: 11,
    rpeText: borgAnchor(null),
    difficulty: "" as FeedbackForm["difficulty"],
    discomfort: "" as FeedbackForm["discomfort"],
    note: "",
    submitting: false,
    submitError: "",
    retryable: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    pendingKey = "";
    pendingBody = "";
    const minutes = query.minutes;
    const total = Number(query.total ?? 0);
    const completed = Number(query.completed ?? 0);
    const fromRun = total > 0;
    this.setData({
      observedAt: new Date().toISOString(),
      minutesText: fromRun && minutes !== undefined ? minutes : "",
      activity: fromRun ? "performed" : "",
      summary: fromRun
        ? `${query.stopped === "1" ? "已提前停止" : "已完成跟练"} · ${completed}/${total} 个动作 · 计时约 ${minutes ?? "—"} 分钟`
        : "",
    });
    this.load();
  },

  async load() {
    if (isStaffRole(client.currentUser()?.role)) {
      this.setData({ state: "staff" });
      return;
    }
    this.setData({ state: "loading", errorMessage: "" });
    try {
      let overview = cachedOverview();
      if (!overview || overview.kind !== "patient") {
        overview = await getOverview();
        rememberOverview(overview);
      }
      if (overview.kind !== "patient") {
        this.setData({ state: "staff" });
        return;
      }
      if (!overview.consent_current) {
        this.setData({ state: "error", errorMessage: "研究同意尚未生效，暂不能记录。请联系研究人员。" });
        return;
      }
      this.setData({ state: "ready", publicationVersion: overview.publication?.version ?? null });
    } catch (error) {
      this.setData({ state: "error", errorMessage: messageOf(error) });
    }
  },

  onRetryLoad() {
    this.load();
  },

  pick(event: WechatMiniprogram.BaseEvent) {
    const { field, value } = event.currentTarget.dataset as { field: string; value: string };
    this.setData({ [field]: value, submitError: "" });
  },

  onMinutes(event: WechatMiniprogram.Input) {
    this.setData({ minutesText: event.detail.value, submitError: "" });
  },

  onRpeChanging(event: WechatMiniprogram.SliderChanging) {
    this.setData({ rpe: event.detail.value, rpeSlider: event.detail.value, rpeText: borgAnchor(event.detail.value) });
  },

  onRpeChange(event: WechatMiniprogram.SliderChange) {
    this.setData({ rpe: event.detail.value, rpeSlider: event.detail.value, rpeText: borgAnchor(event.detail.value), submitError: "" });
  },

  onRpeMissing() {
    this.setData({ rpe: null, rpeText: borgAnchor(null), submitError: "" });
  },

  onNote(event: WechatMiniprogram.Input) {
    this.setData({ note: event.detail.value, submitError: "" });
  },

  async onSubmit() {
    if (this.data.submitting) return;
    const built = buildReport(this.data, {
      observedAt: this.data.observedAt,
      publicationVersion: this.data.publicationVersion,
    });
    if (!built.ok) {
      this.setData({ submitError: built.error, retryable: false });
      return;
    }
    const serialized = JSON.stringify(built.body);
    if (serialized !== pendingBody) {
      pendingBody = serialized;
      pendingKey = newIdempotencyKey();
    }
    this.setData({ submitting: true, submitError: "" });
    try {
      await createReport(built.body, pendingKey);
      clearSession();
      toastSuccess("已记录");
      setTimeout(() => wx.switchTab({ url: "/pages/records/records" }), 600);
    } catch (error) {
      const retryable = error instanceof ApiError && error.retryable;
      this.setData({
        submitError: retryable ? `${messageOf(error)}。可直接重试，不会重复记录。` : messageOf(error),
        retryable,
      });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
