// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import ClinicalPlanCard from "./clinical-plan-card";

afterEach(cleanup);
it("distinguishes unavailable reads from an absent current plan", () => {
  const view = render(<ClinicalPlanCard value={null} />);
  expect(screen.getByText(/方案暂时无法读取/)).toBeTruthy();
  view.rerender(<ClinicalPlanCard value={{ state: "unavailable", plan: null }} />);
  expect(screen.getByText("尚无当前生效的研究方案。")).toBeTruthy();
});
it("renders a true zero dose and preserves its source marker", () => {
  render(<ClinicalPlanCard value={{ state: "published", plan: { decision_id: "decision", policy_id: "policy",
    publication_revision: 3, origin: "SIMULATION", evidence_type: "HUMAN_CONFIRMATION", functional_level: "II", quality_grade: null,
    selected_plan: { code: "A", title: "合成模板", grades: ["II"], actions: ["合成动作"], exclusion_flags: [],
      doses: { duration: { unit: "minutes", lower: 0, upper: 1, value: 0 } } } } }} />);
  expect(screen.getByText("训练时长：0 分钟")).toBeTruthy();
  expect(screen.getByText("功能分级：II")).toBeTruthy();
  expect(screen.getByText(/人员已调整/)).toBeTruthy();
});
