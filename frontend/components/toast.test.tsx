// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Toaster, toast } from "./toast";
import PendingButton from "./pending-button";
import { DEFAULT_FAILURE, DEFAULT_SUCCESS, beginWrite, endWrite, isBusy, notePressed, resetFeedbackForTests } from "../lib/feedback";

beforeEach(() => { vi.useFakeTimers(); resetFeedbackForTests(); });
afterEach(() => { act(() => resetFeedbackForTests()); cleanup(); vi.useRealTimers(); });

describe("Toaster", () => {
  it("announces messages in a polite status region and dismisses them", () => {
    render(<Toaster />);
    const region = screen.getByRole("status", { name: "操作提示" });
    expect(region.getAttribute("aria-live")).toBe("polite");
    act(() => { toast.success("反馈已保存"); });
    expect(region.textContent).toContain("反馈已保存");
    fireEvent.click(screen.getByRole("button", { name: "收起提示" }));
    expect(region.textContent).not.toContain("反馈已保存");
  });

  it("merges repeated messages and expires them automatically", () => {
    render(<Toaster />);
    act(() => { toast.success("已保存到数据库"); toast.success("已保存到数据库"); });
    expect(screen.getByRole("status").textContent).toContain("（×2）");
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("reports write outcomes honestly and marks the pressed button busy only while running", () => {
    render(<><Toaster /><button type="button">保存</button></>);
    const button = screen.getByRole("button", { name: "保存" });
    notePressed(button);
    let token!: ReturnType<typeof beginWrite>;
    act(() => { token = beginWrite(); });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(isBusy()).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("");
    act(() => endWrite(token, { ok: false }));
    expect(button.hasAttribute("aria-busy")).toBe(false);
    expect(isBusy()).toBe(false);
    expect(screen.getByRole("status").textContent).toContain(DEFAULT_FAILURE);
    expect(screen.getByRole("status").textContent).not.toContain(DEFAULT_SUCCESS);
  });

  it("keeps silent writes silent", () => {
    render(<Toaster />);
    act(() => endWrite(beginWrite(), { ok: true, feedback: false }));
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("PendingButton", () => {
  it("disables itself and shows pending text while a request runs", () => {
    const { rerender } = render(<PendingButton pending={false} pendingText="保存中…">保存反馈</PendingButton>);
    const idle = screen.getByRole("button", { name: "保存反馈" }) as HTMLButtonElement;
    expect(idle.disabled).toBe(false);
    expect(idle.hasAttribute("aria-busy")).toBe(false);
    rerender(<PendingButton pending pendingText="保存中…">保存反馈</PendingButton>);
    const busy = screen.getByRole("button", { name: "保存中…" }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(busy.getAttribute("aria-busy")).toBe("true");
  });
});
