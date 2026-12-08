"use client";

import { useMemo, useState } from "react";
import {
  DEFAULT_POSE_PROCESSING,
  poseProcessingJson,
  processPoseFrames,
  summarizePoseProcessing,
  type PoseFrame,
  type PoseProcessingOptions,
} from "./pose-analysis";

const PART_LABELS = { mirror: "整体左右镜像", legs: "下肢", arms: "上肢" } as const;

export default function PoseProcessingPanel({ frames, width, height, sampleHz, onExport }: {
  frames: PoseFrame[];
  width: number;
  height: number;
  sampleHz: number;
  onExport: (json: string) => void;
}) {
  const [options, setOptions] = useState<PoseProcessingOptions>(DEFAULT_POSE_PROCESSING);
  const enabled = options.lrContinuityGuard || options.peakPreservingAngleFilter;
  const processed = useMemo(
    () => (enabled ? processPoseFrames(frames, { width, height, sampleHz }, options) : null),
    [enabled, frames, width, height, sampleHz, options],
  );
  const summary = processed ? summarizePoseProcessing(processed) : null;
  return <div role="region" aria-labelledby="pose-processing-heading">
    <h3 id="pose-processing-heading">候选后处理（实验，默认关闭）</h3>
    <p className="note">开启后另行生成候选结果，上方原始角度、曲线和导出保持不变。左右互换与滤波效果只在合成注入数据上验证，真实视频准确性未验证，需人工复核。</p>
    <label>
      <input type="checkbox" checked={options.lrContinuityGuard}
        onChange={(event) => setOptions({ ...options, lrContinuityGuard: event.target.checked })} />
      左右连续性校验（标记疑似左右互换；无法判断时置为未知）
    </label>
    <label>
      <input type="checkbox" checked={options.peakPreservingAngleFilter}
        onChange={(event) => setOptions({ ...options, peakPreservingAngleFilter: event.target.checked })} />
      保峰角度滤波（二维未佐证的单点突跳置为未知，再做局部平滑）
    </label>
    {processed && summary ? <>
      {summary.guard ? <ul aria-label="左右连续性候选标记">
        {(Object.keys(PART_LABELS) as Array<keyof typeof PART_LABELS>).map((part) => <li key={part}>
          {PART_LABELS[part]}：候选互换 {summary.guard![part].swap} 帧，无法判断 {summary.guard![part].unresolved} 帧，
          长时互换待复核 {summary.guard![part].review_long_swap} 帧
        </li>)}
      </ul> : null}
      {summary.filterRejected !== null ? <p role="status">
        滤波：置为未知 {summary.filterRejected} 个关节采样，二维佐证保留 {summary.filterKeptCorroborated} 个。
      </p> : null}
      <button type="button" onClick={() => onExport(poseProcessingJson(processed))}>导出候选处理 JSON</button>
    </> : null}
  </div>;
}
