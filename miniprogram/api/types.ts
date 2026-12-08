/** Hand-written mirrors of backend/openapi.json schemas used by the mini-program. */

export type Role =
  | "clinician"
  | "clinical_approver"
  | "research_assistant"
  | "analyst"
  | "admin"
  | "patient";

export interface UserView {
  id: string;
  email: string;
  role: Role;
}

export interface TokenResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  user: UserView;
}

export interface StoredTokens {
  access_token: string;
  refresh_token: string;
  /** Epoch milliseconds; informational only, the server decides validity. */
  access_expires_at: number;
  user: UserView;
}

export interface PublicationAction {
  code: string;
  title: string;
}

export interface Publication {
  version: number;
  state: "published" | "withdrawn";
  marker: string;
  message: string;
  video_status: "awaiting_review";
  card_code: string | null;
  card_title: string;
  actions: PublicationAction[];
}

export interface Dose {
  unit: string;
  lower: number;
  upper: number;
  value: number;
}

export interface SelectedPlan {
  code: string;
  title: string;
  grades: string[];
  actions: string[];
  doses: Record<string, Dose>;
  exclusion_flags?: string[];
}

export interface PatientPlanSnapshot {
  decision_id: string;
  policy_id: string;
  publication_revision: number;
  marker: "DEMO_ONLY";
  origin: string;
  evidence_type: string;
  selected_plan: SelectedPlan;
  functional_level: string | null;
  quality_grade: string | null;
}

export type ActivityState = "performed" | "not_performed" | "unknown";
export type DiscomfortState = "reported" | "none" | "unknown";
export type Difficulty = "too_easy" | "suitable" | "too_hard";

export interface PatientReport {
  id: string;
  report_id: string;
  participant_id: string;
  revision_no: number;
  publication_version: number | null;
  observed_at: string;
  activity_state: ActivityState;
  actual_minutes: number | null;
  discomfort_state: DiscomfortState;
  discomfort_note: string | null;
  rpe: number | null;
  difficulty: Difficulty | null;
  change_reason: string | null;
  recorded_at: string;
}

export interface PatientReportWrite {
  expected_revision: 0;
  publication_version?: number;
  observed_at: string;
  activity_state: ActivityState;
  actual_minutes?: number | null;
  discomfort_state: DiscomfortState;
  discomfort_note?: string | null;
  rpe?: number;
  difficulty?: Difficulty;
}

export interface PatientOverview {
  kind: "patient";
  study_code: string;
  consent_current: boolean;
  publication: Publication | null;
  clinical_plan_state: "published" | "unavailable";
  clinical_plan: PatientPlanSnapshot | null;
  teaching_video: { available: boolean; status: "awaiting_review" };
  feedback_state: "no_task" | "not_recorded" | "recorded";
  latest_report: PatientReport | null;
  recent: { window_days: number; reports: number; performed: number };
}

export type Grade = "I" | "II" | "III" | "IV" | "UNASSESSED";
export type RunStatus = "in_progress" | "paused" | "awaiting_feedback" | "completed" | "stopped";

export interface StaffParticipantSummary {
  id: string;
  study_code: string;
  grade: Grade | null;
  grade_rule_version: string | null;
  run_status: RunStatus | null;
  run_started_at: string | null;
}

export interface StaffOverview {
  kind: "staff";
  role: Role;
  participants: StaffParticipantSummary[];
}

export type Overview = PatientOverview | StaffOverview;

export interface DemoAction {
  id: string;
  name: string;
  category: string;
  demo_grade: string;
  explanation: string;
  steps: string[];
  display_order: number;
  marker: "DEMO_ONLY";
}
