# 微信小程序（DEMO-V2-72 首版已实现，合成数据）

目标调整（2026-12-08）：先做**患者端**手机流程（与 Web 患者四步“学习/准备/训练/反馈”对应），工作人员账号在小程序内只读查看“今日对象”；录入评估、发布、复核、导出仍在 Web 端。代码在 [`miniprogram/`](../../miniprogram/README.md)，鉴权与边界见 [ADR-0032](../decisions/0032-miniprogram-bearer-tokens.md)。

## 已实现

| 小程序页面 | 数据来源 | 说明 |
|---|---|---|
| 登录 | `POST /auth/token` | 账号密码换 1 h access + 14 d 轮换 refresh；需勾选隐私说明；错误中文提示 |
| 今日训练（Tab 训练） | `GET /me/overview` | 参考图样式：等级印章与“当前X级”（仅取已发布方案 `functional_level`，否则“等级未设定”）、方案标题/说明、三格统计、开始跟练、今日动作组合、训练打卡 |
| 动作库 / 动作详情 | 患者：overview 中已发布动作与方案动作；工作人员：`GET /demo-actions` | 搜索、等级 Tab（工作人员）、左侧分类栏、两列卡片（有讲解才显示“讲解”角标）；详情含要领与教学视频状态 |
| 跟练 | 本机计时，不写服务器 | 大字当前动作、进度、暂停/继续、上/下一动作、页面内两步确认停止、`wx.setKeepScreenOn` |
| 训练反馈 | `POST /patient/reports`（幂等键） | 完成/未训练/缺失；时长留空=缺失；Borg RPE 6–20 滑块 + 锚点 + “未评估（缺失）”；难度；不适（有则必填说明）；失败可同键重试 |
| 记录（Tab 记录） | `GET /patient/reports` | 每条报告最新版本，缺失显示“缺失/—”，更正有标记 |
| 我的（Tab 我的） | 本机 | 账号/角色、隐私说明、开发用接口地址、页面内两步确认退出（服务端撤销 refresh family） |
| 今日对象（工作人员） | `GET /me/overview` | 只读：编号、Demo 等级印章、规则版本、最近运行状态与时间 |

### 未知值约定（不凭空生成）

参考图中的“10 分钟/次、RPE≤11、0% 完成率、极低/低强度”在本系统中**没有对应的已批准数据**，因此：

- “分钟/次”“建议 RPE 上限”只读取已发布研究方案快照中的剂量（`doses.duration` 单位分钟；名称或单位含 `rpe` 的剂量）；没有即显示“—”及“未设定”。
- 第三格显示“7 天内记录(次)”，是本人报告计数，**不是完成率**（ADR-0021）。
- 动作强度标签（极低/低）不显示；患者卡片显示“已发布动作/研究方案”来源标签。
- 教学视频：后端尚未提供审核后的视频，固定显示“教学视频待审核”。

## 后端改动（已完成，ADR-0032）

1. `POST /api/v1/auth/token`、`/auth/token/refresh`（轮换 + 重放检测撤销整组）、`/auth/token/revoke`；只存 SHA-256。
2. `current_auth` 接受 Cookie 会话或 `Authorization: Bearer`；**只有 Bearer 请求免 CSRF/Origin**；RBAC、对象范围、同意、幂等、审计不变。
3. `GET /api/v1/me/overview` 聚合只读接口：一次授权、一行审计。
4. 患者报告新增可选 `rpe`（6–20）与 `difficulty`（too_easy/suitable/too_hard），仅“完成”时允许。
5. 迁移 `0026_api_bearer_tokens`。

## 验证范围

`npm run check`（结构）、`npm run typecheck`（strict TS）、`npm test`（客户端刷新单飞、错误映射、幂等、展示逻辑）已在 Node 26 本机运行并纳入 CI 的 `miniprogram` 任务。**尚未在微信开发者工具或真机中运行**：WXML 渲染、WXSS 兼容性（如 `.btn[disabled]`、grid）、真机网络与 `setKeepScreenOn` 表现待人工验证。

## 待人工决策（见 OPEN_QUESTIONS Q-MP-01…04）

主体/类目资质（健康内容）、ICP 备案 HTTPS 合法域名与部署、用户隐私保护指引、微信登录（`wx.login`/openid）与研究账号绑定。

## AI 采集（二期，未实现）

- 方案 A（推荐先做）：小程序 `camera` 组件录制短视频 → 端上抽帧，使用 **VisionKit 人体关键点** 或 WebAssembly 版 MediaPipe 推理，只上传关键点 JSON，沿用 `POST /participants/{id}/pose-analyses` 的现有输入格式（33 点、时间戳从 0 递增）。
- 方案 B：web-view 内嵌现有 Web AI 页面（需同域 HTTPS 与摄像权限配置）。
- 无论哪种方案，原视频默认不上传；真实人员影像需先完成伦理与同意审批。

## 视觉

按用户提供的“今日太极训练”参考图采用蓝白配色（主色 `#1f6fff`、底色 `#f2f6fc`、白卡片大圆角、深色圆形“太极”图标、黄色等级标签、“讲解”角标），令牌在 `miniprogram/app.wxss`；与 Web 端新中式配色不同，属于有意的移动端风格选择。换算 `1px ≈ 2rpx`，触控高度 ≥ 88rpx。每个可点击元素都有按压态，按钮有 loading/disabled，状态有骨架/空/错误 + 重试。
