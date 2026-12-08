# 开发会话日志（仅追加）

新会话在文件末尾追加：UTC 日期与 Task ID、目标、完成、决策、测试、commit/PR、遗留问题。不要覆盖旧记录，也不要写入聊天全文或敏感数据。

## 2026-10-30 UTC · S0-01/S0-02/S0-03/S0-04

- 目标：从文档仓库建立可运行的合成数据工程骨架与跨会话交接。
- 完成：Next.js 健康页、FastAPI `/health`/`/ready`、PostgreSQL/Alembic 空基线、Compose、CI、锁文件、README、任务/状态/交接/Prompt、校验脚本。
- 决策：空迁移基线不提前创建临床业务表；合成 fixture 暂不入库。交接文档作为仓库检查点，见 ADR-0004。
- 测试：前端 lint/typecheck/test 2/build；后端 Ruff/pytest 2；Compose config/build/up；迁移升降升；容器 HTTP 冒烟；交接脚本。结果见 `STATUS.md`。
- 提交/PR：本地任务分支 `feat/s0-bootstrap-handoff`；提交哈希以最终 `git log` 为准，未创建 PR。
- 遗留：远端 GitHub Actions 未运行；Q-01 至 Q-13 未关闭；Sprint 1 未开始。

## 2026-10-30 UTC · S1-01

- 目标：按上次交接实现合成环境员工认证和编码对象只读范围授权（FR-001、AT-05 读取部分）。
- 完成：Argon2 密码、持久匿名会话令牌、CSRF 注销、登录限流、角色/研究/对象三重校验、拒绝及允许审计、登录/工作台 UI、合成种子、迁移和 OpenAPI 快照。
- 决策：真实身份映射、同意、业务建档和导出留给后续任务；见 ADR-0005。未知及未分配对象都返回 403。
- 测试：后端 Ruff/pytest 14、前端 lint/typecheck/test 4/build、PostgreSQL 迁移升降升和 Alembic check、容器登录/授权/越权/注销/限流及显式合成密码重置烟测。首次索引漂移检查失败后修复；结果见 `STATUS.md`。
- 提交/PR：本地分支 `feat/s1-01-auth-scope`；最终提交哈希以 `git log` 为准，未创建 PR。
- 遗留：AT-05 导出部分和远端 CI 未运行；Q-01/Q-07/Q-08 等审批未关闭；S1-02 未开始。

## 2026-10-30 UTC · S1-02

- 目标：仅依据仓库检查点接续，完成合成编号对象建档、模拟同意与三态筛查（FR-002、AT-03/14 合成部分）。
- 完成：受研究/对象权限约束的创建与列表；创建者原子对象分配；CSRF 和幂等写入；只追加的同意/筛查及原因代码、操作者和 UTC 时间；无同意或撤回后筛查写入 403；无记录“未评估”、有记录“待复核”；中文工作台/对象页。照片上传、真实身份和临床安全判定均关闭。
- 决策：无获批准筛查项目/规则时不显示安全或入组结论；见 ADR-0006。生产环境即使误设合成标志也不能打开业务数据库路由。
- 测试：后端 Ruff/pytest 18；前端 Node 26/pnpm 10 容器 lint/typecheck/test 7/build；临时空 PostgreSQL 17 迁移升降升及 Alembic check；PostgreSQL API 登录/授权/同意/筛查烟测；前端代理工作台和对象页状态烟测。首次本机 pnpm 缺失，改用容器；首次容器 pnpm 安装因非交互模块清理中止，设置 `CI=true` 后通过。结果见 `STATUS.md`。
- 提交/PR：本地分支 `feat/s1-02-synthetic-intake`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：AT-14 真实数据准入、远端 CI 与临床审批未完成；S2-01 仅可在 PRD 人工总分合成回退路径上推进，Q-02 未决时不得实现分项自动计分。

## 2026-10-30 UTC · S2-01

- 目标：仅依据仓库检查点接续，在 Q-02 未决的合成回退路径实现手工 SPPB 总分评估（FR-003、AT-01/02 录入部分）。
- 完成：基线/复评草稿；有效整数 0–12、缺失、无效与未记录状态；只追加版本、工作人员确认、更正原因、操作者和 UTC 时间；模拟同意、角色/研究/对象授权、CSRF、幂等与版本冲突；中文对象页及评估时间线；迁移和 OpenAPI。
- 决策：完整快照版本保留历史，`SYN-MANUAL-V1` 不是临床 SOP；无分项自动计分、分级、安全或建议，见 ADR-0007。S3-01 因 Q-03/09 未签核阻断，下一可执行任务 S6-01 仅纯合成本地预览。
- 测试：后端 Ruff/pytest 22；前端 Node 26/pnpm 10 容器 lint/typecheck/test 11/build；临时空 PostgreSQL 17 迁移升降升及 Alembic check；另一临时库 API 权限/同意/零分/幂等/重启持久化；Next 代理页面复评缺失流程。首次烟测脚本受本机 SOCKS 代理影响，直连后执行；React 数字节点注释造成的文本断言调整后通过。结果见 `STATUS.md`。
- 提交/PR：本地分支 `feat/s2-01-manual-assessments`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：AT-01 CSV/周期、AT-02 分级、完整量表、远端 CI/Playwright、真实数据准入和所有临床审批均未完成。

## 2026-10-31 UTC · S6-01

- 目标：从仓库与 Git 检查点接续，在 Q-01/10 未决的纯合成路径完成姿态演示壳（AT-12 合成部分）。
- 完成：已授权编号对象可进入姿态页；页面持续显示“姿态识别算法尚未接入”；按钮仅生成、切换、清除浏览器内存中的合成 SVG；无摄像头、文件选择、上传/保存、姿态估计或评分。模拟照片范围只显示状态，不解锁采集。
- 决策：采用页面内生成的合成线条人物，避免真实影像处理及样例来源问题，见 ADR-0008；没有数据库迁移或后端图片 API。
- 测试：后端 Ruff/pytest 23、前端 Node 26/pnpm 10 容器 lint/typecheck/test 12/build；DOM 交互无摄像/网络/存储调用；临时 PostgreSQL + Next HTTP 登录/对象范围/照片范围及图片 API 404 烟测。首次 DOM 测试因 Node 26 `localStorage` 全局不可用失败，改用测试监视器后通过。浏览器 UI 工具因无法可靠识别当前 Chrome URL 而停止，本轮未运行浏览器手工 E2E。结果见 `STATUS.md`。
- 提交/PR：本地分支 `feat/s6-01-synthetic-pose-demo`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：Q-01/10 真实影像审批、AT-12 真实影像/手工浏览器验收、远端 CI 均待后续；台账无依赖已满足的下一 Task ID，S3-01 待 Q-03/09 签核。

## 2026-10-31 UTC · 无可执行 Task ID（恢复审计）

- 目标：只依据仓库资料恢复检查点，复核 S6-01 的实际代码与测试，寻找依赖已满足的下一 Task ID。
- 完成：确认起始工作区干净，HEAD `207d8896c295fbca090193198d6037d61d8a1419` 与 HANDOFF 一致；复核 AGENTS、继续 Prompt、STATUS/HANDOFF/TASKS、Git、S6-01 实现及相关设计。另建 `chore/recovery-audit-2026-10-31`，只更新交接文档；任务状态不变。
- 决策：Q-03/09 仍未由有权负责人签核，S3-01 保持 BLOCKED；其他未完成任务依赖前序阶段或审批。未添加新 Task ID，未修改临床规则或真实影像处理。
- 测试：后端 Ruff 通过、pytest 23 passed（上游弃用警告 1 条）；前端 Node 26.13/pnpm 10 容器 lint/typecheck/test 12/build 通过；Compose config、交接脚本（13 Task ID/链接）和上次提交 `git show --check --stat` 通过。上一检查点的临时 PostgreSQL/HTTP 烟测未重跑；浏览器手工 E2E 与远端 CI 未运行。
- 提交/PR：本地文档分支 `chore/recovery-audit-2026-10-31`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：需 Q-03 的适配模板/禁忌/剂量及 Q-09 的审批/发布责任人与版本证据完成签核，方可启动 S3-01；浏览器手工 E2E、远端 CI 和其他审批仍待后续。

## 2026-10-31 UTC · S6-02

- 目标：从干净的 `692971f35f585dcfe4eaa3c3309746b5e4dcbf29` 检查点恢复，补齐已记录的 AT-12 合成姿态页浏览器验收缺口，不触及真实影像或临床规则。
- 完成：登记 `S6-02`，新增 Playwright/Chromium 测试、本地合成 API 夹具、可复用的发行版 Chromium 测试镜像与锁定依赖；验证未登录跳转、未分配对象拒绝、算法提示、模拟照片范围不解锁采集、合成 SVG 生成/切换/清除以及无摄像头调用和非 GET 请求。无产品业务代码、后端接口或迁移变更。
- 决策：浏览器测试只使用 `SYN-001` 等合成夹具；模拟 API 的页面验收不代表真实 PostgreSQL 全链路。Playwright 浏览器 CDN 在本机容器 DNS 中不可达，测试镜像改用发行版 Chromium；这只是测试工具选择，不改变影像政策。
- 测试：后端 Ruff/pytest 23；前端 Node 26/pnpm 10 lint/typecheck/test 12/build；Chromium 浏览器 3 passed；测试镜像构建、Compose config、交接脚本。首轮浏览器测试 2/3，过宽图片选择器误匹配 Next 开发工具图标，限定到合成预览区域后全部通过。浏览器手工 UAT、远端 CI、真实影像与临床验收未运行。
- 提交/PR：本地分支 `feat/s6-02-synthetic-browser-e2e`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：S3-01 仍待 Q-03/09 签核；S4/S5/S7/S8 有前序或审批依赖。AT-12 真实影像待 Q-01/10；真实 PostgreSQL/Next HTTP 烟测本轮未重跑。

## 2026-10-31 UTC · 无可执行 Task ID（S6-02 后恢复复核）

- 目标：只依据仓库和 Git 恢复最新检查点，复核 S6-02 结果并选择依赖已满足的下一 Task ID。
- 完成：确认起始工作区干净、HEAD `bf85e3c21f5cfe723be93573ed3c841c713ca781` 与 HANDOFF 一致；核对任务台账、实际浏览器代码、合成夹具、S3-01 设计及未决问题。另建 `docs/recovery-audit-post-s6-02`，只更新交接文档；任务状态不变。
- 决策：Q-03/09 仍无有权签核与版本证据，S3-01 保持 BLOCKED；其余未完成任务依赖前序阶段或其他审批。未自行新增 Task ID 或启用临床规则。
- 测试：后端 Ruff/pytest 23、前端 Node 26/pnpm 10 lint/typecheck/test 12/build、Playwright/Chromium 3、Compose config、交接脚本 14 Task ID/链接及上次提交检查均通过；pytest 有上游弃用警告 1 条。真实 PostgreSQL/Next HTTP 烟测、手工浏览器 UAT 与远端 CI 未运行。
- 提交/PR：本地文档分支 `docs/recovery-audit-post-s6-02`；最终 SHA 以 `git log` 为准，未创建 PR。
- 遗留：需 Q-03 的适配模板/禁忌/剂量与 Q-09 的审批/发布权限签核和版本证据，才可启动 S3-01；真实影像仍待 Q-01/10。

## 2026-10-31 UTC · ENG-04A

- 目标：依据开发负责人明确授权，在不改变临床规则的前提下登记 ENG-01 至 ENG-04，并交付首个独立的真实数据库自动化质量门禁。
- 起点：从干净的 `e5d7a5865a0c6354c57ce857046da347e1aa75d3` 复核 AGENTS、继续 Prompt、HANDOFF/STATUS/TASKS、Git、代码和测试；确认 Q-03/09 仍未签核，`S3-01` 继续 `BLOCKED`。
- 完成：`ENG-04A` 的临时 PostgreSQL 17 tmpfs 迁移/API 测试、OpenAPI 快照测试、CI 隔离库顺序与 ENG Task ID 交接校验；更新任务依赖与验收、测试策略、追踪和恢复演练。真实 API 覆盖合成建档、模拟同意/筛查、人工基线/复评、零分/缺失、追加更正、持久化、跨研究/同研究未分配对象和角色拒绝。无业务 API、临床阈值、建议或真实数据修改。
- 测试：后端 Ruff 通过、普通 pytest 24 passed/1 skipped；临时库 `upgrade head → alembic check → downgrade base → upgrade head` 与 opt-in PostgreSQL 测试 1 passed；交接脚本与最终 Git 检查另在 STATUS 留痕。直接 `python` 在本机不可用，改用 `uv run --no-project python`。pytest 有上游弃用警告 1 条。远端 CI、前端与完整浏览器业务 E2E 未运行。
- 提交/PR：本地分支 `feat/eng-04a-postgres-contract`；最终 SHA 以 `git log` 为准，未推送或创建 PR。
- 接续：`ENG-01A` 可开始纯合成可重放夹具；ENG-01 全链路的候选分级仍受 S3-01/Q-03/09 阻断，训练/周期/导出另需非临床前置实现。

## 2026-10-31 UTC · ENG-01A

- 目标：从干净的 ENG-04A 检查点 `2357fe7` 接续，交付现有合成建档至人工复评能力的可重放 Demo 夹具。
- 完成：新增可选 `app.seed_reassessment_demo`，基于本地基础合成账号/研究创建两名 SYN-ENG01A 编号对象、模拟同意、未知或未记录筛查、人工总分基线/复评、缺失及有原因的更正历史；记录种子审计。二次运行核验已有夹具，不增加记录；遇部分或被改动的夹具拒绝覆盖。无新 API、迁移、临床等级、疗效标签或训练建议。
- 测试：后端 Ruff 通过、普通 pytest 25 passed/2 skipped；临时 PostgreSQL 17 空库迁移升/check/降/升后，既有真实 API 工作流和夹具 SQLite/PostgreSQL 测试 3 passed；容器停止。`README.md` 给出本地命令。前端和远端 CI 未运行；pytest 有上游弃用警告 1 条。
- 提交/PR：本地分支 `feat/eng-01a-synthetic-reassessment`；最终 SHA 以 `git log` 为准，未推送或创建 PR。
- 接续：`ENG-02A` 可基于真实数据库中的合成评估记录实现权限受控的已确认趋势与缺失视图；ENG-01 父任务仍缺候选状态、训练、周期和导出，临床候选仍受 S3-01/Q-03/09 阻断。

## 2026-10-31 UTC · ENG-02A

- 目标：从干净的 `888d2488c2e12bb47fa58367d256356b87bc2d84` 检查点恢复，完成现有人工 SPPB 总分的合成对象级只读趋势与缺失视图。
- 完成：新增服务端授权/审计的趋势 API，按评估登记时间返回最新修订和最新已确认修订；对象页用可访问表格及总分图示展示已确认有效记录，将草稿、缺失、无效和实际零分分开。更新 OpenAPI、PRD/验收、数据字典、API/安全合同与 ADR-0009。没有新迁移、临床规则、疗效标签、训练或导出。
- 测试：后端 Ruff/pytest 27 passed/2 opt-in skipped，临时 PostgreSQL 迁移升/check/降/升与真实 API 测试 3 passed；前端 Node 26/pnpm 10 lint/typecheck/test 15/build；独立 tmpfs PostgreSQL→FastAPI→Next 页面烟测显示两名合成对象的数据库总分/缺失，跨研究页面 404，临时容器/网络均停止。首轮 Ruff 一处过长行修复后通过。远端 CI、真实数据和临床人工验收未运行。
- 提交/PR：本地分支 `feat/eng-02a-assessment-trends`；最终 SHA 以 `git log` 为准，未推送或创建 PR。
- 接续：`ENG-03A` 为下一依赖已满足任务；只做合成离线数据质量和对象级切分。`S3-01` 仍因 Q-03/09 未签核 `BLOCKED`，ENG-01/02/04 父任务未完成。

## 2026-10-31 UTC · ENG-03A

- 目标：从干净的 ENG-02A 检查点 `e8eaca1` 接续，交付纯合成离线质量报告与对象级划分（AT-11 切分部分）。
- 完成：独立锁定的 `ml/` 项目固定生成 18 个虚构编号对象、36 条人工总分示例；报告缺失/无效/未记录、真实零分和重复；拒绝非合成或结构错误；按对象分配 train/validation/test，阻止交叉/遗漏；导出 JSONL/质量/划分/哈希清单，同种子可重放、异内容拒绝覆盖。CI 加入 ML 检查；ADR-0010、数据集规格、验收与交接同步。没有业务数据库读取、疗效标签、模型训练或临床规则变更。
- 测试：上次 ENG-02A 定向后端 3 passed/1 opt-in skipped，交接校验 22 ID；ML Ruff 与 4 项 pytest 通过，CLI 两次产出相同 36 行和 SHA-256 `c446f04f23ff0453a28a1426716288f34f5cb3e889ded875f7cfcd4d11e5bd96`。首次 Ruff 格式失败，修正后通过。远端 CI 未运行；最终检查见 STATUS。
- 提交/PR：本地分支 `feat/eng-03a-synthetic-offline-dataset`；最终 SHA 以 `git log` 为准，未推送或创建 PR。
- 接续：`ENG-04B` 在临时真实 PostgreSQL + API + Next 上补合成业务浏览器 E2E；`S3-01` 因 Q-03/09 未签核继续 `BLOCKED`。

## 2026-10-31 UTC · REAL-01P

- 目标：在 REAL-01 医疗研究工作台方向下，先建立 Demo 与未激活 Research 的数据库/配置/准入隔离；仅以合成数据验证。
- 基线核对：起点 9ea36c8（origin/main 合并检查点）；旧 HANDOFF 指向 ENG-03A 已过时，ENG-04B 浏览器文件已合并但本次未证明浏览器通过；工作区原有 .vscode/ 未触碰。
- 实施：新增 APP_PROFILE 门禁和独立 Research Compose/配置；Research 业务 API、ready、演示种子、Alembic 迁移保持关闭。Demo 旧流程仍可用。拆解 REAL-01P/A-F，S3-01/Q-03/Q-09 继续阻断。
- 验证：后端 Ruff 通过、pytest 30 passed/2 opt-in skipped；临时 PostgreSQL 迁移/API 3 passed；两个 Compose config --quiet 通过。Research 数据库未启动或迁移，原有卷未修改；前端、浏览器和远端 CI 未在本切片运行。
- 下一步：REAL-01D 非临床训练会话与反馈持久化；不得自动制定处方或解释风险。提交/检查点 SHA 以 git log 为准；未推送主分支。

## 2026-10-31 UTC · REAL-01D0

- 目标：在 S3-01/Q-03/09 未签核、周期未实现时，先实现非临床“已发生训练观察”及反馈/事件的合成数据库闭环。PRD FR-006/007 完整周期和临床处置部分仍未完成。
- 实施：Alembic 0005 建训练会话、追加式反馈修订和无严重度分类的独立事件表；后端 API 采用角色/研究/对象隔离、模拟同意、CSRF、幂等、审计和更正版本；前端对象页/反馈页可实际录入与查看。事件可在无反馈时独立记录，平台不发通知或处置建议。OpenAPI、数据字典/API/安全/验收/ADR-0012 更新。
- 测试：后端 Ruff 通过、pytest 32 passed/3 opt-in skipped；临时 PostgreSQL 迁移升/降/升、Alembic check、API 4 passed；前端 Node 容器 lint/typecheck/21 tests/build；真实 Chromium→Next→FastAPI→PostgreSQL 浏览器测试 4 passed。首轮旧 ENG-04B 用例因点击返回后未等导航就 reload 失败；加 URL 等待后复测 4 passed。未触碰原有数据库卷，未接入真实数据。
- 取舍：D0 不伪造周期/规则版本，不对 RPE/疲劳推断疗效或安全。事件仅存事实，不能替代机构处置流程。下个 Task ID 为 REAL-01E0（手工周期容器与复评关联），随后 REAL-01F0 合成编号化导出。检查点 SHA 以 git log 为准；未推送 main。

## 2026-10-31 UTC · REAL-01F0

- 目标：利用既有合成人工评估/复评/训练反馈完成纵向浏览器链路中的编号化导出；不依赖尚未批准的研究周期日程。
- 实施：新增单对象实时 Demo CSV API 和对象页下载链接。服务器按角色、研究和对象范围授权，输出评估与反馈全部修订、训练会话和事件存在记录，显式保留零/空/缺失/版本；排除身份、邮箱和自由文本。响应有行数、SHA-256、no-store、live-demo 标记，允许/拒绝下载留审计。ADR-0013 和 API/字典/安全/验收/追踪更新。
- 验证：后端 Ruff/pytest 32 passed/4 opt-in skipped；临时 PostgreSQL 迁移升降升、Alembic check、5 API passed，核对 CSV 行数/哈希/内容、跨对象及分析员 403、审计；真实 Chromium 4 passed，包含对象页下载与越权拒绝。前端最终 lint/typecheck/unit/build 和交接检查以本次最终执行记录为准。无真实数据、批量导出或原有卷操作。
- 取舍：实时文件不是冻结快照；Q-07/Q-09 的真实字段/发布权限未签核。下个 Task ID 为 REAL-01E0：手工周期容器、复评/训练关联和缺失历史；随后扩展指标与冻结数据集。检查点 SHA 以 git log 为准；未推送 main。

## 2026-10-31 北京时间 · DEMO-V2-00..07

- 从干净分支 `feat/real-01f0-coded-export` / `b81aa58` 复核所有现存 AGENTS、权威规范、现有模型/API/前端/迁移/任务台账。复用账号会话/RBAC、`participants`、`assessments`/追加修订、`training_sessions`/反馈/事件、PostgreSQL/Alembic 和合成种子。
- 更新全仓 6 个 AGENTS 文件及 PRD、独立七步流程、验收、任务/路线图、API/数据契约、README、ADR-0014、追踪和交接。`0006_demo_v2` 只新增 Demo 专用资料/等级/动作/训练状态表。确认评估时保存 `demo-rule-v1`；动作 12 条幂等种子。前端统一暗色视觉并接入真实 API，从建档/8 或 5 分到方案、动作库、训练、反馈/中止可操作。
- 后端 Ruff、pytest 42 passed/4 opt-in skipped；临时 PostgreSQL 升/降/升和 Alembic check、旧 API 5 passed；前端 Node 26 容器 lint/typecheck/21 tests/build；真实浏览器首轮 5/6 因 E2E 选择器歧义，修复后 6/6，新增中止后最终 7/7。尚未运行远端 CI。
- 本机原合成卷迁移前 4 个 `SYN-` 对象、head `0004`；备份到忽略目录 `exports/demo-v2-pre.dump` 后向前迁移到 `0006`、动作 12，旧对象仍 4。`http://127.0.0.1:3000/login` 200，ready 200。Research 没有启动或迁移；没有临床审批或真实患者数据。
- 保留 REAL/ENG/S 状态和 S3-01/Q-03/Q-09 阻断。下个 Task ID `REAL-01E0`；如继续 Demo，先完善实际完成动作独立字段/修订与训练反馈易用性。检查点提交见 Git 日志，不推送或合并 main。

补充：最终核对发现计划动作不等于实际完成动作，追加 `0007_demo_completed_actions`，结束表单可选已完成动作 ID；null 表示未知，后端拒绝不属于本次组合或重复的 ID。最终验证和本机迁移结果以 [STATUS](STATUS.md) 最新记录为准。

## 2026-11-01 北京时间 · DEMO-V2 最终复测与本机演示启动

- 后端 Ruff 通过、pytest 42 passed/4 opt-in skipped；OpenAPI 快照同步。临时 PostgreSQL 迁移升/降/升及原 API 5 passed。前端 Node 26 容器 lint/typecheck/21 tests/build 通过。完整浏览器链路 7 passed，含完成动作刷新持久化、旧业务和跨对象拒绝。
- 本机既有合成卷备份后从 `0006` 增量迁移至 `0007_demo_completed_actions`；核对 head、原 4 个 `SYN-` 对象、12 条动作和新列。重建后 API ready、登录页均 200；Research 未启动。本次未推送/合并 main。下一 Task ID `REAL-01E0`。

## 2026-11-01 北京时间 · DEMO-V2-08 本地回环登录修复

- 从干净的 `037c60a` 检查实际路由、配置与本机账号。用户提供的 403/request_id 映射到 `login → check_origin`：容器 `APP_PUBLIC_URL=http://localhost:3000`，127 浏览器 Origin 在凭据校验前被拒；错误处理统一显示 FORBIDDEN。修复前用无效凭据复现 127→403、localhost→401、外部→403；3 个演示账号均启用。
- 仅对已启用的合成本地/测试 Demo 的 HTTP 回环公开地址接受同端口别名。`require_csrf` 共用该检查；Research 准入、账号/限流、作用域和数据卷未改。修复后用实际账号经本机 Next→FastAPI 登录：127/localhost→200，外部→403。后端 Ruff、pytest 43 passed/4 skipped；临时 PostgreSQL/Next/Chromium 8 passed。仅重建本机 backend，无数据库迁移或数据重置。下个 Task ID 仍为 `REAL-01E0`。

## 2026-11-26 · DEMO-V2-09 AI视频评估方案

- 用户要求先全局看项目并写AI评估思路。从干净工作区、分支 `feat/real-01f0-coded-export` / `80993bf` 核查产品/验收/路线/交接/量表/架构/研究文档和实际人工评估、Demo规则、姿态SVG页面；未找到原量表附件或太极逐项评分表。
- 新增AI方案与ADR-0015，规划手机采集、关键点模型、骨架回放、可解释指标、AI候选、工作人员/专家审核和阶段/计划关联；太极动作表现与量表分开。查阅MediaPipe官方Web文档核对关键点/视频能力，未安装或执行模型。
- 同步PRD范围说明、索引、验收、任务09–14、路线、Q-14/15、状态与追踪/交接。业务代码、配置、数据库、模型与摄像未变更；既有任务状态保留。
- 系统python不在PATH；改用 `backend/.venv/Scripts/python.exe scripts/check_handoff.py`，通过（49 task IDs、local links OK）；`git diff --check`通过。未执行业务/模型/手机测试。文档未提交，未推送或合并；下一任务 `DEMO-V2-10`，旧 `REAL-01E0` 保留。

## 2026-11-26 · DEMO-V2-10/11 实际识别实施与验证

- 用户要求直接设可验证目标并实现。新增pose输入/几何服务/API、0008两表、原始输入/版本/哈希/指标及独立追加观察复核；前端AI新入口、固定SDK/模型、classic Worker真实推理、合成视频/测试摄像、骨架、报告/证据与历史。原人工量表和旧SVG页保持原语义；未做临床评分、阶段或剂量。
- 内置imagegen生成虚构年长人物图用于固定测试视频，已检查全身画面；素材保存于frontend/public/pose-fixtures/，完整提示与来源见AI_POSE_VALIDATION。仅合成素材，没有真人患者。几何单测覆盖慢速4°变化/坐位/镜像/宽高比/遮挡，视频静态抖动则明确记录为限制。
- 执行后端Ruff/52 passed/5 opt-in skipped、独立PostgreSQL升降升/check与6 API、前端lint/typecheck/21 tests/build。最终真实Chrome模型→PostgreSQL→观察复核→刷新与旧Demo/训练 **8 passed (37.6s)**，runner退出0；exports/pose-browser-23fa682926/browser/有截图/last-run；包括空画面/缺模型/摄像拒绝/合成摄像流停止释放。
- 保留失败：跨平台node_modules配置不匹配后备份到忽略exports目录再重装；Worker SDK.cjs MIME错误改.js；浏览器夹具需明确追加模拟同意（否则正确403）；本机Chrome替代未完成下载的Playwright浏览器；一次测试7通过后打印中文绝对路径退出1，已修复并最终退出0。Next构建安全提醒曾中断，重试可继续，未做依赖升级或关闭安全开关。
- 所有迁移/种子仅在独立临时数据库；原共享卷未迁移/删除，测试容器与服务已停止。同步API/数据/产品/验收/ADR-0016及台账、状态、追踪、交接。任务10 DONE，11/13/14只完成所记子范围；下一任务11剩余实机与多场景验证，评分表依Q-14。检查点提交以本轮git log为准，无推送/合并。

## 2026-11-26 · DEMO-V2-15 信号与恢复完善

- 从干净f5b58d8接续。实现v2分段中位数/线性残差MAD，原始值与v1保留；曲线/骨架时刻联动；文件固定200ms媒体时间采样，每段新跟踪图；同键同输入重试，详情故障通过历史恢复。摘要不加载原点列/不返回series。新增0009只扩大版本约束，含v2拒绝降级。
- 已知轨迹静态RMS0.771072°→0.481609°（37.54%）；4°慢变RMS0.086615°、范围3.42°；两周期8秒/周期的4°峰峰值RMS0.091788°、范围3.96°。只证明数值轨迹效果，不代表老年人群或视频精度。ADR-0017记录滤波损失短峰、曲率/漂移与噪声代理限制。
- Ruff、后端59/6skip；独立PostgreSQL迁移/check/升降升及7场景，含真实旧快照升级、v2回退拒绝；前端lint/typecheck/25 tests/build；最终实际模型浏览器9通过(39.6s)，runner退出0。覆盖故意250ms慢分发、服务器提交成功后响应丢失、重试后详情503、历史恢复/提示清除、窄屏、旧Demo/训练。证据exports/pose-browser-34c0eb4513/browser/，已目视桌面/窄屏图表，修复字体缩放和关节换行。
- 全部测试数据库为独立tmpfs，原共享卷不操作。Next旧版本构建安全提醒曾中断，按提示重试可继续；只读audit报告8项moderate，尚未改依赖。同步产品/API/数据/安全/验收/测试/状态/追踪/交接。任务15完成，下一仍为11实机/多场景，Q-14/15评分/阶段依赖不变。本地提交见git log，无推送/合并。

## 2026-11-26 · DEMO-V2-16 Next修复补丁

- 任务15先提交为`afd29c4`。复核npm audit与Next官方公告，7项Next和1项工具链moderate；固定Next/eslint-config-next16.4.5，重解析其依赖锁，无强制overrides/安全开关改动。React/TypeScript/姿态SDK模型与后端不变。
- 全量/生产audit均0，原JSON在exports/pose-audit-{before,after,prod-after}.json；lint/typecheck/25 tests/build通过，补丁构建一次成功。真实模型→数据库→故障恢复/旧Demo训练9通过(40.2s)，runner退出0，证据exports/pose-browser-2692906a8a/browser/。不是临床精度验收。
- 仅使用独立测试库，服务/容器已停止，无共享卷操作或生产发布。后端59/6skip与PostgreSQL7沿用15源码相同的证据，不宣称重跑。同步验证文档/任务/状态/追踪/交接；下一任务仍11实体机/多场景与Q-14评分表。本地补丁提交见git log，无推送/合并。

## 2026-11-26 DEMO-V2-57/58/59（feat/ux-refresh，原记 17/18/19）

- 先把 `feat/real-01f0-coded-export` 上未提交的逐项修正工作（0010、复核面板）在测试通过后提交为 `5875d96`，再开新分支。
- 后端：更正原因改自由文本（0011 放宽列长）；动作库写入真实要领，种子可更新自有 DEMO_ONLY 行；Demo 训练记录用动作名命名；`pose-geometry-v3` 增加躯干倾斜、骨盆左右/上下移动、左右幅度差。
- 前端：重组为 `lib/` + `components/`，统一 `lib/api.ts`；新中式设计系统与 AppShell；登录页服务状态与演示账号快填；一步建档；对象页流程进度与下一步；两步确认中止；删除旧 SVG 姿态演示页与模拟 API 测试。
- 文档：STATUS 精简，历史移至 `docs/archive/`；新增设计系统、小程序方案、ADR-0025；删除过时 MANIFEST.json。
- 验证：后端 77 passed/6 skip；PostgreSQL 7 passed；前端 28 tests；真实浏览器 12 passed；截图人工检查。
## 2026-11-05 北京时间 · DEMO-V2-08

- 用户要求降低黑色界面的压抑感，并先为练习添加播放区域；暂无视频素材。独立分支 `codex/demo-light-video-slot` 从 `main` 的 `1fdd767` 开始。
- 前端改为浅米白/绿色；方案动作详情与训练当前动作共用 16:9 视频区域。无素材时明确显示待添加；保留 `DEMO_ONLY` 提示。不修改业务规则、数据库或权限。
- 隔离 Docker 生产构建、lint、typecheck、23/23 前端测试通过；浏览器视觉核对浅色登录页。更新本机前端容器时发现镜像只监听容器主机名，映射端口 502；Dockerfile 设置 `HOSTNAME=0.0.0.0` 后，本机直连及浏览器均 200，后端与数据库保持运行。宿主机已有 `node_modules` 缺依赖，故宿主机 typecheck 结果不作通过证据。真实视频播放待素材审核与提供。
- 下一任务仍为 `REAL-01E0`；如优先完善演示，可在拿到经审核的视频后接入本地素材，并补真实浏览器播放验收。

补充本机登录修复：用户在 `127.0.0.1:3000/login` 看到“登录失败”；后端日志为 403，运行时 `APP_PUBLIC_URL` 仍是先前临时外链。备份忽略的本机 `.env` 后，将其公开地址改为当前本机入口，仅重建后端容器。ready 200；同源错误测试账号返回 401、异源返回 403，说明请求已进入凭据校验且来源防护未关闭。未读取或输出实际密码，未完成有效账号登录测试；旧临时外链的登录来源不再被允许。

## 2026-11-05 北京时间 · DEMO-V2-09

- 用户要求重新生成临时外网链接。启动独立 Cloudflare quick tunnel 容器，转发当前合成演示前端，得到随机 HTTPS 域名；未开放数据库端口。
- 后端允许 `APP_PUBLIC_URL`，且只在 `APP_ENV=local/test` 时额外允许显式 `APP_LOCAL_URL`；Compose 本机地址为 `127.0.0.1:3000`，使外网与本机登录并存。未放宽其他来源或临床/真实数据门禁。
- 本机 `.env` 修改前另存忽略的可恢复副本。后端 pytest 43 passed/4 opt-in skipped（含认证 11 passed）、Ruff/Compose config 通过；外网登录页 200，两种同源无效凭据均 401，ready 200。有效账号外网登录未测试；临时域名需要本机 Docker/隧道运行。

补充 1033 恢复：旧 Quick Tunnel 容器虽运行，QUIC 连接持续超时；旧域名外网返回 530，本机页面 200。停止但保留旧容器，新建固定 HTTP/2 隧道并取得新随机域名。修改忽略的 `.env` 前备份，之后仅重建后端容器。新域名登录页 200；外网及本机无效测试凭据均 401，ready 200。旧域名不再分发；未以有效密码跨网测试。

## 2026-11-05 北京时间 · DEMO-V2-10 双端产品方向

- 用户明确希望平台未来同时供工作人员与患者使用；重新确认首版患者范围为查看医护确认的本人计划/审核视频、记录训练与不适。先前误选的“患者自行填写量表”已由用户撤回，不纳入第一版。
- 核对当前代码仅有工作人员角色、研究/对象授权与合成 Demo；患者账号、本人绑定、患者页面、医护发布计划、已审核视频均未实现。
- 更新 PRD/SCOPE/ROADMAP、ADR-0015、验收、问题、任务与交接，拆出合成患者入口等后续任务。`scripts/check_handoff.py` 通过（49 Task ID、链接完整），`git diff --check` 通过；仅文档变更，未运行代码测试。没有修改临床阈值、真实数据准入或服务配置；真实患者试点继续阻断。

## 2026-11-05 北京时间 · DEMO-V2-11 合成患者本人入口

- 从 `codex/demo-light-video-slot` 的干净 `3932090` 建立 `codex/demo-patient-self-scope`。新增 `0008_demo_patient_binding`、Demo 合成患者种子与单对象绑定、`/api/v1/patient/me` 和分配医护撤销 API；患者不能读取工作人员研究/对象/导出/方案。独立 `/patient` 页面只显示本人 `SYN-001` 编号；无已发布计划/视频或患者记录时明确显示未开放。
- 后端 Ruff 通过、pytest 44 passed/4 opt-in skipped；临时 PostgreSQL 升/空库降/升与 Alembic check 通过。前端隔离 Docker 生产构建、lint/typecheck/23 tests 通过。独立测试网络中的真实浏览器成功登录患者、核对本人编号及工作人员路由转向；工作人员撤销返回 204，原患者会话刷新回登录，再登录显示无法访问。
- 新增 `frontend/e2e/patient.real.ts`，但自动 Chromium 镜像构建在 Debian apt 下载处失败，未执行自动浏览器用例。测试容器/网络仅为本任务临时合成环境；现有共享 Demo PostgreSQL 卷、服务和旧临时网址未修改。本分支未推送或合并；真实患者试点继续阻断，医护发布计划/视频和患者训练/不适录入待 DEMO-V2-12/13。

## 2026-11-05 北京时间 · DEMO-V2-12 合成发布流程

- 从干净 `cc2c106` 建立 `codex/demo-patient-publication`。新增 `0009_demo_patient_publication` 追加版本事件，固定 `SYNTHETIC_PROCESS_ONLY` 测试卡片；医护发布/撤回需对象授权、活跃合成绑定、发布时当前模拟同意、CSRF、幂等与预期版本。患者只读本人当前已发布投影，无真实训练内容和视频 URL；视频区域显示待添加。架构取舍见 ADR-0016。
- 后端 Ruff、pytest 45 passed/4 skipped；前端隔离 Docker lint/typecheck/24 tests/build；临时 PostgreSQL 升/空库降/升、Alembic check、旧业务 API 5 passed；完整真实 Chromium 8 passed。首次集成检查仅因三处旧测试将 Alembic 版本固定为 `0007` 失败，改为当前 head 后复测通过。
- 自动浏览器镜像所需 Debian Chromium 本次下载成功，之前 DEMO-V2-11 未跑的患者用例与新发布/撤回流程一并通过。测试脚本停止临时容器、网络并移除其任务镜像；既有共享 Demo 数据库/服务/外网隧道未改动。Q-03/Q-09/Q-15 的临床内容与视频审核继续阻断；下一可执行合成任务 DEMO-V2-13。

## 2026-11-05 北京时间 · DEMO-V2-13 合成患者自报记录

- 从干净 `1e7bd24` 建立 `codex/demo-patient-report`。新增 `0010_demo_patient_report` 追加式版本表、本人与授权医护接口、患者录入/更正页面和工作人员只读修订历史。独立于医护观察；缺失保持未知，当前模拟同意与绑定限制新写入；无自动风险判定、通知或处置承诺。取舍见 ADR-0017。
- 后端 Ruff、pytest 46 passed/4 skipped；前端隔离 Docker lint/typecheck/24 tests/build；临时 PostgreSQL→FastAPI→Next→Chromium 8 passed，含本人填写、不适、更正、刷新、医护查看与绑定撤销。本机前端 `node_modules` 缺少测试依赖，故本机 typecheck/test 不构成可用基线，隔离镜像复验通过。
- 另一临时 PostgreSQL 升/空库降/升、Alembic check 与旧业务 API 5 passed；浏览器脚本清理临时容器、网络和任务镜像。交接脚本与 Git 差异最终检查见提交记录。未部署到现有共享 Demo 服务或临时域名，未推送；真实患者数据与正式异常处置继续阻断。

## 2026-11-06 北京时间 · REAL-01E0 后端检查点

- 从干净 `67d3626` 建立独立分支，新增非临床手工周期表、追加式访视修订及同对象评估/训练观察关联 API；Q-05 未决，不生成正式访视计划。
- 后端 Ruff、pytest 47 passed/4 skipped；OpenAPI 快照更新；临时 PostgreSQL 迁移升/空库降/升、Alembic check 和旧业务 API 5 passed。对象页、新关联的 PostgreSQL 行为与浏览器端到端尚未验收，任务保持 IN_PROGRESS。继续前需复核数据状态组合与关联权限，不得将此检查点用于正式研究。

## 2026-11-06 北京时间 · REAL-01E0 对象页与隔离验收

- 在 `248485f` 后补周期/访视对象页、已有评估和训练观察关联选择、最新版本及修订历史；API 响应模型和跨对象链接/旧版本拒绝测试。没有改变现有评估和训练原始行或自动安排访视。
- 后端 Ruff、pytest 47 passed/4 skipped；前端 Docker lint/typecheck/24 tests/build；一次性 PostgreSQL 迁移升/空库降/升与旧 API 5 passed；Chromium 首跑 7 passed/1 failed，原因是测试“修订历史”文字定位歧义；新增关联评估当前值断言后又因测试按序号选中基线而 7 passed/1 failed。改为按复评名称选择后最终 8 passed。失败附件在 `exports/eng04b-bb46b75cf610` 和 `exports/eng04b-0f4e39d44f59`；脚本清理临时容器、网络与任务镜像。
- ADR-0018 记录手工归组和缺失语义；正式日程、冻结快照和真实数据准入仍需批准。现有共享站点未部署本分支，未推送或合并。下一可执行任务建议 REAL-01A 合成授权管理。

## 2026-11-06 北京时间 · REAL-01A0 合成工作人员管理

- 从干净 `9e9544a` 建立 `codex/real-01a-synthetic-staff-admin`。新增 Demo-only 管理员 API、中文管理页和 `0012` 追加变更历史；仅可管理合成工作人员及 SYN 研究/对象授权。停用/改角色撤销会话，研究撤权连带对象撤权；种子重跑保留撤权，管理员种子默认关闭、仅显式本地开关启用。没有 Research 身份导入、真实患者或临床规则变更，REAL-01A 父任务继续 IN_PROGRESS。取舍见 ADR-0019。
- 后端 Ruff、pytest 49 passed/4 skipped；前端 Docker lint/typecheck/24 tests/build；临时 PostgreSQL 迁移升/空库降/升、Alembic check 与旧 API 5 passed；隔离 Chromium 最终 9 passed。浏览器首轮异步等待不足、第二轮刷新后误选首位账号，两处测试定位修正后完整复跑通过；失败附件及清理见 STATUS。
- 未部署共享 Demo 服务或外网临时站点，未推送/合并。下一独立合成工程任务建议 REAL-01B 的档案更正子集；真实身份、正式同意和机构账号治理等待批准。

## 2026-11-06 北京时间 · REAL-01B0 合成展示资料更正

- 从干净 `7369690` 新建 `codex/real-01b0-synthetic-profile-revisions`。新增 `0013` 追加式展示资料版本表、API 当前/历史投影及对象页录入/更正；原资料行不改写，旧行未知创建人/时间不回填。授权、CSRF、幂等、预期版本和合成更正原因均在服务器核验；无真实身份或正式同意。取舍见 ADR-0020。
- 后端 Ruff、pytest 51 passed/4 skipped；前端 Docker lint/typecheck/24 tests/build；一次性 PostgreSQL 迁移升/空库降/升、Alembic check 与旧 API 5 passed；隔离 PostgreSQL→FastAPI→Next→Chromium 最终 10 passed，含初始值、更正和刷新历史。浏览器首轮历史版本定位歧义导致 9 passed/1 failed，限定历史列表后完整复跑通过；失败附件与资源清理见 STATUS。
- 未部署共享 Demo 服务或外网临时站点，未推送/合并。REAL-01B 父任务仍进行中；下一独立合成任务建议 REAL-01C 的多指标人工原始值录入子集，先核对数据字典，不自动计分。

## 2026-11-07 北京时间 · REAL-01C0 人工多指标契约

- 从干净 f030004 核对数据字典、待决问题、实际 SPPB 请求/响应与 CSV 代码。完成合成原始观察契约，明确字段、单位、未知语义、追加更正、授权、旧流程兼容及验收清单。
- 本轮未实现多指标功能；后端 Ruff 通过，人工评估基线 5 passed。未运行前端/浏览器，未部署或推送。下一任务 REAL-01C1；真实量表 SOP 与准入审批不变。

## 2026-11-07 REAL-01C1 合成原始观察检查点

新增 0014 追加版本表与 manual-observations API、对象页录入/更正。四种指标固定单位，十进制原值以最长 40 字符字符串保存，拒绝非有限数；按对象权限、当前模拟同意、CSRF、幂等与预期版本核验。独立于 SPPB 和 Demo 分级，旧 CSV 暂不含这些观察，页面明确说明。后端 Ruff/52 passed、4 skipped；前端 build/lint/typecheck/24 tests；临时 PostgreSQL 迁移升/check/空库降/升与旧 API 5 passed；Chromium 10 passed。首次浏览器发现幂等 route_key 超过 PostgreSQL 80 字符限制，缩短后复测通过；失败附件 exports/eng04b-c62151e22521 保留。最终展示文字补充录入人/时间尚待前端复验。REAL-01C1 保持 IN_PROGRESS：需补齐四指标/缺失/无效与撤权边界验收、独立浏览器夹具及完整契约核对；不宣称多指标功能全面验收。共享网站未部署、未推送。

## 2026-11-07 REAL-01C1 完成复验

补齐四指标/单位、小数、零值、缺失/无效、必填校验、未知指标和撤权后旧会话 API 测试；页面补测量时间/原因并固定更正指标。浏览器夹具自行建立合成同意，避免依赖测试顺序。Ruff 通过、pytest 52 passed/4 skipped；前次临时 PostgreSQL 迁移/旧 API 5 passed；最终隔离 Chromium 10 passed，脚本清理新建容器、网络与镜像。前端完整依赖容器 build/lint/typecheck/24 tests 通过；本机 typecheck 因 node_modules 缺少测试依赖失败，见 STATUS。REAL-01C1 完成，父 REAL-01C 未完成；旧 CSV 暂不含新观察，下一任务 REAL-01F1。共享网站未部署，未推送/合并。

## 2026-11-07 REAL-01F1 单对象合成原始观察导出

从干净工作区与 `4484472` 继续。确认旧 CSV 未含 0014 的原始观察，保留旧权限/审计/行数/哈希，只增量导出四指标的全部修订及结构化来源/侧别；自由说明和更正原因不导出。前后端基线 Ruff/52 passed、4 skipped；修改后 Ruff/52 passed、4 skipped；临时 tmpfs PostgreSQL 迁移及 5 个集成测试通过；实际 Chromium 10 passed；前端完整依赖容器 build/lint/typecheck/24 tests 通过。临时容器、网络和门禁镜像已清理。未改临床阈值、生产配置和既有数据卷，未部署/推送。任务完成，下一建议 REAL-01F2；父 REAL-01F 与真实数据审批仍未完成。

## 2026-11-07 REAL-01F2 合成周期/访视历史导出

从干净工作区与 `c6a4491` 继续。核对 E0 只实现手工周期与追加式访视状态/关联，新增实时 Demo CSV 的周期行和全部访视修订；仅出结构化状态与同对象关联 ID，不出标签/更正原因，也不把记录时间当计划或到访时间。修改前后端 Ruff/52 passed、4 skipped；修改后 Ruff/52 passed、4 skipped；临时 tmpfs PostgreSQL 迁移及 5 个集成测试通过；实际 Chromium 10 passed；前端完整依赖容器 build/lint/typecheck/24 tests 通过。临时容器、网络及门禁镜像清理；已有共享 Demo 卷未操作，未部署/推送。下一建议 REAL-01F3；父 REAL-01F 与真实数据审批仍未完成。

## 2026-11-07 REAL-01F3 合成患者自报结构化导出

从干净工作区与 `1ffe38e` 继续。确认患者自报为独立追加式事实，新增 CSV 的全部版本、状态、可空时长、发生/登记时间和患者来源；不导出不适描述/更正原因，也不把自报当医护观察。修改前后端 Ruff/52 passed、4 skipped；修改后 Ruff/52 passed、4 skipped；临时 tmpfs PostgreSQL 迁移与 5 个集成测试通过；隔离 Chromium 10 passed，含授权医护实际下载与脱敏；前端完整依赖容器 build/lint/typecheck/24 tests 通过。临时容器、网络和门禁镜像已清理；未改临床规则或已有共享卷，未部署/推送。下一建议 REAL-01F4，真实患者和研究数据审批仍未完成。

## 2026-11-07 REAL-01F4 模拟同意与筛查历史导出

从干净工作区与 `d4cbcbf` 继续。现有模拟同意/筛查仅可在业务页面读取，单对象 CSV 未覆盖；新增两类逐条记录、合成来源、人员和时间，保留 granted→withdrawn 及 unknown→yes/no 原始历史，不输出更正原因、真实签署或安全/资格结论。修改前后端 Ruff/52 passed、4 skipped；修改后同样通过；临时 tmpfs PostgreSQL 迁移与 5 项集成测试、实际 Chromium 10 项含下载、前端 build/lint/typecheck/24 tests 均通过。隔离容器、网络和门禁镜像清理，原有共享服务保持运行；未改临床规则或已有共享卷，未部署/推送。REAL-01F 父任务的研究级导出仍需 Q-07/09 批准。

## 2026-11-07 ENG-02B 合成训练观察序列

从干净工作区与 `534a2d2` 继续。核对 ENG-02 父任务尚缺训练数据视图，而 D0 已有独立的已发生训练与追加式反馈。新增只读对象序列、服务端授权与审计、最新反馈投影及中文页面；保留零/未知、纠正后不沿用旧 RPE。没有批准的计划次数，ADR-0021 明确暂不计算完成率。修改前 Ruff/52 passed、4 skipped；修改后 Ruff/53 passed、4 skipped；临时 PostgreSQL 5 passed；隔离 Chromium 10 passed；前端 build/lint/typecheck/24 tests。临时容器、网络和门禁镜像清理，原有共享服务保持运行；未改临床规则、数据库或共享卷，未部署/推送。ENG-02 父任务的周期级完成率与科研汇总仍未实现，下一任务 ENG-02C。

## 2026-11-07 ENG-02C 手工周期关联观察展示

从干净工作区与 `fad76b8` 继续。核对 E0 周期页已显示最新访视、关联评估当前值、训练次数及旧修订，原任务描述比实际缺口宽；因此只补最新访视的逐条关联训练状态、实际时长、最新反馈/RPE 与详情不可用提示。复用已有服务端同对象授权 API，无新路由或迁移，不将当前训练事实伪作旧访视快照。后端基线 Ruff/53 passed、4 skipped；前端完整依赖容器 build/lint/typecheck/25 tests；隔离 PostgreSQL 浏览器 10 passed，含创建、更正、刷新、未知时长与越权拒绝。临时容器、网络和门禁镜像已清理，原有共享服务保留；未部署/推送。ENG-02 正式完成率仍缺获批计划分母。

## 2026-11-07 ENG-04C 浏览器 CI 门禁

从干净工作区与 `9bbf410` 继续。核对仓库 CI 只有后端/前端/ML/文档任务，已有真实数据库浏览器脚本未在 CI 执行；新增独立 `synthetic-browser` job 调用原脚本，失败时上传 7 天的合成测试附件，包含隐藏状态文件，工作流只授予仓库读取权限。本地完整脚本 10 passed、临时容器和网络已清理；临时 PyYAML 解析工作流并核对附件路径通过。没有改变应用、临床、数据库或原共享服务，未推送。远端 GitHub Actions 尚未触发，下一步需获准发布分支/PR 后实测，不能将本地通过记作远端通过。

## 2026-11-07 ENG-04C 远端 CI 补验

用户明确授权推送当前功能分支运行测试、不合并 main。核对干净工作区、`9dc13ef` 和 `origin/main` 后，仅推送 `codex/real-01b0-synthetic-profile-revisions`；未创建 PR。首次普通推送受本机代理阻断，获得明确授权后推送成功。[GitHub Actions push #19](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42356649612) 的 backend/frontend/synthetic-browser/docs/ml 均成功；浏览器作业日志 10 passed，失败附件列表为空。脚本 `finally` 负责清理一次性容器、网络和镜像，远端日志未提供独立的清理后残留核对；此前本地已核对清理。未修改业务代码、临床规则或 main。ENG-04 父任务的完整业务 E2E 与新会话恢复仍待核对。

## 2026-11-07 ENG-04D 一次性资源清理核对

从干净的 `80dfdc3` 继续，实际代码发现脚本 `finally` 忽略 Docker 清理命令的返回码，远端作业通过不能证明本次资源消失。新增仅按本次随机名称核对容器、网络和镜像；残留或 Docker 查询失败让作业失败，浏览器原失败仍作为主错误。CI 在完整浏览器前运行 4 项清理契约测试。本地单测 4 passed、Ruff 通过、隔离 PostgreSQL→FastAPI→Next→Chromium 10 passed，随后脚本输出本次临时资源均已消失。共享服务及原卷未触碰；更新后的远端 Actions 待推送实测。ENG-04 父任务的完整业务 E2E 与新会话恢复未由本任务覆盖。

远端补验：[Actions #21](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42357806932) 在 `c4079c3` 上 5 个作业均成功；浏览器作业先运行清理 4 tests，再运行 Chromium 10 tests，日志输出本次临时容器、网络和镜像均不存在，失败附件列表为空。ENG-04D 因此标记 DONE；完整业务 E2E 和新会话恢复仍属 ENG-04 父任务缺口。

## 2026-11-07 ENG-04E 新会话恢复演练

从干净 `1bfd730` 建一次性 `git clone --local --no-hardlinks` 独立克隆；首次非提权克隆因本机 MSYS 命名对象权限失败且未留下目录，随后在获准环境重试成功。仅凭克隆的 Git、AGENTS、HANDOFF/TASKS/STATUS、OPEN_QUESTIONS、CI 和实际测试文件，恢复出当前分支/HEAD、ENG-04D 的远端通过证据、ENG-04 父任务未完及 S3-01 的 Q-03/09 阻断。克隆中 `check_handoff.py` → 61 Task ID/链接通过；实际 10 项 `.real.ts` 用例、清理测试和 `0014` 迁移存在。临时克隆的绝对路径核对后已清理。测试范围审计确认现有合成流程分散于各用例，未贯通同一对象完整纵向链；未来临床审核/冻结目标不能当作现有 Demo 验收。新增 ENG-04F 合成纵向浏览器子任务；本轮只改交接与测试策略文档，无业务代码、数据库或临床规则变更。

## 2026-11-07 ENG-04F 同一对象浏览器纵向流程

从干净 `f6a4793` 继续，复用现有 `real-business.real.ts` 的建档→模拟同意→人工基线/缺失复评→趋势→手工访视→CSV 流程；把原先浏览器内直接 API 插入的训练观察改为页面表单，随后页面录入 RPE 7 并刷新，核对同对象训练序列、访视关联与 CSV 反馈修订。隔离 PostgreSQL/Chromium 首轮 9 passed/1 failed，原因是新增断言要求训练观察表展示动作名称，而实际表仅显示状态、时长、反馈及 RPE；失败截图/trace 留在忽略的合成目录 `exports/eng04b-0b034e6b07fb`。修正为实际列断言后完整复测 10 passed，临时容器/网络/镜像已由脚本核对消失。本机 typecheck 因现有 `node_modules` 缺少测试依赖失败；远端完整依赖 CI 待验收。未改业务代码、数据库、临床阈值或共享服务。

远端补验：[Actions #24](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42359796120) 在 `94b7b7b` 上整体成功，后端、前端、文档、ML 与 synthetic-browser 五项通过；浏览器日志 4 项清理测试、10 项 Chromium 用例及本次资源已消失，失败附件为空。ENG-04F 标记 DONE；父任务的正式临床流程和冻结研究导出仍未验收。

## 2026-11-07 ENG-04G 早期失败诊断附件

从干净 `e899641` 继续，发现已有合成浏览器失败截图/trace，但附件目录在全部服务启动后才创建；构建、迁移或启动失败时 CI 的 `if-no-files-found: ignore` 可能跳过附件。脚本改为先建本次唯一目录，失败时写入不含命令/密码/页面数据的阶段与异常类型，原始错误和清理流程保留。单测 5 passed、Ruff 通过；未提权受控运行在 buildx 权限处失败，生成 `exports/eng04b-ebdbf7b2d025/failure.txt`，内容只有固定阶段和异常类型，清理核对通过；获准 Docker 环境的完整 Chromium 10 passed、清理核对通过。更新后的远端 CI 尚未运行，失败时 GitHub 上传动作也尚未直接验收；未改共享服务、数据卷或临床规则。

远端补验：[Actions #26](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42374281253) 在 `9fae4c7` 上 5 个作业均成功，synthetic-browser 先运行 5 项单测，再运行 Chromium 10 项，资源清理日志成功且无失败附件。ENG-04G 的生成端与正常路径因此标记 DONE；红色运行的 GitHub 附件上传仍未直接验证。

## 2026-11-10 DEMO-V2-15 选择合成患者测试卡片

用户实操确认原固定测试卡片可发布但无法选择内容，并明确希望继续合成 Demo。先核对干净 `f5abe1b` 和 Q-03/09/15，建立 `codex/demo-patient-card-selection`。新增两张服务端白名单的非指导合成卡片、医护页面选择和明确演示确认、`0015` 发布事件标题快照、患者当前标题展示；旧无代码发布历史仍可读。后端拒绝未知卡片、未经确认选择及额外视频地址；原权限、模拟同意、活跃绑定、CSRF、版本、幂等、撤回和审计保留。没有视频素材、审核结论或正式训练计划。

测试：后端 Ruff/53 passed、4 skipped；前端 Docker 完整依赖 build/lint/typecheck/25 tests；一次性 PostgreSQL 升级/API 5 passed；隔离 Chromium 10 passed 且临时资源清理成功。Windows 沙箱下 `uv` 缓存与本机不完整 `node_modules` 曾失败，改用项目 `.venv` 和镜像测试，不计为通过。共享本机合成库先 `pg_dump -Fc` 备份到 `exports/local-demo-pre-card-selection-20261110-232050.dump`（SHA-256 `CACBEBB4613DFE722A6FB98DBDB52E4EA70D6154D6DF7C18C301D9A940A64419`），再向前迁移 `0014→0015` 并部署新镜像；对象 9、评估 4、发布 5 行数不变，登录 200、ready 成功。未触碰 Research 或执行 populated downgrade；新分支未推送，远端 CI 未验收。下一患者任务 DEMO-V2-16 待合成视频素材及审核边界；真实患者与正式视频仍受审批。

## 2026-11-10 DEMO-V2-16A 合成视频工程契约

从干净 `ba9edf6` 核对：患者页只有视频待添加，API 固定 `awaiting_review`，仓库无视频文件。本机 `ffmpeg` 不在 PATH，项目 Python 环境无视频编码库；现有隔离测试镜像有 Playwright 包但缺 Chromium 可执行文件。新增合成素材来源/授权/哈希、实际观看、追加核对、发布快照、患者逐次授权和撤回失效的工程契约，更新验收与交接。没有改应用代码、数据库或临床规则，也没有宣称视频可播放。开始时 `check_handoff.py` 通过（66 Task ID）；最终文档检查与 Git 状态见本次提交。DEMO-V2-16 实现等待可核验授权的非指导性合成视频，正式视频仍受 Q-15 阻断。

## 2026-11-11 DEMO-V2-17 合成发布条件提示

从干净 `d029c12` 建立 `codex/demo-publication-readiness`。用户要求跳过视频继续完善；核对实际页面发现缺模拟同意时发布按钮禁用不够明确，缺活跃绑定时只给笼统错误。新增获分配医护的只读、审计、no-store 条件 API；对象页分别显示模拟同意与活跃合成患者绑定，读取失败单独提示，重新检查使用全页刷新。发布 POST 的原有权限/同意/绑定/CSRF/幂等/版本门禁未变，撤回仍可操作；视频、临床规则、数据库模型与共享数据卷未改。

验证：Ruff 通过，后端 pytest 54 passed/4 skipped；本机前端缺 jsdom、@testing-library/react、@playwright/test，Vitest/typecheck 失败不算通过；复用完整依赖隔离镜像 lint/typecheck/27 tests/build 通过。一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，脚本核对临时容器/网络/镜像清理成功。本机合成站点仅重建前后端，/login 与 /ready 均 200。未推送或运行远端 CI；视频 DEMO-V2-16 仍待合成素材。

## 2026-11-11 ENG-04H 红色远端附件上传验收

从干净 `979cbf4` 建立 `codex/eng04h-failure-artifact`；本机浏览器清理契约 5 tests、交接检查 67 Task ID 通过。用临时工作流步骤生成仅两行合成文字的 `exports/eng04b-eng04h-probe/failure.txt` 并预期退出 1，提交 `ec20180` 到功能分支。[红色 Actions 42936844446](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42936844446) 中 synthetic-browser 作业按预期失败、附件上传步骤成功，其余四作业通过；下载附件 ID 13818941730 后核对 ZIP 只有 `eng04b-eng04h-probe/failure.txt`，内容为 `stage: controlled upload probe` 与 `error_type: SyntheticProbe`。附件摘要为 sha256:e1f72b90142d56f2b0872d360b452c05f1cac377470cba857777ffedc84e3c47；忽略目录 `exports/eng04h-probe.zip` 留作本机合成证据。

`fc95f45` 移除探针，最终工作流与任务前相同。[正常 Actions 42937146970](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42937146970) 五作业均成功，真实 Chromium 10 passed，脚本确认本次容器、网络和镜像清理。未改业务代码、数据库或共享本机服务，未合并或推送 main；本分支已推送以运行测试。ENG-04 父任务仍进行中，正式临床流程受审批。

## 2026-11-11 DEMO-V2-18 患者自报完整更正历史

从干净 `7b27d5a` 建立 `codex/demo-patient-report-history`。实际患者历史原只对当前版本显示发生时间与时长，旧版本省略这些事实和更正原因。现将当前及旧修订分别展示发生时间、训练状态、时长或未知、不适及描述、保存时间和更正原因；旧修订按修订号倒序。仅变更患者端展示和测试，不改后端 API、数据库、视频、临床判断或异常处置。

Docker Desktop 起初未运行，启动已安装程序后以完整依赖隔离镜像运行前端 lint/typecheck/28 tests/build，均通过；一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，包含患者更正后刷新并展开旧版本核对，脚本确认本次临时容器/网络/镜像清理。本机原 Compose 数据库卷保留并重建前端，/login 与 /ready 均 200。后端未修改，本分支未推送或运行远端 CI。下一患者视频任务 DEMO-V2-16 仍待素材，正式临床与真实患者审批未变。

## 2026-11-11 DEMO-V2-19 患者自报北京时间一致性

从干净 `62dd00a` 建立 `codex/demo-patient-report-time`。核对发现历史展示固定北京时间，原更正预填和提交却依设备时区。表单现明确标注北京时间；更正预填与历史一致，新填时间按北京时间转换为带时区瞬时值，未改发生时间的更正保留原始秒数。仅前端和文档；已有行、API、数据库、权限、临床规则与视频状态均未改变。

验证：隔离镜像前端 lint/typecheck/30 tests/build 通过，`TZ=America/Los_Angeles` 下定向组件 3 passed；一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，脚本核对本次临时容器/网络/镜像已清理；交接检查 70 Task ID 与链接通过，`git diff --check` 通过。本机仅重建前端，`/login` 与 `/ready` 均 200，原数据库卷保留。后端未改，本功能分支未推送或运行远端 CI。下一步可核对工作人员自报时间标注；视频 DEMO-V2-16 继续待素材，真实患者审批不变。

## 2026-11-11 DEMO-V2-20 医护端自报时间区分

从干净 `6af3b9b` 建立 `codex/demo-staff-report-time`。核对医护对象页发现自报发生时间虽已按北京时间格式化，但未标时区，且未显示每条修订的保存时间。现在为每条返回的合成自报修订分别标明北京时间的发生/保存时间，并保留原始 `datetime` 语义；患者端写入、后端接口、权限、数据库和临床处置未变。

验证：隔离镜像前端 lint/typecheck/30 tests/build 通过；一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，含患者写入/更正后的工作人员展示，临时容器/网络/镜像清理成功；交接脚本和差异检查见本次检查点。本机仅重建前端，`/login` 与 `/ready` 均 200，数据库卷保留。本功能分支未推送或运行远端 CI。下一独立合成候选是工作人员端多条自报修订的当前/旧版分组；视频仍待素材，真实患者审批不变。

## 2026-11-11 DEMO-V2-21 医护端患者自报修订分组

从干净 `350c28f` 建立 `codex/demo-staff-report-history`。核对发现工作人员对象页将同一患者自报的全部修订平铺。现在以报告 ID 分组，最高修订号为当前版，各组按当前版保存时间倒序；旧版折叠并按修订号倒序。继续保留原始事实、北京时间发生/保存时间、未知与零、修订原因及空/读取失败区别；不把旧版计为独立训练，也不增加临床处置。

验证：隔离镜像前端 lint/typecheck/32 tests/build 通过；一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，含更正后医护端旧版展开，脚本确认本次临时容器/网络/镜像清理；交接检查及差异检查见本次检查点。本机仅重建前端，`/login` 与 `/ready` 均 200，数据库卷保留。后端/API/数据库/权限未改，本功能分支未推送或运行远端 CI。视频继续待素材，真实患者审批不变。

## 2026-11-11 DEMO-V2-22 患者端多条自报排序一致性

从干净 `0067dc9` 建立 `codex/demo-patient-report-order`。核对患者端多条自报沿接口原顺序展示，新保存直接前插，缺稳定排序规则。现以各记录当前修订的保存时间倒序排列，同时间按报告 ID 稳定排序；旧版继续归属原报告。合成患者与医护端排序含义一致，不把发生时间误作保存先后，也不改变写入、权限、数据库或临床处置。

验证：隔离镜像前端 lint/typecheck/33 tests/build 通过；一次性 PostgreSQL→FastAPI→Next→Chromium 10 passed，包含发生较早但保存较晚的第二条报告在患者保存/刷新及医护端排序，脚本确认临时容器/网络/镜像清理；交接检查与差异检查见本次检查点。本机仅重建前端，`/login` 与 `/ready` 均 200，数据库卷保留。本分支未推送或运行远端 CI。视频继续待素材，真实患者审批不变。

## 2026-11-11 ENG-04I 最新合成双端分支远端 CI 验收

从干净 `ce964bc` 的 `codex/demo-patient-report-order` 分支核对 origin 后，仅推送该功能分支以触发既有 GitHub Actions；未改源代码、工作流、main 或共享本机服务。远端同名分支此前不存在；推送的 commit 为 `ce964bc85b826f8c0da34c84df0dbf3ee44e1ab1`。

[Actions 42953445347](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42953445347) 整体 completed/success，backend、frontend、synthetic-browser、ml、docs 五作业均成功；后端 58 passed、前端 33 tests、浏览器 10 passed、清理契约 5 tests。浏览器日志确认本次一次性容器、网络、镜像已消失，成功运行无失败附件。该证据只针对上述代码提交与合成数据，不代表正式临床或真实患者准入。本次验收文档检查点将保留在本地，是否同步以最终 Git 状态为准。

## 2026-11-11 ENG-04J GitHub Actions Node.js 24 运行时维护

在 `codex/demo-patient-report-order` 的干净检查点 `a42600f` 核对官方 `action.yml`：`checkout@v5`、`setup-node@v5`、`setup-python@v6`、`setup-uv@v7` 和 `upload-artifact@v6` 均声明 `node24`。只将工作流 Action 升级，`setup-node` 加 `package-manager-cache: false` 保持原缓存行为。工作流提交 `2ba611b` 已推送到该功能分支，未动 main。PyYAML 在本机缺失，本地 YAML 解析未运行；`git diff --check`、交接脚本通过。

[Actions 42954953230](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42954953230) 对 `2ba611b` 完成且成功，五作业均通过；后端 58 passed、前端 33 tests、ML 4 passed、隔离浏览器 10 passed、清理契约 5 tests。本次临时容器/网络/镜像均已消失，五作业日志无 Node.js 20 Action 弃用提示。前端仍有 `punycode` 弃用提示。绿色运行按预期跳过失败附件上传，`upload-artifact@v6` 红色路径待 ENG-04K 复验。未改应用代码、本机站点、数据库或临床规则；本次文档检查点将保留在本地，以最终 Git 状态为准。

## 2026-11-11 ENG-04K Node.js 24 失败附件复验

从干净 `4039eeb` 的 `codex/demo-patient-report-order` 继续；本地清理契约 5 tests、交接检查通过。在 `b392c21` 临时加入仅写两行合成诊断文字并退出 1 的探针。[红色运行 43029229695](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43029229695) 的探针按预期失败、`upload-artifact@v6` 上传成功，其余四作业通过。下载附件 ID `13860666093` 后断言 ZIP 只有 `eng04b-eng04k-probe/failure.txt`，内容为 `stage: controlled upload probe` 和 `error_type: SyntheticProbe`；SHA-256 `a067f637ba29c765b5532b5f705a77ade2f47a91f83c64ae16fca842fcc3dc08` 与 GitHub 一致。合成证据保留在忽略目录 `exports/eng04k-probe.zip`。

`713ef45` 移除探针并推送，最终工作流与任务前完全相同。[恢复运行 43029483196](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43029483196) 五作业全部成功；浏览器 10 passed、清理契约 5 tests，日志确认本次临时容器/网络/镜像消失，失败附件列表为空。该验收只证明受控合成失败下的上传，不证明真实数据附件安全。应用代码、本机站点和临床规则未修改，未合并 main；验收文档检查点保留本地，最终状态以 Git 为准。

## 2026-11-11 DEMO-V2-23 合成双端演示操作说明

核对 `frontend/app/participants/[id]/publication-controls.tsx`、患者页面/表单、`frontend/e2e/patient.real.ts` 及现有 PRD/验收后，新增[双端演示操作说明](product/PATIENT_DEMO_WALKTHROUGH.md)：本机准备、医护选择与发布测试卡片、患者查看/自报/更正、医护查阅/撤回，写明页面应出现的结果和按钮灰色时的检查点。文档明确合成卡片不是训练方案、视频仍待添加、自报不触发处置；没有改页面、API、临床规则或数据库。该任务只补操作说明，不将 AT-PAT-02/03 完整标准标为通过。`scripts/check_handoff.py` 通过（77 Task ID、本地链接完整），`git diff --check` 通过；代码测试未重跑。

## 2026-11-12 DEMO-V2-24 登录页合成账号快捷选择

从 `376fc9c` 的干净功能分支继续。登录页新增工作人员/患者演示账号按钮，只预填固定合成邮箱；切换时清除密码、聚焦密码框并说明密码来自本机 `DEMO_PASSWORD`。新增组件测试；`patient.real.ts` 改为实际点击两个按钮再完成原双端流程。宿主机依赖不完整，Vitest/typecheck 未运行成功；针对性 ESLint、差异及交接检查通过。提交 `a59bd25` 已推送至 `codex/demo-patient-report-order`。[Actions 43032174606](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43032174606) 五作业成功：前端 34、后端 58、ML 4、Chromium 10、清理契约 5，临时资源消失且无失败附件。本机仅重建前端，保留后端/数据库，`/login`、`/ready` 均为 200 且 HTML 含新按钮和提示。未合并 main；无临床规则、数据库或真实患者范围变化。

## 2026-11-13 DEMO-V2-25 登录密码显示与隐藏

在登录页加入可访问的显示/隐藏密码按钮；切换演示账号会清空旧密码并恢复隐藏。扩展组件测试，认证与权限不变。针对性 ESLint、差异与交接检查通过；隔离 Docker 前端 lint/typecheck/34 tests/build、一次性 PostgreSQL→Chromium 10 passed，临时资源清理。本机前端已重建，`/login` 与 `/ready` 为 200。任务临时测试镜像已删除。

`f54354f` 已推送；[Actions 43251807605](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43251807605) 五作业零步骤失败。连接器重跑返回 403 后，以空提交 `892137a` 重新触发；[43254096767](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43254096767) 同样零步骤失败且无日志。记录为外部 CI 阻断，没有反复重试或将其记作代码失败。未合并 main。

后续读取 `backend` check-run annotations，确认失败原文为 `The job was not started because your account is locked due to a billing issue.`；另一条 Ubuntu 26 迁移 annotation 只是 notice。故阻断定位为 GitHub 账户账单锁定，而非应用、测试命令或工作流步骤失败；待账户所有者处理后再运行远端 CI。

仓库所有者报告处理完成后，将本地文档提交 `67c6481`、`ee2bc7c` 推送至同一功能分支以复验，未改或合并 `main`。[Actions 43378326928](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43378326928) 仍在约 3 秒内五作业零步骤失败；`backend` check-run annotation 原文仍为相同账户账单锁定。未再重复触发，等待所有者或 GitHub Support 确认锁定实际解除。

## 2026-11-13 DEMO-V2-26 中文角色与当前账号提示

从 `da9abd5` 的功能分支继续，选择不依赖视频、临床审批或远端 CI 的中文演示易用性任务。新增集中角色标签映射，工作台、患者入口与管理员页显示服务端当前邮箱和中文角色；管理员角色选项只改标签，提交值保持原英文代码，未知代码原样回退。新增 2 项映射单测，并在工作人员、患者、管理员真实浏览器流程核对身份显示。宿主机 pnpm 因既有依赖目录不兼容未运行成功；已有测试镜像的一次性容器 lint/typecheck/36 tests/build 通过。首轮浏览器 9 passed/1 failed，原因是测试选择器同时匹配两个带“角色”的下拉框；限定 exact 后复跑 10 passed，临时容器/网络/镜像清理成功。无后端、数据库、临床规则或真实患者范围变化；远端 CI 账单锁定未解除，未触发推送。

## 2026-11-13 DEMO-V2-27 患者入口无法访问原因区分

从 `dcf035a` 继续，将患者首页原先混合“绑定撤销或服务不可用”的 null 状态拆为显式四类。页面在 `/patient/me` 403 时显示无有效绑定，401 回登录，其他非成功或网络异常显示服务暂不可用；正常本人页面不变。新增 4 项测试覆盖五种响应/异常情形，更新患者浏览器撤销断言和 API 文档。一次性前端容器 lint/typecheck/40 tests/build 通过；隔离 PostgreSQL→FastAPI→Next→Chromium 10 passed，资源清理成功。未改后端、数据库、权限或临床边界，未触发受账单锁定的远端 CI。

## 2026-11-13 DEMO-V2-28 患者入口状态重新检查

从 `6e60ba3` 继续，为患者端绑定不可用和服务不可用状态分别加入明确的重新检查按钮。客户端组件只调用 `router.refresh()`，由现有服务端页面重新读取状态；不写数据、不恢复绑定、不修改授权。新增 1 项组件测试，真实浏览器在撤销绑定后点击按钮并确认仍保持拒绝。一次性前端容器 lint/typecheck/41 tests/build 通过；隔离 PostgreSQL→FastAPI→Next→Chromium 10 passed，临时容器、网络和镜像清理成功。一次非提权重跑在 Docker 访问处被 Windows 拒绝并完成清理，提权完整复跑通过。未改后端、数据库或临床边界，未触发受账单锁定的远端 CI。

## 2026-11-13 DEMO-V2-29 患者自报读取失败重新检查

从 `2d6b40d` 继续。患者空间可用但自报读取失败时，页面现在隐藏填写表单/历史，显示明确失败提示和“重新检查记录”；按钮只刷新服务端页面。正常空记录仍解释为未知，不显示失败按钮。新增组件测试并扩展真实患者浏览器正常路径断言；隔离前端 lint/typecheck/42 tests/build、PostgreSQL→FastAPI→Next→Chromium 10 passed，临时容器、网络和镜像清理成功。未改 API、数据库、写入、权限、临床规则或异常处置，未触发受账单锁定的远端 CI。

## 2026-11-14 S6-03 本地视频姿态与基础运动学技术原型

从 `4f1051a` 的 `codex/demo-patient-report-order` 继续。实际核对 S6-01/02 只有合成线条壳，没有视频或识别；新增默认关闭且复用工作人员/编码对象作用域的 `/pose-lab`。前端本地加载固定 MediaPipe Full 模型和 WASM，10 Hz 提取 33 点，叠加骨架，计算肩/肘/髋/膝/踝角度范围、骨盆/腕/踝二维轨迹和时间，并显式导出 JSON/CSV。文件选择前要求确认合成/公开/明确授权用途；无摄像头、上传、API、数据库或浏览器存储。没有临床阈值、重复次数、SPPB/太极评分、安全结论或处方。

Node 26.13.0/pnpm 10.34.9 前端 lint/typecheck/build/47 tests 通过。为避免真实人体素材，用 imagegen 生成并提交明确合成的全身测试图（SHA-256 `3BE1425FEEFAE91D13BCDD3EFC1E2050E1CD7A19B8779523E3E3EC4A8D20B9A2`），Chromium 内录成短 WebM；ENG-04B 隔离 PostgreSQL→FastAPI→Next→Chromium 11 passed，实际至少一帧返回 33 点并导出，分析无非 GET 请求，临时容器/网络/镜像清理成功。共享本机前端用进程环境启用，`.env` 未改写；共享账号专项运行因密码状态不一致未登录，未重置或修改账号。远端 CI 未触发，账单锁定阻断未冒充通过。

## 2026-11-14 S6-05 姿态质量覆盖与人工标注准备

S6-04 因缺可核验授权样本和人工标注约定不能安全启动，选择其无样本依赖的准备切片。姿态摘要现以全部采样时刻为分母输出逐关键点覆盖率、十个关节角可用率和最长连续漏检采样数；结果页明确比例不表示视频合格、动作正确或临床可用。新增按时间戳对齐的空白人工标注 CSV，预留事件、重复、阶段、参考关节/角度和备注，不预设动作语义或阈值，也不含视频/文件名。

前端 lint/typecheck/49 tests 通过，新增单测覆盖低置信点、连续漏检和模板。ENG-04B 隔离生产构建及 PostgreSQL→FastAPI→Next→Chromium 11 passed，合成 WebM 实际推理、JSON/模板下载与无上传均通过；临时容器、网络和镜像清理成功。未运行远端 CI，S6-04 仍等待样本与标注方案。

## 2026-11-14 S6-06 浏览器本地人工时间点标注助手

S6-04 仍因缺可核验授权样本和人工标注方案不能启动，因此继续独立的无样本准备切片。工作人员可在已载入视频的当前时刻添加自定义事件，并可选记录重复序号、自定义阶段、参考关节和非身份备注；有模型结果时附最邻近采样角度，否则保持未知。标注只在页面内存中，按时间排序、可删除并导出 CSV；新视频会清空，不上传、不持久化。没有预设五次坐站/太极动作语义、自动计次、阈值或评分。

项目指定 Node 26.13.0/pnpm 10.34.9 下前端 lint/typecheck/52 tests 通过；首次命令误用 Codex 自带 Node 24/pnpm 11，依赖检查在非 TTY 中止，未进入测试，随后显式激活项目工具链重跑通过。ENG-04B 隔离生产构建与 PostgreSQL→FastAPI→Next→Chromium 11 passed，真实合成 WebM 推理后成功新增标注、下载已填写 CSV，分析无非 GET 请求；脚本确认本次临时容器、网络、镜像清理成功。未触发远端 CI，S6-04 仍等待样本与人工协议。

## 2026-11-15 S6-07 人工参考角与模型角分离

在没有获授权样本可启动 S6-04 的情况下，继续无样本依赖的验证准备。核对 S6-06 发现 `manual_reference_angle_deg` 被模型最近采样角度代填，文档称“人工参考”而代码实际是模型值。现拆分人工输入、模型最近帧角度和绝对差值；人工角必须关联关节且在三点夹角几何域 0–180 度，差值仅在双方已知时计算。未知不补零，不设误差合格线，也不生成评分。

项目工具链下前端 lint/typecheck/53 tests 通过；一次组合基线命令在 Vitest 启动后无总结，未计为通过，随后单独完整重跑获得明确 20 files/53 tests 通过。ENG-04B 隔离生产构建与 PostgreSQL→FastAPI→Next→Chromium 11 passed，合成 WebM 实际推理后填写人工角并下载人工/模型/差值分列 CSV，分析无非 GET 请求；临时容器、网络和镜像清理成功。未触发远端 CI，S6-04 仍等待样本来源、授权与人工协议。

## 2026-11-15 S6-08 本地角度对照描述性摘要

继续无样本依赖的 S6-04 准备切片。新增总体/分关节可比较数、人工/模型缺失数和平均/中位/最大绝对差值；只纳入人工/模型角同时已知的行，未知不补零。新增聚合 JSON 不带事件、阶段、备注、视频或文件名，不设置误差阈值或质量结论。

项目工具链下前端 lint/typecheck/54 tests 通过。ENG-04B 首轮 10 passed/1 failed，失败为 `getByText('1 / 1')` 同时匹配分析帧数、覆盖率和摘要的测试选择器歧义，产品数据正常；保留忽略目录下的合成失败附件。改精确匹配后完整复跑 PostgreSQL→FastAPI→Next→Chromium 11 passed，摘要 JSON 实际下载、聚合值为数值且不含事件/视频字符串，分析无非 GET 请求；两轮临时容器、网络和镜像均清理成功。未触发远端 CI，S6-04 仍等待获授权样本与人工标注方案。

## 2026-11-17 S6-04 首个五次坐站样本检查点

用户提供一段声明为本人/志愿者、已允许本机技术测试的侧面五次坐站视频（编码 `SYN-5STS-001`，声明 5 次、无剪辑/慢放）。先修复 Docker Desktop 不完整安装：确认 24.11 GiB WSL 数据盘仍在 `D:\DockerData\DockerDesktopWSL`，保存约 1.5 KiB 设置/WSL 注册备份，用 Docker 官方签名且校验匹配的 4.97.0 同版本安装包覆盖修复；引擎 29.9.2 恢复，5 个容器、7 个镜像和 `infra_pgdata` 卷仍在，任务下载的 591.8 MiB 安装包已删除。

随后以原 PostgreSQL 卷、FastAPI、启用姿态原型的 Next 生产构建和本机 Edge 实际分析。视频 16.52 秒、1280×720；10 Hz 共 166 帧，165 帧检出（99.4%），最长整体漏检 0.1 秒，分析期没有非 GET 请求，JSON/CSV 输出到 Git 忽略目录。侧面遮挡使左肘/腕/膝/踝覆盖为 0%；右髋/膝/踝角可用率 99.4%/95.8%/80.7%，末段足部和零散膝角缺失。角度序列描述性呈五个伸展区间，但没有阶段定义或自动计次，不当作准确率。S6-04 更新为 IN_PROGRESS；人工时刻/参考角协议、时间/角度误差、太极样本与多条件失败集仍缺，未触及临床阈值或评分。

## 2026-11-17 S6-09 关节角度时间曲线

在浏览器本地姿态结果中新增可切换关节的角度—时间曲线，默认使用覆盖率最高的关节。纯函数把每段连续已知角度拆开，未知采样不补零、不插值、不跨缺口连线；页面明确不自动计次、不定义阶段或动作质量。前端 lint/typecheck/55 tests 和 Next 生产 build 通过。用获授权本机 `SYN-5STS-001` 在 Edge 复验，右膝显示 4 个连续折线段且分析无非 GET 请求；原视频未上传，专项摘要只在 Git 忽略目录。S6-09 DONE，S6-04 继续等待人工时序/角度协议、误差对照和太极样本。

## 2026-11-17 S6-10 角度曲线与视频时间联动

角度曲线新增当前视频时刻游标和时间定位滑块；视频播放/拖动同步游标、滑块和人工标注时刻，滑块反向定位视频及最近采样骨架。新增 `timelinePositionRatio` 边界测试，不插值缺失角度，不产生阶段、次数或质量判断。前端 lint/typecheck/56 tests、Next 生产 build 通过。真实 Edge 专项首轮因 Playwright 对范围值 `4.0` 报格式错误而失败，改用等价 `4` 后复跑通过；`SYN-5STS-001` 验证 1.2 秒正向同步、4.0 秒反向定位且无非 GET 请求。原视频未上传，S6-10 DONE；S6-04 的人工协议、误差和太极样本缺口不变。

## 2026-11-17 S6-11 角度曲线人工标注位置

人工时间点标注同步显示为角度曲线标记和可点击的“时刻 · 事件”按钮；按钮回跳复用本地视频/骨架/游标联动，删除标注会同步移除表格、标记和按钮。事件语义仍由人工填写，不预设五次坐站或太极阶段。前端 lint/typecheck/56 tests、Next 生产 build 通过；`SYN-5STS-001` 本机 Edge 在 4.0 秒新增 1 个标记、从 0 秒点击回到 3.999998 秒，删除后标记/按钮均为 0，分析和标注无非 GET 请求。原视频未上传，S6-11 DONE；S6-04 仍等待正式人工协议和参考标注。

## 2026-11-17 S6-12 本地导入人工标注 CSV

新增固定格式人工标注 CSV 本地恢复：1 MB 上限、严格表头/列数/时间/重复/关节/人工角校验，非空标注禁止导入，模型角和差值忽略文件值并按当前视频重算。前端 lint/typecheck/58 tests、Next 生产 build 通过；`SYN-5STS-001` 本机 Edge 完成导出→删除→导入，恢复 1 条标注/曲线标记，并把故意写入的模型角 0°和差值 100°重算为 170°/70°，全程无非 GET 请求。原视频/CSV 未上传，S6-12 DONE；人工事件仍不是获批准协议真值，S6-04 缺口不变。

## 2026-11-17 S6-13 标注 CSV 导入前预览确认

CSV 校验和当前视频派生值重算后先进入待确认内存状态，只显示条数、起止时刻、人工角数量和关节，不显示本地文件名；确认后才写入正式内存标注，取消保持空状态。前端 lint/typecheck/58 tests、Next 生产 build 通过；`SYN-5STS-001` 本机 Edge 预览为 1 条/4.0–4.0 秒/1 条人工角/右膝，测试文件名不可见，确认前和取消后标记 0，第二次确认后标记 1，模型角/差值仍为重算的 170°/70°，全程无非 GET 请求。S6-13 DONE，预览不审核人工事件语义，S6-04 缺口不变。

## 2026-11-17 S6-14 编辑已有人工标注

人工标注表格新增编辑：定位原时刻并恢复人工字段，保存按原 ID 替换且保留时刻，参考关节改变时按当前视频重算模型角；取消不保存，删除编辑中记录同步退出。前端 lint/typecheck/58 tests、Next 生产 build 通过。`SYN-5STS-001` 专项首轮因事件名包含“编辑”造成 Playwright 选择器歧义而失败，改精确按钮后复跑通过：视频回到 3.999998 秒，保存后 1 行/1 标记、时刻 4000.0 ms、右髋模型角 164.5°，取消后原值保持，全程无非 GET 请求。S6-14 DONE；编辑不审核事件语义，S6-04 缺口不变。

## 2026-11-17 UTC · S6-04 单样本目视时间对照

以 0.1 秒间隔查看已授权侧面视频，先记录五次可见直立的区间，再按目视划定的循环窗口对照既有右髋和右膝角峰。第五次直立约在 14.2–14.4 秒，首帧已前倾，口令未核实。报告记录窗口及缺失边界。S6-04 保持 IN_PROGRESS，独立复核、计时计次、参考角及太极样本待补。

用户随后报告无起立口令并提供五次直立时间。第 2、3、5 次与初查区间重合，第 1、4 次有差异，两组原始记录均保留在验证报告中。

## 2026-11-17 UTC · S6-04 离线坐站计次首跑

复用姿态 CSV 骨盆纵坐标，依时间顺序确认低位至高位候选。样本输出 3.80、7.20、10.60 秒，漏第 1、5 次，中间候选较用户记录早约 0.30–0.46 秒。ML 基线 4 项通过，新增后 9 项通过。证据、参数和输入哈希见本机验证报告。

## S6-04 髋膝计次方案

保留骨盆默认路径，增加髋膝模式。在同一开发样本输出 5 个候选，骨盆复现 3 个。髋膝候选均早于用户记录。Ruff 和 12 项 ML 测试通过，独立复测待获授权新样本。

## S6-04 第二段获授权视频盲测

本机 Edge 108/108 帧检出人体。骨盆候选 3.00、6.00、9.00 秒，固定右髋膝模式信号不足，左髋膝各 108 帧可用。沿用原参数，等待目视时间对照。

用户随后确认共三次，目视时刻与程序候选一致。该确认发生在候选公布后，记录为目视一致，独立计时误差留空。

## S6-04 髋膝自动选侧

新增按同侧髋膝配对样本数选侧。两个授权样本分别选右与左，输出 5 和 3 个候选。骨盆基线复现。Ruff 和 14 项 ML 测试通过，独立计时待新样本。

## DEMO-V2-30 患者取消更正

复核患者表单发现取消更正会把历史记录内容留在新增表单。现暂存并恢复原新增草稿，取消时清空更正状态。新增组件和隔离浏览器断言。前端 lint、typecheck、60 项测试、生产构建及隔离 Chromium 11 项通过，临时容器、网络和镜像已清理。

## DEMO-V2-31 患者记录读取恢复

失败状态跟随当前服务器结果，避免因客户端首次状态卡住。合并成功刷新取得的修订与当前会话保存回执，按修订 ID 去重。新增失败恢复及成功刷新组件回归。前端 lint、typecheck、62 项测试、生产构建及隔离 Chromium 11 项通过，临时资源已清理。

## S6-15 网页坐站候选

将离线髋膝 v2 判定移植到浏览器，展示选侧、配对和候选位置，支持视频定位。连续切换视频验证发现沿用姿态跟踪状态会妨碍重新分析，现每次分析重新初始化。前端 lint、typecheck、65 项测试和生产构建通过。

最终本机双视频复跑，候选 5/3 个及各自时间与离线一致，视频定位和标记独立性通过。SDK 关闭时的日志请求在初次复跑被测试守卫拦截，完整导航应用姿态页连接限制后，测试守卫未观察到外部或写入请求。详见本机验证报告。

最终隔离 Chromium 11 项通过，覆盖姿态页完整导航应用连接限制、重新分析清除以及原有流程。临时容器、网络和镜像已清理。

## S6-16 坐站候选与人工标注对照

增加手动配对、带方向时间差、未配对列表和本机 CSV 下载。两段视频在 Edge 验证早 0.40 秒和晚 0.20 秒、导出以及删除解除配对。独立计时仍归 S6-04。

前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 11 项通过，隔离资源已清理。

## S6-17 坐站对照摘要

在现有手动对照中增加实时配对计数和平均、最大绝对时间差。补充组件断言验证双向差值不会抵消、取消和删除时立即更新及空配对提示。前端 lint、typecheck、67 项测试和生产构建通过。

本机 Edge 用首段已授权视频核对摘要。两组配对显示平均绝对差 0.30 秒、最大绝对差 0.40 秒，取消配对后即时更新，网络守卫无拦截。

隔离 PostgreSQL、FastAPI、Next、Chromium 的 11 项浏览器回归通过，临时容器、网络和镜像已清理。

## S6-18 仅看原视频

姿态实验室开放分析前的原视频标注模式，可定位、标注和导出，退出后保留标注。对同一已开始分析的片段锁住模式入口。前端 lint、typecheck、67 项及生产构建通过。

隔离 Chromium 11 项通过，专项验证导出 0.4 秒人工标注、模式内无模型资源请求、退出后正常分析并保留标记。临时容器、网络和镜像已清理，本机生产前端已更新，登录页复核返回 200。

## DEMO-V2-32 工作台编号搜索

纠正搜索标签，支持编号片段，忽略大小写和首尾空格，增加匹配提示和清除后焦点恢复。浏览器回归覆盖找到、未匹配、清除、重新打开数据库支持的已确认方案。

前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 11 项通过。隔离环境已清理，本机登录页返回 200。

## DEMO-V2-33 快速建档恢复

区分已创建档案与已创建评估，阶段失败后提供对应恢复入口。表单暂停继续提交，提供独立清空并录入另一对象操作。新增隔离浏览器故障回归，修正 DEMO-V2-32 台账表格的列分隔符。

前端 lint、typecheck、67 项测试及生产构建通过。首轮浏览器回归误匹配 Next.js 的路由提示，限定测试定位后完整复跑 12 项通过。已验证原档案读取、原 8 分草稿继续确认且没有额外建档请求。隔离资源清理成功，本机前端登录页返回 200。

## DEMO-V2-34 建档冲突入口

2026-11-17。建档返回 409 后读取服务端授权列表，只为同研究的完整编号提供原档案入口。浏览器验证已分配和未分配的真实重复冲突、模拟跨研究/部分匹配、编辑清除链接和无后续写入。前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 13 项通过；临时资源已清理，本机登录页返回 200。

## DEMO-V2-35 快速评估缺项提示

2026-11-17。三个快速评估必填项获得独立提示和首项焦点。浏览器验证没有缺项建档请求，人工 0 分进入已有 IV 级合成演示流程，普通建档仍可跳过快速评估。前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 14 项通过；临时资源已清理，本机登录页返回 200。

## DEMO-V2-36 快速评估测量日期

2026-11-17。新提交按北京时间中午转换测量日期。上海和夏威夷浏览器的写入时间与刷新后回显一致。前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 16 项通过；临时资源已清理，本机登录页返回 200。

## DEMO-V2-37 工作台所属研究与档案隐藏

2026-11-17。列表按授权研究映射研究编号，按账号保存本浏览器的隐藏偏好。修正组件测试选择器和 JSDOM 存储模拟后，前端 lint、typecheck、68 项测试、生产构建及隔离 Chromium 17 项通过。浏览器验收验证档案仍可读取且无写入请求。临时资源已清理，本机登录页返回 200。

## S6-19 五次坐站计时复核

2026-11-18。用户确认先推进五次坐站，太极评分由用户向团队确认。姿态实验室支持人工起止、选配程序候选、未知原因、确认及本地 CSV。前端 lint、typecheck、69 项测试、生产构建及 17 项隔离 Chromium 测试通过，隔离资源已清理，本机登录页返回 200。

## 2026-11-20 C-01 本地实时骨架

已有姿态实验室增加摄像头授权、预览、同源模型推理、骨架显示和停止释放。前端 69 项与隔离 Chromium 17 项通过，合成摄像头画面验证实际绘图和轨道停止。目标手机验证、患者流程接入和 C-02 独立样本对照待后续跟进。

## C-02 实时摘要的本地交接

实时摄像头结果支持停止后导出 JSON，工作人员可在姿态实验室重新打开并核对计数、时长和关节角范围。Chrome 合成用例验证导出、回读、拒绝矛盾计数及无写入请求。真机、任务关联及独立坐站样本对照继续待办。

## 2026-11-20 C-01 先预览再识别

工作人员姿态实验室拆分摄像头预览和开始识别。前端类型检查、lint、69 项前端测试及 17 项隔离 Chromium 测试通过，临时容器、网络及镜像已清理。本机演示登录页返回 HTTP 200。

## 2026-11-20 C-01 摄像头权限恢复补验

前端类型检查、lint、69 项前端测试和 17 项隔离 Chromium 测试通过。模拟权限拒绝后重试及取消后的迟到轨道释放，取消无预览或摘要，随后成功识别。临时容器、网络和镜像已清理。

## 2026-11-20 C-01 竖屏预览

390 像素宽视窗中验证合成竖屏摄像头的预览、识别和摘要导出。前端类型检查、lint、69 项前端测试及隔离 Chromium 通过，临时资源已清理，本机登录页返回 HTTP 200。

## 2026-11-20 C-01 摄像头选择

已接入默认与后置摄像头选项。前端类型检查、lint、前端测试与 17 项隔离 Chromium 测试通过，验证后置不可用时切回默认并继续识别。临时资源清理通过，本机登录页返回 200。

## 2026-11-20 C-01 手机实测准备

新增手机实测清单，覆盖权限、镜头、取景、骨架、释放和摘要。确认现有 Compose 只绑定本机回环地址。目标设备和可访问的 HTTPS 合成演示地址待就绪。

## 2026-11-21 C-01 iPhone Safari

用户确认预览、实时骨架和停止功能正常。其余真机检查按清单跟踪。

## 2026-11-21 C-01 患者端合成联调

合成患者端复用实时摄像头，发布及本人绑定门禁生效。类型检查、lint、69 项前端测试及 17 项隔离 Chromium 测试通过，临时资源已清理。患者端手机骨架待实测。

## 2026-11-21 合成患者操作闭环

患者端可从摄像头演示继续填写训练与不适，跳转时释放摄像头并聚焦记录区。前端类型检查、lint、69 项测试与 17 项隔离 Chromium 通过，临时资源已清理。真机观察到外套下漏识别与跟随延迟，后续独立验证。

## 2026-11-21 工作人员档案快捷入口

新增发布和自报快捷入口。前端类型检查、lint、69 项前端测试和 17 项隔离 Chromium 通过，临时资源已清理。手机端闭环复验暂缓。

## 2026-11-21 患者自报保存定位

保存或更正后定位本次记录。前端类型检查、lint、69 项前端测试和 17 项隔离 Chromium 通过，临时资源清理通过。

## 2026-11-21 合成卡片视频状态

工作人员显示视频待提供和核对，患者显示暂无可播放视频。17 项隔离 Chromium 通过并清理资源。播放实现待可核验素材。

## 2026-11-21 合成卡片发布前预览

工作人员可核对接收档案、标题和患者端正文。69 项前端测试与 17 项隔离 Chromium 通过，临时资源已清理。视频与真机复验暂缓。

## 2026-11-21 工作人员不适筛选

按自报当前版本筛选并保留旧版历史。前端 69 项、隔离 Chromium 17 项通过，临时资源清理完成。Windows 沙箱回环卡住，改在宿主机定位并同步 OpenAPI 快照，Ruff 与后端回归通过。

## 2026-11-22 工作人员自报日期查询

筛选依据当前记录的北京时间发生日期。类型检查、Lint、69 项前端测试、17 项隔离 Chromium 通过，临时资源已清理。

## 2026-11-22 手机闭环的反馈版本关联

新增可空的发布版本关联和复合外键。Ruff、54 项后端（4 跳过）、69 项前端及 17 项隔离 Chromium 通过，迁移和清理成功。现用演示库尚未迁移。

## 2026-11-22 手机演示任务控制

合成患者端增加开始、暂停、继续和结束后进入自报。17 项隔离 Chromium 通过，核对摄像头释放、反馈和工作人员回看，临时资源已清理。

## 2026-11-22 同任务回传姿态摘要

患者可主动提交三个计数，工作人员从任务版本关联的反馈读取，更正保留原摘要。69 项前端、54 项后端（4 项跳过）、17 项隔离 Chromium 通过并清理。现用合成数据库备份经目录校验后迁移至 0017；本机与已有 HTTPS 演示登录页均返回 200。手机完整验收待做。

## 2026-11-22 按任务版本核对反馈

发布历史新增版本核对入口，按该发布过滤反馈及姿态摘要。隔离 Chromium 17 项通过，临时资源已清理。

## 2026-11-22 QA-01 摄像头异常反馈路线

明确跳过摄像头入口。模拟拒绝权限和模型下载失败后仍可提交当前任务反馈。70 项前端及 17 项隔离 Chromium 通过，临时资源已清理。手机完整验收待做。

## 2026-11-22 QA-01 首条手机演示

用户确认 SYN-001 版本 5 患者保存成功，工作人员看到姿态摘要。更新真机记录与交接。

## 2026-11-23 A-02 / DEMO-V2-38 人工复核

接续现用工作区，实际 HEAD 82e1a6b、干净状态；此前手机闭环已提交。读一周计划及 Notion 当前项目记录后，本轮补精确反馈修订的独立追加复核，保留患者事实/摘要与旧复核。已汇报范围再实施，文件修改前留存副本。Ruff、后端 60 passed / 4 skipped、前端 73 tests/lint/typecheck、隔离 PostgreSQL 5 tests、Docker build、隔离 Chromium 17 tests 通过，隔离资源清理成功。详情及初次测试设置修正见 [A-02 验证](testing/A-02-STAFF-REVIEW.md)。视频/精度继续暂缓；不推送或合并 main。

## 2026-11-23 QA-01 手机复核准备

续接 677241b，发现原公开来源和姿态开关未随上轮重建保留，备份本机环境后恢复既有隧道设置。实际验证本机双账号、SYN-001 版本 5 复核页、患者入口及角色隔离，公开登录页 200、虚构输入 401。真机保存和刷新等待实测反馈。

## 2026-11-23 DEMO-V2-39 发布与撤回恢复

前端在结果不明时保留原操作、版本、参数和幂等键，禁用其他操作并提供重读。撤回冲突由组件测试验证。首次隔离 Chromium 的提示断言同时命中 Next.js 路由提示，限定发布区域后，全量 17 项通过且一次性资源清理成功。前端 lint、typecheck、74 项及 Docker 生产构建通过。既有手机演示使用原运行版本，真机复核 QA-01 待反馈。

## 2026-11-23 DEMO-V2-39 现用演示更新

用 `aa0790a` 更新现用 Compose 前端。检查了 Compose 配置、浏览器包和本机双角色，公开 HTTPS 登录页及后端 ready 返回 200。更新前后 SYN-001 的 5 项发布、1 项反馈和 0 项复核响应完全一致。现用后端、数据库和隧道容器 ID 一致。QA-01 的 iPhone Safari 复核保存与刷新继续待实测。

旧前端镜像另存为 `taiji-demo-frontend:before-aa0790a`，记录位于 `private-data/backups/2026-11-23-demo-v2-39-before/runtime-rollout.json`。如需恢复，先执行 `docker image tag taiji-demo-frontend:before-aa0790a infra-frontend:latest`，再执行 `docker compose --env-file .env -f infra/compose.yaml up -d --no-deps --no-build frontend` 并重新检查登录页。

## 2026-11-23 DEMO-V2-40 待复核筛选

加入工作人员待复核筛选，按任务关联与反馈当前修订判断。将当前页面保存成功的复核同步给列表，取消筛选后可直接回看。复核读取失败时不显示筛选入口。lint、typecheck、75 项前端及 17 项隔离 Chromium 回归通过，Docker 生产构建成功，一次性资源清理通过。现用手机演示仍是 DEMO-V2-39。

## 2026-11-23 DEMO-V2-40 现用演示更新

使用 `adc576c` 更新现用 Compose 前端。已核对本机双角色、SYN-001 版本 5 的待复核筛选、原摘要、患者摄像头入口和复核权限，公开登录页及后端 ready 返回 200。更新前后的 5 项发布、1 项反馈和 0 项复核响应一致。后端、数据库和现有隧道容器 ID 一致。QA-01 的 iPhone Safari 复核保存与刷新待实测。

旧前端保留为 `taiji-demo-frontend:before-adc576c`，镜像记录保存在 `private-data/backups/2026-11-23-demo-v2-40-before/runtime-rollout.json`。如需恢复，先执行 `docker image tag taiji-demo-frontend:before-adc576c infra-frontend:latest`，再执行 `docker compose --env-file .env -f infra/compose.yaml up -d --no-deps --no-build frontend` 并检查登录页。

## 2026-11-23 DEMO-V2-41 指定版本链接核对

指定任务版本无法核对时在反馈区域显示原因及恢复入口。撤回事件序号和重复参数不会打开全部反馈，原发布版本可从历史回看。前端 lint、typecheck、76 项测试、Docker 生产构建和隔离 Chromium 17 项通过，隔离资源清理成功。现用手机演示仍运行 DEMO-V2-40。

## 2026-11-23 DEMO-V2-41 现用演示更新

使用 `a303fdd` 更新现用 Compose 前端。公开登录页与后端 ready 返回 200。本机双角色烟测通过，SYN-001 的 5 项发布、1 项反馈、0 项复核响应前后一致，后端、数据库及现有隧道容器 ID 一致。尚待 QA-01 的 iPhone Safari 复核保存与刷新实测。

旧前端保留为 `taiji-demo-frontend:before-a303fdd`。需要回滚时，用 `docker image tag taiji-demo-frontend:before-a303fdd infra-frontend:latest` 恢复镜像，再执行 `docker compose --env-file .env -f infra/compose.yaml up -d --no-deps --no-build frontend` 并检查登录页。

## 2026-11-24 合成太极动作多选

工作人员独立勾选起势、云手，预览后发布。浏览器验证双选、重试、患者端回显和撤回。前端 76、后端 60（4 跳过）、浏览器 17 项通过。

## 2026-11-24 简化24式多选和发布历史

增加动作快照增量迁移 0019。前端 77、后端 60（4 跳过）、隔离 Chromium 17 项通过，隔离资源已清理。

## 2026-11-24 C-01 实时检出调参

实时人体检出门槛 0.40，增加未检出和单侧可见区分。类型检查、Lint、78 项前端测试与 17 项隔离 Chromium 通过；临时资源清理通过。外套和侧身真机改善待验证。
## 2026-11-20 UTC（北京时间11-21）· ENG-05

- 用户授权实现自动备份并走提交/推送/PR流程，频率确认24小时、失败5分钟重试、不自动删旧备份。
- 完成：可复用Python脚本、Mac LaunchAgent安装、共享只读快照备份、独立恢复及全表内容核对、权限/状态/并发保护、CI单测、操作/停止说明和ADR-0024。
- 本地验证：12单测、21表真实恢复、两轮短间隔调度均通过；后台安装显示running。备份和plist在仓库外，原库未写入。
- 初次GitHub同步遇到Empty reply网络错误，功能分支从本地主分支建立；推送/PR及远端CI以实际结果为准。
- 无临床、迁移、API变更；不自动清理旧备份，不涉及真实数据/加密准入。

- ENG-05提交结果：已整合 `68241c2`，以账号 `3556993294-hash` 推送 `feat/eng-05-local-auto-backup` 并创建 [PR #7](https://github.com/PLANCK234/taiji-rehab-ai/pull/7)，未合并。备份测试最终12项通过。自动备份后台任务已安装运行，配置86400/300秒。

## 2026-11-25 DEMO-V2-44 患者四步页面框架

- 用户确认先做 B 组首个小任务；分支 `feat/patient-four-step-shell` 基于 `8a7b4e7`。
- 新增客户端四步导航和响应式样式，复用服务端本人发布投影与既有反馈表单；只隐藏面板不卸载，保留页内草稿。摄像头/训练/算法仍明确待接入。
- 新增3项组件测试；原患者浏览器流程进入反馈后再操作。新增桌面与320/390px视口、草稿和零写入浏览器测试。
- lint/typecheck、72项组件测试、生产构建、18项隔离Chromium测试通过；独立测试资源清理已验证。本机只替换前端，数据库不变。
- 测试截图环境缺CJK字体，仅用作布局检查；不声称完成真机测试或B-01/B-02整体。未提交、推送或创建PR。

## 2026-11-25 DEMO-V2-45 团队教学片本机试播

用户提供自录教学ZIP，提取13段MOV，生成MP4/JPEG与源/副本SHA-256清单，全部保留在工作目录outputs/teaching-videos，不上传、不进Git。新增默认关闭的本机学习试播与受保护的Next媒体路由，读取时验证患者会话/本人绑定；不伪造医护审核发布。79项前端单元/组件测试与构建通过；本机Chromium专项13片元信息、实际播放/拖动/暂停、390px、匿名/角色访问和零训练写入通过。只更新前端，无数据库迁移。原教学片未完整人工审核，临床与Research边界不变；视频需独立于数据库备份保存。未提交/推送。

## 2026-11-25 本地开发检查点

用户要求先保存当前开发分支检查点。将 DEMO-V2-44 四步页面和 DEMO-V2-45 本机教学试播的源码、测试和文档一并提交到 `feat/patient-four-step-shell`；具体提交号以 `git log -1` 为准。沿用已完成的79项前端测试、生产构建、四步18项隔离浏览器测试及教学试播专项证据。本次只更新交接记录并保存代码，检查交接和diff；未重复执行运行测试。未推送、未创建PR；`.env`、录像/封面/素材清单、数据库与备份不进Git。

## 2026-11-25 DEMO-V2-46 本机摄像头准备

用户确认后，在现有个人分支3de2925上新增主动开启摄像头预览、错误/重试、关闭/取消和离开释放。共享hook提供流和状态但不传给训练，无录制/上传/音频。89项前端测试、构建、18项独立数据库浏览器回归通过；fake-camera专项首轮因Next的另一个alert导致1选择器失败，修正后2通过。自动测试未访问物理摄像头。用户真实相机/手机实测待做；本机只替换前端，未提交或推送。

## 2026-11-25 摄像头实机反馈与第二个本地检查点

用户先确认摄像头画面正常，再确认切到训练后停止、返回准备不自动开启正常。将反馈记为用户报告的电脑实机结果，未收集画面、未声称目标手机通过。在 `feat/patient-four-step-shell` 的 `3de2925` 检查点之后保存本机预览、生命周期释放、测试和说明的第二个本地提交，具体提交号以 `git log -1` 为准。沿用89项前端测试、构建、18项隔离回归及2项fake-camera专项证据，本次仅更新实机记录并检查交接/diff，不重复运行测试；未推送或创建PR，无数据库和录像修改。

## 2026-11-25 DEMO-V2-47 反馈错误与失败重试

用户明确选择先做反馈错误提示与失败重试。在6e1eb81个人分支上实现字段提示/聚焦、busy锁/禁用、15秒AbortSignal、分类错误、同内容同键重试、409明确采用最新版本与重查失败保留草稿。102项前端测试和生产构建通过；18项隔离浏览器回归通过，真实测试库保存成功但浏览器收到503后重试仍只有1条记录。临时测试资源已清理，本机只更新前端，不写既有反馈；本次新增未提交或推送。无临床规则、后端或迁移变更。

## 2026-11-25 反馈页面实测与第三个本地检查点

用户报告必填提示正常，截图确认缺失时间的红色提示和输入框焦点，并同意保存第三个检查点。将DEMO-V2-41反馈校验/失败保留/手动重试与测试说明提交到当前 `feat/patient-four-step-shell`，具体提交号见git log。沿用102项前端测试、构建和18项隔离浏览器证据；本次仅更新实测记录并检查交接/diff，不重复运行测试。未推送、未创建PR，密码/数据库/视频不进入提交。

## 2026-11-25 DEMO-V2-42 教学播放器易用性

用户确认后增加观看速度、上一段/下一段、当前序号/原片时长，换片保持暂停和速度，处理旧播放Promise延迟失败。106项前端测试、构建及扩展后的实际13片Chromium专项1项通过，包含320/390px、实际速度/前后切换和既有权限；零训练/反馈写入。本机只替换前端，录像/数据库/后端不变。未推送，新改动尚未提交。

## 2026-11-25 播放器页面确认与第四个本地检查点

用户先提供电脑播放高探马的截图（0.75倍、片段编号/时长与列表高亮对应），再报告切至最后一段后保持暂停、保留0.75倍和下一段禁用正常。将反馈记为用户实测结果，保存DEMO-V2-42源码、测试和说明的第四个本地提交；提交号以git log为准。本次仅更新实测记录并检查交接/diff，沿用106项前端测试、构建及实际教学片浏览器专项证据。未推送/创建PR，不提交密码、视频或数据库。

## 2026-11-25 DEMO-V2-43 未保存反馈离开提醒

用户明确要求实现。新增患者页单表单Provider、dirty通知、beforeunload、退出确认与成功解除、取消更正/换历史确认。新表单/更正基线比较，保留原新增草稿，失败保存不清提醒；不自动保存。111项前端测试/构建通过；隔离浏览器首轮18通过1因取消导航等待超时，修正测试后19通过且临时资源清理验证。本机只更新前端，无数据库/视频变更；新增改动尚未提交或推送。

## 2026-11-25 未保存提醒实测与第五个本地检查点

用户提供退出确认截图，并报告取消后仍在原患者页、保持登录且填写时间保留。记录为用户电脑实测，不扩展为手机或所有浏览器场景验收。将DEMO-V2-43源码、测试和说明保存为当前个人分支的第五个本地提交，提交号见git log。沿用111项前端测试、构建、19项隔离浏览器证据；本次仅更新实测记录并检查交接/diff，无须重复运行测试。未推送/创建PR，不包含密码、录像或数据库。

## 2026-11-25 患者 B 组阶段 PR #9

用户明确要求整理创建PR。确认工作区干净，origin/main仍为8a7b4e7，个人分支包含五个功能检查点且未落后；使用GitHub账号3556993294-hash推送 `feat/patient-four-step-shell` 并创建 [PR #9](https://github.com/PLANCK234/taiji-rehab-ai/pull/9)，目标main，未合并。说明覆盖功能范围、临床/隐私边界、无迁移、已执行本地测试、默认关闭的本机教学配置、媒体不随Git发布、回退及待A/C对接内容。密码、视频、数据库、备份未包含在提交中。自动检查结果以PR页面为准，本次文档更新不重复运行代码测试。

## 2026-11-26 PR #9 审核测试修复

用户确认继续排查并修复。读取学长评论和CI失败日志，确定原同步断言未等待provider状态渲染；原版本本机1CPU完整测试连续5次通过，未本地复现。仅改测试为waitFor等待具体未保存通知与beforeunload同时正确，保留另有草稿的反向断言；浏览器增加相应两种状态检查。修复后111项完整pnpm test连续5次通过，lint/typecheck、19项隔离浏览器与构建通过，临时资源清理已验证。生产组件/接口/数据库不变，无须本机重新部署；推送同一分支后须确认GitHub CI，未代用户回复评论或合并。

## 2026-11-26 PR #9 整合团队 main（DEMO-V2-48）

从干净的个人分支 `2a433af` 开始，用户授权整合团队新代码、处理冲突和重新测试。main为`cd609bb`，比原共同祖先新增12个提交。标准Git下载多次超时，使用GitHub官方Git对象接口取得缺少的12个提交及树/文件，逐对象SHA-1核验，Git fsck连通性通过；保留真实历史再正常merge，未改全局网络配置。6处冲突分别为患者入口、表单、浏览器测试、HANDOFF、STATUS及API文档；手工整合双方行为。旧个人任务编号与团队冲突，38/39/40/41分别改记44/45/46/47，证据文件名和旧提交保留。

训练步骤接入团队已有摄像头任务，切步卸载释放；结束填写进入反馈。保留正式动作投影、主动关联/摘要确认、历史聚焦、医护复核；补充版本变化不继承旧摘要/关联、保留草稿和跨更正的原重试键。后端64测试及独立PostgreSQL迁移升/check/空库降/升通过，未碰现用0015数据库。首轮前端类型检查指出旧测试夹具缺新增字段，补齐后通过。前两轮浏览器各18/19通过，分别为新旧区域名称重叠和Next自带alert与表单alert定位重复，均限定范围修正，失败附件保留于忽略目录exports。最终结果见[合并证据](testing/PR9-MAIN-INTEGRATION.md)。

最终本地验证：前端126项/lint/typecheck、生产构建、Chromium19项通过；后端64项及Ruff、临时库迁移检查通过。新增请求指纹同时随新建草稿保存，避免先更正另一条再返回丢失原重试键。实际PR及远端CI在推送后核实，不将本地通过冒充远端通过。

## 2026-11-26 合入团队 main（7ad8d64）

- 用户要求以本分支为准合并后提 PR。main 领先 116 个提交，37 个冲突文件。
- 迁移：main 链 0008–0019 不变；姿态迁移改号 0020–0023 接在 0019 之后（单一 head），main 链上的现有库可直接 `upgrade head`。
- 前端：main 新增共享模块移入 `lib/` 并统一重写导入；参与者页、工作台、登录、方案/训练页以本分支设计为准，保留 main 的患者发布、自报复核、周期、档案修订、人工观察、隐藏档案、重复编号跳转、北京时间测量日期、患者/管理员跳转、教学视频与姿态实验室入口。
- 依赖：`@mediapipe/tasks-vision` 统一为 main 的 1.2.3；Next 保持 16.4.5；`prepare:pose` 同时准备 full（实验室）与 lite（AI 评估）模型。
- 退出登录恢复“失败提示且不清除未保存提醒”的语义（main 测试）。ADR 改号 0025；姿态分支任务改号 DEMO-V2-49–61。

## 2026-11-26 DEMO-V2-62 / PR #10 合并

- 核对最新 HEAD 五项 CI 全绿；Docker 浏览器 20 项（含固定 3000 端口登录）通过，隔离资源清理通过。
- 按用户 A0 授权及精确 HEAD 合并 PR #10：`5ea8c44`；新分支 `feat/sppb-measure-v1`。
- 见 [证据](testing/PR10-MERGE-VALIDATION.md)，包含 PowerShell 输出包装的返回码限制；未更改共享数据库。下一任务 DEMO-V2-63。

## 2026-11-26 DEMO-V2-63 / 坐站候选测量

- 新增独立 `sppb-measure-v1`：髋高/膝角配对、自动/人工起点、第五次候选、手部代理、明确未知原因、参数及输入哈希；CLI 可复算。
- 后端 Ruff、全量110 passed/6 opt-in skipped（含新增15项）通过；CLI子进程真实执行；初轮夹具失败及修正见[验证](testing/SPPB_MEASURE_VALIDATION.md)。
- 无API/数据库/前端改动，无新迁移；未验证人体、老年人或实机，不产生SPPB分。ADR-0026、台账/追踪/交接已更新。
- 当前分支 `feat/sppb-measure-v1`，基线main `5ea8c44`；功能提交`be8fbb5`已推送并创建[草稿PR #11](https://github.com/PLANCK234/taiji-rehab-ai/pull/11)，尚未合并；下一任务DEMO-V2-64持久化/逐项复核。

## 2026-11-26 DEMO-V2-64/65 接续

- 64：0024新增候选/追加复核表、分页/详情/写入接口，复用来源骨架；原值与人工值分开，无分级副作用；共享库未迁移。
- Ruff、后端125/8skip、PG9项、浏览器HTTP1项、前端lint/typecheck/build通过；首轮测试修正见[记录](testing/SPPB_SERVICE_VALIDATION.md)。
- 完成64独立检查点后继续65网页操作面板；PR #11仍为草稿，功能分支后续提交不直接合入main。
- 65：已接网页生成候选/人工起点/独立复核/分页，15秒请求上限及失败保留；前端141项、lint/typecheck、生产构建通过。
- 全套真实浏览器最终25项通过，1366/390截图已查看；首轮截图越界失败及修正见[网页证据](testing/SPPB_UI_VALIDATION.md)。下一任务66可选3D，64/65分开提交并更新草稿PR #11。
- 64提交`8ef9f03`、65提交`22f9891`已推送；PR #11已更新标题/说明，仍为open/draft；无main合并，共享库未升级。

## 2026-11-26 DEMO-V2-67 临床AI范围更新

- 已查看CKLL-20260904批件1页，登记同意实施及研究范围、日期和哈希；公开副本遮盖电话并渲染核对，原件未改动。
- 按用户明确授权开放临床分级/剂量禁忌/AI自动方案与准确率模块开发，更新AGENTS/问题/PRD/S3-01；新增68–71及随机初始化/专家调参/回归优化设计。
- 文档交接143任务ID/链接、diff及原件/副本哈希检查通过；本轮无应用代码/数据库/开关改动，未重跑应用测试。
- 全部本轮更新进入PR #11；原始PDF含电话留本地未跟踪，公开副本入PR；下一任务68临床参数注册与专家调参。
- 范围提交`8e30bf8`已推送，PR #11标题/说明已按最终范围重写并转为open/非draft，尚未合并；其他跟踪文件无未提交修改。

## 2026-11-27 UTC · DEMO-V2-68～71 开发检查点（本地日期11-26）

- 新增0025四表、参数版本、自动决策/人工覆盖/患者推送及冲突撤回；后端授权/幂等/审计和历史分离。
- 新增冻结客观复评回归、固定seed/对象与时间隔离/基线/CLI、影子与配置内排序；独立等级/计时/方案报告及版本摘要。
- 初验后端138/9skip、PG10、前端149、完整Chromium26；方案评测增量后专项14通过，最终全量联测进行中，不标DONE。
- 新旧E2E同意历史相遇，旧用例缺更正原因返回422；补明确原因后26通过，生产规则保留。原始含电话PDF保留未跟踪。
- 代码与契约进入现有PR #11；共享库未迁移、main未合并；真实人体/实体手机仍待测。
## 2026-12-08 DEMO-V2-72 患者学习到准备

用户已在独立3001演示库完成任务发布、摄像头识别、结束和姿态摘要反馈保存，随后授权开始开发。从干净`feat/patient-continuous-flow`（main `992fb32`）实施第一个小任务：明确跳过、当前选中教学片结束进入准备、可关闭自动衔接。退出学习暂停，后台/失败/其他步骤不自动跳转；无摄像头自动申请或训练写入。只改前端及验收文档，无迁移。完整前端lint/typecheck/146测试与生产构建通过；浏览器及本机素材实测结果见[记录](testing/PATIENT-CONTINUOUS-FLOW.md)。后续入镜语音单列73，不宣称已完成。

最终实测：20项隔离浏览器全过且清理核实；1项实际13片媒体专项通过（自然ended后准备标题聚焦、未开摄像头、权限、Range、变速和逐片读取）。3001仅前端重建，已接入仓库外只读试播；原库未迁移。运行配置和凭据均不入Git。

## 2026-12-08 DEMO-V2-73 第一阶段

用户确认开始准备页入镜状态开发，仍在个人`feat/patient-continuous-flow`，接续`aa81450`并更新同一PR #12。复用现有模型和阈值，不改训练检测/摘要；纯本机分类、1秒稳定、2秒停滞转未知，变化时立即撤回满足提示。准备子组件只在预览ready时挂载，避免重新打开时闪现旧状态；卸载释放迟到模型，失败保留摄像头预览并可重试。无语音/方向/自动开始，不迁移数据库。lint/typecheck/160测试已通过，生产构建及真实模型浏览器结果见[记录](testing/PREPARATION-FRAMING.md)。

浏览器首轮20/21，发现模型外部日志请求尝试；补齐登录等入口的既有同源CSP，避免SPA跳转文档策略缺口。新增外联阻止证据及全流程复测，未用用户摄像头。最终结果见验证记录。

最终160前端/lint/typecheck、生产构建及21项隔离浏览器通过，包含入口CSP和无成功外联检查；仅更新3001前端，未迁移或清除现有库。73仍IN_PROGRESS，下一步为语音；未把本阶段作为整项完成。

## 2026-12-08 DEMO-V2-73 第二阶段

用户确认加入语音，接续7e9dcd6同一分支和PR #12。实现本机中文声音选择、默认关闭/开启/重播、8秒自动间隔、只保留最新、取消和失败降级；声音异步刷新，不改摄像头识别和训练摘要，不添加外部API。169项前端/lint/typecheck通过，构建及浏览器结果见[记录](testing/PREPARATION-SPEECH.md)。真实电脑/手机试听与方向提示尚待后续。

语音最终验证：169前端/lint/typecheck、生产构建及21项隔离浏览器通过，临时资源清理通过；仅3001前端部署。语音浏览器用接口模拟，没有将其当作实际听感或手机验收。73继续IN_PROGRESS，方向/摄像头跨步复用/手机测试和实际试听后续推进。

## 2026-12-08 UTC · DEMO-V2-73 第三阶段

- 用户确认第二阶段实际“声音正常”，同意继续具体取景引导。
- 在个人分支42eea68上实现画面左右居中、占比偏大后退、上下边缘调整手机提示；固定屏幕左右标记与镜像开关、切换撤回及重新稳定。低置信不猜方向，非法/退化未知，无临床参数或API/数据库变更。
- 测试及最终检查点见[具体引导](testing/PREPARATION-GUIDANCE.md)，同一PR #12，不合并main。真人方向／手机待用户验证。

- 第三阶段追补：836b0a3一轮CI通过、另一轮两个浏览器超时，trace显示主线程推理期间多次点击耗时7–10秒。保留失败证据；准备检测加入推理完成后100ms冷却并增加慢推理测试，175项前端检查及最终构建通过，浏览器回归和最终CI按最新检查点记录。不放宽或跳过断言。

## 2026-12-08 UTC · DEMO-V2-73 左右标记放大

- 用户确认方向正确，要求解决电脑难看清、手机可能更小的问题。将原角落14px文字改为画面两侧居中、24–48px箭头＋方向字，深底白字白边，中央留空。只改预览标记及既有浏览器显示核对，不改模型／语音／数据。
- 验证及截图见[记录](testing/PREPARATION-GUIDANCE.md)，同一个人开发分支及PR #12，最终提交以Git为准。

- 显示核对：首轮21项浏览器通过但容器无中文字库，中文截图为方框；追加开源Noto CJK到测试镜像，使用缓存浏览器层避免重复下载，已查看桌面与390px真实中文截图。构建／lint/typecheck通过，最终浏览器结果见验证记录。

## 2026-12-08 UTC · DEMO-V2-74

- 用户同意继续开发，选择准备→训练设备流衔接。患者四步父组件拥有准备流，训练仅借用同一预览，保留镜像、现有授权勾选及手动开始；准备样本独立，结束摘要和反馈不改变。无后端／数据迁移。
- 初步类型检查发现测试使用了Playwright的exact选项、effect依赖声明不完整，修正后lint/typecheck及186项前端通过。新增权限晚返回、进入训练前未就绪取消、播放和模型迟到、隐藏及版本变化释放测试；真实浏览器与生产构建待本轮完成。
- 取舍见[ADR-0029](decisions/0029-patient-camera-handoff.md)，验证见[记录](testing/PATIENT-CAMERA-HANDOFF.md)，同一个人分支／PR #12，手机实际体验仍待后续。

- 最终：准备期间任务版本替换也停止镜头，独立反馈草稿保留；共11项接续边界／186项前端通过，生产构建和最终21项独立实库浏览器通过（约1.6分钟），资源清理核实。3001仅前端更新，HTTP 200；146任务ID／本地链接和diff检查通过。同一PR追加，远端CI以新提交为准。

- 交付阻断：功能提交e6311a7后，多次GitHub HTTPS推送空响应／超时；兼容TLS及IPv4仍失败，最终github.com:443连接失败（约75秒）。已停止重复尝试；TASKS将74记为BLOCKED（仅PR同步），本机186测试／构建／21浏览器／3001更新均完成。PR说明标注本地待同步，恢复网络后普通push本分支并核对最终HEAD／CI。无force或数据改动。

## 2026-12-08 UTC · DEMO-V2-75

- 用户同意继续开发；先重试74同步仍HTTPS超时，继续独立实现结束后的取景结果展示。三个已有计数、数据不足原因、调整取景提示、重新取景和继续反馈；不新增动作评分／临床建议，不变更API／数据库。
- 零采样结束在本机可见但不提交；非法计数同样过滤。结果和待保存状态分离，成功后仍展示、失败不提前确认；新预览／任务变更隔离结果，插入面板不重挂载反馈表单。患者隐藏旧重复摘要，工作人员默认摘要保持。
- lint/typecheck／204前端通过（新增18项），初轮中文桌面／390px截图已查看；最终浏览器／构建待完成。取舍见[ADR-0030](decisions/0030-patient-post-training-analysis.md)，证据见[验证](testing/PATIENT-TRAINING-ANALYSIS.md)。

- 最终本地验收：204测试／lint/typecheck与生产构建通过；两轮有资源重叠，分别在旧模型加载、旧profile读取失败（各20通过），保留日志。无代码／断言变化，单独运行完整21项通过（约2.1分钟），临时资源清理核实。三轮患者分析用例均过，中文桌面／390px截图已查看；不将偶发失败根因写成已确定修复。仅更新3001前端，GitHub同步待本轮提交后确认。

- 3001前端部署完成，HTTP 200通过，数据库／已有反馈不变；147任务ID与本地链接、diff检查通过。检查点随后保存，GitHub同步按实际结果确认。

- 同步恢复：56b0efb已普通push至原feat/patient-continuous-flow／PR #12，包含74检查点e6311a7、交付记录918c015与75分析面板。解除74/75同步BLOCKED；远端CI按本轮代码核验，未force／未合并main。

- 远端验收：核对PR实际HEAD为56b0efb，push／PR两轮共10项CI全部SUCCESS，PR OPEN/MERGEABLE/CLEAN。状态恢复记录单独提交，不修改已验证功能代码；工作区最终以Git状态为准。

## 2026-12-08 UTC · DEMO-V2-76

- 用户授权推进剩余工作，明确iPhone Safari、同Wi-Fi。85485ae交接记录已成功推送。生成仓库外短期本机CA／站点证书和只含根证书的可移除描述文件；固定官方Caddy2.11.9及digest，原合成项目增加私网代理，backend增加精确APP_LOCAL_URL，无迁移／seed／清库。
- 修正IP无SNI默认选择及严格校验AKI，完整TLS验证后登录200／匿名401／异源与缺CSRF403／退出204，Cookie Secure且不发往HTTP，HTTP应用／私钥404。4脚本测试通过，电脑入口200，反馈仍1条。根私钥不挂载，原库保留，未改OS信任／防火墙。
- 已给用户二维码／准备链接和Apple手动信任步骤，真实手机结果待回；同时推进77动作试播关联和78接口联调准备。详见[说明](operations/PATIENT-MOBILE-GATEWAY.md)／[清单](testing/PATIENT-MOBILE-UAT.md)。

## 2026-12-08 患者任务素材与AI联调准备

用户确认iPhone证书安装信任及登录成功，M01通过，其余真机流程待测。DEMO-V2-77仅用既有授权动作投影，11个明确试播关联、单鞭两次与缺片显式保留；切换／换版暂停并隔离旧播放，训练显示版本及动作。lint/typecheck与210前端、生产构建通过，浏览器本轮另录。DEMO-V2-78整理已有计数／工作人员指标与患者评分缺口、候选／人工版本和失败状态提案、负责人待确认问题及J01–J07清单；未向团队发消息，未调用不存在接口，未填造临床参数。

本轮最终：210前端/lint/typecheck、生产构建、21隔离浏览器（1.4分钟）和1项实际13片专项通过。素材专项首次3000来源登录失败，改用仅测试3001代理后通过，未改Origin策略。用户另确认iPhone预览／声音／左右大字及准备→训练开始／暂停／继续／结束分析全过程正常；手机异常／后台／反馈保存与双端仍按清单待验。77工程、78准备材料DONE，真实AI评分与建议尚未接入。

本轮收尾：远端48f1c3b的push／PR共10项检查全部通过（task-video-ci.log）。本地c3c2d51仅将播放器清理回调捕获稳定ref对象以消除lint提示，最终210测试／lint无警告／typecheck及构建通过，已部署；该提交3次正常推送均低速超时，未强推或改历史。PR当前仍48f1c3b，后续先正常推送本地后续提交，再按最新HEAD检查CI。手机后台停止与保存后刷新历史已获用户确认，失败／草稿等其他分支仍待实测。

2026-12-08用户追加真机确认：iPhone切到其他应用再返回Safari后摄像头已停止、需要手动重开；合成反馈成功保存且刷新后历史仍可见。M09／M11对应子项已更新；不外推标签切换、失败重试、医护双端或算法评分通过。此次仅更新验收文档，不重新运行应用测试、不写数据库。

同步恢复：dda9207已正常推送至个人分支PR #12，包含此前暂留本地的c3c2d51／e4c2131及本次手机验收记录；此前网络阻断已解除。最新CI需按新HEAD核验，48f1c3b的10项成功仅作上一功能基线。

2026-12-08：DEMO-V2-79新增四种横竖视口、旋转暂停／倍率保持、按钮44px断言；1真实13片专项通过，无应用行为／数据库变更。真机回复及单鞭确认问题已发，尚未收到。

80恢复逻辑检查点：30秒模型加载超时、重试和迟到模型释放；211前端/lint/typecheck通过。继续81，80/81构建／浏览器在最终检查统一执行。

79获用户iPhone四项确认，DONE；81网络提示和手动重试保护已补，212前端/lint/typecheck通过，浏览器／构建待本轮综合验证。83单鞭对应关系已获用户明确确认，按顺序完成82后接入。

82 DONE：现有SYN-001患者／医护API完整投影与界面版本／计数只读核对通过，患者访问医护端点403、业务写入0；2项本机专项（含13片）通过。未代做人工复核。继续83已确认的单鞭映射，然后综合构建／回归。

83已按用户确认接入09→单鞭、11→单鞭2，共13片明确对应；212前端/lint/typecheck通过。80/81/83综合浏览器正在运行，构建／部署随后验证；不提前标记最终完成。

综合回归首轮20通过／1失败，原因是新增测试未成功替换只读getUserMedia夹具；修正为defineProperty并精确定位权限错误，保留失败trace，完整复跑中。

79～83工程范围收尾：212前端/lint/typecheck与最终21隔离浏览器（1.4分钟）通过，临时资源清理核实；2项本机素材／双端只读专项通过。79获用户iPhone四项确认，83对应由用户确认；80/81异常场景自动化通过不等于实体机全量通过。无后端／DB变更，用户2条反馈未修改。

最终部署核验：生产构建成功，仅重建新版frontend。更新后2项真实媒体／双端只读专项再次通过（11.2秒），反馈仍为2条且内容投影一致；HTTPS证书／登录／Secure Cookie／Origin及CSRF拒绝／HTTP隔离全部通过。最后测试脚本修正后lint无警告、typecheck通过。79～83工程范围DONE，手机异常分支仍按清单留待真实验证；不宣称AI动作评分已完成。

交付阻断（2026-12-08）：本轮79～83功能与验证提交止于20ffbdb，均已保存／部署，工作区无用户未提交修改。正常Git推送3次低速超时（HTTP/1.1、HTTP/2、最终30秒），未强推或改历史。远端PR #12仍2f32b37，其10项成功为上一基线，不能作为本轮远端CI。下一步先正常推送本地提交，再核验最新HEAD；PR已标注本轮待同步，工程本地验收结果保留。

2026-12-08同步恢复：用户要求重试后，个人分支已正常推送2f32b37→7831a4d；通过GitHub PR #12核对headRefOid与本地一致，79～83及此前检查点均已上传。先前网络阻断解除，未强推／未合并main。最新远端CI须按新HEAD核验，不沿用旧提交的通过结论。

2026-12-08合并前核对：远端27332da与本地一致，无合并冲突／既有审核意见。检查时8项成功、2项浏览器仍运行，尚不宣称全部成功。修正台账80漏改的NOT_STARTED（功能／212测试／最终21浏览器证据已存在）、手机基线212及对接文档的只读回看／单鞭旧描述；本次仅文档校正，不重新运行应用测试。最终CI与审核状态以PR最新HEAD为准。

## 2026-12-08 · DEMO-V2-84 缺口审计与加固

- 基于 `bc6bbd8` 实测：后端140/9skip、PG10（0001→0025升/check/降/升）、ml14、前端150、构建、完整Chrome26；`check_handoff.py` 失败（HANDOFF缺字段）。
- 修复：临床写入被拒后同键重试500→409；clinical-performance N+1；引用摘要缺失样本数显示为0；/demo-actions拒绝无审计；补3个未测端点。修复后后端145/9skip、前端152。
- 68～71据实际联测标DONE（工程/合成）；分支落后origin/main 27提交，合并列为DEMO-V2-85。未加迁移、未推送；见[审计](testing/GAP_AUDIT_2026-12-08.md)。

## 2026-12-08 · DEMO-V2-86 微信小程序首版与 Bearer 令牌

- 工作树实际检出为 `main`，按指示改为基于 `feat/human-ui-miniprogram-pose`（无本地提交，未丢失工作）。
- 后端：ADR-0032、迁移 0026、Bearer 签发/轮换/重放检测/撤销、仅 Bearer 免 CSRF、`/me/overview`、患者报告 RPE/难度；解绑/停用/改密同时撤销令牌。
- 小程序：原生 + TS，参考图蓝白令牌；登录、今日训练、动作库/详情、跟练、反馈、记录、我的、隐私；工作人员只读列表。
- 验证：Ruff；pytest 151 passed / 11 skipped；PG 集成 12 passed；小程序 check、typecheck、23 单测。开发者工具与真机未运行。


## 2026-12-08 DEMO-V2-88 姿态第三轮

- 分支worktree-agent-acf30cb3d34669c6a（基于feat/human-ui-miniprogram-pose bc6bbd8）；冻结基线两运行时、左右连续性守卫、保峰滤波、指标/事件/匹配器与实验室默认关闭的候选处理。

- ml ruff+38 pytest、前端姿态实验室37 vitest、typecheck、eslint通过；V05/V08复跑逐字节一致。未运行后端/浏览器E2E（无后端改动）；未推送。

- 85人工标注BLOCKED（无标签）；86后端v4未开始。
