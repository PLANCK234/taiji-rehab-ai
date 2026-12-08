"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { errorText } from "../../lib/api";
import type { AssignedStudy } from "../../lib/auth";
import { codeLabel, doseNames, emptyPolicy, evidenceNames, originNames, performanceText, pretty, readClinical, simulationPolicy, unitNames, writeClinical } from "../../lib/clinical";
import type { ClinicalDecision, ClinicalWorkspace, DecisionPage, Performance, PolicyConfig } from "../../lib/clinical";
import { formatDateTime } from "../../lib/format";
import type { CodedParticipant } from "../../lib/intake";

type Assessment = { current: { id: string; state: string; validity: string; raw_value: number | null; performed_at: string | null } };
type Pose = { id: string; created_at: string };
type Timing = { id: string; created_at: string };
const freshTraining = () => pretty({ pairs: [], horizon_days: 84, tolerance_days: 0, seed: 42, alpha: .1, split: "grouped" });
const freshEvaluation = () => pretty({ title: "独立参考评测", reference_method: "independent_expert_annotation", items: [] });

export default function ClinicalClient({ studies, participants, initial, canEdit }: {
  studies: AssignedStudy[] | null; participants: CodedParticipant[] | null;
  initial: ClinicalWorkspace | null; canEdit: boolean;
}) {
  const [studyId, setStudyId] = useState(studies?.[0]?.id ?? ""), [data, setData] = useState(initial);
  const [status, setStatus] = useState(initial ? "先配置参数版本，再生成方案。" : "工作台读取失败，请重新读取研究。");
  const [failed, setFailed] = useState(!initial), [busy, setBusy] = useState(false);
  const pending = useRef(false), retry = useRef(new Map<string, string>());
  const committedKeys = useRef(new Set<string>());
  const [configText, setConfigText] = useState(() => pretty(emptyPolicy()));
  const [reason, setReason] = useState("");
  const [participantId, setParticipantId] = useState(""), [assessments, setAssessments] = useState<Assessment[]>([]);
  const [poses, setPoses] = useState<Pose[]>([]), [timings, setTimings] = useState<Timing[]>([]);
  const [decisions, setDecisions] = useState<ClinicalDecision[]>([]);
  const [selected, setSelected] = useState<ClinicalDecision | null>(null);
  const [sourceId, setSourceId] = useState(""), [flags, setFlags] = useState<Record<string, boolean | null>>({});
  const [modelId, setModelId] = useState("");
  const [modelMode, setModelMode] = useState("shadow");
  const [overrideCode, setOverrideCode] = useState(""), [overrideDoses, setOverrideDoses] = useState("{}");
  const [trainText, setTrainText] = useState(freshTraining), [evalText, setEvalText] = useState(freshEvaluation);
  const [baselineId, setBaselineId] = useState(""), [followupId, setFollowupId] = useState("");
  const [referenceGrade, setReferenceGrade] = useState(""), [measurementId, setMeasurementId] = useState("");
  const [referenceSeconds, setReferenceSeconds] = useState("");
  const [referenceTemplate, setReferenceTemplate] = useState(""), [referenceDoses, setReferenceDoses] = useState("{}");
  const [performance, setPerformance] = useState<Performance | null>(null), [snapshot, setSnapshot] = useState<unknown>(null);
  const active = data?.policies.find(p => p.id === data.active_policy_id);
  const valid = assessments.filter(a => a.current.state === "confirmed" && a.current.validity === "valid");
  const models = data?.experiments.filter(e => e.kind === "model") ?? [];
  const reports = data?.experiments.filter(e => e.kind === "evaluation") ?? [];
  const flagKeys = [...new Set(active?.config.templates.flatMap(p => p.exclusion_flags) ?? [])];

  async function run(operation: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setFailed(false); setStatus("正在处理，请稍候…");
    try { await operation(); for (const signature of committedKeys.current) retry.current.delete(signature); committedKeys.current.clear(); setStatus("操作完成，记录已保存或读取。下一步可核对版本和结果。"); }
    catch (error) { setFailed(true); setStatus(error instanceof Error ? error.message : "操作失败，请重试。"); }
    finally { pending.current = false; setBusy(false); }
  }
  async function write<T>(path: string, body: object): Promise<T> {
    const signature = path + pretty(body);
    if (!retry.current.has(signature)) retry.current.set(signature, crypto.randomUUID());
    const response = await writeClinical<T>(path, body, retry.current.get(signature)!);
    if (response.value === null) throw new Error(response.status === 409 ? "版本已更新，请重新读取后再核对；输入已保留。"
      : response.status === 422 ? "输入或来源不符合要求，请核对配置完整性、证据、随访时窗及禁忌条件。"
      : response.status === 503 ? "提交结果暂无法确认，请保持输入重试或重新读取记录。" : errorText(response.status));
    committedKeys.current.add(signature);
    return response.value;
  }
  async function refresh() {
    const [workspace, published] = await Promise.all([
      readClinical<ClinicalWorkspace>(`/studies/${studyId}/clinical-ai`),
      readClinical<Performance>(`/studies/${studyId}/clinical-performance`),
    ]);
    if (!workspace) throw new Error("研究配置读取失败，请检查连接或权限后重新读取。");
    setData(workspace); setPerformance(published);
  }
  async function loadParticipant() {
    if (!participantId) throw new Error("请选择编号对象。");
    const [a, p, d, t] = await Promise.all([
      readClinical<Assessment[]>(`/participants/${participantId}/assessments`),
      readClinical<Pose[]>(`/participants/${participantId}/pose-analyses`),
      readClinical<DecisionPage>(`/participants/${participantId}/clinical-decisions`),
      readClinical<{ items: Timing[] }>(`/participants/${participantId}/sppb-measurements?limit=100`),
    ]);
    if (!a || !p || !d || !t) throw new Error("对象来源或历史读取失败，请重新读取对象。");
    setAssessments(a); setPoses(p); setDecisions(d.items); setTimings(t.items);
    setSourceId(""); setSelected(null); setFlags({}); await refresh();
  }
  async function change(target: object, operation: string) {
    if (!reason.trim()) throw new Error("请填写版本变更说明。");
    await write(`/studies/${studyId}/clinical-changes`, { expected_revision: data!.change_revision,
      operation, reason, ...target });
    await refresh();
  }
  function showDecision(row: ClinicalDecision) {
    setSelected(row); setOverrideCode(row.result.selected_plan?.code ?? "");
    setOverrideDoses(pretty(Object.fromEntries(Object.entries(row.result.selected_plan?.doses ?? {}).map(([key, dose]) => [key, dose.value]))));
  }
  async function generate() {
    if (!active || !sourceId) throw new Error("请启用配置并选择评分来源。");
    const row = await write<ClinicalDecision>(`/participants/${participantId}/clinical-decisions`, {
      policy_id: active.id, ...(active.config.score_type === "sppb_total"
        ? { assessment_revision_id: sourceId } : { pose_analysis_id: sourceId }), flags,
      experiment_id: modelId || null,
      model_mode: modelMode,
    });
    showDecision(row);
    const history = await readClinical<DecisionPage>(`/participants/${participantId}/clinical-decisions`);
    if (history) setDecisions(history.items);
    await refresh();
  }
  function addPair() {
    if (!baselineId || !followupId || baselineId === followupId) throw new Error("请选择不同的基线与复评记录。");
    const input = JSON.parse(trainText);
    input.pairs.push({ baseline_revision_id: baselineId, followup_revision_id: followupId });
    setTrainText(pretty(input));
  }
  function addReference(timing: boolean) {
    const input = JSON.parse(evalText);
    if (timing) {
      if (!measurementId || !referenceSeconds.trim() || !Number.isFinite(Number(referenceSeconds)) || Number(referenceSeconds) < 0) throw new Error("请选择计时记录并输入独立参考秒数。");
      input.reference_method = "independent_stopwatch";
      input.items.push({ measurement_id: measurementId, seconds: Number(referenceSeconds), scenario: "unknown" });
    } else {
      if (!selected || !referenceGrade) throw new Error("请选择原始AI方案并输入独立专家等级。");
      input.reference_method = "independent_expert_annotation";
      input.items.push({ decision_id: selected.id, grade: referenceGrade, scenario: "unknown" });
    }
    setEvalText(pretty(input));
  }
  return <div className="stack clinical-workspace">
    <section className="card"><h2>选择研究与读取配置</h2>
      <fieldset disabled={busy}><label htmlFor="clinical-study">已分配研究</label><select id="clinical-study" value={studyId} onChange={e => {
        setStudyId(e.target.value); setData(null); setParticipantId(""); setSelected(null); setDecisions([]);
        setAssessments([]); setConfigText(pretty(emptyPolicy())); setSourceId(""); setPerformance(null);
        setTrainText(freshTraining()); setEvalText(freshEvaluation()); setSnapshot(null);
      }}><option value="">请选择</option>{studies?.map(s => <option key={s.id} value={s.id}>{s.code}</option>)}</select>
      <button type="button" onClick={() => void run(refresh)} disabled={!studyId}>重新读取研究配置</button></fieldset>
      {studies === null && <p>研究列表读取失败。</p>}
      <p role={failed ? "alert" : "status"} aria-live="polite">{status}</p>
    </section>
    {data && <>
      <section className="card"><h2>1. 专家参数与版本</h2>
        <p>当前生效版本：{active ? `${active.revision_no} · ${active.config.title}` : "尚无"} · {active?.config.origin === "SIMULATION" ? "合成配置" : "专家配置"}</p>
        <p className="note">分级边界、动作模板、剂量范围和禁忌条件均在配置中；空值可以保存草稿，完整配置才能启用。临床参数需填写来源，合成样例有独立标记。</p>
        {canEdit && <fieldset disabled={busy}>
          <div className="button-row"><button type="button" className="btn-secondary" onClick={() => setConfigText(pretty(emptyPolicy()))}>建立空白专家配置</button>
            <button type="button" className="btn-secondary" onClick={() => setConfigText(pretty(simulationPolicy()))}>加载合成流程配置</button></div>
          <label htmlFor="clinical-config">参数配置 JSON（分级、剂量与禁忌）</label>
          <textarea id="clinical-config" rows={18} value={configText} onChange={e => setConfigText(e.target.value)} spellCheck={false} />
          <label htmlFor="clinical-reason">版本变更说明</label><input id="clinical-reason" value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} />
          <button type="button" onClick={() => void run(async () => {
            if (!reason.trim()) throw new Error("请填写版本变更说明。");
            await write(`/studies/${studyId}/clinical-policies`, { expected_revision: data.policies[0]?.revision_no ?? 0,
              config: JSON.parse(configText) as PolicyConfig, reason }); await refresh();
          })}>保存新参数版本</button>
        </fieldset>}
        <ul className="list">{data.policies.map(p => <li key={p.id}><span className="main"><strong>参数版本 {p.revision_no} · {p.config.title}</strong>
          <small>{formatDateTime(p.created_at)}（北京时间） · {originNames[p.config.origin] ?? p.config.origin} · {p.configuration_errors.join("；") || "配置完整"}</small></span>
          {canEdit && <div className="button-row"><button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfigText(pretty(p.config))}>载入此版本编辑</button>
            <button type="button" disabled={busy || p.configuration_errors.length > 0} onClick={() => void run(() => change({ policy_id: p.id }, "activate"))}>启用版本 {p.revision_no}</button>
            {p.id === active?.id && <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(() => change({ policy_id: p.id }, "withdraw"))}>撤回生效版本</button>}</div>}</li>)}</ul>
      </section>
      <section className="card"><h2>2. AI 方案与人工覆盖</h2><fieldset disabled={busy}>
        <label htmlFor="clinical-participant">编号对象</label><select id="clinical-participant" value={participantId} onChange={e => {
          setParticipantId(e.target.value); setSelected(null); setAssessments([]); setPoses([]); setTimings([]); setDecisions([]); setSourceId(""); setBaselineId(""); setFollowupId("");
        }}><option value="">请选择</option>{participants?.filter(p => p.study_id === studyId).map(p => <option key={p.id} value={p.id}>{p.study_code}</option>)}</select>
        <button type="button" className="btn-secondary" disabled={!participantId} onClick={() => void run(loadParticipant)}>读取对象来源与方案</button>
        {participantId && <p><Link href={`/participants/${participantId}`}>打开对象档案及评估</Link></p>}
        <label htmlFor="clinical-source">评分来源</label><select id="clinical-source" value={sourceId} onChange={e => setSourceId(e.target.value)}>
          <option value="">请选择有效来源</option>{active?.config.score_type === "taiji_quality"
            ? poses.map(p => <option key={p.id} value={p.id}>骨架 · {formatDateTime(p.created_at)}</option>)
            : valid.map(a => <option key={a.current.id} value={a.current.id}>SPPB {a.current.raw_value} · {formatDateTime(a.current.performed_at)}</option>)}
        </select>
        {flagKeys.map(flag => <div className="field" key={flag}><label htmlFor={`clinical-flag-${flag}`}>禁忌条件：{flag}</label>
          <select id={`clinical-flag-${flag}`} value={flags[flag] == null ? "unknown" : flags[flag] ? "yes" : "no"}
            onChange={e => setFlags(old => ({ ...old, [flag]: e.target.value === "unknown" ? null : e.target.value === "yes" }))}>
            <option value="unknown">尚未记录</option><option value="no">明确无此条件</option><option value="yes">有此条件</option></select></div>)}
        <label htmlFor="clinical-model">结局回归模型（可选）</label><select id="clinical-model" value={modelId} onChange={e => setModelId(e.target.value)}>
          <option value="">使用专家模板顺序</option>{models.map(m => <option key={m.id} value={m.id}>{m.id} · {m.result.horizon_days}天结局</option>)}</select>
        {modelId && <><label htmlFor="clinical-model-mode">模型使用方式</label><select id="clinical-model-mode" value={modelMode} onChange={e => setModelMode(e.target.value)}>
          <option value="shadow">影子比较，保留专家模板顺序</option><option value="rank">按生效候选模型排序</option></select></>}
        <button type="button" disabled={!active || !sourceId} onClick={() => void run(generate)}>生成 AI 方案</button>
      </fieldset>
      {selected && <div role="region" aria-label="当前AI方案"><h3>方案结果：{selected.result.status === "generated" ? "已生成" : selected.result.status === "blocked" ? "条件冲突" : "待补充"}</h3>
        <p>评分 {selected.result.score ?? "未知"} · {selected.result.score_type === "sppb_total" ? "功能等级" : "动作质量等级"} {selected.result.functional_level ?? selected.result.quality_grade ?? "未知"} · 阶段 {selected.result.stage ?? "待配置"}</p>
        <p>依据：{codeLabel(evidenceNames, selected.result.evidence_type)} · {originNames[selected.result.origin] ?? selected.result.origin} · 参数版本编号 {selected.policy_id.slice(0, 8)}</p>
        {selected.result.model_comparison && <p>模型对照：{selected.result.model_comparison.mode === "shadow" ? "影子比较，保留专家顺序" : "按候选模型排序"} · 专家默认 {selected.result.model_comparison.expert_default ?? "无"} · 候选优选 {selected.result.model_comparison.candidate_first ?? "无"} · {selected.result.model_comparison.horizon_days}天结局</p>}
        {selected.result.reasons.map(r => <p key={r}>{r}</p>)}
        {selected.result.selected_plan && <><strong>{selected.result.selected_plan.title}</strong><ul>{selected.result.selected_plan.actions.map(a => <li key={a}>{a}</li>)}</ul>
          <ul>{Object.entries(selected.result.selected_plan.doses).map(([key, dose]) => <li key={key}>{doseNames[key] ? `${doseNames[key]} ` : ""}{key}：{dose.value} {unitNames[dose.unit] ?? dose.unit} · 配置范围 {dose.lower}–{dose.upper} {unitNames[dose.unit] ?? dose.unit}</li>)}</ul></>}
        {canEdit && selected.result.status === "generated" && <fieldset disabled={busy}>
          <label htmlFor="clinical-override-plan">人工选择模板</label><select id="clinical-override-plan" value={overrideCode} onChange={e => {
            setOverrideCode(e.target.value); const p = selected.result.plans.find(p => p.code === e.target.value);
            setOverrideDoses(pretty(Object.fromEntries(Object.entries(p?.doses ?? {}).map(([key, dose]) => [key, dose.value]))));
          }}>{selected.result.plans.map(p => <option key={p.code} value={p.code}>{p.title}</option>)}</select>
          <label htmlFor="clinical-override-doses">人工剂量 JSON（保留完整项目）</label><textarea id="clinical-override-doses" rows={3} value={overrideDoses} onChange={e => setOverrideDoses(e.target.value)} />
          <button type="button" onClick={() => void run(async () => {
            if (!reason.trim()) throw new Error("请在版本变更说明中填写人工覆盖理由。");
            const row = await write<ClinicalDecision>(`/clinical-decisions/${selected.id}/overrides`, {
              template_code: overrideCode, doses: JSON.parse(overrideDoses), reason }); showDecision(row); await refresh();
          })}>保存人工覆盖并推送</button>
          <button type="button" className="btn-secondary" onClick={() => void run(() => change({ decision_id: selected.id }, "publish"))}>推送当前方案</button>
          <button type="button" className="btn-secondary" onClick={() => void run(() => change({ decision_id: selected.id }, "withdraw"))}>撤回当前方案</button>
        </fieldset>}
      </div>}
      <h3>对象方案历史</h3><ul className="list">{decisions.map(d => <li key={d.id}><span className="main"><strong>{d.result.selected_plan?.title ?? "尚无匹配方案"}</strong><small>{evidenceNames[d.result.evidence_type] ?? d.result.evidence_type} · {formatDateTime(d.created_at)}</small></span>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => showDecision(d)}>打开方案记录</button></li>)}</ul></section>
      {canEdit && <section className="card"><h2>3. 训练结局回归</h2><p className="note">从已确认的基线与复评构造客观变化量。先添加不同对象的样本；至少3个对象，按指定随访时窗训练并保留测试集。默认84天来自批件12周研究设计，可按实际协议修改。</p>
        <fieldset disabled={busy}><div className="grid-2"><div><label htmlFor="clinical-baseline">训练基线记录</label><select id="clinical-baseline" value={baselineId} onChange={e => setBaselineId(e.target.value)}><option value="">请选择</option>{valid.map(a => <option key={a.current.id} value={a.current.id}>{a.current.raw_value}分 · {formatDateTime(a.current.performed_at)}</option>)}</select></div>
          <div><label htmlFor="clinical-followup">训练复评记录</label><select id="clinical-followup" value={followupId} onChange={e => setFollowupId(e.target.value)}><option value="">请选择</option>{valid.map(a => <option key={a.current.id} value={a.current.id}>{a.current.raw_value}分 · {formatDateTime(a.current.performed_at)}</option>)}</select></div></div>
          <button type="button" className="btn-secondary" onClick={() => void run(async () => addPair())}>加入当前对象训练样本</button>
          <label htmlFor="clinical-training">训练快照请求 JSON（样本、随访天数、seed、正则系数与划分方式）</label><textarea id="clinical-training" rows={10} value={trainText} onChange={e => setTrainText(e.target.value)} spellCheck={false} />
          <button type="button" onClick={() => void run(async () => { await write(`/studies/${studyId}/clinical-models`, JSON.parse(trainText)); await refresh(); })}>训练回归候选模型</button>
        </fieldset>
        <h3>候选模型与固定基线比较</h3>{models.map(m => <article className="clinical-artifact" key={m.id}><h4>模型 {m.id}</h4><p>{m.result.horizon_days}天结局 · seed {m.result.seed} · {m.result.split} · 合成验证</p>
          <pre>{pretty(m.result.metrics)}</pre><small>快照 {m.result.snapshot_sha256}</small><div className="button-row">
            <button type="button" disabled={busy} onClick={() => void run(() => change({ experiment_id: m.id }, "activate"))}>启用此模型</button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(() => change({ experiment_id: m.id }, "withdraw"))}>撤回此模型</button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(async () => {
              const value = await readClinical(`/clinical-experiments/${m.id}`); if (!value) throw new Error("冻结输入不可用或权限已变化。"); setSnapshot(value);
            })}>查看冻结输入</button></div></article>)}
        {snapshot !== null && <details open><summary>冻结输入与版本</summary><pre>{pretty(snapshot)}</pre></details>}
      </section>}
      {canEdit && <section className="card"><h2>4. 独立评测与报告发布</h2><p className="note">参考等级由工作人员独立录入，计时参考来自独立秒表。每份报告只包含一个任务；同一对象不能重复计入。</p><fieldset disabled={busy}>
        <label htmlFor="clinical-reference-grade">独立专家等级</label><select id="clinical-reference-grade" value={referenceGrade} onChange={e => setReferenceGrade(e.target.value)}><option value="">请选择独立标签</option>{["I", "II", "III", "IV"].map(g => <option key={g}>{g}</option>)}</select>
        <button type="button" className="btn-secondary" onClick={() => void run(async () => addReference(false))}>加入当前AI方案参考标签</button>
        <label htmlFor="clinical-reference-template">独立专家方案代码</label><input id="clinical-reference-template" value={referenceTemplate} onChange={e => setReferenceTemplate(e.target.value)} />
        <label htmlFor="clinical-reference-doses">独立专家剂量 JSON（单位及数值）</label><textarea id="clinical-reference-doses" value={referenceDoses} onChange={e => setReferenceDoses(e.target.value)} rows={4} spellCheck={false} />
        <p className="note">独立填写专家方案，例如剂量格式为 {`{"duration":{"unit":"minutes","value":0}}`}；不要照抄AI结果作为参考答案。</p>
        <button type="button" className="btn-secondary" onClick={() => void run(async () => {
          if (!selected || !referenceTemplate.trim()) throw new Error("请选择原始AI决策并填写独立专家方案。");
          const input = JSON.parse(evalText);
          input.reference_method = "independent_expert_annotation";
          input.items.push({ decision_id: selected.id, template_code: referenceTemplate.trim(), doses: JSON.parse(referenceDoses), scenario: "unknown" });
          setEvalText(pretty(input));
        })}>加入独立专家方案参考</button>
        <label htmlFor="clinical-timing-reference">坐站测量记录</label><select id="clinical-timing-reference" value={measurementId} onChange={e => setMeasurementId(e.target.value)}><option value="">请选择</option>{timings.map(t => <option key={t.id} value={t.id}>{formatDateTime(t.created_at)}</option>)}</select>
        <label htmlFor="clinical-stopwatch">独立秒表参考（秒）</label><input id="clinical-stopwatch" type="number" min="0" step="0.001" value={referenceSeconds} onChange={e => setReferenceSeconds(e.target.value)} />
        <button type="button" className="btn-secondary" onClick={() => void run(async () => addReference(true))}>加入计时参考</button>
        <button type="button" className="btn-secondary" onClick={() => setEvalText(freshEvaluation())}>清空本次评测输入</button>
        <label htmlFor="clinical-evaluation">评测请求 JSON（独立参考与拍摄场景）</label><textarea id="clinical-evaluation" rows={10} value={evalText} onChange={e => setEvalText(e.target.value)} spellCheck={false} />
        <button type="button" onClick={() => void run(async () => { await write(`/studies/${studyId}/clinical-evaluations`, JSON.parse(evalText)); await refresh(); })}>计算并保存评测报告</button>
      </fieldset>{reports.map(r => <article className="clinical-artifact" key={r.id}><h4>{r.result.title}</h4><p>报告 {r.id} · 样本 {r.result.n} · 可评估 {r.result.assessable} · 合成验证</p><pre>{pretty(r.result.metrics)}</pre>
        <button type="button" disabled={busy} onClick={() => void run(() => change({ experiment_id: r.id }, "publish"))}>发布此评测报告</button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(() => change({ experiment_id: r.id }, "withdraw"))}>撤回此评测报告</button></article>)}</section>}
      <section className="card"><h2>5. 可引用的实测摘要</h2><button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(refresh)}>刷新已发布评测</button>
        {performance === null ? <p>尚未读取评测，请刷新。</p> : performance.reports.length === 0 ? <p>未验证：尚无已发布评测，不显示预设准确率。</p>
          : performance.reports.map(r => <article key={r.report_id}><p>{performanceText(r)}</p><textarea aria-label={`报告摘要 ${r.report_id}`} value={performanceText(r)} readOnly rows={4} /></article>)}
      </section>
    </>}
  </div>;
}
