import assert from "node:assert/strict";
import { test } from "node:test";

import type { PatientOverview, PatientReport } from "../api/types";
import { buildReport } from "../utils/feedback-form";
import type { FeedbackForm } from "../utils/feedback-form";
import {
  borgAnchor,
  catalogItems,
  categoriesOf,
  filterItems,
  flowCurrent,
  gradeSeal,
  patientItems,
  patientStats,
  planTitle,
  reportRows,
} from "../utils/view-model";

function overview(extra: Partial<PatientOverview> = {}): PatientOverview {
  return {
    kind: "patient", study_code: "SYN-B01", consent_current: true,
    publication: {
      version: 2, state: "published", marker: "SYNTHETIC_PROCESS_ONLY", message: "合成卡片",
      video_status: "awaiting_review", card_code: null, card_title: "简化24式太极拳动作演示",
      actions: [{ code: "SYN-24-01", title: "01 起势" }, { code: "SYN-24-10", title: "10 云手" }],
    },
    clinical_plan_state: "unavailable", clinical_plan: null,
    teaching_video: { available: false, status: "awaiting_review" },
    feedback_state: "not_recorded", latest_report: null,
    recent: { window_days: 7, reports: 3, performed: 2 },
    ...extra,
  };
}

test("unknown plan values are shown as unknown, never invented", () => {
  const tiles = patientStats(overview());
  assert.deepEqual(tiles.map((tile) => tile.value), ["—", "—", "3"]);
  assert.ok(tiles[0].unknown && tiles[1].unknown && !tiles[2].unknown);
  assert.match(tiles[2].label, /7天内记录/);
  assert.ok(!tiles.some((tile) => tile.label.includes("完成率")));
});

test("plan doses are read from the published snapshot only", () => {
  const withPlan = overview({
    clinical_plan: {
      decision_id: "d", policy_id: "p", publication_revision: 1, marker: "DEMO_ONLY",
      origin: "SIMULATION", evidence_type: "MODEL_CANDIDATE", functional_level: "III", quality_grade: null,
      selected_plan: {
        code: "SYN-A", title: "合成方案", grades: ["III"], actions: ["坐位起势"],
        doses: { duration: { unit: "minutes", lower: 8, upper: 12, value: 10 } },
      },
    },
  });
  assert.deepEqual(patientStats(withPlan).map((tile) => tile.value), ["10", "—", "3"]);
  assert.equal(planTitle(withPlan), "合成方案");
  const items = patientItems(withPlan);
  assert.deepEqual(items.map((item) => [item.index, item.name, item.source]), [
    [1, "起势", "published"], [10, "云手", "published"], [1, "坐位起势", "plan"],
  ]);
});

test("library filtering by query, grade and category", () => {
  const items = catalogItems([
    { id: "I-01", name: "起势", category: "基础", demo_grade: "I", explanation: "x", steps: ["a"], display_order: 1, marker: "DEMO_ONLY" },
    { id: "II-01", name: "坐位云手", category: "坐位", demo_grade: "II", explanation: "x", steps: [], display_order: 2, marker: "DEMO_ONLY" },
  ]);
  assert.deepEqual(categoriesOf(items), ["全部", "基础", "坐位"]);
  assert.equal(filterItems(items, "云手", "全部", "全部").length, 1);
  assert.equal(filterItems(items, "", "I", "全部")[0].id, "I-01");
  assert.equal(filterItems(items, "", "全部", "坐位")[0].id, "II-01");
  assert.equal(filterItems(items, "", "III", "全部").length, 0);
});

test("grade seal and Borg anchors", () => {
  assert.equal(gradeSeal("III"), "Ⅲ");
  assert.equal(gradeSeal(null), "未");
  assert.equal(gradeSeal("UNASSESSED"), "未");
  assert.equal(borgAnchor(null), "未评估（缺失）");
  assert.equal(borgAnchor(13), "有点吃力");
  assert.equal(borgAnchor(8), "介于“极其轻松”与“很轻松”之间");
  assert.equal(borgAnchor(25), "—");
});

test("flow position follows the overview state", () => {
  assert.equal(flowCurrent(overview({ publication: null })), 0);
  assert.equal(flowCurrent(overview()), 1);
  assert.equal(flowCurrent(overview({ feedback_state: "recorded" })), 4);
});

test("report rows keep the newest revision and show missing as missing", () => {
  const base: PatientReport = {
    id: "r2", report_id: "A", participant_id: "p", revision_no: 2, publication_version: 2,
    observed_at: "2026-12-08T02:00:00Z", activity_state: "performed", actual_minutes: null,
    discomfort_state: "unknown", discomfort_note: null, rpe: null, difficulty: null,
    change_reason: "SYN-fix", recorded_at: "2026-12-08T02:00:00Z",
  };
  const rows = reportRows([base, { ...base, id: "r1", revision_no: 1, rpe: 12 }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].rpe, "缺失");
  assert.equal(rows[0].minutes, "—");
  assert.equal(rows[0].discomfort, "缺失");
  assert.equal(rows[0].revised, true);
});

const blank: FeedbackForm = { activity: "", minutesText: "", rpe: null, difficulty: "", discomfort: "", note: "" };
const context = { observedAt: "2026-12-08T02:00:00.000Z", publicationVersion: 2 };

test("feedback requires explicit choices, including the explicit missing option", () => {
  assert.equal(buildReport(blank, context).ok, false);
  assert.equal(buildReport({ ...blank, activity: "unknown" }, context).ok, false);
  const missing = buildReport({ ...blank, activity: "unknown", discomfort: "unknown" }, context);
  assert.ok(missing.ok);
  assert.deepEqual(missing.ok && missing.body, {
    expected_revision: 0, observed_at: context.observedAt, activity_state: "unknown",
    discomfort_state: "unknown", publication_version: 2,
  });
});

test("performed feedback sends only answered effort fields", () => {
  const built = buildReport({
    ...blank, activity: "performed", minutesText: "12", rpe: 13, difficulty: "suitable", discomfort: "none",
  }, context);
  assert.ok(built.ok);
  assert.deepEqual(built.ok && built.body, {
    expected_revision: 0, observed_at: context.observedAt, activity_state: "performed",
    discomfort_state: "none", publication_version: 2, actual_minutes: 12, rpe: 13, difficulty: "suitable",
  });
  const unknownEffort = buildReport({ ...blank, activity: "performed", difficulty: "missing", discomfort: "none" },
    { ...context, publicationVersion: null });
  assert.deepEqual(unknownEffort.ok && unknownEffort.body, {
    expected_revision: 0, observed_at: context.observedAt, activity_state: "performed", discomfort_state: "none",
  });
});

test("effort is never sent for non-performed sessions and discomfort needs a note", () => {
  const built = buildReport({
    ...blank, activity: "not_performed", minutesText: "10", rpe: 15, difficulty: "too_hard", discomfort: "none",
  }, context);
  assert.ok(built.ok);
  assert.equal(built.ok && "rpe" in built.body, false);
  assert.equal(built.ok && "actual_minutes" in built.body, false);
  assert.equal(buildReport({ ...blank, activity: "performed", discomfort: "reported", note: " " }, context).ok, false);
  assert.equal(buildReport({ ...blank, activity: "performed", minutesText: "abc", discomfort: "none" }, context).ok, false);
  const noted = buildReport({ ...blank, activity: "performed", discomfort: "reported", note: " 膝盖酸 " }, context);
  assert.equal(noted.ok && noted.body.discomfort_note, "膝盖酸");
});
