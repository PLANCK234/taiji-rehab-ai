"use client";

import { useEffect, useRef } from "react";
import type { PatientPoseCounts } from "../../lib/patient-reports";
import styles from "./training-analysis.module.css";

export function trainingAnalysis(counts: PatientPoseCounts) {
  const { sample_count: total, detected_count: detected, framing_check_pass_count: framed } = counts;
  const valid = [total, detected, framed].every((n) => Number.isSafeInteger(n) && n >= 0)
    && framed <= detected && detected <= total;
  if (!valid) return { valid, title: "分析数据暂不可用", tip: "可以返回准备重新检测，反馈仍可独立填写。" };
  if (!total) return { valid, title: "本次没有可分析的采样", tip: "重新打开摄像头，确认画面出现后再开始任务。" };
  if (!detected) return { valid, title: "本次未检出人体", tip: "调整摄像头方向与光线，让头部、双手和双脚进入画面后再试。" };
  if (!framed) return { valid, title: "本次未获得取景检查通过的采样", tip: "返回准备调整手机位置，尽量减少遮挡，再重新检测。" };
  if (framed < total) return { valid, title: "部分采样未通过取景检查", tip: "保持设备稳定，让身体持续留在画面中，并尽量减少遮挡。" };
  return { valid, title: "已获得取景检查通过的采样", tip: "本次取景信息已列在下方，可以继续填写实际训练情况和不适记录。" };
}

export default function TrainingAnalysis({ counts, headingId, saved = false, onPrepare, onFeedback, focusOnMount = false }: {
  counts: PatientPoseCounts;
  headingId: string;
  saved?: boolean;
  onPrepare?: () => void;
  onFeedback?: () => void;
  focusOnMount?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusOnMount) heading.current?.focus(); }, [focusOnMount]);
  const analysis = trainingAnalysis(counts);
  const usable = analysis.valid && counts.sample_count > 0;
  return <section className={styles.panel} aria-labelledby={headingId}>
    <p className={styles.eyebrow}>最近一次结束的结果</p>
    <h3 id={headingId} ref={heading} tabIndex={-1}>训练后取景分析</h3>
    <p className={styles.result}>{analysis.title}</p>
    <dl className={styles.metrics}>
      <div><dt>采样次数</dt><dd>{analysis.valid ? counts.sample_count : "未知"}</dd></div>
      <div><dt>人体检出／采样</dt><dd>{usable ? `${counts.detected_count} / ${counts.sample_count}` : "无法计算"}</dd></div>
      <div><dt>取景通过／采样</dt><dd>{usable ? `${counts.framing_check_pass_count} / ${counts.sample_count}` : "无法计算"}</dd></div>
    </dl>
    <h4>下一步提示</h4>
    <p>{analysis.tip}</p>
    <p className="note">这些数值描述摄像头取景与人体检出，不代表动作得分或训练完成度。动作评分和个体化训练建议尚未接入。</p>
    {saved ? <p className="note">本次摘要已随反馈保存。</p> : <p className="note">{usable
      ? "此处结果仅保留在当前页面；如需保存，可在反馈中主动关联任务并勾选提交摘要。"
      : "本次没有可提交的姿态摘要，仍可独立记录实际训练情况。"}</p>}
    <div className="button-row">
      {onPrepare ? <button type="button" className={styles.secondary} onClick={onPrepare}>重新检查取景</button> : null}
      {onFeedback ? <button type="button" onClick={onFeedback}>继续填写反馈</button> : null}
    </div>
  </section>;
}
