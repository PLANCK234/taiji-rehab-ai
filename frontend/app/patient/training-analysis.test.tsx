// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import TrainingAnalysis, { trainingAnalysis } from "./training-analysis";
afterEach(cleanup);
const counts = (sample_count: number, detected_count: number, framing_check_pass_count: number) => ({
  sample_count, detected_count, framing_check_pass_count,
});
it.each([
  [counts(0, 0, 0), "本次没有可分析的采样"],
  [counts(10, 0, 0), "本次未检出人体"],
  [counts(10, 8, 0), "本次未获得取景检查通过的采样"],
  [counts(10, 10, 4), "部分采样未通过取景检查"],
  [counts(10, 10, 10), "已获得取景检查通过的采样"],
])("explains measured coverage without introducing a score: %j", (value, title) => {
  expect(trainingAnalysis(value)).toMatchObject({ valid: true, title });
});
it.each([counts(-1, 0, 0), counts(NaN, 0, 0), counts(1, 2, 1), counts(2, 1, 2), counts(Infinity, 1, 1)])(
  "keeps invalid counters unavailable: %j", (value) => expect(trainingAnalysis(value)).toMatchObject({ valid: false, title: "分析数据暂不可用" }),
);
it("shows unknown ratios for zero samples, preserves honest scope, and offers explicit next actions", () => {
  const prepare = vi.fn(), feedback = vi.fn();
  render(<TrainingAnalysis counts={counts(0, 0, 0)} headingId="result" onPrepare={prepare} onFeedback={feedback} />);
  expect(screen.getAllByText("无法计算")).toHaveLength(2);
  expect(screen.getByText(/动作评分和个体化训练建议尚未接入/)).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/NaN|0%/);
  fireEvent.click(screen.getByRole("button", { name: "重新检查取景" }));
  fireEvent.click(screen.getByRole("button", { name: "继续填写反馈" }));
  expect(prepare).toHaveBeenCalledOnce(); expect(feedback).toHaveBeenCalledOnce();
});
it("uses exact count ratios and only shows a saved notice when confirmed", () => {
  const view = render(<TrainingAnalysis counts={counts(20, 18, 12)} headingId="result" />);
  expect(screen.getByText("18 / 20")).toBeTruthy(); expect(screen.getByText("12 / 20")).toBeTruthy();
  expect(screen.queryByText("本次摘要已随反馈保存。")).toBeNull();
  view.rerender(<TrainingAnalysis counts={counts(20, 18, 12)} headingId="result" saved />);
  expect(screen.getByText("本次摘要已随反馈保存。")).toBeTruthy();
});
