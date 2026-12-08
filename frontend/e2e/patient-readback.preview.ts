import { writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { PatientReport } from "../lib/patient-reports";
import { poseCountsText } from "../lib/patient-reports";

async function login(page: Page, staff = false) {
  await page.goto("/login");
  await page.getByRole("button", { name: staff ? "工作人员演示账号" : "患者演示账号", exact: true }).click();
  await page.getByLabel("密码", { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: staff ? "研究工作台" : "我的康复空间", exact: true })).toBeVisible();
}

test("existing synthetic feedback agrees in patient and assigned staff views without business writes", async ({ page, browser }) => {
  await login(page);
  const home = await page.request.get("/api/v1/patient/me");
  expect(home.status()).toBe(200);
  expect((await home.json()).study_code).toBe("SYN-001");
  const response = await page.request.get("/api/v1/patient/reports");
  expect(response.status()).toBe(200);
  const patientReports = await response.json() as PatientReport[];
  expect(patientReports.length).toBeGreaterThan(0);
  const writes: string[] = [];
  page.on("request", (request) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) writes.push(request.url());
  });
  const staff = await browser.newContext();
  try {
    const staffPage = await staff.newPage();
    await login(staffPage, true);
    staffPage.on("request", (request) => {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) writes.push(request.url());
    });
    const participants = await (await staffPage.request.get("/api/v1/participants")).json() as { id: string; study_code: string }[];
    const participant = participants.find((row) => row.study_code === "SYN-001");
    expect(participant).toBeTruthy();
    const staffResponse = await staffPage.request.get(`/api/v1/participants/${participant!.id}/patient-reports`);
    expect(staffResponse.status()).toBe(200);
    const staffReports = await staffResponse.json() as PatientReport[];
    const sorted = (rows: PatientReport[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id));
    // Compare the full facts in memory, including missing values, actor, task and pose counts.
    expect(sorted(staffReports)).toEqual(sorted(patientReports));
    expect((await page.request.get(`/api/v1/participants/${participant!.id}/patient-reports`)).status()).toBe(403);
    await page.getByRole("button", { name: "4. 反馈", exact: true }).click();
    await staffPage.goto(`/participants/${participant!.id}#patient-reports-heading`);
    const patientPanel = page.locator('section[aria-labelledby="patient-report-heading"]');
    const staffPanel = staffPage.locator('section[aria-labelledby="patient-reports-heading"]');
    await expect(staffPanel).toBeVisible();
    const latest = patientReports.filter((row) => !patientReports.some((other) => other.report_id === row.report_id && other.revision_no > row.revision_no));
    for (const row of latest) {
      for (const panel of [patientPanel, staffPanel]) {
        await expect(panel).toContainText(`当前版本 ${row.revision_no}`);
        if (row.publication_version !== null) await expect(panel).toContainText(`演示任务版本 ${row.publication_version}`);
        if (row.pose_summary) await expect(panel).toContainText(poseCountsText(row.pose_summary));
      }
    }
    expect(writes).toEqual([]);
    await writeFile(test.info().outputPath("readback-summary.json"), JSON.stringify({
      study_code: "SYN-001", report_revisions: patientReports.length, current_reports: latest.length,
      exact_projection_match: true, patient_and_staff_ui_match: true, patient_staff_endpoint_denied: 403,
      business_writes: 0, contains_user_notes_or_credentials: false,
    }, null, 2));
  } finally { await staff.close(); }
});
