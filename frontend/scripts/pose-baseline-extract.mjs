// Product-parity frozen baseline: runs the web lab's exact sampling loop (tasks-vision, seek to
// min(duration, i / hz), detectForVideo, new landmarker per clip) in headless Chrome and writes the
// same JSON schema as ml/taichi_pose/extract.py. Private research data only; never commit output.
//
//   node scripts/pose-baseline-extract.mjs --inventory <keypoints>/inventory.json \
//     --videos <video dir> --out <dir> [--clips V05,V08] [--hz 10] [--delegate CPU] [--chrome <exe>]
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, index, all) => (
  value.startsWith("--") ? [...pairs, [value.slice(2), all[index + 1]]] : pairs), []));
const hz = Number(args.hz ?? 10);
const delegate = args.delegate ?? "CPU";
const chromePath = args.chrome ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const inventory = JSON.parse(readFileSync(args.inventory, "utf8")).clips;
const wanted = args.clips ? new Set(args.clips.split(",")) : null;
const modelPath = path.join(frontend, "vendor", "pose_landmarker_full.task");
const tasksVision = path.join(frontend, "node_modules", "@mediapipe", "tasks-vision");
const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

const page = `<!doctype html><meta charset="utf-8"><body><script type="module">
import { FilesetResolver, PoseLandmarker } from "/tv/vision_bundle.mjs";
const point = (p) => [p.x, p.y, p.z, p.visibility ?? null, p.presence ?? null];
window.runClip = async (url, hz, delegate) => {
  const vision = await FilesetResolver.forVisionTasks("/tv/wasm");
  const landmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: "/model.task", delegate }, runningMode: "VIDEO", numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  const video = document.createElement("video");
  video.muted = true; video.preload = "auto"; video.src = url; document.body.append(video);
  await new Promise((resolve, reject) => { video.addEventListener("loadeddata", resolve, { once: true });
    video.addEventListener("error", () => reject(new Error("video error")), { once: true }); });
  const duration = video.duration;
  const count = Math.floor(duration * hz) + 1;
  const frames = [];
  for (let index = 0; index < count; index += 1) {
    const seconds = Math.min(duration, index / hz);
    if (Math.abs(video.currentTime - seconds) > 0.001) {
      const seeked = new Promise((resolve) => video.addEventListener("seeked", resolve, { once: true }));
      video.currentTime = seconds;
      await seeked;
    }
    const timestampMs = seconds * 1000;
    const result = landmarker.detectForVideo(video, timestampMs);
    const image = result.landmarks?.[0];
    const world = result.worldLandmarks?.[0];
    const detected = Boolean(image && world && image.length === 33 && world.length === 33);
    frames.push({ sample_index: index, timestamp_ms: timestampMs, detected,
      image_landmarks: detected ? image.map(point) : null,
      world_landmarks: detected ? world.map(point) : null });
  }
  landmarker.close(); video.remove();
  return { duration, width: video.videoWidth, height: video.videoHeight, frames };
};
window.ready = true;
</script>`;

const types = { ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm" };
const server = http.createServer((request, response) => {
  const url = decodeURIComponent(new URL(request.url, "http://x").pathname);
  let file = null;
  if (url === "/") { response.writeHead(200, { "content-type": "text/html" }); response.end(page); return; }
  if (url === "/model.task") file = modelPath;
  else if (url.startsWith("/tv/")) {
    const resolved = path.resolve(tasksVision, url.slice(4));
    if (resolved.startsWith(tasksVision + path.sep)) file = resolved;
  } else if (url.startsWith("/video/")) {
    const clip = inventory.find((row) => `/video/${row.clip_id}.mp4` === url);
    if (clip) file = path.join(args.videos, clip.file);
  }
  if (!file) {
    response.writeHead(404); response.end(); return;
  }
  const size = statSync(file).size;
  const type = types[path.extname(file)] ?? (url.startsWith("/video/") ? "video/mp4" : "application/octet-stream");
  const range = /bytes=(\d*)-(\d*)/.exec(request.headers.range ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Number(range[2]) : size - 1;
    response.writeHead(206, { "content-type": type, "accept-ranges": "bytes",
      "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    createReadStream(file, { start, end }).pipe(response);
  } else {
    response.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": size });
    createReadStream(file).pipe(response);
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const tab = await browser.newPage();
await tab.goto(origin);
await tab.waitForFunction(() => window.ready === true);
const provenance = {
  model: { variant: "MediaPipe Pose Landmarker Full float16 v1", file: path.basename(modelPath), sha256: sha256(modelPath) },
  runtime: { browser: `Chrome ${browser.version()} headless`, tasks_vision: JSON.parse(readFileSync(path.join(tasksVision, "package.json"), "utf8")).version,
    node: process.version, delegate },
  options: { running_mode: "VIDEO", num_poses: 1, min_pose_detection_confidence: 0.5, min_pose_presence_confidence: 0.5, min_tracking_confidence: 0.5 },
  tracking_reset: "new landmarker per clip",
  script: "frontend/scripts/pose-baseline-extract.mjs", script_sha256: sha256(fileURLToPath(import.meta.url)),
  sampling: { hz, grid: "web lab loop: seek to min(duration, i/hz), wait for seeked, detectForVideo(video, seconds*1000)" },
};
mkdirSync(args.out, { recursive: true });
for (const clip of inventory) {
  if (wanted && !wanted.has(clip.clip_id)) continue;
  const result = await tab.evaluate(([url, rate, mode]) => window.runClip(url, rate, mode), [`/video/${clip.clip_id}.mp4`, hz, delegate]);
  const payload = {
    schema_version: "taichi-pose-keypoints-v1", clip, provenance,
    video: { duration_s: result.duration, width: result.width, height: result.height },
    landmark_fields: ["x", "y", "z", "visibility", "presence"],
    coordinate_notice: "image: x,y normalised to frame width/height (y down); world: metres, hip-centred model space, uncalibrated single camera",
    frames: result.frames,
  };
  writeFileSync(path.join(args.out, `${clip.clip_id}_${hz}hz.json`), `${JSON.stringify(payload)}\n`);
  console.error(`${clip.clip_id} ${hz}Hz samples=${result.frames.length} detected=${result.frames.filter((f) => f.detected).length}`);
}
await browser.close();
server.close();
