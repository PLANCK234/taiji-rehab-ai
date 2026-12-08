/** Tap feedback helpers: every action ends in a visible success or failure message. */

import { messageOf } from "../api/errors";

export function toastSuccess(title: string): void {
  wx.showToast({ title, icon: "success", duration: 1500 });
}

export function toastInfo(title: string): void {
  wx.showToast({ title, icon: "none", duration: 2000 });
}

export function toastError(error: unknown): void {
  wx.showToast({ title: messageOf(error), icon: "none", duration: 2500 });
}

export function lightHaptic(): void {
  wx.vibrateShort({ type: "light", fail: () => undefined });
}
