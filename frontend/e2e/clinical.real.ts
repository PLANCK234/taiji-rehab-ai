import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page).toHaveURL(/\/(workspace|patient)$/);
}
async function post(page: Page, path: string, body: object, method = "POST") {
  const csrf = (await page.context().cookies()).find(c => c.name === "taiji_csrf")!.value;
  const response = await page.request.fetch(`/api/v1${path}`, { method, data: body,
    headers: { "X-CSRF-Token": csrf, "Idempotency-Key": crypto.randomUUID() } });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
async function assessment(page: Page, pid: string, date: string, score: number, visit: string) {
  const created = await post(page, "/assessments", { participant_id: pid, visit_kind: visit });
  const measured = await post(page, `/assessments/${created.id}/measurements`, {
    expected_revision: 1, validity: "valid", raw_value: score, performed_at: date,
  }, "PUT");
  return post(page, `/assessments/${created.id}/confirm`, { expected_revision: measured.revision_no });
}

test("expert parameters drive automatic plans, patient delivery, regression and published evaluation", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await login(page, "demo-clinician-a@example.org");
  const participants = await (await page.request.get("/api/v1/participants")).json();
  const first = participants.find((p: { study_code: string }) => p.study_code === "SYN-001");
  const sid = first.study_id;
  const people: { id: string; study_code: string }[] = [first];
  for (let i = 1; i < 4; i++) people.push(await post(page, "/participants", {
    study_id: sid, study_code: `SYN-CLINICAL-E2E-${i}`,
  }));
  const pairs: { baseline_revision_id: string; followup_revision_id: string }[] = [];
  for (let i = 0; i < people.length; i++) {
    const person = people[i];
    await post(page, `/participants/${person.id}/consents`, { document_version: "SYN-CLINICAL-V1",
      purpose_code: "SYN-DEMO-USE", decision: "granted", photo_scope: false, change_reason: "SYN-CLINICAL-E2E" });
    const before = await assessment(page, person.id, `2026-0${i + 1}-01T09:00:00Z`, 8, "baseline");
    const after = await assessment(page, person.id, `2026-0${i + 1}-08T09:00:00Z`, 9, "revisit");
    pairs.push({ baseline_revision_id: before.id, followup_revision_id: after.id });
  }
  await page.goto("/clinical");
  await expect(page.getByRole("heading", { name: "临床 AI 工作台", exact: true })).toBeVisible();
  await page.getByLabel("版本变更说明").fill("独立保存不完整参数草稿");
  await page.getByRole("button", { name: "保存新参数版本" }).click();
  await expect(page.getByText("分级边界尚未配置", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "启用版本 1", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "加载合成流程配置" }).click();
  await page.getByLabel("版本变更说明").fill("合成软件配置验证，不作为临床默认参数");
  await page.getByRole("button", { name: "保存新参数版本" }).click();
  await expect(page.getByRole("button", { name: "启用版本 2", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "启用版本 2", exact: true }).click();
  await expect(page.getByText(/当前生效版本：2/)).toBeVisible();
  await page.getByLabel("编号对象", { exact: true }).selectOption(first.id);
  await page.getByRole("button", { name: "读取对象来源与方案" }).click();
  await expect(page.getByLabel("评分来源").getByRole("option")).toHaveCount(3);
  await page.getByLabel("评分来源").selectOption(pairs[0].baseline_revision_id);
  await page.getByLabel("禁忌条件：test_exclusion").selectOption("no");
  await page.getByRole("button", { name: "生成 AI 方案", exact: true }).click();
  const decision = page.getByRole("region", { name: "当前AI方案" });
  await expect(decision.getByRole("heading", { name: "方案结果：已生成" })).toBeVisible();
  await expect(decision.getByText(/duration：0.5 分钟/)).toBeVisible();
  const patientContext = await browser.newContext();
  try {
    const patient = await patientContext.newPage();
    await login(patient, "demo-patient@example.org");
    await expect(patient.getByRole("region", { name: "已推送研究方案" })).toContainText("合成动作模板A");
    await page.getByLabel("版本变更说明").fill("人工零值覆盖测试");
    await page.getByLabel("人工剂量 JSON（保留完整项目）").fill('{"duration":0}');
    await page.getByRole("button", { name: "保存人工覆盖并推送" }).click();
    await expect(decision.getByText(/HUMAN_CONFIRMATION/)).toBeVisible();
    await patient.reload();
    await expect(patient.getByRole("region", { name: "已推送研究方案" })).toContainText("训练时长：0 分钟");
    await expect(patient.getByText("目前没有经医护确认并发布给此账号的计划或视频。")).toHaveCount(0);
    await patient.setViewportSize({ width: 390, height: 844 });
    await patient.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/clinical-patient-mobile.png`, fullPage: true });
    await page.getByRole("button", { name: "撤回当前方案", exact: true }).click();
    await expect(page.locator(".clinical-workspace").getByRole("status")).toContainText("操作完成");
    await patient.reload();
    await expect(patient.getByText("尚无当前生效的研究方案。")).toBeVisible();
  } finally { await patientContext.close(); }

  await page.getByLabel("训练快照请求 JSON（样本、随访天数、seed、正则系数与划分方式）").fill(JSON.stringify({
    pairs, horizon_days: 7, tolerance_days: 0, seed: 42, alpha: .1, split: "grouped_temporal",
  }));
  const modelResponse = page.waitForResponse(r => r.url().endsWith("/clinical-models") && r.request().method() === "POST");
  await page.getByRole("button", { name: "训练回归候选模型" }).click();
  const model = await (await modelResponse).json();
  expect(model.result.temporal_claim).toBe(true);
  expect(model.result.metrics.test.n).toBe(1);
  await page.getByLabel("版本变更说明").fill("启用合成结局模型测试");
  await page.getByRole("button", { name: "启用此模型", exact: true }).click();
  await expect(page.locator(".clinical-workspace").getByRole("status")).toContainText("操作完成");
  await page.getByRole("button", { name: "查看冻结输入" }).click();
  await expect(page.getByText("冻结输入与版本", { exact: true })).toBeVisible();

  // Use the held-out participant, not a fitting/validation participant.
  await page.getByLabel("编号对象", { exact: true }).selectOption(people[3].id);
  await page.getByRole("button", { name: "读取对象来源与方案" }).click();
  await page.getByLabel("评分来源").selectOption(pairs[3].baseline_revision_id);
  await page.getByLabel("禁忌条件：test_exclusion").selectOption("no");
  await page.getByLabel("结局回归模型（可选）").selectOption(model.id);
  await page.getByRole("button", { name: "生成 AI 方案", exact: true }).click();
  await expect(decision.getByRole("heading", { name: "方案结果：已生成" })).toBeVisible();
  await page.getByLabel("独立专家等级").selectOption("II");
  await page.getByRole("button", { name: "加入当前AI方案参考标签" }).click();
  await page.getByRole("button", { name: "计算并保存评测报告" }).click();
  await expect(page.getByRole("button", { name: "发布此评测报告" })).toBeEnabled();
  await page.getByLabel("版本变更说明").fill("发布合成独立标签评测报告");
  await page.getByRole("button", { name: "发布此评测报告" }).click();
  await expect(page.getByText(/合成评测报告 .*；样本 1；可评估 1/).first()).toBeVisible();
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/clinical-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/clinical-mobile.png`, fullPage: true });
  await page.reload();
  await page.getByRole("button", { name: "重新读取研究配置" }).click();
  await expect(page.getByText(/合成评测报告 .*；样本 1；可评估 1/).first()).toBeVisible();
  await expect(page.getByText(/当前生效版本：2/)).toBeVisible();
  // Assess the independent expert plan separately from the earlier grade report.
  await page.getByLabel("编号对象", { exact: true }).selectOption(people[3].id);
  await page.getByRole("button", { name: "读取对象来源与方案" }).click();
  await page.getByRole("button", { name: "打开方案记录" }).click();
  await page.getByRole("button", { name: "清空本次评测输入" }).click();
  await page.getByLabel("独立专家方案代码").fill("SYN-A");
  await page.getByLabel("独立专家剂量 JSON（单位及数值）").fill('{"duration":{"unit":"minutes","value":0}}');
  await page.getByRole("button", { name: "加入独立专家方案参考" }).click();
  const planEvaluation = page.waitForResponse(r => r.url().endsWith("/clinical-evaluations") && r.request().method() === "POST");
  await page.getByRole("button", { name: "计算并保存评测报告" }).click();
  const planReport = await (await planEvaluation).json();
  expect(planReport.result.task).toBe("plan");
  expect(planReport.result.metrics.template_agreement).toBe(1);
  expect(planReport.result.metrics.dose_errors[0].mae).toBe(.5);
  expect(planReport.result.metrics.rule_violation_decisions).toBe(0);
  await page.getByLabel("版本变更说明").fill("结束合成策略测试");
  await page.getByRole("button", { name: "撤回生效版本" }).click();
  await expect(page.getByText(/当前生效版本：尚无/)).toBeVisible();
});
