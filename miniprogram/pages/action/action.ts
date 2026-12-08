import { cachedItem, cachedOverview } from "../../utils/session";
import { gradeText } from "../../utils/view-model";
import type { LibraryItem } from "../../utils/view-model";

Page({
  data: {
    found: false,
    item: null as LibraryItem | null,
    gradeLabel: "",
    videoText: "",
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = decodeURIComponent(query.id ?? "");
    const item = cachedItem(id);
    if (!item) {
      this.setData({ found: false });
      return;
    }
    const overview = cachedOverview();
    const videoAvailable = overview?.kind === "patient" && overview.teaching_video.available;
    wx.setNavigationBarTitle({ title: item.name });
    this.setData({
      found: true,
      item,
      gradeLabel: item.grade ? gradeText(item.grade) : "",
      videoText: videoAvailable ? "教学视频可播放" : "教学视频待审核，暂不可播放。请以研究人员现场示范为准。",
    });
  },

  onBack() {
    if (getCurrentPages().length > 1) wx.navigateBack();
    else wx.switchTab({ url: "/pages/today/today" });
  },
});
