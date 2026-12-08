import { getOverview } from "../../api/index";
import { messageOf } from "../../api/errors";
import type { Overview, PatientOverview, StaffOverview } from "../../api/types";
import { rememberItems, rememberOverview } from "../../utils/session";
import { toastError, toastInfo } from "../../utils/ui";
import {
  flowCurrent,
  formatDate,
  gradeText,
  patientGrade,
  patientItems,
  patientStats,
  planDescription,
  planTitle,
  runStatusText,
  runStatusTone,
  UNKNOWN,
} from "../../utils/view-model";
import type { LibraryItem, StatTile } from "../../utils/view-model";

interface StaffRow {
  id: string;
  studyCode: string;
  grade: string;
  gradeLabel: string;
  ruleVersion: string;
  runText: string;
  runTone: string;
  runStarted: string;
}

const PREVIEW_COUNT = 6;

function patientView(overview: PatientOverview) {
  const items = patientItems(overview);
  rememberItems(items);
  const grade = patientGrade(overview);
  const report = overview.latest_report;
  let feedbackText = "当前没有需要反馈的训练任务";
  if (overview.feedback_state === "recorded") {
    feedbackText = report && report.rpe !== null ? `本任务已记录 · RPE ${report.rpe}` : "本任务已记录 · RPE 缺失";
  } else if (overview.feedback_state === "not_recorded") {
    feedbackText = "本任务尚未记录训练情况";
  }
  return {
    state: "patient",
    studyCode: overview.study_code,
    grade: grade ?? "",
    gradeLabel: grade ? `当前${gradeText(grade)}` : "等级未设定",
    title: planTitle(overview),
    description: planDescription(overview),
    stats: patientStats(overview),
    items: items.slice(0, PREVIEW_COUNT),
    moreCount: Math.max(0, items.length - PREVIEW_COUNT),
    canStart: overview.consent_current && items.length > 0,
    flowCurrent: flowCurrent(overview),
    feedbackState: overview.feedback_state,
    feedbackText,
    videoText: overview.teaching_video.available ? "教学视频可播放" : "教学视频待审核，暂不可播放",
  };
}

function staffView(overview: StaffOverview) {
  const rows: StaffRow[] = overview.participants.map((row) => ({
    id: row.id,
    studyCode: row.study_code,
    grade: row.grade ?? "",
    gradeLabel: gradeText(row.grade),
    ruleVersion: row.grade_rule_version ?? UNKNOWN,
    runText: runStatusText(row.run_status),
    runTone: runStatusTone(row.run_status),
    runStarted: row.run_started_at ? formatDate(row.run_started_at) : UNKNOWN,
  }));
  return { state: "staff", rows, expandedId: "" };
}

Page({
  data: {
    state: "loading" as string,
    refreshing: false,
    errorMessage: "",
    studyCode: "",
    grade: "",
    gradeLabel: "",
    title: "",
    description: "",
    stats: [] as StatTile[],
    items: [] as LibraryItem[],
    moreCount: 0,
    canStart: false,
    flowCurrent: 0,
    feedbackState: "",
    feedbackText: "",
    videoText: "",
    rows: [] as StaffRow[],
    expandedId: "",
  },

  onShow() {
    this.load();
  },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    const hasContent = this.data.state === "patient" || this.data.state === "staff";
    this.setData(hasContent ? { refreshing: true } : { state: "loading", errorMessage: "" });
    try {
      const overview: Overview = await getOverview();
      rememberOverview(overview);
      this.setData({ ...(overview.kind === "patient" ? patientView(overview) : staffView(overview)), refreshing: false });
    } catch (error) {
      if (hasContent) {
        this.setData({ refreshing: false });
        toastError(error);
      } else {
        this.setData({ state: "error", errorMessage: messageOf(error), refreshing: false });
      }
    }
  },

  onRetry() {
    this.load();
  },

  onStart() {
    if (!this.data.canStart) {
      toastInfo("暂无已发布的动作，请等待医护人员发布");
      return;
    }
    wx.navigateTo({ url: "/pages/run/run" });
  },

  onRetest() {
    toastInfo("复测需由研究人员线下安排，请联系医护人员");
  },

  onOpenLibrary() {
    wx.navigateTo({ url: "/pages/library/library" });
  },

  onOpenAction(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string;
    wx.navigateTo({ url: `/pages/action/action?id=${encodeURIComponent(id)}` });
  },

  onRecord() {
    if (this.data.feedbackState === "no_task") {
      toastInfo("暂无训练任务，无需记录");
      return;
    }
    wx.navigateTo({ url: "/pages/feedback/feedback" });
  },

  onToggleRow(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string;
    this.setData({ expandedId: this.data.expandedId === id ? "" : id });
  },
});
