/**
 * API base URL. Development: the simulator reaches the local FastAPI on 127.0.0.1:8000
 * (enable “不校验合法域名” / `urlCheck:false`). A real phone needs the computer's LAN
 * address. Production requires an ICP-filed HTTPS domain configured as a WeChat
 * request legal domain; see README.md.
 */

export const DEFAULT_API_BASE = "http://127.0.0.1:8000";
export const API_BASE_STORAGE_KEY = "taiji.apiBase";

export function apiBase(): string {
  try {
    const stored = wx.getStorageSync(API_BASE_STORAGE_KEY);
    if (typeof stored === "string" && /^https?:\/\//.test(stored)) return stored;
  } catch {
    // Storage unavailable: fall back to the default.
  }
  return DEFAULT_API_BASE;
}

export function setApiBase(value: string): void {
  if (value) wx.setStorageSync(API_BASE_STORAGE_KEY, value);
  else wx.removeStorageSync(API_BASE_STORAGE_KEY);
}
