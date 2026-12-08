import { client, listMyReports } from "../../api/index";
import { messageOf } from "../../api/errors";
import { toastError } from "../../utils/ui";
import { isStaffRole, reportRows } from "../../utils/view-model";
import type { ReportRow } from "../../utils/view-model";

Page({
  data: {
    state: "loading" as string,
    errorMessage: "",
    rows: [] as ReportRow[],
    refreshing: false,
  },

  onShow() {
    this.load();
  },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    if (isStaffRole(client.currentUser()?.role)) {
      this.setData({ state: "staff" });
      return;
    }
    const hasContent = this.data.state === "ready";
    this.setData(hasContent ? { refreshing: true } : { state: "loading", errorMessage: "" });
    try {
      const rows = reportRows(await listMyReports());
      this.setData({ rows, state: "ready", refreshing: false });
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

  onGoTrain() {
    wx.switchTab({ url: "/pages/today/today" });
  },
});
