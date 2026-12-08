import { client } from "./api/index";

App({
  onLaunch() {
    // Tokens live in wx storage; without them every tab redirects to the login page.
    if (!client.currentUser()) wx.reLaunch({ url: "/pages/login/login" });
  },
});
