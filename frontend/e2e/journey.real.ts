import { expect, test } from "@playwright/test";

test("patient four-step shell keeps drafts and never starts training on desktop or mobile", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "患者演示账号", exact: true }).click();
  await page.getByLabel("密码", { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "我的康复空间" })).toBeVisible();
  const writes: string[] = [];
  page.on("request", (request) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) writes.push(request.url());
  });
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "1. 学习", exact: true }).click();
    await expect(page.getByRole("button", { name: "1. 学习", exact: true })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("button", { name: "上一步", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "跳过教学，进入准备 →", exact: true }).click();
    await expect(page.getByRole("heading", { name: "准备 · 摄像头与环境" })).toBeFocused();
    await expect(page.getByText("摄像头尚未打开", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "关闭摄像头", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "查看训练 →", exact: true }).click();
    await expect(page.getByRole("button", { name: "开始训练（待接入）" })).toBeDisabled();
    await page.getByRole("button", { name: "查看反馈 →", exact: true }).click();
    await page.getByLabel("发生时间（北京时间）").fill("2026-11-25T10:00");
    await page.getByLabel("实际训练情况").selectOption("performed");
    await page.getByLabel("实际时长（分钟，可留空表示未知）").fill("10");
    await page.getByRole("button", { name: "上一步", exact: true }).click();
    await page.getByRole("button", { name: "4. 反馈", exact: true }).click();
    await expect(page.getByLabel("实际时长（分钟，可留空表示未知）")).toHaveValue("10");
    if (width === 390) {
      await page.evaluate(() => {
        Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
        window.dispatchEvent(new Event("offline"));
      });
      await expect(page.getByText(/浏览器提示网络已断开/)).toBeVisible();
      await page.evaluate(() => {
        Reflect.deleteProperty(navigator, "onLine");
        window.dispatchEvent(new Event("online"));
      });
      await expect(page.getByText(/浏览器提示网络已断开/)).toHaveCount(0);
      await expect(page.getByLabel("实际时长（分钟，可留空表示未知）")).toHaveValue("10");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole("button", { name: "返回学习", exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/patient-four-step-mobile.png`, fullPage: true });
  }
  const prompt = page.waitForEvent("dialog");
  const reload = page.reload();
  const dialog = await prompt;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.accept();
  await reload;
  await expect(page.getByRole("button", { name: "1. 学习", exact: true })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "4. 反馈", exact: true }).click();
  await expect(page.getByLabel("实际训练情况")).toHaveValue("unknown");
  expect(writes).toEqual([]);
});

test("preparation detects synthetic empty frames, retries the real model and never writes training", async ({ page }) => {
  const spoken: { text: string; local: boolean }[] = [];
  let cancelled = 0;
  await page.exposeFunction("recordSpeech", (text: string, local: boolean) => spoken.push({ text, local }));
  await page.exposeFunction("recordSpeechCancel", () => { cancelled++; });
  const blocked: string[] = [];
  const externalRequests: string[] = [];
  const externalResponses: string[] = [];
  await page.exposeFunction("reportBlockedConnection", (uri: string) => blocked.push(uri));
  await page.addInitScript(() => {
    const probe = window as unknown as {
      recordSpeech: (text: string, local: boolean) => Promise<void>; recordSpeechCancel: () => Promise<void>;
    };
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [
        { lang: "zh-CN", localService: false, name: "Synthetic cloud" },
        { lang: "zh-CN", localService: true, name: "Synthetic local" },
      ],
      speak: (u: SpeechSynthesisUtterance) => { void probe.recordSpeech(u.text, u.voice?.localService === true); },
      cancel: () => { void probe.recordSpeechCancel(); },
    });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class {
      text: string; constructor(text: string) { this.text = text; }
    } });
    document.addEventListener("securitypolicyviolation", (event) => {
      if (event.effectiveDirective === "connect-src") {
        void (window as unknown as { reportBlockedConnection: (uri: string) => Promise<void> }).reportBlockedConnection(event.blockedURI);
      }
    });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      const canvas = document.createElement("canvas");canvas.width = 320;canvas.height = 240;
      const context = canvas.getContext("2d")!;
      const draw = () => { context.fillStyle = "black"; context.fillRect(0, 0, 320, 240); };
      draw();const stream = canvas.captureStream(10);const timer = window.setInterval(draw, 100);
      const track = stream.getVideoTracks()[0];const stop = track.stop.bind(track);
      track.stop = () => { clearInterval(timer);stop(); };return stream;
    } });
  });
  const loginDocument = await page.goto("/login");
  expect(loginDocument?.headers()["content-security-policy"]).toContain("connect-src 'self'");
  await page.getByRole("button", { name: "患者演示账号", exact: true }).click();
  await page.getByLabel("密码", { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await page.getByRole("button", { name: "2. 准备", exact: true }).click();
  const writes: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on("request", (r) => {
    if (!r.url().startsWith("http")) return;
    if (new URL(r.url()).origin !== origin) externalRequests.push(r.url());
    else if (["POST", "PUT", "PATCH", "DELETE"].includes(r.method())) writes.push(r.url());
  });
  page.on("response", (r) => { if (r.url().startsWith("http") && new URL(r.url()).origin !== origin) externalResponses.push(r.url()); });
  const model = "**/pose-assets/pose_landmarker_full.task";
  await page.route(model, (route) => route.abort());
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let first = true;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: (constraints: MediaStreamConstraints) => {
      if (first) { first = false; return Promise.reject(new DOMException("Synthetic denial", "NotAllowedError")); }
      return original(constraints);
    } });
  });
  await page.getByRole("button", { name: "打开摄像头", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "未获得摄像头权限" })).toBeVisible();
  await page.getByText("如何恢复摄像头", { exact: true }).click();
  await expect(page.getByText(/不需要刷新页面/)).toBeVisible();
  await page.getByRole("button", { name: "重试打开摄像头", exact: true }).click();
  await expect(page.getByRole("button", { name: "重试入镜检测", exact: true })).toBeVisible({ timeout: 25_000 });
  const track = await page.getByLabel("本机摄像头预览").evaluateHandle((v: HTMLVideoElement) => (v.srcObject as MediaStream).getVideoTracks()[0]);
  expect(await track.evaluate((t) => t.readyState)).toBe("live");
  await page.unroute(model);
  await page.getByRole("button", { name: "重试入镜检测", exact: true }).click();
  await expect(page.getByText("暂未识别到人体，请检查摄像头方向和光线。", { exact: true })).toBeVisible({ timeout: 25_000 });
  const preview = page.getByLabel("本机摄像头预览");
  await expect(preview).toHaveCSS("transform", "none");
  await expect(page.getByText("左侧", { exact: true })).toBeVisible();
  await expect(page.getByText("右侧", { exact: true })).toBeVisible();
  const cameraFrame = preview.locator("..");
  async function checkSideLabels(minimumFont: number) {
    const frame = await cameraFrame.boundingBox();
    const left = page.getByText("左侧", { exact: true });
    const right = page.getByText("右侧", { exact: true });
    const l = await left.locator("..").boundingBox(), r = await right.locator("..").boundingBox();
    expect(frame && l && r).toBeTruthy();
    expect(await left.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(minimumFont);
    expect(Math.abs(l!.y + l!.height / 2 - (frame!.y + frame!.height / 2))).toBeLessThan(30);
    expect(l!.x - frame!.x).toBeLessThan(frame!.width * 0.15);
    expect(frame!.x + frame!.width - r!.x - r!.width).toBeLessThan(frame!.width * 0.15);
    expect(r!.x - l!.x - l!.width).toBeGreaterThan(frame!.width * 0.35);
  }
  await checkSideLabels(32);
  await cameraFrame.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/preparation-labels-desktop.png` });
  await page.getByLabel("镜像预览", { exact: true }).check();
  await expect(preview).toHaveCSS("transform", "matrix(-1, 0, 0, 1, 0, 0)");
  await expect(page.getByText("暂未识别到人体，请检查摄像头方向和光线。", { exact: true })).toBeVisible({ timeout: 25_000 });
  expect(await track.evaluate((t) => t.readyState)).toBe("live");
  expect(spoken).toEqual([]);
  await page.getByRole("button", { name: "开启语音提示", exact: true }).click();
  await expect.poll(() => spoken.length).toBe(1);
  expect(spoken[0]).toEqual({ text: "暂未识别到人体，请检查摄像头方向和光线。", local: true });
  await page.getByRole("button", { name: "重播当前提示", exact: true }).click();
  await expect.poll(() => spoken.length).toBe(2);
  await page.getByRole("button", { name: "关闭语音提示", exact: true }).click();
  await expect(page.getByRole("button", { name: "重播当前提示", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "开启语音提示", exact: true }).click();
  await expect.poll(() => spoken.length).toBe(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await checkSideLabels(24);
  await cameraFrame.screenshot({ path: `${process.env.E2E_OUTPUT_DIR}/preparation-labels-mobile.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "3. 训练", exact: true }).click();
  expect(await track.evaluate((t) => t.readyState)).toBe("ended");await track.dispose();
  await expect.poll(() => cancelled).toBeGreaterThanOrEqual(3);
  expect(spoken.every((u) => u.local)).toBe(true);
  await page.getByRole("button", { name: "2. 准备", exact: true }).click();
  await expect(page.getByText("摄像头尚未打开", { exact: true })).toBeVisible();
  await expect(page.getByText("打开摄像头后进行本机入镜检测。", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
  expect(externalResponses).toEqual([]);
  for (const url of externalRequests) expect(blocked.some((uri) => url.startsWith(uri))).toBe(true);
});
