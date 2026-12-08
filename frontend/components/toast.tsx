"use client";

import { useSyncExternalStore } from "react";
import { dismissToast, getToasts, subscribeFeedback, type ToastItem } from "../lib/feedback";

export { toast } from "../lib/feedback";

const EMPTY: ToastItem[] = [];
const ICON = { success: "✓", error: "!", info: "i" } as const;

/** Global polite live region for short results after a write. Rendered once in the root layout. */
export function Toaster() {
  const items = useSyncExternalStore(subscribeFeedback, getToasts, () => EMPTY);
  return <div className="toaster" role="status" aria-live="polite" aria-label="操作提示">
    {items.map(item => <div key={item.id} className={`toast toast-${item.tone}`}>
      <span className="toast-icon" aria-hidden="true">{ICON[item.tone]}</span>
      <span className="toast-text">{item.message}{item.count > 1 ? `（×${item.count}）` : ""}</span>
      <button type="button" className="toast-close" aria-label="收起提示" onClick={() => dismissToast(item.id)}>×</button>
    </div>)}
  </div>;
}
