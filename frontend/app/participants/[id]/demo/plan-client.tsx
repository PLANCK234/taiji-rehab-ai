"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PendingButton from "../../../../components/pending-button";
import { Empty } from "../../../../components/ui";
import { SearchIcon } from "../../../../components/icons";
import { assessmentError, writeAssessment, type AssessmentDetail } from "../../../../lib/assessments";
import {
  actionMeta, completionRateText, demoError, filterActions, gradeNames, gradeShort, runStatusNames, writeDemo,
  type DemoAction, type DemoPlan, type DemoRun,
} from "../../../../lib/demo";
import { startNavigation } from "../../../../lib/feedback";
import type { DemoProfile } from "../../../../lib/intake";
import { useAction } from "../../../../lib/use-action";
import DemoVideo from "./demo-video";

const sexLabel = { female: "女", male: "男", other: "其他", unknown: "未知" };
const GRADE_TABS = [["", "全部"], ["I", "I级"], ["II", "II级"], ["III", "III级"], ["IV", "IV级"]] as const;
const CATEGORY_ORDER = ["基础", "平衡", "重心", "坐位", "扶椅", "呼吸", "调息", "上肢", "下肢", "综合"];
const UNSET = "未设定";

/** Dose fields of a prescription. The Demo catalog carries none of them, so each stays “未设定”. */
const DOSE_FIELDS = ["每周训练次数", "每次训练时长（分钟）", "动作强度", "RPE 上限（6–20）"];

export function orderedCategories(library: DemoAction[]): string[] {
  const present = new Set(library.map(item => item.category));
  return [...CATEGORY_ORDER.filter(name => present.has(name)), ...[...present].filter(name => !CATEGORY_ORDER.includes(name))];
}

export default function DemoPlanClient({ participantId, studyCode, profile, plan, library, canWrite, draftAssessmentId }: {
  participantId: string; studyCode: string; profile: DemoProfile | null; plan: DemoPlan; library: DemoAction[] | null;
  canWrite: boolean; draftAssessmentId: string | null;
}) {
  const router = useRouter();
  const actionDialog = useRef<HTMLDialogElement>(null);
  const doseDialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<DemoAction | null>(null);
  const [doseOpen, setDoseOpen] = useState(false);
  const [search, setSearch] = useState(""), [grade, setGrade] = useState(""), [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const starting = useAction(), retesting = useAction();
  const retestKey = useRef("");
  const items = library ?? [];
  const categories = orderedCategories(items);
  const filtered = filterActions(items, { query: search, grade, category });
  const g = plan.grade;
  const graded = Boolean(g && g.functional_grade !== "UNASSESSED");
  const assistance = profile?.needs_assistance == null ? "未知" : profile.needs_assistance ? "需要" : "不需要";
  const run = plan.current_run;
  const recent = plan.recent_runs;

  async function start() {
    setError("");
    const result = await starting.run(() => writeDemo<DemoRun>(`/participants/${participantId}/demo-runs`, {}, document.cookie, undefined, "训练开始，进度会自动保存"));
    if (!result) return;
    if (result.value) { startNavigation(); router.push(`/participants/${participantId}/demo/run/${result.value.id}`); }
    else setError(demoError(result.status));
  }

  async function retest() {
    setError("");
    retestKey.current ||= crypto.randomUUID();
    const result = await retesting.run(() => writeAssessment<AssessmentDetail>("/assessments",
      { participant_id: participantId, visit_kind: "revisit" }, retestKey.current, document.cookie));
    if (!result) return;
    if (result.value) { retestKey.current = ""; startNavigation(); router.push(`/assessments/${result.value.id}`); }
    else setError(`重新测试未能创建：${assessmentError(result.status)}`);
  }

  function openAction(item: DemoAction) { setSelected(item); actionDialog.current?.showModal(); }
  function openDose() { setDoseOpen(true); doseDialog.current?.showModal(); }

  return <div className="plan-layout">
    <div className="stack">
      <section className="card hero plan-hero" aria-labelledby="mode-heading">
        <div className="plan-hero-top">
          <span className={`grade-chip${graded ? "" : " muted"}`}>{graded && g ? `当前${gradeShort[g.functional_grade]}` : "尚未分级"}</span>
          {draftAssessmentId ? <Link className="btn retest-pill" href={`/assessments/${draftAssessmentId}`}>继续未完成的测试</Link>
            : !g ? <Link className="btn retest-pill" href={`/participants/${participantId}#assessments-heading`}>先完成评估</Link>
              : canWrite ? <PendingButton className="retest-pill" pending={retesting.pending} pendingText="创建中…" onClick={retest}>重新测试</PendingButton> : null}
        </div>
        <h2 id="mode-heading" className="plan-title">{g?.demo_training_mode ?? "未生成自主训练演示方案"}</h2>
        <p className="plan-desc">{g
          ? `依据人工 SPPB ${g.evidence.sppb_total === null ? "（未记录/无效）" : `${g.evidence.sppb_total} 分`}自动组合 ${plan.actions.length} 个演示动作。训练时长与强度由研究负责人另行配置。`
          : "还没有已确认的人工评估。完成评估后会自动生成演示等级和动作组合。"}</p>
        <p className="plan-meta">功能等级：{g && g.functional_grade !== "UNASSESSED" ? `${g.functional_grade}（${gradeNames[g.functional_grade]}）` : "未分级"} · 分级规则 {g?.rule_version ?? "未生成"}</p>
        <div className="plan-stats">
          <div className="plan-stat"><div className="value unset">{UNSET}</div><div className="label">分钟/次</div></div>
          <div className="plan-stat"><div className="value unset">{UNSET}</div><div className="label">建议 RPE 上限</div></div>
          <div className="plan-stat" title={recent ? `近${recent.window_days}天：开始 ${recent.started} 次，完成 ${recent.completed} 次` : "完成率暂不可用"}>
            <div className={`value${completionRateText(recent) === "—" ? " unset" : ""}`}>{completionRateText(recent)}</div>
            <div className="label">{recent?.window_days ?? 7}天完成率</div>
          </div>
        </div>
        {run ? <Link className="btn start-button" href={`/participants/${participantId}/demo/run/${run.id}`}>继续本次训练（{runStatusNames[run.status]}）</Link>
          : canWrite && plan.actions.length ? <PendingButton className="start-button" pending={starting.pending} pendingText="正在开始…" onClick={start}>开始训练</PendingButton>
            : null}
        {!g && <Link className="btn btn-secondary btn-block" href={`/participants/${participantId}`}>先完成有效评估</Link>}
        {g?.functional_grade === "IV" && <p className="note">IV 级不自动安排自主训练动作，可在右侧动作库人工查看演示内容。</p>}
        {g && g.functional_grade !== "IV" && !plan.actions.length && <p className="note">当前等级没有可用的演示动作；请检查评估记录或动作库。</p>}
        {!canWrite && <p className="note">当前角色只读，不能开始训练或重新测试。</p>}
        <p className="note">{studyCode} · 年龄 {profile?.age ?? "未记录"} · 性别 {profile?.sex ? sexLabel[profile.sex] : "未记录"} · 是否需要辅助 {assistance}</p>
        {error && <p className="form-error" role="alert">{error}</p>}
      </section>

      <section className="card" aria-labelledby="today-heading">
        <div className="card-head"><h2 id="today-heading">今日动作组合</h2><span className="note">{plan.actions.length} 个动作</span></div>
        <p className="combo-sub">每周次数、每次时长、RPE 上限：{UNSET}</p>
        {plan.actions.length ? <ol className="combo-list" aria-label="今日动作">{plan.actions.map((item, index) =>
          <li key={item.id}>
            <span className="combo-num" aria-hidden="true">{index + 1}</span>
            <span className="grow"><strong>{item.name}</strong><small>{item.explanation}</small></span>
            <span className="intensity-chip unset">强度{UNSET}</span>
            <button type="button" className="btn-ghost btn-sm" aria-label={`查看${item.name}要领`} onClick={() => openAction(item)}>要领</button>
          </li>)}</ol>
          : <Empty title="没有自动生成的动作组合">{g ? "IV 级、缺失或无效评估不会自动安排动作。" : "完成有效评估（I–III 级）后自动组合。"}</Empty>}
        <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
          <button type="button" className="btn-secondary" onClick={openDose}>查看完整处方</button>
        </div>
      </section>

      <section className="card" aria-labelledby="checkin-heading">
        <div className="card-head"><h2 id="checkin-heading">训练打卡</h2></div>
        <p className="note">训练时间（分钟）在结束训练时按实际情况填写并保存；系统不会自动补成 0。</p>
        <dl className="kv" style={{ margin: "10px 0 14px" }}>
          <dt>近{recent?.window_days ?? 7}天开始</dt><dd>{recent ? `${recent.started} 次` : "暂不可用"}</dd>
          <dt>近{recent?.window_days ?? 7}天完成</dt><dd>{recent ? `${recent.completed} 次` : "暂不可用"}</dd>
        </dl>
        <div className="button-row">
          {run ? <Link className="btn" href={`/participants/${participantId}/demo/run/${run.id}`}>去结束并填写训练时间</Link> : null}
          <Link className="btn btn-secondary" href={`/participants/${participantId}#training-heading`}>补录已发生的训练</Link>
        </div>
      </section>
    </div>

    <section className="library" aria-labelledby="library-heading">
      <div className="search-box">
        <SearchIcon />
        <input type="search" aria-label="搜索动作" value={search} onChange={event => setSearch(event.target.value)} placeholder="输入动作名字搜索" />
      </div>
      <div className="grade-tabs" role="group" aria-label="演示等级">
        {GRADE_TABS.map(([value, label]) => <button key={label} type="button" aria-pressed={grade === value} onClick={() => setGrade(value)}>{label}</button>)}
      </div>
      <div className="library-body">
        <div className="category-rail" role="group" aria-label="动作分类">
          {["", ...categories].map(name => <button key={name || "all"} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name || "全部"}</button>)}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="library-head">
            <h2 id="library-heading">太极动作</h2>
            <span className="note" role="status">{library === null ? "动作库暂不可用" : `共 ${items.length} 个 · 显示 ${filtered.length} 个`}</span>
          </div>
          {library === null ? <Empty title="动作库暂时无法读取">请刷新页面重试；今日动作组合不受影响。</Empty>
            : <div className="action-grid">{filtered.map(item => <button type="button" className="action-card" key={item.id} onClick={() => openAction(item)}>
              <span className="ribbon" aria-hidden="true">讲解</span>
              <span className="emblem" aria-hidden="true"><i>太极</i></span>
              <span className="grade">{gradeShort[item.demo_grade as "I"] ?? item.demo_grade}</span>
              <strong>{item.name}</strong>
              <span className="meta">{actionMeta(item)}</span>
            </button>)}</div>}
          {library !== null && !filtered.length && <Empty title="没有匹配的动作">{grade === "IV" ? "IV 级没有自主训练演示动作。" : "试试清除搜索词或切换分类。"}</Empty>}
        </div>
      </div>
    </section>

    <dialog ref={actionDialog} className="action-dialog" aria-labelledby="action-dialog-title" onClose={() => setSelected(null)}>
      {selected && <div className="dialog-body">
        <div className="eyebrow">{selected.category} · {gradeNames[selected.demo_grade as "I"] ?? selected.demo_grade}演示 · {actionMeta(selected)}</div>
        <h2 id="action-dialog-title" style={{ margin: 0 }}>{selected.name}</h2>
        <DemoVideo action={selected} />
        <p>{selected.explanation}</p>
        <ol>{selected.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        <p className="note">演示要领未经临床审核，仅供研究人员演示，不作为自主训练指导。</p>
        <div className="dialog-actions"><button type="button" onClick={() => actionDialog.current?.close()}>关闭</button></div>
      </div>}
    </dialog>

    <dialog ref={doseDialog} className="action-dialog" aria-labelledby="dose-dialog-title" onClose={() => setDoseOpen(false)}>
      {doseOpen && <div className="dialog-body">
        <h2 id="dose-dialog-title" style={{ margin: 0 }}>完整处方</h2>
        <p className="note">演示方案只确定动作组合，不包含训练剂量。剂量需由研究负责人在临床 AI 工作台配置并发布，这里不会自行填写数值。</p>
        <table className="dose-table"><tbody>
          <tr><th scope="row">演示等级</th><td>{g ? gradeNames[g.functional_grade] : "未分级"}</td></tr>
          <tr><th scope="row">动作数量</th><td>{plan.actions.length} 个</td></tr>
          {DOSE_FIELDS.map(name => <tr key={name}><th scope="row">{name}</th><td className="unset">{UNSET}</td></tr>)}
        </tbody></table>
        {plan.actions.length ? <ol>{plan.actions.map(item => <li key={item.id}>{item.name}（{actionMeta(item)}）</li>)}</ol> : null}
        <div className="dialog-actions"><button type="button" onClick={() => doseDialog.current?.close()}>关闭</button></div>
      </div>}
    </dialog>
  </div>;
}
