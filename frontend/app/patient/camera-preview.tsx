"use client";

import { useState, type RefObject } from "react";
import { useLocalCamera } from "./use-local-camera";
import { usePreparationFraming } from "./use-preparation-framing";
import { framingMessages } from "./preparation-framing";
import PreparationSpeech from "./preparation-speech";
import styles from "./camera-preview.module.css";

type PreviewProps = { framingEnabled?: boolean; camera?: ReturnType<typeof useLocalCamera>;
  mirrored?: boolean; onMirrorChange?: (mirrored: boolean) => void; keepForTraining?: boolean };

export default function CameraPreview(props: PreviewProps) {
  return props.camera ? <CameraPreviewView {...props} camera={props.camera} /> : <StandalonePreview {...props} />;
}
function StandalonePreview(props: PreviewProps) {
  const camera = useLocalCamera();
  return <CameraPreviewView {...props} camera={camera} />;
}
function CameraPreviewView({ framingEnabled = false, camera, mirrored: controlledMirror, onMirrorChange, keepForTraining = false }:
  PreviewProps & { camera: ReturnType<typeof useLocalCamera> }) {
  const { videoRef, state, message, start, stop } = camera;
  const [localMirror, setLocalMirror] = useState(false);
  const mirrored = controlledMirror ?? localMirror;
  const opening = state === "requesting";
  const ready = state === "ready";
  const needsRetry = state === "error" || state === "interrupted";

  return <div className={styles.preview}>
    <h3>摄像头预览</h3>
    <p className="note">仅在本机查看画面，不录制、不上传，也不使用麦克风。点击打开后，请在浏览器提示中自行选择是否允许。</p>
    <div className={styles.frame}>
      <video ref={videoRef} muted playsInline aria-label="本机摄像头预览" className={ready ? styles.visible : styles.waiting} style={{ transform: mirrored ? "scaleX(-1)" : "none" }} />
      {framingEnabled && ready ? <div className={styles.sides} aria-hidden="true">
        <span><b>←</b><strong>左侧</strong></span>
        <span><b>→</b><strong>右侧</strong></span>
      </div> : null}
      {!ready ? <div className={styles.placeholder} aria-hidden="true">
        <span>{opening ? "等待摄像头权限或画面…" : "画面将在这里显示"}</span>
      </div> : null}
    </div>
    <p role="status" className={styles.status}>{ready ? "摄像头已打开 · 仅本机预览" : opening ? "正在请求摄像头。若未出现弹窗，请查看地址栏的权限提示；也可以取消等待。" : state === "closed" ? "摄像头已关闭。若之前的权限提示仍在，可关闭或拒绝它。" : needsRetry ? "摄像头未连接" : "摄像头尚未打开"}</p>
    {message ? <>
      <p role="alert">{message}</p>
      <details><summary>如何恢复摄像头</summary>
        <p>若权限被拒绝，请检查当前网站和设备的摄像头权限；若被占用，请先关闭其他使用摄像头的应用。调整后返回本页，点击“重试打开摄像头”。</p>
        <p>不需要刷新页面；刷新会丢失尚未保存的反馈。重新打开只恢复预览，不会开始训练。</p>
      </details>
    </> : null}
    <div className="button-row">
      <button type="button" disabled={opening || ready} onClick={start}>{needsRetry ? "重试打开摄像头" : opening ? "正在打开…" : "打开摄像头"}</button>
      <button type="button" className={styles.close} disabled={!opening && !ready} onClick={stop}>{opening ? "取消等待" : "关闭摄像头"}</button>
    </div>
    <p className="note">{keepForTraining
      ? "进入训练时会沿用当前画面；离开训练、返回学习、前往反馈或切到其他标签页时会停止摄像头，返回后需手动重新打开。"
      : "切换步骤、离开页面或切到其他浏览器标签页时会停止预览，返回后需手动重新打开。"}</p>
    {framingEnabled ? <>
      <label className={styles.mirror}><input type="checkbox" checked={mirrored} onChange={(e) => {
        setLocalMirror(e.target.checked); onMirrorChange?.(e.target.checked);
      }} />镜像预览</label>
      <p className="note">左右按预览画面的标记判断。调整时观察自己在画面中的位置；切换镜像后会重新检测。距离提示仅根据画面占比估计。</p>
      <h4>入镜检测</h4>
      {ready ? <PreparationDetection videoRef={videoRef} mirrored={mirrored} /> : <p role="status">打开摄像头后进行本机入镜检测。</p>}
      <p className="note">仅检查可见关键点，不能保证完整身体范围、动作正确或训练安全。检测结果不计入训练摘要；继续训练需手动操作。</p>
    </> : <p className="note">入镜检测未启用；当前仅供本机预览，不判断取景或动作是否正确。</p>}
  </div>;
}

function PreparationDetection({ videoRef, mirrored }: { videoRef: RefObject<HTMLVideoElement | null>; mirrored: boolean }) {
  const { detection, retry } = usePreparationFraming(videoRef, true, mirrored);
  const text = detection.phase === "loading" || detection.phase === "idle" ? "正在加载本地检测模型…"
    : detection.phase === "error" ? "入镜检测暂不可用，可能加载超时或运行失败；摄像头预览仍可使用。请检查网络后重试检测，或手动继续。"
      : framingMessages[detection.framing];
  return <>
    <p role="status">{text}</p>
    <PreparationSpeech text={text} />
    {detection.phase === "error" ? <button type="button" onClick={retry}>重试入镜检测</button> : null}
  </>;
}
