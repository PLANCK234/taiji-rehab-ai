/**
 * Pure presentation helpers. Values come only from the API; anything not provided is
 * shown as “—/未设定/缺失”, never a guessed default (AGENTS.md: unknown stays unknown).
 */

import type {
  DemoAction,
  Difficulty,
  Grade,
  PatientOverview,
  PatientReport,
  RunStatus,
} from "../api/types";

export const UNKNOWN = "—";

export interface StatTile {
  value: string;
  label: string;
  unknown: boolean;
}

export interface LibraryItem {
  id: string;
  index: number;
  name: string;
  category: string;
  grade: string | null;
  explanation: string | null;
  steps: string[];
  source: "catalog" | "published" | "plan";
}

export const GRADE_TABS = ["全部", "I", "II", "III", "IV"] as const;

const ROMAN: Record<string, string> = { I: "Ⅰ", II: "Ⅱ", III: "Ⅲ", IV: "Ⅳ" };

export function gradeText(grade: string | null | undefined): string {
  if (!grade || grade === "UNASSESSED") return "未分级";
  return `${grade}级`;
}

export function gradeSeal(grade: string | null | undefined): string {
  return grade && ROMAN[grade] ? ROMAN[grade] : "未";
}

export const RUN_STATUS_TEXT: Record<RunStatus, string> = {
  in_progress: "训练中",
  paused: "已暂停",
  awaiting_feedback: "待反馈",
  completed: "已完成",
  stopped: "已停止",
};

export function runStatusText(status: RunStatus | null): string {
  return status ? RUN_STATUS_TEXT[status] : "未开始";
}

export function runStatusTone(status: RunStatus | null): string {
  if (status === "in_progress") return "blue";
  if (status === "paused" || status === "awaiting_feedback") return "amber";
  if (status === "completed") return "green";
  return "gray";
}

function doseValue(overview: PatientOverview, match: (key: string, unit: string) => boolean): string | null {
  const doses = overview.clinical_plan?.selected_plan.doses ?? {};
  for (const [key, dose] of Object.entries(doses)) {
    if (match(key, dose.unit) && typeof dose.value === "number") return String(dose.value);
  }
  return null;
}

export function patientStats(overview: PatientOverview): StatTile[] {
  const minutes = doseValue(overview, (key, unit) => key === "duration" && unit === "minutes");
  const rpe = doseValue(overview, (key, unit) => unit === "rpe" || key.toLowerCase().includes("rpe"));
  return [
    { value: minutes ?? UNKNOWN, label: minutes ? "分钟/次" : "分钟/次 · 未设定", unknown: minutes === null },
    { value: rpe ?? UNKNOWN, label: rpe ? "建议RPE上限" : "RPE上限 · 未设定", unknown: rpe === null },
    // Observed count of own reports, deliberately not a completion rate (ADR-0021).
    { value: String(overview.recent.reports), label: `${overview.recent.window_days}天内记录(次)`, unknown: false },
  ];
}

export function patientGrade(overview: PatientOverview): string | null {
  return overview.clinical_plan?.functional_level ?? null;
}

export function planTitle(overview: PatientOverview): string {
  return overview.clinical_plan?.selected_plan.title
    ?? overview.publication?.card_title
    ?? "暂无已发布的训练任务";
}

export function planDescription(overview: PatientOverview): string {
  if (!overview.consent_current) return "研究同意尚未生效，暂不能查看训练任务。请联系研究人员。";
  if (overview.clinical_plan) {
    return overview.clinical_plan.origin === "SIMULATION"
      ? "合成流程方案，仅用于软件演示，不是临床处方。"
      : "由研究专家配置并发布的研究方案（演示环境）。";
  }
  if (overview.publication) return overview.publication.message;
  return "医护人员发布训练任务后会显示在这里。";
}

function stripNumber(title: string): { index: number | null; name: string } {
  const matched = /^(\d{1,2})\s+(.+)$/.exec(title.trim());
  return matched ? { index: Number(matched[1]), name: matched[2] } : { index: null, name: title };
}

export function patientItems(overview: PatientOverview): LibraryItem[] {
  const items: LibraryItem[] = [];
  for (const action of overview.publication?.actions ?? []) {
    const parsed = stripNumber(action.title);
    items.push({
      id: action.code, index: parsed.index ?? items.length + 1, name: parsed.name,
      category: "已发布动作", grade: null, explanation: null, steps: [], source: "published",
    });
  }
  (overview.clinical_plan?.selected_plan.actions ?? []).forEach((name, position) => {
    items.push({
      id: `plan-${position + 1}`, index: position + 1, name,
      category: "研究方案", grade: null, explanation: null, steps: [], source: "plan",
    });
  });
  return items;
}

export function catalogItems(actions: DemoAction[]): LibraryItem[] {
  return actions.map((action, position) => ({
    id: action.id, index: position + 1, name: action.name, category: action.category,
    grade: action.demo_grade, explanation: action.explanation, steps: action.steps, source: "catalog",
  }));
}

export function categoriesOf(items: LibraryItem[]): string[] {
  const seen: string[] = [];
  for (const item of items) if (!seen.includes(item.category)) seen.push(item.category);
  return ["全部", ...seen];
}

export function filterItems(items: LibraryItem[], query: string, grade: string, category: string): LibraryItem[] {
  const needle = query.trim();
  return items.filter((item) =>
    (!needle || item.name.includes(needle))
    && (grade === "全部" || item.grade === grade)
    && (category === "全部" || item.category === category));
}

export const BORG_ANCHORS: Record<number, string> = {
  6: "毫不费力", 7: "极其轻松", 9: "很轻松", 11: "轻松", 13: "有点吃力",
  15: "吃力", 17: "很吃力", 19: "极其吃力", 20: "竭尽全力",
};

export function borgAnchor(value: number | null): string {
  if (value === null) return "未评估（缺失）";
  if (value < 6 || value > 20) return UNKNOWN;
  if (BORG_ANCHORS[value]) return BORG_ANCHORS[value];
  return `介于“${BORG_ANCHORS[value - 1]}”与“${BORG_ANCHORS[value + 1]}”之间`;
}

const ACTIVITY_TEXT = { performed: "已完成训练", not_performed: "未训练", unknown: "缺失" } as const;
const DISCOMFORT_TEXT = { reported: "有不适", none: "无不适", unknown: "缺失" } as const;
export const DIFFICULTY_TEXT: Record<Difficulty, string> = {
  too_easy: "偏轻松", suitable: "合适", too_hard: "偏吃力",
};

export interface ReportRow {
  id: string;
  date: string;
  activity: string;
  minutes: string;
  rpe: string;
  difficulty: string;
  discomfort: string;
  note: string | null;
  revised: boolean;
}

export function formatDate(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return UNKNOWN;
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

/** Newest revision per report, newest first (the API returns all revisions newest first). */
export function reportRows(revisions: PatientReport[]): ReportRow[] {
  const seen = new Set<string>();
  const rows: ReportRow[] = [];
  for (const row of revisions) {
    if (seen.has(row.report_id)) continue;
    seen.add(row.report_id);
    rows.push({
      id: row.report_id,
      date: formatDate(row.observed_at),
      activity: ACTIVITY_TEXT[row.activity_state],
      minutes: row.actual_minutes === null ? UNKNOWN : `${row.actual_minutes} 分钟`,
      rpe: row.rpe === null || row.rpe === undefined ? "缺失" : `RPE ${row.rpe}`,
      difficulty: row.difficulty ? DIFFICULTY_TEXT[row.difficulty] : "缺失",
      discomfort: DISCOMFORT_TEXT[row.discomfort_state],
      note: row.discomfort_note,
      revised: row.revision_no > 1,
    });
  }
  return rows;
}

export function flowCurrent(overview: PatientOverview): number {
  if (overview.feedback_state === "recorded") return 4;
  if (overview.publication || overview.clinical_plan) return 1;
  return 0;
}

export const ROLE_TEXT: Record<string, string> = {
  patient: "患者（合成演示）",
  clinician: "临床研究人员",
  clinical_approver: "临床审批人",
  research_assistant: "研究助理",
  analyst: "数据分析员",
  admin: "管理员",
};

export function isStaffRole(role: string | null | undefined): boolean {
  return role === "clinician" || role === "clinical_approver" || role === "research_assistant";
}

export type { Grade };
