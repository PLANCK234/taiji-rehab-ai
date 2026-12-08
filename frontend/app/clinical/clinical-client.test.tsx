// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { readClinical, writeClinical } from "../../lib/clinical";
import type { ClinicalWorkspace } from "../../lib/clinical";
import ClinicalClient from "./clinical-client";

vi.mock("../../lib/clinical", async original => ({ ...await original<typeof import("../../lib/clinical")>(),
  readClinical: vi.fn(), writeClinical: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const workspace: ClinicalWorkspace = { study_id: "study", study_code: "SYN-STUDY", active_policy_id: null,
  change_revision: 0, policies: [], experiments: [], changes: [] };
function mount(canEdit = true, initial: ClinicalWorkspace | null = workspace) {
  render(<ClinicalClient studies={[{ id: "study", code: "SYN-STUDY" }]} participants={[]} initial={initial} canEdit={canEdit} />);
}
it("does not invent an empty valid workspace when the read failed", async () => {
  vi.mocked(readClinical).mockResolvedValue(null);
  mount(true, null);
  expect(screen.getByRole("alert").textContent).toContain("读取失败");
  fireEvent.click(screen.getByRole("button", { name: "重新读取研究配置" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("研究配置读取失败"));
  expect(screen.queryByRole("button", { name: "保存新参数版本" })).toBeNull();
});
it("retains an editable policy and uses the same key after an uncertain write", async () => {
  vi.mocked(writeClinical).mockResolvedValueOnce({ status: 503, value: null })
    .mockResolvedValueOnce({ status: 201, value: { id: "saved" } });
  vi.mocked(readClinical).mockImplementation(async path => path.includes("performance") ? { status: "unverified", reports: [] } : workspace);
  mount();
  fireEvent.change(screen.getByLabelText("版本变更说明"), { target: { value: "保留配置测试" } });
  const before = (screen.getByLabelText(/参数配置 JSON/) as HTMLTextAreaElement).value;
  fireEvent.click(screen.getByRole("button", { name: "保存新参数版本" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("提交结果暂无法确认"));
  expect((screen.getByLabelText(/参数配置 JSON/) as HTMLTextAreaElement).value).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "保存新参数版本" }));
  await waitFor(() => expect(vi.mocked(writeClinical)).toHaveBeenCalledTimes(2));
  expect(vi.mocked(writeClinical).mock.calls[0][2]).toBe(vi.mocked(writeClinical).mock.calls[1][2]);
});
it("read-only staff cannot edit policies or train models", () => {
  mount(false);
  expect(screen.queryByRole("button", { name: "保存新参数版本" })).toBeNull();
  expect(screen.queryByRole("button", { name: "训练回归候选模型" })).toBeNull();
});
