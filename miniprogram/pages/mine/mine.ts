import { client } from "../../api/index";
import { apiBase, DEFAULT_API_BASE, setApiBase } from "../../api/config";
import { clearSession } from "../../utils/session";
import { toastInfo, toastSuccess } from "../../utils/ui";
import { ROLE_TEXT } from "../../utils/view-model";

Page({
  data: {
    email: "",
    roleText: "",
    apiBase: "",
    apiDraft: "",
    confirmLogout: false,
    loggingOut: false,
  },

  onShow() {
    const user = client.currentUser();
    const base = apiBase();
    this.setData({
      email: user?.email ?? "未登录",
      roleText: user ? ROLE_TEXT[user.role] ?? user.role : "—",
      apiBase: base,
      apiDraft: base,
      confirmLogout: false,
    });
  },

  onOpenPrivacy() {
    wx.navigateTo({ url: "/pages/privacy/privacy" });
  },

  onApiInput(event: WechatMiniprogram.Input) {
    this.setData({ apiDraft: event.detail.value.trim() });
  },

  onSaveApi() {
    const value = this.data.apiDraft;
    if (value && !/^https?:\/\/[^\s]+$/.test(value)) {
      toastInfo("地址需以 http:// 或 https:// 开头");
      return;
    }
    setApiBase(value === DEFAULT_API_BASE ? "" : value);
    this.setData({ apiBase: apiBase() });
    toastSuccess("已保存");
  },

  onAskLogout() {
    this.setData({ confirmLogout: true });
  },

  onCancelLogout() {
    this.setData({ confirmLogout: false });
  },

  async onConfirmLogout() {
    if (this.data.loggingOut) return;
    this.setData({ loggingOut: true });
    await client.logout();
    clearSession();
    this.setData({ loggingOut: false, confirmLogout: false });
    toastSuccess("已退出");
    wx.reLaunch({ url: "/pages/login/login" });
  },
});
