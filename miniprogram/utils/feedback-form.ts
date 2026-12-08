/** Pure feedback-form validation; “缺失” is an explicit choice and is sent as unknown/omitted. */

import type { ActivityState, Difficulty, DiscomfortState, PatientReportWrite } from "../api/types";

export interface FeedbackForm {
  activity: ActivityState | "";
  minutesText: string;
  rpe: number | null;
  difficulty: Difficulty | "missing" | "";
  discomfort: DiscomfortState | "";
  note: string;
}

export interface FeedbackContext {
  observedAt: string;
  publicationVersion: number | null;
}

export type BuildResult = { ok: true; body: PatientReportWrite } | { ok: false; error: string };

export function buildReport(form: FeedbackForm, context: FeedbackContext): BuildResult {
  if (!form.activity) return { ok: false, error: "请选择是否完成训练（不确定可选“缺失”）" };
  if (!form.discomfort) return { ok: false, error: "请选择是否有不适（不确定可选“缺失”）" };
  const note = form.note.trim();
  if (form.discomfort === "reported" && !note) return { ok: false, error: "请简单描述不适情况" };
  if (note.length > 500) return { ok: false, error: "不适说明请控制在 500 字以内" };
  const body: PatientReportWrite = {
    expected_revision: 0,
    observed_at: context.observedAt,
    activity_state: form.activity,
    discomfort_state: form.discomfort,
  };
  if (context.publicationVersion !== null) body.publication_version = context.publicationVersion;
  if (form.discomfort === "reported") body.discomfort_note = note;
  if (form.activity === "performed") {
    const text = form.minutesText.trim();
    if (text) {
      if (!/^\d{1,4}$/.test(text) || Number(text) > 1440) {
        return { ok: false, error: "训练时长请填写 0–1440 之间的整数分钟，或留空表示缺失" };
      }
      body.actual_minutes = Number(text);
    }
    if (form.rpe !== null) {
      if (!Number.isInteger(form.rpe) || form.rpe < 6 || form.rpe > 20) {
        return { ok: false, error: "RPE 需在 6–20 之间" };
      }
      body.rpe = form.rpe;
    }
    if (form.difficulty && form.difficulty !== "missing") body.difficulty = form.difficulty;
  }
  return { ok: true, body };
}
