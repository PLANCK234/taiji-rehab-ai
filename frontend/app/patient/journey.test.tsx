// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PatientJourney from "./journey";
import PatientReportForm from "./report-form";
import { postIntake } from "../../lib/intake";

vi.mock("../../lib/intake", () => ({ postIntake: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

function setup() {
  return render(<PatientJourney learning={<section><h3>训练计划与视频</h3><p>视频待添加</p></section>}
    feedback={<PatientReportForm initialReports={[]} />} />);
}

it("shows one current step and supports previous, next and direct feedback navigation", () => {
  setup();
  expect(screen.getByRole("button", { name: "1. 学习" }).getAttribute("aria-current")).toBe("step");
  expect((screen.getByRole("button", { name: "上一步" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "查看准备 →" }));
  expect(screen.getByRole("heading", { name: "准备 · 摄像头与环境" })).toBe(document.activeElement);
  expect(screen.getAllByRole("region")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "上一步" }));
  expect(screen.getByRole("heading", { name: "学习 · 训练计划与视频" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  expect(screen.getByRole("heading", { name: "新增本人记录" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "返回学习" }));
  expect(screen.getByText("视频待添加")).toBeTruthy();
  expect(postIntake).not.toHaveBeenCalled();
});

it("keeps unsaved feedback when browsing other steps, without writing a record", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  fireEvent.change(screen.getByLabelText("发生时间（北京时间）"), { target: { value: "2026-11-25T10:00" } });
  fireEvent.change(screen.getByLabelText("实际训练情况"), { target: { value: "performed" } });
  fireEvent.change(screen.getByLabelText("实际时长（分钟，可留空表示未知）"), { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "1. 学习" }));
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  expect((screen.getByLabelText("发生时间（北京时间）") as HTMLInputElement).value).toBe("2026-11-25T10:00");
  expect((screen.getByLabelText("实际时长（分钟，可留空表示未知）") as HTMLInputElement).value).toBe("10");
  expect(postIntake).not.toHaveBeenCalled();
});

it("requires user action to open the camera and keeps training unavailable", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "2. 准备" }));
  expect(screen.getByText("摄像头尚未打开")).toBeTruthy();
  expect((screen.getByRole("button", { name: "关闭摄像头" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "查看训练 →" }));
  expect((screen.getByRole("button", { name: "开始训练（待接入）" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("heading", { name: "训练尚未开始" })).toBeTruthy();
  expect(postIntake).not.toHaveBeenCalled();
});

const teaching = [{ id: "teaching-01", title: "起势", duration_seconds: 10 }];
function withTeaching() {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  return render(<PatientJourney localVideos={teaching} learning={<p>任务内容</p>}
    feedback={<PatientReportForm initialReports={[]} />} />);
}
it("skips unavailable teaching without opening the camera or writing training", () => {
  const camera = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: camera } });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "跳过教学，进入准备 →" }));
  expect(screen.getByRole("heading", { name: "准备 · 摄像头与环境" })).toBe(document.activeElement);
  expect(camera).not.toHaveBeenCalled(); expect(postIntake).not.toHaveBeenCalled();
});
it("advances on the selected clip end while preserving a separate unsaved feedback draft", () => {
  withTeaching();
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  fireEvent.change(screen.getByLabelText("发生时间（北京时间）"), { target: { value: "2026-12-08T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "1. 学习" }));
  fireEvent.ended(screen.getByLabelText("起势教学视频"));
  expect(screen.getByRole("heading", { name: "准备 · 摄像头与环境" })).toBe(document.activeElement);
  expect(screen.getByText("摄像头尚未打开")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));
  expect((screen.getByLabelText("发生时间（北京时间）") as HTMLInputElement).value).toBe("2026-12-08T10:00");
  expect(postIntake).not.toHaveBeenCalled();
});
it("lets the patient disable automatic advancement and still skip manually", () => {
  withTeaching();
  fireEvent.click(screen.getByLabelText("教学播放结束后自动进入准备"));
  fireEvent.ended(screen.getByLabelText("起势教学视频"));
  expect(screen.getByRole("button", { name: "1. 学习" }).getAttribute("aria-current")).toBe("step");
  fireEvent.click(screen.getByRole("button", { name: "跳过教学，进入准备 →" }));
  expect(screen.getByRole("button", { name: "2. 准备" }).getAttribute("aria-current")).toBe("step");
});
it("ignores late video end events on another step and after a load failure", () => {
  withTeaching(); const video = screen.getByLabelText("起势教学视频");
  fireEvent.error(video);fireEvent.ended(video);
  expect(screen.getByRole("button", { name: "1. 学习" }).getAttribute("aria-current")).toBe("step");
  fireEvent.click(screen.getByRole("button", { name: "4. 反馈" }));fireEvent.ended(video);
  expect(screen.getByRole("button", { name: "4. 反馈" }).getAttribute("aria-current")).toBe("step");
});
