import type { PatientClinicalPlan } from "../lib/clinical";
import { unitNames } from "../lib/clinical";

const doseNames: Record<string, string> = { duration: "训练时长", frequency: "每周频次", amplitude: "动作幅度", knee_flexion: "屈膝角度", turn_speed: "转身速度" };

export default function ClinicalPlanCard({ value }: { value: PatientClinicalPlan | null }) {
  if (value === null) return <section aria-label="研究方案读取"><h3>研究方案</h3><p>方案暂时无法读取，请刷新后重试。</p></section>;
  if (!value.plan) return <section aria-label="研究方案读取"><h3>研究方案</h3><p>尚无当前生效的研究方案。</p></section>;
  const plan = value.plan;
  return <section className="clinical-patient-plan" aria-label="已推送研究方案">
    <h3>{plan.origin === "SIMULATION" ? "合成流程方案" : "专家配置研究方案"}</h3>
    <p>发布版本 {plan.publication_revision} · {plan.evidence_type === "HUMAN_CONFIRMATION" ? "人员已调整" : "生效策略自动生成"}</p>
    <strong>{plan.selected_plan.title}</strong>
    <ul>{plan.selected_plan.actions.map(action => <li key={action}>{action}</li>)}</ul>
    <ul>{Object.entries(plan.selected_plan.doses).map(([name, dose]) => <li key={name}>
      {doseNames[name] ?? name}：{dose.value} {unitNames[dose.unit] ?? dose.unit}
    </li>)}</ul>
    {plan.functional_level && <p>功能分级：{plan.functional_level}</p>}
    {plan.quality_grade && <p>动作质量等级：{plan.quality_grade}</p>}
  </section>;
}
