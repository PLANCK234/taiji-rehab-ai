Page({
  data: {},

  onBack() {
    wx.navigateBack({ fail: () => wx.reLaunch({ url: "/pages/login/login" }) });
  },
});
