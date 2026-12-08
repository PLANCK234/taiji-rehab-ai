"use client";

import { useState, type ReactNode } from "react";
import PoseCamera from "../participants/[id]/pose-lab/pose-camera";
import type { PatientPoseCounts, PatientReport } from "../../lib/patient-reports";
import PatientReportForm from "./report-form";
import PatientJourney from "./journey";
import TrainingAnalysis, { trainingAnalysis } from "./training-analysis";
import type { TaskAction } from "./teaching-action-links";
import type { LocalTeachingVideo } from "./local-teaching";

export default function PatientTaskFeedback({ initialReports, publicationVersion, cameraEnabled, learning, taskActions = [], localVideos = [] }: {
  initialReports: PatientReport[] | null;
  learning: ReactNode;
  taskActions?: TaskAction[];
  localVideos?: LocalTeachingVideo[];
  publicationVersion?: number;
  cameraEnabled: boolean;
}) {
  const [summary, setSummary] = useState<{ version: number | undefined; counts: PatientPoseCounts; saved: boolean } | null>(null);
  const result = summary?.version === publicationVersion ? summary : null;
  const poseSummary = result && !result.saved && result.counts.sample_count > 0 && trainingAnalysis(result.counts).valid
    ? result.counts : null;
  return <PatientJourney framingEnabled={cameraEnabled} cameraScope={publicationVersion} taskActions={taskActions} learning={learning} localVideos={localVideos}
    training={cameraEnabled && publicationVersion !== undefined ? (active, showFeedback, prepared, showPreparation) => active ? <>
      <p>当前演示任务版本 {publicationVersion} · 动作：{taskActions.length ? taskActions.map((action) => action.title).join("、") : "未提供动作清单"}</p>
      <p className="note">以下摄像头功能仅用于合成流程演示，不提供训练指导。</p>
      <PoseCamera key={publicationVersion} allowSummaryExport={false} showSummaryDetails={false} taskVersion={publicationVersion}
        preparedStream={prepared?.stream ?? undefined} onPreparedStop={prepared?.stop} mirrored={prepared?.mirrored}
        onNextStep={result ? undefined : showFeedback} onTaskSummary={(counts) => setSummary(counts ? { version: publicationVersion, counts, saved: false } : null)} />
      {result ? <TrainingAnalysis counts={result.counts} saved={result.saved} headingId="training-analysis-heading"
        onPrepare={showPreparation} onFeedback={showFeedback} focusOnMount /> : null}
    </> : null : undefined}
    feedback={(showPreparation) => <>
      <div>{result ? <TrainingAnalysis counts={result.counts} saved={result.saved} headingId="feedback-analysis-heading"
        onPrepare={showPreparation} /> : null}</div>
      <PatientReportForm initialReports={initialReports} publicationVersion={publicationVersion}
      poseSummary={poseSummary} onPoseSummarySaved={(saved) => {
        setSummary((current) => current?.counts === saved ? { ...current, saved: true } : current);
      }} />
    </>} />;
}
