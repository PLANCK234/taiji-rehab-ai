# ADR-0032 小程序 Bearer 令牌、CSRF 边界与手机聚合接口

- 日期：2026-12-08
- 状态：采纳（合成数据 Demo；正式上线仍需部署/域名/安全评审，见 Q-MP-01…04）
- 编号说明：本分支最大为 0029，`main` 已到 0031；为避免再次重号取 0032。

## 背景

微信小程序 `wx.request` 不具备浏览器 Cookie 与同源语义，现有 `HttpOnly` 会话 + 双提交 CSRF 无法直接使用。小程序需要：账号密码换取短期凭证、后台静默续期、注销与失窃检测，并保持 RBAC、对象范围、同意门槛、幂等键和审计不变。

## 决策

1. **不透明令牌，仅存哈希**：`POST /api/v1/auth/token` 复用 Argon2 校验及与 `/auth/login` **同一**登录限流键（邮箱+来源 IP 的 HMAC），签发 1 小时 access（前缀 `tja_`）和 14 天 refresh（前缀 `tjr_`），均为 256 位随机值，`api_tokens` 只存 SHA-256。不使用 JWT：可即时撤销、无签名密钥轮换问题。
2. **轮换与重放检测**：`/auth/token/refresh` 对 refresh 行加 `FOR UPDATE`，每次使用即标记 `rotated_at` 并在同一 family 签发新对。已轮换的 refresh 再次出现视为失窃，整个 family（含仍有效的 access）撤销，审计 `token_refresh/reuse_detected`。并发双刷新由行锁串行化：一个成功，另一个触发重放检测（PG 集成测试覆盖）。旧 access 不在轮换时立即作废，自然过期（≤1 h）。
3. **撤销**：`/auth/token/revoke` 以 refresh 令牌撤销其 family，未知令牌同样 204 以免泄露有效性；Bearer 调用 `/auth/logout` 撤销当前 family。解绑患者、停用/改角色、Demo 改密统一调用 `revoke_user_credentials`，同时撤销 Cookie 会话和 Bearer 令牌。
4. **`current_auth` 二选一**：带 `Authorization` 头即只按 Bearer 校验，失败 401（`WWW-Authenticate: Bearer`），**绝不回退**到 Cookie；无该头才走原 Cookie 会话。
5. **仅 Bearer 免 CSRF/Origin**：`require_csrf` 对 Bearer 请求直接返回。理由：Bearer 不是浏览器自动附带的环境凭据，跨站页面既拿不到令牌，也无法在无 CORS 许可时附加 `Authorization` 头（后端未开启 CORS）。Cookie 请求的 Origin 与双提交 CSRF 校验逐字保持原样。令牌端点不读 Cookie，故不做 Origin 校验。
6. **聚合只读接口** `GET /api/v1/me/overview`：一次授权判定、一行审计（`read/overview`）。患者返回编号、同意状态、已发布卡片、当前已发布研究方案快照（复用抽出的 `published_patient_plan`）、教学视频状态（后端尚无已审视频，固定 `available=false`）、最近反馈、7 天内本人记录**计数**（不是完成率，遵循 ADR-0021）。工作人员（READ_ROLES）返回本人有范围的对象列表及 Demo 等级/最近运行状态；其他角色 403。未知一律 `null`。
7. **患者自评强度**：`demo_patient_report_revisions` 增加可空 `rpe`（Borg 6–20）与 `difficulty`（too_easy/suitable/too_hard），仅 `performed` 时允许；缺省即未知，不推断。旧客户端不受影响（字段缺省时不进入幂等哈希）。

## 迁移与回滚

`0026_api_bearer_tokens`：新建 `api_tokens` 及索引；为患者报告加两列与三条检查约束。降级：若任何报告存有 `rpe/difficulty` 则拒绝（自报事实不可静默丢弃）；否则删除两列并直接删除 `api_tokens`——令牌只是凭据，删除仅使小程序需重新登录。

## 取舍与风险

- 令牌保存在小程序 `wx.setStorageSync`（本地沙箱），丢机风险由 14 天上限、服务器撤销和重放检测缓解；未实现设备绑定。
- 未实现 `wx.login`/openid 绑定、微信手机号登录；见 Q-MP-04。
- 生产上线需备案 HTTPS 合法域名、主体类目资质与隐私指引（Q-MP-01…03），本 ADR 不改变部署审批。
