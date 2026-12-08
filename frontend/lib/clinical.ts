import { apiGet, apiSend } from "./api";

export type PolicyConfig = { title: string; origin: "SIMULATION" | "EXPERT_CONFIGURED";
  source_reference: string; mode: "automatic" | "staff_confirmation"; seed: number;
  score_type: "sppb_total" | "taiji_quality"; bands: { grade: string; lower: number | null; upper: number | null; stage?: string | null }[];
  templates: Plan[]; pose_intercept?: number | null; pose_terms?: { joint: string; metric: string; weight: number }[] };
export type Dose = { unit: string; lower: number; upper: number; value: number };
export type Plan = { code: string; title: string; grades: string[]; actions: string[];
  doses: Record<string, Dose>; exclusion_flags: string[]; predicted_sppb_delta?: number | null };
export type Policy = { id: string; revision_no: number; config: PolicyConfig; reason: string;
  created_at: string; created_by: string; configuration_errors: string[] };
export type ClinicalDecision = { id: string; participant_id: string; policy_id: string; parent_id: string | null;
  created_at: string; created_by: string; result: { status: string; score: number | null; score_type: string;
    evidence_type: string; functional_level: string | null; quality_grade: string | null; stage: string | null;
    origin: string; reasons: string[]; selected_plan: Plan | null; plans: Plan[];
    model_comparison?: { mode: string; expert_default: string | null; candidate_first: string | null; horizon_days: number } } };
export type Experiment = { id: string; kind: "model" | "evaluation"; created_at: string;
  result: { title?: string; n?: number; assessable?: number; assessable_rate?: number; task?: string;
    metrics?: Record<string, unknown>; snapshot_sha256?: string; model_sha256?: string;
    horizon_days?: number; seed?: number; split?: string; validation_scope: string } };
export type ClinicalChange = { id: string; revision_no: number; operation: string;
  policy_id: string | null; decision_id: string | null; experiment_id: string | null; reason: string };
export type ClinicalWorkspace = { study_id: string; study_code: string; active_policy_id: string | null;
  change_revision: number; policies: Policy[]; experiments: Experiment[]; changes: ClinicalChange[] };
export type DecisionPage = { items: ClinicalDecision[]; changes: ClinicalChange[]; change_revision: number };
export type Performance = { status: string; reports: { report_id: string; result: Experiment["result"];
  created_at: string; publication_revision: number }[] };
export type PatientClinicalPlan = { state: string; plan: null | { decision_id: string; policy_id: string;
  publication_revision: number; origin: string; selected_plan: Plan; functional_level: string | null;
  quality_grade: string | null; evidence_type: string } };

const boundedFetch: typeof fetch = (input, init) => {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 30_000);
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeout));
};
export const readClinical = <T>(path: string) => apiGet<T>(path, "", boundedFetch, "");
export const writeClinical = <T>(path: string, body: object, key: string) => apiSend<T>(path, body, { key, fetcher: boundedFetch });
export const pretty = (value: unknown) => JSON.stringify(value, null, 2);
export const doseNames: Record<string, string> = { duration: "训练时长", frequency: "每周频次", amplitude: "动作幅度", knee_flexion: "屈膝角度", turn_speed: "转身速度" };
export const originNames: Record<string, string> = { SIMULATION: "合成配置", EXPERT_CONFIGURED: "专家配置" };
export const evidenceNames: Record<string, string> = { CLINICAL_RULE: "专家规则自动生成", MODEL_CANDIDATE: "候选模型建议", HUMAN_CONFIRMATION: "人员已确认", DEMO_RULE: "演示规则" };
/** Chinese label first, original code kept in parentheses for traceability. */
export const codeLabel = (names: Record<string, string>, code: string) => names[code] ? `${names[code]}（${code}）` : code;
export const unitNames: Record<string, string> = { minutes: "分钟", seconds: "秒", degrees: "度", degrees_per_second: "度/秒", repetitions: "次", per_week: "次/周" };
export function emptyPolicy(): PolicyConfig {
  return { title: "新专家配置", origin: "EXPERT_CONFIGURED", source_reference: "CKLL-20260904；具体参数来源待填写",
    mode: "staff_confirmation", seed: 42, score_type: "sppb_total",
    bands: ["I", "II", "III", "IV"].map(grade => ({ grade, lower: null, upper: null })), templates: [] };
}
export function simulationPolicy(): PolicyConfig {
  return { ...emptyPolicy(), title: "合成流程参数（供软件验证）", origin: "SIMULATION", mode: "automatic",
    source_reference: "demo-rule-v1；剂量数值仅用于合成软件测试",
    bands: [{ grade: "I", lower: 10, upper: 12 }, { grade: "II", lower: 7, upper: 9 },
      { grade: "III", lower: 4, upper: 6 }, { grade: "IV", lower: 0, upper: 3 }],
    templates: [{ code: "SYN-A", title: "合成动作模板A", grades: ["I", "II", "III"],
      actions: ["合成动作：验证方案推送流程"], doses: { duration: { unit: "minutes", lower: 0, upper: 1, value: .5 } },
      exclusion_flags: ["test_exclusion"] }] };
}
export function performanceText(report: Performance["reports"][number]): string {
  const result = report.result, metrics = result.metrics;
  const accuracy = typeof metrics?.accuracy === "number" ? `${(metrics.accuracy * 100).toFixed(1)}%` : "未测";
  const mae = typeof metrics?.mae_seconds === "number" ? `${metrics.mae_seconds.toFixed(3)}秒` : "未测";
  const planAgreement = typeof metrics?.template_agreement === "number" ? `${(metrics.template_agreement * 100).toFixed(1)}%` : "未测";
  const ci = metrics?.accuracy_ci95;
  const interval = Array.isArray(ci) && ci.length === 2 && ci.every(v => typeof v === "number")
    ? `（95%区间 ${(ci[0] * 100).toFixed(1)}%–${(ci[1] * 100).toFixed(1)}%）` : "";
  // A missing count is unknown, never zero.
  const count = (value: number | undefined) => typeof value === "number" ? String(value) : "未知";
  const headline = result.task === "grading" ? `可评估样本等级一致率 ${accuracy}${accuracy === "未测" ? "" : interval}`
    : result.task === "plan" ? `可评估样本方案模板一致率 ${planAgreement}`
    : result.task === "timing" ? `计时MAE ${mae}` : "评测任务未知，指标未展示";
  return `合成评测报告 ${report.report_id}；样本 ${count(result.n)}；可评估 ${count(result.assessable)}；` +
    `${headline}；报告日期 ${report.created_at}；仅合成验证，真人表现未验证。`;
}
