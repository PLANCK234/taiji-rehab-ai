// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { DemoAction, DemoPlan } from "../../../../lib/demo";
import DemoPlanClient, { orderedCategories } from "./plan-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => cleanup());

const action = (id: string, name: string, category: string, demo_grade: string): DemoAction => ({
  id, name, category, demo_grade, explanation: `${name}要点`, steps: ["一", "二", "三"], display_order: 1, marker: "DEMO_ONLY",
});
const library = [action("II-01", "简化起势", "基础", "II"), action("II-02", "简化云手", "上肢", "II"),
  action("III-01", "坐位起势", "坐位", "III"), action("III-04", "呼吸调息", "调息", "III")];
const plan: DemoPlan = {
  participant_id: "p1", marker: "DEMO_ONLY",
  grade: { id: "g", assessment_revision_id: "r", rule_version: "demo-rule-v1", functional_grade: "II", demo_training_mode: "简化站立太极演示模式",
    evidence: { marker: "DEMO_RULE", validity: "valid", sppb_total: 8, assessment_id: "a" } },
  actions: library.slice(0, 2), current_run: null, recent_runs: { window_days: 7, started: 0, completed: 0 },
};

function mount(overrides: Partial<DemoPlan> = {}) {
  return render(<DemoPlanClient participantId="p1" studyCode="SYN-TEST" profile={null} plan={{ ...plan, ...overrides }}
    library={library} canWrite draftAssessmentId={null} />);
}

describe("Demo plan page", () => {
  it("shows persisted facts and leaves unconfigured doses unset", () => {
    mount();
    expect(screen.getByRole("heading", { name: "简化站立太极演示模式" })).toBeTruthy();
    expect(screen.getByText("当前II级")).toBeTruthy();
    expect(screen.getByText(/功能等级：II/).textContent).toContain("demo-rule-v1");
    expect(screen.getByText("7天完成率").previousElementSibling?.textContent).toBe("—");
    expect(screen.getAllByText("未设定").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("button", { name: "开始训练" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新测试" })).toBeTruthy();
    const today = screen.getByRole("list", { name: "今日动作" });
    expect(within(today).getAllByRole("listitem")).toHaveLength(2);
  });

  it("computes the completion rate from recent runs", () => {
    mount({ recent_runs: { window_days: 7, started: 4, completed: 3 } });
    expect(screen.getByText("7天完成率").previousElementSibling?.textContent).toBe("75%");
  });

  it("filters the library by search, grade tab and category rail", () => {
    const { container } = mount();
    const cards = () => container.querySelectorAll(".action-card");
    expect(cards()).toHaveLength(4);
    fireEvent.change(screen.getByLabelText("搜索动作"), { target: { value: "简化云手" } });
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain("3步 · 强度未设定");
    fireEvent.change(screen.getByLabelText("搜索动作"), { target: { value: "" } });
    const grades = screen.getByRole("group", { name: "演示等级" });
    fireEvent.click(within(grades).getByRole("button", { name: "III级" }));
    expect(within(grades).getByRole("button", { name: "III级" }).getAttribute("aria-pressed")).toBe("true");
    expect(cards()).toHaveLength(2);
    fireEvent.click(within(screen.getByRole("group", { name: "动作分类" })).getByRole("button", { name: "坐位" }));
    expect(cards()).toHaveLength(1);
    fireEvent.click(within(grades).getByRole("button", { name: "IV级" }));
    expect(cards()).toHaveLength(0);
    expect(screen.getByText("IV 级没有自主训练演示动作。")).toBeTruthy();
  });

  it("orders categories with the known rail first", () => {
    expect(orderedCategories([...library, action("X", "新动作", "综合", "I"), action("Y", "其他", "自定义", "I")]))
      .toEqual(["基础", "坐位", "调息", "上肢", "综合", "自定义"]);
  });

  it("asks for an assessment when there is no grade", () => {
    mount({ grade: null, actions: [], recent_runs: undefined });
    expect(screen.getByText("尚未分级")).toBeTruthy();
    expect(screen.getByRole("link", { name: "先完成评估" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "开始训练" })).toBeNull();
  });
});
