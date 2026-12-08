import { client } from "../../api/index";
import { messageOf } from "../../api/errors";
import { clearSession } from "../../utils/session";
import { toastInfo, toastSuccess } from "../../utils/ui";

Page({
  data: {
    email: "",
    password: "",
    agreed: false,
    loading: false,
    error: "",
  },

  onLoad() {
    clearSession();
  },

  onEmail(event: WechatMiniprogram.Input) {
    this.setData({ email: event.detail.value.trim(), error: "" });
  },

  onPassword(event: WechatMiniprogram.Input) {
    this.setData({ password: event.detail.value, error: "" });
  },

  onToggleAgree() {
    this.setData({ agreed: !this.data.agreed, error: "" });
  },

  onOpenPrivacy() {
    wx.navigateTo({ url: "/pages/privacy/privacy" });
  },

  async onSubmit() {
    if (this.data.loading) return;
    if (!this.data.email || !this.data.password) {
      this.setData({ error: "请填写账号和密码" });
      return;
    }
    if (!this.data.agreed) {
      this.setData({ error: "请先阅读并同意隐私说明" });
      toastInfo("请先勾选隐私说明");
      return;
    }
    this.setData({ loading: true, error: "" });
    try {
      await client.login(this.data.email, this.data.password);
      toastSuccess("登录成功");
      wx.switchTab({ url: "/pages/today/today" });
    } catch (error) {
      this.setData({ error: messageOf(error) });
    } finally {
      this.setData({ loading: false, password: "" });
    }
  },
});
