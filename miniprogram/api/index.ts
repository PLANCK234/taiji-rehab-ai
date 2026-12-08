/** wx bindings and typed endpoint functions used by pages. */

import { apiBase } from "./config";
import { createClient } from "./client";
import type { TokenStore, Transport } from "./client";
import type {
  DemoAction,
  Overview,
  PatientReport,
  PatientReportWrite,
  StoredTokens,
} from "./types";

const TOKEN_KEY = "taiji.tokens";

const wxTransport: Transport = (request) =>
  new Promise((resolve, reject) => {
    wx.request({
      url: request.url,
      method: request.method,
      header: request.header,
      data: request.data as WechatMiniprogram.IAnyObject | undefined,
      timeout: request.timeout,
      dataType: "json",
      success: (result) => resolve({ statusCode: result.statusCode, data: result.data }),
      fail: (error) => reject({ errMsg: error.errMsg }),
    });
  });

const wxTokenStore: TokenStore = {
  get() {
    const value = wx.getStorageSync(TOKEN_KEY) as StoredTokens | "";
    return value && typeof value === "object" && value.access_token ? value : null;
  },
  set(tokens) {
    wx.setStorageSync(TOKEN_KEY, tokens);
  },
  clear() {
    wx.removeStorageSync(TOKEN_KEY);
  },
};

function goToLogin(): void {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1];
  if (current && current.route === "pages/login/login") return;
  wx.showToast({ title: "登录已过期，请重新登录", icon: "none" });
  wx.reLaunch({ url: "/pages/login/login" });
}

export const client = createClient({
  baseUrl: apiBase,
  transport: wxTransport,
  store: wxTokenStore,
  onAuthLost: goToLogin,
});

export const getOverview = () => client.request<Overview>("GET", "/api/v1/me/overview");

export const listMyReports = () => client.request<PatientReport[]>("GET", "/api/v1/patient/reports");

export const createReport = (body: PatientReportWrite, idempotencyKey: string) =>
  client.request<PatientReport>("POST", "/api/v1/patient/reports", { body, idempotencyKey });

/** Staff-only DEMO_ONLY catalogue; patients see only their published actions. */
export const listDemoActions = () => client.request<DemoAction[]>("GET", "/api/v1/demo-actions");
