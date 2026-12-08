"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./journey.module.css";
import TeachingPlayer from "./teaching-player";
import type { LocalTeachingVideo } from "./local-teaching";
import type { TaskAction } from "./teaching-action-links";
import CameraPreview from "./camera-preview";
import { useLocalCamera } from "./use-local-camera";

export type PreparedCamera = { stream: MediaStream | null; stop: () => void; mirrored: boolean };

const steps = [
  { name: "学习", detail: "了解内容", title: "学习 · 训练计划与视频" },
  { name: "准备", detail: "检查取景", title: "准备 · 摄像头与环境" },
  { name: "训练", detail: "查看训练入口", title: "训练 · 等待功能接入" },
  { name: "反馈", detail: "记录与回顾", title: "反馈 · 训练与不适记录" },
];

export default function PatientJourney({ learning, feedback, training, framingEnabled = false, cameraScope, taskActions = [], localVideos = [] }: {
  learning: ReactNode;
  framingEnabled?: boolean;
  cameraScope?: number;
  feedback: ReactNode | ((showPreparation: () => void) => ReactNode);
  training?: (active: boolean, showFeedback: () => void, prepared?: PreparedCamera, showPreparation?: () => void) => ReactNode;
  localVideos?: LocalTeachingVideo[];
  taskActions?: TaskAction[];
}) {
  const [current, setCurrent] = useState(0);
  const [advanceAfterTeaching, setAdvanceAfterTeaching] = useState(true);
  const camera = useLocalCamera();
  const { state: cameraState, stop: stopCamera } = camera;
  const [mirrored, setMirrored] = useState(false);
  const keepCamera = framingEnabled && Boolean(training);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const firstRender = useRef(true);
  const previousScope = useRef(cameraScope);

  useEffect(() => {
    if (previousScope.current !== cameraScope) {
      previousScope.current = cameraScope;
      stopCamera();
    }
  }, [cameraScope, stopCamera]);

  useEffect(() => {
    if ((current !== 1 && cameraState === "requesting")
      || ((!keepCamera || (current !== 1 && current !== 2)) && cameraState === "ready")) stopCamera();
  }, [current, keepCamera, cameraState, stopCamera]);

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headings.current[current]?.focus();
  }, [current]);

  return <div className={styles.journey}>
    <div className={styles.intro}>
      <h2>四步体验</h2>
      <p>先了解内容，再查看准备和训练入口，最后记录反馈。也可以直接查看已有记录。</p>
      <p className="note">当前仅供合成流程演示。切换步骤不会开始训练，也不表示已完成训练。</p>
    </div>
    <nav aria-label="患者四步流程">
      <ol className={styles.steps}>
        {steps.map((step, index) => <li key={step.name}>
          <button type="button" aria-label={`${index + 1}. ${step.name}`} aria-current={current === index ? "step" : undefined}
            aria-controls={`patient-step-${index}`} onClick={() => setCurrent(index)}>
            <span className={styles.number} aria-hidden="true">{index + 1}</span>
            <span><strong>{step.name}</strong><small>{step.detail}</small></span>
          </button>
        </li>)}
      </ol>
    </nav>
    <p className={styles.position} role="status">第 {current + 1} 步，共 4 步 · 当前查看：{steps[current].name}</p>
    {steps.map((step, index) => <div key={step.name} id={`patient-step-${index}`}
      hidden={current !== index} role="region" aria-labelledby={`patient-step-title-${index}`}>
      <h2 className={styles.heading} id={`patient-step-title-${index}`} tabIndex={-1}
        ref={(element) => { headings.current[index] = element; }}>{index === 2 && training ? "训练 · 合成演示任务" : step.title}</h2>
      {index === 0 ? <>
        <div className="button-row">
          <button type="button" onClick={() => setCurrent(1)}>跳过教学，进入准备 →</button>
        </div>
        {localVideos.length > 0 ? <>
          <label><input type="checkbox" checked={advanceAfterTeaching}
            onChange={(event) => setAdvanceAfterTeaching(event.target.checked)} /> 教学播放结束后自动进入准备</label>
          <p className="note">当前选中片段播放结束后进入准备；不自动连播其他素材，也不会自动打开摄像头或开始训练。</p>
        </> : <p className="note">当前没有可播放的本机教学视频，可跳过教学进入准备。</p>}
        <TeachingPlayer key={cameraScope} taskActions={taskActions} videos={localVideos} active={current === 0}
          onEnded={() => { if (current === 0 && advanceAfterTeaching) setCurrent(1); }} />{learning}</> : index === 1 ? <section>
        <h3>取景准备</h3>
        <ul className={styles.checklist}>
          <li>将手机放稳，留意周围空间与光线。</li>
          <li>取景时让全身进入画面，避免遮挡。</li>
          <li>可以穿鞋，无需为了演示脱鞋。</li>
        </ul>
        {current === 1 ? <CameraPreview framingEnabled={framingEnabled}
          camera={keepCamera ? camera : undefined} keepForTraining={keepCamera}
          mirrored={mirrored} onMirrorChange={setMirrored} /> : null}
      </section> : index === 2 && training ? training(current === 2, () => setCurrent(3), keepCamera ? {
        stream: camera.state === "ready" ? camera.stream : null, stop: camera.stop, mirrored,
      } : undefined, () => setCurrent(1)) : index === 2 ? <section>
        <h3>训练尚未开始</h3>
        <p>训练任务和操作功能待接入，当前不能开始训练。姿态识别算法尚未接入。</p>
        <div className={styles.placeholder}>
          <strong>训练操作待接入</strong>
          <p>这里将提供开始、暂停、继续和结束入口；目前没有训练计时或完成结果。</p>
          <button type="button" disabled>开始训练（待接入）</button>
        </div>
        <p className="note">如需填写已经发生的合成演示记录，可直接前往反馈。</p>
      </section> : <>
        <p className="note">可记录独立事实；如有当前演示任务，可主动选择关联其版本。切换步骤会保留未提交内容；刷新或离开页面不会保留未提交内容。</p>
        {typeof feedback === "function" ? feedback(() => setCurrent(1)) : feedback}
      </>}
    </div>)}
    <div className={styles.navigation}>
      <button className={styles.secondary} type="button" disabled={current === 0}
        onClick={() => setCurrent(current - 1)}>上一步</button>
      {current < steps.length - 1 ? <button type="button" onClick={() => setCurrent(current + 1)}>
        查看{steps[current + 1].name} →
      </button> : <button className={styles.secondary} type="button" onClick={() => setCurrent(0)}>返回学习</button>}
    </div>
  </div>;
}
