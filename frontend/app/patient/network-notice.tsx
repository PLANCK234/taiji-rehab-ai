"use client";

import { useSyncExternalStore } from "react";

function subscribe(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export default function NetworkNotice({ failed }: { failed: boolean }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (!online) return <p role="status">浏览器提示网络已断开。填写内容仍保留在本页，请勿刷新或关闭；恢复连接后手动重试保存。系统不会自动提交。</p>;
  if (failed) return <p role="status">浏览器当前显示已联网，但不能据此确认服务可用或记录已保存。请保持内容不变，手动重试保存；系统不会自动提交。</p>;
  return null;
}
