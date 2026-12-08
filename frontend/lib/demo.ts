import { apiGet, apiSend, errorText } from "./api";

export type DemoGradeCode = "I" | "II" | "III" | "IV" | "UNASSESSED";
export type DemoGrade = {
  id: string;
  assessment_revision_id: string;
  rule_version: string;
  functional_grade: DemoGradeCode;
  demo_training_mode: string | null;
  evidence: { marker: string; validity: string; sppb_total: number | null; assessment_id: string };
};
export type DemoAction = {
  id: string; name: string; category: string; demo_grade: string;
  explanation: string; steps: string[]; display_order: number; marker: "DEMO_ONLY";
};
export type DemoRunStatus = "in_progress" | "paused" | "awaiting_feedback" | "completed" | "stopped";
export type DemoRun = {
  id: string; participant_id: string; grade_result_id: string;
  status: DemoRunStatus;
  action_ids: string[]; completed_action_ids: string[] | null; current_index: number; started_at: string;
  ended_at: string | null; training_session_id: string | null;
};
/** Persisted run counts in the trailing window; `started === 0` means "no data", not 0 %. */
export type DemoRecentRuns = { window_days: number; started: number; completed: number };
export type DemoPlan = {
  participant_id: string; marker: "DEMO_ONLY";
  grade: DemoGrade | null; actions: DemoAction[]; current_run: DemoRun | null;
  recent_runs?: DemoRecentRuns;
};

export const runStatusNames: Record<DemoRunStatus, string> = {
  in_progress: "进行中", paused: "已暂停", awaiting_feedback: "待填写反馈", completed: "已完成", stopped: "已中止",
};

export const gradeNames: Record<DemoGradeCode, string> = {
  I: "Ⅰ 级", II: "Ⅱ 级", III: "Ⅲ 级", IV: "Ⅳ 级", UNASSESSED: "未分级",
};

export function getDemoPlan(id: string, cookies: string) {
  return apiGet<DemoPlan>(`/participants/${encodeURIComponent(id)}/demo-plan`, cookies);
}
export function getDemoActions(cookies: string) {
  return apiGet<DemoAction[]>("/demo-actions", cookies);
}
export function getDemoRun(id: string, cookies: string) {
  return apiGet<DemoRun>(`/demo-runs/${encodeURIComponent(id)}`, cookies);
}

export function writeDemo<T>(path: string, body: object, cookies: string, key = crypto.randomUUID(), feedback?: string | false) {
  return apiSend<T>(path, body, { key, cookie: cookies, feedback });
}

/** Completion rate from persisted runs: completed / started in the window, or null when no run started. */
export function completionRate(recent: DemoRecentRuns | null | undefined): number | null {
  if (!recent || recent.started <= 0) return null;
  return Math.round(Math.min(recent.completed, recent.started) / recent.started * 100);
}

export function completionRateText(recent: DemoRecentRuns | null | undefined): string {
  const rate = completionRate(recent);
  return rate === null ? "—" : `${rate}%`;
}

export const gradeShort: Record<DemoGradeCode, string> = {
  I: "I级", II: "II级", III: "III级", IV: "IV级", UNASSESSED: "未分级",
};

export type ActionFilter = { query: string; grade: string; category: string };

/** Library filter used by the plan page: free-text search, grade tab and category rail. */
export function filterActions(library: DemoAction[], filter: ActionFilter): DemoAction[] {
  const query = filter.query.trim().toLowerCase();
  return library.filter(item =>
    (!query || `${item.name} ${item.category} ${item.explanation}`.toLowerCase().includes(query)) &&
    (!filter.grade || item.demo_grade === filter.grade) &&
    (!filter.category || item.category === filter.category));
}

/** Step count is read from the persisted action; intensity is not part of the Demo catalog. */
export function actionMeta(item: Pick<DemoAction, "steps">): string {
  return `${item.steps.length}步 · 强度未设定`;
}

export function demoError(status: number) {
  return errorText(status, {
    403: "无权限、模拟同意已撤回，或会话已失效。",
    409: "训练状态已变化，请刷新页面。",
    422: "请先完成有效评估与反馈，并检查输入。",
  });
}
