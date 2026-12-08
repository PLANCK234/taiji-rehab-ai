import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import AppShell from "../../components/app-shell";
import { PageHeader } from "../../components/ui";
import { apiGet } from "../../lib/api";
import { getAssignedStudies, getCurrentUser } from "../../lib/auth";
import type { ClinicalWorkspace } from "../../lib/clinical";
import type { CodedParticipant } from "../../lib/intake";
import ClinicalClient from "./clinical-client";

export const dynamic = "force-dynamic";
export default async function ClinicalPage() {
  const cookie = (await headers()).get("cookie") ?? "";
  const user = await getCurrentUser(cookie);
  if (!user) redirect("/login");
  if (!["clinician", "clinical_approver", "research_assistant"].includes(user.role)) notFound();
  const [studies, participants] = await Promise.all([
    getAssignedStudies(cookie), apiGet<CodedParticipant[]>("/participants", cookie),
  ]);
  const initial = studies?.length ? await apiGet<ClinicalWorkspace>(`/studies/${studies[0].id}/clinical-ai`, cookie) : null;
  return <AppShell user={user}>
    <PageHeader title="临床 AI 工作台" eyebrow="专家参数 · 方案决策 · 回归与评测"
      sub="先保存和启用参数版本，再选择对象与评分来源生成方案；训练和评测保留独立报告。" />
    <ClinicalClient studies={studies} participants={participants} initial={initial}
      canEdit={["clinician", "clinical_approver"].includes(user.role)} />
  </AppShell>;
}
