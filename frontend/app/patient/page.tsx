import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "../../lib/auth";
import { apiGet } from "../../lib/api";
import type { PatientClinicalPlan } from "../../lib/clinical";
import ClinicalPlanCard from "../../components/clinical-plan-card";
import { FeedbackLeaveGuard, PatientLogoutButton, UnsavedFeedbackNotice } from "./feedback-leave-guard";
import { getPatientReports } from "../../lib/patient-reports";
import { roleLabel } from "../../lib/role-label";
import { readPatientHome } from "./home";
import RetryPatientHomeButton from "./retry-button";
import PatientTaskFeedback from "./task-feedback";
import styles from "./journey.module.css";
import { localTeachingVideos } from "./local-teaching-server";
import TaijiMark from "../../components/taiji-mark";

export const dynamic = "force-dynamic";

export default async function PatientPage() {
  const cookieHeader = (await headers()).get("cookie") ?? "";
  const user = await getCurrentUser(cookieHeader);
  if (!user) redirect("/login");
  if (user.role !== "patient") redirect("/workspace");
  const homeResult = await readPatientHome(cookieHeader);
  if (homeResult.kind === "session_expired") redirect("/login");
  const [reports, clinicalPlan] = homeResult.kind === "ready" ? await Promise.all([
    getPatientReports(cookieHeader), apiGet<PatientClinicalPlan>("/patient/clinical-plan", cookieHeader),
  ]) : [null, null];
  const localVideos = homeResult.kind === "ready" ? await localTeachingVideos() : [];

  return <FeedbackLeaveGuard key={user.id}>
    <div className="demo-ribbon"><b>合成数据演示环境</b> · 页面内容不作为训练或医疗指导</div>
    <main className={styles.page}>
    <div className="patient-top">
      <span className="brand"><TaijiMark size={32} /><span>太极康复<small>患者入口</small></span></span>
      <PatientLogoutButton />
    </div>
    <div className="eyebrow">合成数据演示 · 患者入口</div>
    <h1>我的康复空间</h1>
    <p>当前账号：{user.email}（{roleLabel(user.role)}）</p>
    <UnsavedFeedbackNotice />
    {homeResult.kind === "ready" ? <>
      <p>我的演示编号：{homeResult.home.study_code}</p>
      <PatientTaskFeedback localVideos={localVideos} key={JSON.stringify([user.id, homeResult.home.study_code])}
        taskActions={homeResult.home.publication?.actions} initialReports={reports} publicationVersion={homeResult.home.publication?.version}
        cameraEnabled={process.env.POSE_PROTOTYPE_ENABLED === "true"} learning={<section aria-labelledby="patient-plan-heading">
        <h2 id="patient-plan-heading">训练计划与视频</h2>
        <ClinicalPlanCard value={clinicalPlan} />
        {homeResult.home.publication ? <>
          <p role="status">合成流程测试版本 {homeResult.home.publication.version} · 不可作为训练指导</p>
          <p>当前卡片：{homeResult.home.publication.card_title}</p>
          {!!homeResult.home.publication.actions?.length && <ul aria-label="已发布动作">
            {homeResult.home.publication.actions.map((action) => <li key={action.code}>{action.title}</li>)}
          </ul>}
          <p>{homeResult.home.publication.message}</p>
          <div className="demo-video-frame"><div className="demo-video-empty" role="status">
            <span className="demo-video-icon" aria-hidden="true">▶</span>
            <strong>视频待添加</strong>
            <span>当前卡片暂无可播放视频。</span>
          </div></div>
        </> : clinicalPlan?.plan ? null : <p>目前没有经医护确认并发布给此账号的计划或视频。</p>}
        <p className="note">研究人员工作台里的演示内容不会自动成为您的训练指导。</p>
      </section>} />
    </> : homeResult.kind === "binding_unavailable" ? (
      <section>
        <h2>演示编号不可用</h2>
        <p>此患者账号当前没有有效的演示编号绑定，可能尚未绑定或绑定已撤销。</p>
        <RetryPatientHomeButton label="重新检查绑定" />
      </section>
    ) : (
      <section>
        <h2>服务暂不可用</h2>
        <p>患者空间暂时无法连接服务，请稍后刷新重试。</p>
        <RetryPatientHomeButton label="重新检查服务" />
      </section>
    )}
  </main></FeedbackLeaveGuard>;
}
