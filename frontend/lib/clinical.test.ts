import { expect, it } from "vitest";
import { emptyPolicy, performanceText, simulationPolicy } from "./clinical";

it("keeps unconfigured expert boundaries null and labels simulation values separately", () => {
  const expert = emptyPolicy();
  expect(expert.origin).toBe("EXPERT_CONFIGURED");
  expect(expert.bands.every(b => b.lower === null && b.upper === null)).toBe(true);
  expect(simulationPolicy().origin).toBe("SIMULATION");
  expect(simulationPolicy().source_reference).toContain("合成软件测试");
});
it("never prints a preset accuracy when metrics are missing", () => {
  const summary = performanceText({ report_id: "r1", publication_revision: 1, created_at: "2026-01-01",
    result: { validation_scope: "synthetic_only", task: "grading", n: 2, assessable: 0 } });
  expect(summary).toContain("未测");
  expect(summary).not.toContain("100");
  expect(summary).toContain("真人表现未验证");
});
it("describes the actual assessable denominator and genuine zero timing error", () => {
  const summary = performanceText({ report_id: "r2", publication_revision: 2, created_at: "2026-01-01",
    result: { validation_scope: "synthetic_only", task: "timing", n: 2, assessable: 1,
      metrics: { mae_seconds: 0 } } });
  expect(summary).toContain("可评估 1");
  expect(summary).toContain("0.000秒");
});
it("reports plan agreement without calling it recognition accuracy or timing", () => {
  const summary = performanceText({ report_id: "r3", publication_revision: 3, created_at: "2026-01-01",
    result: { validation_scope: "synthetic_only", task: "plan", n: 2, assessable: 2,
      metrics: { template_agreement: .5 } } });
  expect(summary).toContain("方案模板一致率 50.0%");
  expect(summary).not.toContain("计时MAE");
});
it("keeps missing sample counts and an unknown task unknown instead of zero or timing", () => {
  const summary = performanceText({ report_id: "r4", publication_revision: 4, created_at: "2026-01-01",
    result: { validation_scope: "synthetic_only", metrics: { mae_seconds: 1 } } });
  expect(summary).toContain("样本 未知");
  expect(summary).toContain("可评估 未知");
  expect(summary).not.toContain("样本 0");
  expect(summary).not.toContain("计时MAE");
  expect(summary).toContain("评测任务未知");
});
it("cites the computed Wilson interval next to a measured grading agreement", () => {
  const summary = performanceText({ report_id: "r5", publication_revision: 5, created_at: "2026-01-01",
    result: { validation_scope: "synthetic_only", task: "grading", n: 4, assessable: 4,
      metrics: { accuracy: .5, accuracy_ci95: [.15, .85] } } });
  expect(summary).toContain("等级一致率 50.0%（95%区间 15.0%–85.0%）");
});
