// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createPoseFrame, type PosePoint } from "./pose-analysis";
import PoseProcessingPanel from "./pose-processing-panel";

afterEach(cleanup);

const point = (x: number, y: number): PosePoint => ({ x, y, z: 0, visibility: 0.99, presence: 0.99 });
const frames = Array.from({ length: 12 }, (_, index) => {
  const image = Array.from({ length: 33 }, (_, landmark) => point(0.4 + (landmark % 2) * 0.2, 0.2 + landmark * 0.02));
  return index === 5 ? createPoseFrame(index * 100) : createPoseFrame(index * 100, image, image);
});

it("keeps candidate processing off by default and exports versioned candidates once enabled", () => {
  const onExport = vi.fn();
  render(<PoseProcessingPanel frames={frames} width={1280} height={720} sampleHz={10} onExport={onExport} />);
  const guard = screen.getByRole("checkbox", { name: /左右连续性校验/ }) as HTMLInputElement;
  const filter = screen.getByRole("checkbox", { name: /保峰角度滤波/ }) as HTMLInputElement;
  expect(guard.checked).toBe(false);
  expect(filter.checked).toBe(false);
  expect(screen.queryByRole("button", { name: "导出候选处理 JSON" })).toBeNull();
  fireEvent.click(guard);
  fireEvent.click(filter);
  expect(screen.getByLabelText("左右连续性候选标记").textContent).toContain("下肢：候选互换 0 帧");
  expect(screen.getByRole("status").textContent).toContain("置为未知");
  fireEvent.click(screen.getByRole("button", { name: "导出候选处理 JSON" }));
  const exported = JSON.parse(onExport.mock.calls[0][0]);
  expect(exported.schema_version).toBe("pose-processing-candidate-v1");
  expect(exported.versions).toEqual({ guard: "lr-continuity-guard-v1", filter: "peak-preserving-filter-v1" });
  expect(exported.frames[5]).toMatchObject({ detected: false, guard: null });
  expect(exported.frames[5].candidateAngles.left_knee).toBeNull();
});
