# 太极康复 · 微信小程序（合成数据 Demo）

原生微信小程序 + TypeScript，不依赖第三方 UI 库。患者优先：登录 → 今日训练 → 动作库/详情 → 跟练 → 训练反馈 → 记录；工作人员账号只读查看“今日对象”。后端鉴权见 [ADR-0032](../docs/decisions/0032-miniprogram-bearer-tokens.md)，方案见 [MINIPROGRAM_PLAN](../docs/product/MINIPROGRAM_PLAN.md)。

> 仅限合成数据账号。不要录入真实姓名、身份证号、电话等可识别信息。小程序内容不是临床处方。

## 目录

```
miniprogram/
  app.json / app.ts / app.wxss   页面、TabBar（训练/记录/我的）、设计令牌（参考图蓝白配色，1px≈2rpx，触控≥88rpx）
  api/        client.ts（Bearer 拦截、401 单飞刷新、幂等键、错误映射）· errors.ts · types.ts · index.ts（wx 绑定与接口）· config.ts（API_BASE）
  utils/      view-model.ts（纯展示逻辑，未知=“—/未设定/缺失”）· feedback-form.ts · session.ts · ui.ts
  components/ card · chip · grade-seal · flow-steps · action-card · stat-tile · empty-state
  pages/      login · today · library · action · run · feedback · records · mine · privacy
  tests/      Node 单元测试（wx 以注入方式替身）
  scripts/check.mjs  静态结构检查
```

## 本地运行（微信开发者工具）

1. 启动后端（任选其一，见仓库根 `README.md`）：
   - Docker：`docker compose --env-file .env -f infra/compose.yaml up`，再运行 `seed_demo`、`seed_demo_actions`。
   - 本机：`cd backend && uv sync && uv run alembic upgrade head && uv run uvicorn app.main:app --reload`（需 `APP_ENV=local`、`ALLOW_SYNTHETIC_ONLY=true`、`SESSION_SECRET`、`DATABASE_URL`）。
   - 新迁移 `0026_api_bearer_tokens` 需先 `alembic upgrade head`。
2. 打开微信开发者工具 → 导入项目 → 目录选 `miniprogram/`，AppID 使用测试号或保留 `touristappid`（游客模式，部分能力受限）。
3. `project.config.json` 已设置 `urlCheck:false`（等同“详情 → 本地设置 → 不校验合法域名…”）并启用 `useCompilerPlugins: ["typescript"]`。
4. 默认接口地址 `http://127.0.0.1:8000`（`api/config.ts` 的 `DEFAULT_API_BASE`）。模拟器可直接访问本机。
   **真机预览**：手机无法访问 127.0.0.1。在“我的 → 接口地址（开发调试）”填电脑局域网地址（如 `http://192.168.1.20:8000`），并让后端监听该地址（`uvicorn --host 0.0.0.0`，注意 compose 默认只绑定 127.0.0.1）。仅在可信局域网内使用。
5. 用 `seed_demo` 生成的合成账号登录：患者 `demo-patient@example.org`，工作人员 `demo-clinician-a@example.org`（分析员 `demo-analyst@example.org` 无对象读取权限，会显示无权限）（密码为 `.env` 中的 `DEMO_PASSWORD`）。患者需在 Web 端完成合成同意、绑定和发布后才会看到训练任务。

## 正式发布前（需人工决策，见 `docs/OPEN_QUESTIONS.md` Q-MP-01…04）

- 后端必须部署在**已 ICP 备案的 HTTPS 域名**，并在小程序后台配置为 request 合法域名；`urlCheck` 必须恢复为 `true`。
- 健康/医疗类内容需确认小程序**主体与服务类目资质**；需在后台填写《用户隐私保护指引》（当前 `pages/privacy` 为演示版文本）。
- 替换 `appid`；当前未实现 `wx.login`/openid 绑定。

## 命令（Node ≥ 22.18，本仓库验证用 Node 26）

```bash
cd miniprogram
npm install          # 仅安装 typescript、miniprogram-api-typings、@types/node（开发依赖）
npm run check        # 页面四件套、JSON 解析、组件路径、禁止 wx.showModal、按钮 hover-class
npm run typecheck    # tsc --noEmit（strict）
npm test             # node:test + Node 内置 TS 类型擦除；wx 以替身注入
npm run verify       # 以上三项
```

未包含 `miniprogram-ci` 或开发者工具 CLI；**WXML/WXSS 渲染、真机表现尚未在微信开发者工具中验证**，以上命令只覆盖结构、类型与客户端逻辑。

## 交互约定

- 每次点击都有反馈：`hover-class="pressed"` 按压态、按钮 `loading` + `disabled`、成功/失败 toast、骨架屏、空状态与“重新加载”。
- 关键确认（停止训练、退出登录）使用页面内两步确认，不使用 `wx.showModal`（`check.mjs` 强制）。
- 跟练期间 `wx.setKeepScreenOn`；离开页面自动恢复。
- 反馈提交每个不同内容生成一个幂等键，网络失败可原样重试且不会重复记录；改动内容后自动换新键。
- 未知一律显示“—/未设定/缺失”：RPE 上限、每次分钟数只取自已发布方案的剂量；“7 天内记录(次)”是本人记录计数，**不是完成率**。
