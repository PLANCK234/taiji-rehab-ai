# 任务台账

## 下一阶段接续（2026-11-26）

本轮用户优先级更新：研究伦理文件已记录，临床分级/剂量禁忌/AI方案与评测开放开发。先67完成范围及算法设计登记，再68参数配置；66的3D对照仍保留，不作为临床配置开发的前置阻断。

| Task ID | 目标 | 依赖 | 状态 | 最小文件 / 验收 / 测试 |
|---|---|---|---|---|
| DEMO-V2-62 | A0：核对并合并 PR #10，补 Docker 浏览器验收 | PR #10 最新提交全部 CI 通过；用户交接授权合并 | DONE | 五项 CI 成功；Docker 浏览器 20 项通过，含固定 3000 端口登录及清理；按精确 HEAD 合并为 `5ea8c44`。见 [证据](testing/PR10-MERGE-VALIDATION.md)；无业务或迁移变更 |
| DEMO-V2-63 | A：后端五次坐站候选测量算法 | 已有本地坐站实验算法；合成关键点 | DONE | AT-AI-MEASURE-01；独立算法/CLI，自动及人工起点、第五次候选计时、未知原因、参数和哈希；15 项新增合成案例随全量后端 **110 passed / 6 skipped**，Ruff 通过。无 API/迁移/分级变更。见 [验证](testing/SPPB_MEASURE_VALIDATION.md) |
| DEMO-V2-64 | 坐站候选测量持久化及逐项人工复核接口 | DEMO-V2-63；现有授权/同意/审计框架 | DONE | AT-AI-MEASURE-02：0024新表、OpenAPI、权限/同意/CSRF/幂等/并发、未知/分页/原值保留；Ruff、后端125/8skip、PG9、浏览器HTTP1及前端lint/typecheck/生产构建通过。见[证据](testing/SPPB_SERVICE_VALIDATION.md)；共享库未迁移 |
| DEMO-V2-65 | AI评估页坐站测量及人工复核面板 | DEMO-V2-64 | DONE | AT-AI-MEASURE-03：已有骨架测量、人工起点、独立人工结果/历史、失败恢复、409和分页；前端lint/typecheck、141项测试、生产构建、全套真实浏览器25项通过；1366/390截图亲检、无溢出、按钮≥44px。见[证据](testing/SPPB_UI_VALIDATION.md)；无临床计分 |
| DEMO-V2-66 | 可选worldLandmarks及3D角度对照 | 当前MediaPipe Worker/既有2D版本与验证链 | NOT_STARTED | 扩展带版本的可选33点世界坐标输入并向后兼容；保留旧2D报告及缺失语义；仅3D角度对照，不推断地面距离或医学分；已知旋转/缺失单测与真实模型浏览器验证，必要时新增迁移，不改0024历史 |
| DEMO-V2-67 | 伦理证据、临床开发范围及回归优化待开发计划 | 用户本轮授权及CKLL-20260904 | DONE | AT-CLIN-DOC-01：1页批件及公开副本视觉/哈希核对；开发授权/参数来源/实测表现分开；解除旧笼统阻断，新增68–71；交接143 Task IDs/链接及diff检查通过。见[验收](testing/CLINICAL_SCOPE_VALIDATION.md)；本轮无应用代码/数据库改动，更新进入PR #11 |
| DEMO-V2-68 | 临床分级/剂量/禁忌参数注册与专家调参 | 67开发授权 | DONE | 0025/clinical_schemas/API/engine、专家工作台；参数来源/seed/缺值/版本/启用/撤回；AT-CLIN-01，后端/PG/前端/浏览器验收；2026-12-08最终联测：后端145/9skip、PG10、前端152、构建、Chrome26，见[审计](testing/GAP_AUDIT_2026-12-08.md) |
| DEMO-V2-69 | AI分数驱动方案决策及推送 | 68参数契约，既有AI/人工来源 | DONE | 配置内方案生成、姿态质量与SPPB分离、自动/人工模式、覆盖/撤回、患者本人方案卡；AT-CLIN-02，权限/同意/幂等/源版本/冲突及浏览器验收；2026-12-08最终联测：后端145/9skip、PG10、前端152、构建、Chrome26，见[审计](testing/GAP_AUDIT_2026-12-08.md) |
| DEMO-V2-70 | 训练结局驱动的回归优化 | 68契约；冻结真实数据库来源及目标时窗 | DONE | backend/clinical_engine.py纯函数、API冻结样本、seed梯度L2/基线、对象及可选时间隔离、候选/生效模型及冻结输入查看；AT-CLIN-03，复现/泄漏/时窗测试；仅合成数据验证；2026-12-08最终联测：后端145/9skip、PG10、前端152、构建、Chrome26，见[审计](testing/GAP_AUDIT_2026-12-08.md) |
| DEMO-V2-71 | 识别/分级/方案评测和宣传引用模块 | 独立参考及有效来源 | DONE | 独立等级/计时报告、指标/区间/亚组/来源版本、发布/撤回与可引用摘要；AT-CLIN-04，未知/独立性/版本/发布权限及浏览器验收；2026-12-08最终联测：后端145/9skip、PG10、前端152、构建、Chrome26，见[审计](testing/GAP_AUDIT_2026-12-08.md) |
| DEMO-V2-84 | 缺口审计与加固（clinical幂等回放、performance N+1、未知≠0引用、未测端点、HANDOFF门禁） | 68～71 | DONE | clinical_api/demo_api/lib/clinical、test_gap_audit_hardening；145/9skip、152前端；见[审计](testing/GAP_AUDIT_2026-12-08.md) |
| DEMO-V2-85 | 合并origin/main（PR #12，72～83）并在合并后HEAD重跑CI | 84；集成者授权 | NOT_STARTED | 需处理两侧TASKS/STATUS/HANDOFF冲突及mobile gateway CI步骤；本轮不合并 |
| DEMO-V2-86 | 微信小程序首版（患者流程）+ 后端 Bearer 令牌与手机聚合接口 | 现有患者四步流程、患者报告与发布接口 | IN_PROGRESS（代码与自动化验证完成；待微信开发者工具/真机验证） | ADR-0032、0026、`bearer.py`/`token_api.py`/`overview_api.py`、`miniprogram/`；AT-MP-01：后端 Ruff、pytest 151 passed/11 skipped（基线 140/9，新增 11 项 SQLite + 2 项 PG）、PG 集成 12 passed；小程序 check/typecheck/23 单测；开发者工具与真机未运行，上线决策见 Q-MP-01…04 |
| DEMO-V2-87 | 全站明亮医疗蓝改版、方案页按“今日太极训练”重做、全局点击反馈 | DEMO-V2 方案/训练接口 | DONE（本地） | `frontend/app/style.css`、`components/{toast,route-progress,pending-button,shell-nav,icons}.tsx`、`lib/{feedback,use-action}.ts`、方案页 `plan-client.tsx`；后端 `demo-plan.recent_runs`（近7天开始/完成，仅持久化数据）。剂量/强度/RPE 无配置时显示“未设定”，无数据完成率显示“—”。验收：lint/typecheck、vitest 42 文件 164 项、后端 ruff + pytest 140 passed/9 skipped、真实浏览器 26 项全过；1366/390 截图已人工查看，无横向溢出 |
| DEMO-V2-88 | 太极姿态第三轮：冻结基线、左右连续性、滤波/缺口、候选指标与事件 | 教练9段授权样本（本机private-data）；Full模型 | DONE（工程） | `ml/taichi_pose`、`ml/pose_extract`、实验室`pose-analysis.ts`候选处理（默认关闭）；ml 38项、前端姿态实验室37项、lint/typecheck通过；见[第三轮](testing/POSE_COACH_ROUND3.md)。真实视频准确性未验证 |
| DEMO-V2-89 | 第三轮人工标注与真值评估 | 88；两名独立标注员；影像访问授权 | BLOCKED | 按[标注任务](testing/POSE_COACH_ROUND3.md#人工标注任务清单)标左右身份/事件/2D参考角，再跑`ml.taichi_pose.matcher`及守卫/滤波对照；阻断原因：尚无人工标签 |
| DEMO-V2-90 | 后端`pose-geometry-v4`（守卫+保峰滤波） | 89真值结论；`PoseInput`可选世界坐标（同66） | NOT_STARTED | 后端只存图像点而守卫依赖世界坐标；需新迁移扩展算法版本约束，存在v4行时降级拒绝，v1–v3不变 |

> 2026-10-31 REAL-01 接续从 `9ea36c8` 合并检查点核对本表与实际代码。此前 S6-01 分支的差异归档见[差异记录](archive/testing/S6-01-REMOTE-RECONCILIATION.md)；下方 REAL 任务是新目标的工程拆分，真实患者数据上线另需机构审批。
C-01 已实现实时检出调参与分层提示；下一步记录同一手机的侧身、外套、空画面表现。

AT-PAT-02 合成动作多选：工作人员可在简化24式内独立选择、预览和发布。教学视频、实际训练指令和正式计划审批另行跟踪。

QA-01 手机复核入口已恢复并完成本机与公开入口预检。iPhone Safari 的保存及刷新结果待记录，见 [A-02 验证](testing/A-02-STAFF-REVIEW.md#qa-01-手机复核准备)。

## 2026-11-23 A 组本轮范围

| Task ID | 目标 | 状态 | 验收与限制 |
|---|---|---|---|
| A-01 | 演示任务发布与撤回 | IN_PROGRESS | 固定文字卡片、发布/撤回、本人隔离已有并回归通过；动作和教学素材选择暂缓，不能视为正式处方发布。 |
| A-02 | 任务反馈查看与人工复核 | DONE | 本轮合成子集由 DEMO-V2-38 实施；临床复核/评分和实时状态持久化不在此范围。 |
| DEMO-V2-38 | 精确反馈修订的追加式人工复核 | DONE | AT-PAT-03：数据库持久化、备注、人员/时间、幂等、角色/对象隔离、失败草稿、旧版追溯；后端 60 / 前端 73 / PostgreSQL 5 / Chromium 17 通过，见 [证据](testing/A-02-STAFF-REVIEW.md)。 |
| DEMO-V2-39 | 合成发布与撤回结果恢复 | DONE | AT-PAT-02 合成子集。前端 74 项、生产构建、隔离 Chromium 17 项通过。实库保存后丢失响应，重试仅保留原发布版本。已更新现用合成前端并通过烟测。 |
| DEMO-V2-40 | 合成任务待复核筛选 | DONE | A-02 / AT-PAT-03。前端 75 项、生产构建、隔离 Chromium 17 项通过。复核保存后立即退出筛选，刷新及患者更正后按当前修订显示。现用合成前端已更新并通过烟测。 |
| DEMO-V2-41 | 指定任务版本链接核对 | DONE | A-02 / AT-PAT-03。无效版本和历史读取失败有明确提示，原发布版仍可追溯。76 项前端、生产构建、17 项隔离 Chromium 通过。现用合成前端已更新并通过烟测。 |

后续优先级以 HANDOFF 最新节和本轮用户范围为准；历史 C 组“下一步”不自动恢复视频/精度任务。

QA-01 首条合成任务手机闭环通过。SYN-001 版本 5 的患者保存和工作人员摘要回看由用户确认；真机异常路径待验收，已通过隔离浏览器。


QA-01 合成任务执行控制已通过隔离 Chromium 验收，无预录视频依赖；同一任务的姿态摘要回传仍待开发。

QA-01 手机闭环的任务版本关联子集已在隔离浏览器验证。下一实施项为任务开始/暂停/继续/结束及姿态摘要随同一任务交接；无需预录视频。

AT-PAT-03 合成自报发生日期查询已通过浏览器验收，无视频依赖。

AT-PAT-03 当前版自报不适筛选已通过隔离浏览器验收，无视频依赖。

AT-PAT-02 合成发布前预览已实现并通过浏览器验证。可从现有发布区操作，无视频依赖。

DEMO-V2-16 前置：两端无素材提示已验证。核对事件、发布快照和受保护播放仍待实际素材。

AT-PAT-03 合成自报保存定位已完成浏览器验证。录像素材待提供，真实患者准入待审批。

AT-PAT-02/03 合成流程易用性：工作人员档案的发布与自报快捷入口已实现并通过浏览器验证。手机复验按用户安排暂缓。

患者端合成闭环已通过隔离浏览器验证。下一步用手机复测摄像头到自报再到工作人员核对。识别精度、衣着适应性和延迟独立跟踪，本轮不调整。

C-01 患者端合成联调已在隔离 Chromium 验证入口门禁、预览和停止。下一步为患者演示账号的手机实时骨架实测。

**C-01 实时骨架**：本地姿态实验室支持授权后选默认或后置摄像头，先预览取景，再启动实时识别、查看骨架和可见性提示，以及停止释放。浏览器已验证后置不可用时改选默认、窄屏竖向预览、拒绝后重试和取消后释放迟到的轨道。目标手机与浏览器确定后按[手机实测清单](testing/C-01-MOBILE-VALIDATION.md)验证，再接入患者训练步骤。C-02 的独立坐站对照继续由 S6-04 跟踪。

> 2026-10-31 REAL-01 接续从 `9ea36c8` 合并检查点核对本表与实际代码。此前 S6-01 分支的差异归档见[差异记录](archive/testing/S6-01-REMOTE-RECONCILIATION.md)；下方 REAL 任务是新目标的工程拆分，真实患者数据上线另需机构审批。

状态仅使用 `NOT_STARTED`、`IN_PROGRESS`、`BLOCKED`、`IN_REVIEW`、`DONE`。`DONE` 必须附实际验证证据。临床与真实数据功能受 [待决问题](OPEN_QUESTIONS.md) 约束。

## 双端平台方向（2026-11-05，患者端合成入口子集）

用户确认未来增加患者入口。第一版患者只查看医护确认的本人计划和审核视频，并记录训练与不适；不自行填写评估量表，不直接接收系统生成建议。以下可开发任务只用合成数据，真实患者准入单独阻断，见 [ADR-0015](decisions/0015-separate-patient-portal.md)。

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-10 | 确认双端产品方向与首版边界 | 用户范围选择 | DONE | PRD、SCOPE、ROADMAP、ADR、验收/任务/交接；`check_handoff.py` 通过（49 Task ID、链接完整）、`git diff --check` 通过；不声称患者功能已实现 |
| DEMO-V2-11 | 合成患者账号、本人绑定和独立入口 | DEMO-V2-10 | DONE | `0008_demo_patient_binding`、种子账号、`/patient`、本人编号 API、工作人员撤销 API；44 后端测试、23 前端测试、临时 PostgreSQL 迁移及隔离浏览器手工验证；Chromium 自动化因测试镜像 apt 网络失败未运行。仅 AT-PAT-01 合成子集，不接真实身份、未发布计划或视频 |
| DEMO-V2-12 | 医护确认计划的发布/撤回投影与视频区域 | DEMO-V2-11；临床内容 Q-03/Q-09 仍未决 | DONE | 合成不可执行测试卡片的发布/撤回、追加版本、本人投影和视频待添加；AT-PAT-02 合成流程子集。后端 45 passed/4 skipped、前端 24 tests、临时 PostgreSQL 5 tests、真实 Chromium 8 tests。正式计划内容与视频仍受 Q-03/Q-09/Q-15 阻断，不向真实患者发布 |
| DEMO-V2-13 | 患者训练事实/不适录入及工作人员查看 | DEMO-V2-11；真实处置 Q-04 未决 | DONE | `0010` 追加修订、本人与授权医护接口、明确未知状态及审计；后端 46 passed/4 skipped、前端 24 tests/build、临时 PostgreSQL 旧 API 5 passed、Chromium 8 cases 含录入/更正/医护查看。仅 AT-PAT-03 合成工程子集；无自动判定或处置时限，真实机构流程仍未验收 |
| DEMO-V2-14 | 真实患者试点准入 | Q-01/03/04/07/08/09/14/15 等批准与前述功能验收 | BLOCKED | 机构伦理、同意、临床、隐私、部署、视频权利及安全审核；不得由环境开关解锁 |
| DEMO-V2-15 | 医护选择并确认合成测试卡片后发布 | DEMO-V2-12；用户确认先做 Demo，Q-03/09/15 临床内容仍未决 | DONE | `0015` 向前迁移，服务端两张固定无动作卡片、医护选择/明确演示确认、追加式卡片快照、本人当前投影与撤回；后端 53 passed/4 skipped、临时 PostgreSQL 5 passed、前端 25 tests/build/lint/typecheck、隔离 Chromium 10 passed。视频仍待审核，非正式计划；见 ADR-0022 |
| DEMO-V2-16A | 合成视频核对与播放的工程契约 | DEMO-V2-15；现有权限/发布边界 | DONE | [契约](product/SYNTHETIC_VIDEO_REVIEW_CONTRACT.md) 定义来源/权利/哈希、追加核对、发布快照、本人逐次授权和撤回；`check_handoff.py`、`git diff --check` 通过。仅设计，无素材或播放实现 |
| DEMO-V2-16 | 视频核对与患者播放的合成实现 | DEMO-V2-16A；需有可核验来源/授权的非指导性合成视频文件 | BLOCKED | 按契约实现核对事件、固定素材发布、本人受保护播放及数据库/浏览器验收；无素材不得伪造“已审核”或播放。真实临床视频仍受 Q-15 阻断 |
| DEMO-V2-17 | 合成卡片发布条件可见与重新检查 | DEMO-V2-15；不依赖视频 | DONE | 医护对象页从受保护 API 区分当前模拟同意、活跃患者绑定及读取失败；缺条件禁用新发布并给出重新检查入口，撤回不受影响。后端 54 passed/4 skipped、前端 27 tests/lint/typecheck/build、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-02 合成易用性子集 |
| DEMO-V2-18 | 患者自报完整更正历史 | DEMO-V2-13；不依赖视频或临床判断 | DONE | 患者本人当前和旧版本均显示各自的发生时间、训练情况、实际时长或未知、不适及描述、保存时间和更正原因；旧版按修订号排序。前端 lint/typecheck/build/28 tests、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-03 合成可追溯子集 |
| DEMO-V2-19 | 患者自报北京时间一致性 | DEMO-V2-13/18；不依赖视频或临床判断 | DONE | 患者时间输入、历史展示、更正预填统一为北京时间；未改时间的更正保留原始秒数。前端 lint/typecheck/build/30 tests、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-03 合成时间子集 |
| DEMO-V2-20 | 医护端自报发生/保存时间区分 | DEMO-V2-13/19；不依赖视频或临床判断 | DONE | 授权工作人员对象页为每条患者自报修订分别标明北京时间的发生与保存时间；前端 lint/typecheck/build/30 tests、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-03 合成查看子集 |
| DEMO-V2-21 | 医护端患者自报修订分组 | DEMO-V2-13/20；不依赖视频或临床判断 | DONE | 按报告分组，最高修订当前版、旧版折叠倒序，各组按当前版保存时间排序；乱序与多组、未知与零、空/失败状态组件测试，前端 lint/typecheck/build/32 tests、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-03 合成追溯子集 |
| DEMO-V2-22 | 患者端多条自报排序一致性 | DEMO-V2-18/21；不依赖视频或临床判断 | DONE | 本人当前记录按当前版保存时间倒序、同时间以报告 ID 稳定排序；乱序 API、保存/更正/重新读取保持一致。前端 lint/typecheck/build/33 tests、隔离 PostgreSQL→Chromium 10 passed 且资源清理成功；AT-PAT-03 合成展示子集 |
| DEMO-V2-23 | 合成医护与患者双端操作说明 | DEMO-V2-15/17/22；既有浏览器流程 | DONE | 按实际页面与 `patient.real.ts` 写医护选择/发布、患者查看/自报/更正、医护查阅/撤回的录屏步骤；链接、交接检查通过；AT-PAT-02/03 合成流程说明，不代表完整验收 |
| DEMO-V2-24 | 登录页合成账号快捷选择 | DEMO-V2-11/23；不依赖视频或临床规则 | DONE | 工作人员/患者按钮只预填固定邮箱，切换时清空旧密码并明确密码来源；组件测试和真实患者浏览器流程；AT-PAT-01 合成易用性子集 | 2026-11-12：[Actions 43032174606](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43032174606) 五作业通过，前端 34、后端 58、ML 4、浏览器 10、清理契约 5；临时资源消失，无失败附件 |
| DEMO-V2-25 | 登录密码显示与隐藏 | DEMO-V2-24；不依赖视频或临床规则 | DONE | 登录页可显示/隐藏密码；切换账号清空并恢复隐藏；组件测试、前端门禁及真实浏览器回归 | 2026-11-13：隔离 Docker lint/typecheck/34 tests/build、Chromium 10 passed 且临时资源清理；本机部署可见。远端 [43251807605](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43251807605)、[43254096767](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43254096767) 及所有者报告处理后的 [43378326928](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43378326928) 均零步骤失败；check-run annotation 仍为 GitHub 账户账单锁定，属外部 CI 阻断 |
| DEMO-V2-26 | 中文角色与当前账号提示 | DEMO-V2-11/24；不依赖视频、临床规则或远端 CI | DONE | 工作台、患者入口与管理员页显示服务端邮箱和中文角色；授权下拉标签中文化但值不变，未知角色原样显示。隔离前端 lint/typecheck/36 tests/build；首轮浏览器 9 passed/1 测试选择器失败，修正后 10 passed 且临时资源清理；远端 CI 仍受账户账单锁定阻断 |
| DEMO-V2-27 | 患者入口无法访问原因区分 | DEMO-V2-11/26；既有 `/patient/me` 状态契约 | DONE | 403 显示无有效本人绑定，401 返回登录，5xx/其他/网络异常显示服务暂不可用；正常患者空间不变。隔离前端 lint/typecheck/40 tests/build、PostgreSQL→Chromium 10 passed 且临时资源清理；无权限或临床规则变更 |
| DEMO-V2-28 | 患者入口状态重新检查 | DEMO-V2-27；不依赖视频、临床规则或远端 CI | DONE | 无有效绑定与服务不可用状态分别提供重新检查按钮，仅触发服务端页面刷新；正常状态不显示，按钮不恢复绑定或修改授权。隔离前端 lint/typecheck/41 tests/build、PostgreSQL→Chromium 10 passed 且临时资源清理 |
| DEMO-V2-29 | 患者自报读取失败重新检查 | DEMO-V2-13/28；不依赖视频、临床规则或远端 CI | DONE | 自报读取失败时不显示表单/历史并提供重新检查记录，正常空记录不显示重试；只刷新服务端页面，不写事实或改变权限。隔离前端 lint/typecheck/42 tests/build、PostgreSQL→Chromium 10 passed 且临时资源清理 |
| DEMO-V2-30 | 患者端取消更正恢复新增草稿 | DEMO-V2-13/18 | DONE | AT-PAT-03 合成子集。取消时保留原新增草稿或空表单，已有记录不写入。前端 lint、typecheck、60 项测试和生产构建通过，隔离浏览器 11 项通过且临时资源清理。 |
| DEMO-V2-31 | 患者记录重新检查后恢复显示 | DEMO-V2-29/30 | DONE | AT-PAT-03 合成子集。按最新服务端读取区分失败、空列表和已读记录。组件复现失效并验证恢复、重复修订去重和草稿保留。前端 62 项、生产构建、隔离 Chromium 11 项通过。 |
| DEMO-V2-32 | 研究工作台编号搜索易用性 | DEMO-V2-02 | DONE | AT-DEMO-02 合成子集。按已分配编号忽略首尾空格及大小写、支持片段、报告匹配数并清除搜索。前端 67 项及隔离 Chromium 11 项通过，本机前端已更新。 |
| DEMO-V2-33 | 快速建档部分失败后的恢复入口 | DEMO-V2-01/02 | DONE | AT-DEMO-01/06 合成子集。模拟展示资料保存失败与评估确认失败，验证原档案、原评估入口、保留 8 分草稿并可确认、无额外建档请求。前端 67 项、生产构建、隔离 Chromium 12 项通过。 |
| DEMO-V2-34 | 建档冲突后打开已授权的同编号档案 | DEMO-V2-32/33 | DONE | AT-DEMO-01/06 合成子集。409 后读取已授权列表，按研究与编号精确匹配；未分配、跨研究和部分匹配无入口，冲突后无后续资料写入。前端 67 项及隔离 Chromium 13 项通过。 |
| DEMO-V2-35 | 快速评估缺项提示与焦点定位 | DEMO-V2-33/34 | DONE | AT-DEMO-01/06 合成子集。浏览器验证三个字段提示与定位，补齐前无写入，显式 0 分可提交，普通建档可跳过快速评估。67 项前端测试、生产构建及隔离 Chromium 14 项通过。 |
| DEMO-V2-36 | 快速评估测量日期按北京时间保存 | DEMO-V2-35 | DONE | AT-DEMO-01/05 合成子集。上海和夏威夷浏览器保存同一 UTC 值，刷新后回显同一北京时间。67 项前端测试、生产构建及隔离 Chromium 16 项通过。 |
| DEMO-V2-37 | 工作台显示所属研究与可恢复的个人隐藏 | DEMO-V2-32/36 | DONE | AT-DEMO-02/05 合成子集。同编号显示所属研究；按账号隐藏和恢复，刷新保留偏好，服务端档案仍可打开。前端 68 项、生产构建及隔离 Chromium 17 项通过。 |

## DEMO-V2 独立合成演示任务组（2026-10-31）

### AI视频评估新增任务（2026-11-26）

用户新增方向详见 [方案](product/AI_VIDEO_ASSESSMENT_PROPOSAL.md)。以下任务不升级既有 S/REAL/ENG 完成状态。

| Task ID | 目标 | 状态 | 最小修改范围 | 验收 / 证据 |
|---|---|---|---|---|
> 编号说明：AI 姿态分支与团队主分支曾各自使用 DEMO-V2-08–20。合并后姿态分支任务改记为 DEMO-V2-49–61（原 09→49 … 20→60，原登录回环修复 08→61）；旧提交与 [STATUS_HISTORY](archive/STATUS_HISTORY.md) 中保留原编号。

| DEMO-V2-49 | 全局核查与AI视频评估方案 | DONE | docs方案、ADR-0015、索引/路线/交接 | AT-AI-DOC-01；实际代码核查、交接与diff检查，见STATUS |
| DEMO-V2-50 | 合成关键点输入、指标、数据库报告与模型适配协议 | DONE | pose_analysis/api/schemas、0008迁移、契约/测试 | AT-AI-01；后端52 passed/5 skipped，独立PostgreSQL迁移/check/升降升+6 API通过；版本化原输入/指标/复核 |
| DEMO-V2-51 | 姿态模型推理、样例和手机采集 | IN_PROGRESS | AI新页、Worker、本地模型资源、样例、E2E | AT-AI-02合成视频真实推理/失败分支通过；25/25帧单人关键点；实体手机性能/真实多样化动作未验 |
| DEMO-V2-52 | 指定动作、版本化候选评分 | NOT_STARTED | backend/、报告页、评分配置 | AT-AI-03；依10/11及Q-14评分表，无表先报指标 |
| DEMO-V2-53 | 人工审核/专家确认与计划关联 | IN_PROGRESS | pose_reviews、审核页、未来计划引用 | 已实现独立观察复核/原因/历史/并发拒绝；逐项量表修改、阶段/计划依12与Q-15，未完成 |
| DEMO-V2-54 | 数据库/手机全流程与专家标注验证 | IN_PROGRESS | pose真实模型E2E、离线验证、文档 | 合成模型→PostgreSQL→复核→刷新与旧Demo/训练回归通过；实体机与专家标注精度未验，不能宣称临床准确率 |
| DEMO-V2-55 | 信号抖动/慢小幅、固定文件采样、曲线与幂等重试 | DONE | pose v2、0009、采集/图表、回归与契约 | 静态数值RMS降低37.54%、慢变/两周期保留；59/6skip、PostgreSQL7、前端25、浏览器9通过；含详情故障恢复，见STATUS |
| DEMO-V2-56 | Next修复补丁与识别链路回归 | DONE | frontend/package.json、pnpm锁、交接/验证 | 固定16.4.5；lint/typecheck/25测试/build/真实模型浏览器9通过；全量/生产audit均0；见STATUS |
| DEMO-V2-57 | 姿态复核逐项人工修正 | DONE | 0010、pose_review、复核面板 | `modified_observations` + 逐项修正快照，AI 原值不变；后端/前端/浏览器测试通过 |
| DEMO-V2-58 | 降低操作摩擦与界面重设计 | DONE | frontend 全部页面、lib/、components/、0011、种子动作 | ADR-0025；前端 28 单测、真实浏览器 12 passed；桌面/手机截图检查 |
| DEMO-V2-59 | pose-geometry-v3 躯干与重心指标 | DONE | pose_analysis、0011、AI 报告页 | 已知几何单测（倾斜/骨盆归一化/缺失为 null）；PostgreSQL 7 passed；非临床评分 |
| DEMO-V2-60 | 微信小程序 | NOT_STARTED | docs/product/MINIPROGRAM_PLAN.md、后端 Bearer 鉴权 | 先实现 token 鉴权 + ADR，再建 miniprogram/ 工程；HTTPS 部署依赖 Q-01/Q-10 |

不改变下方 REAL/ENG/S 状态；正式临床 S3-01 仍为 `BLOCKED`。`demo-rule-v1` 与 12 个动作均为 `DEMO_ONLY`。当前分支 `feat/real-01f0-coded-export`，最新检查点以 Git 日志为准。
不改变下方 REAL/ENG/S 状态；正式临床 S3-01 仍为 `BLOCKED`。`demo-rule-v1` 与 12 个动作均为 `DEMO_ONLY`。以下状态以实际 Git 分支和代码为准。

| Task ID | 目标 | 状态 | 最小修改范围 | 验收 / 实测证据 |
|---|---|---|---|---|
| DEMO-V2-00 | 全仓 Agent 规则、PRD/流程/契约/追踪 | DONE | 全部现有 `AGENTS.md`、`docs/`、README | 文档链接与交接脚本；不改临床批准状态 |
| DEMO-V2-01 | 统一暗色登录/工作台 | DONE | `frontend/app/login`, `workspace`, `style.css` | 前端 lint/typecheck/build；真实 Chromium 登录 |
| DEMO-V2-02 | 编号对象查询与合成快速建档 | DONE | 既有 intake + 增量 Demo profile | PostgreSQL→浏览器建档、搜索、模拟同意；旧建档路径仍通过 |
| DEMO-V2-03 | 人工评估后自动进入 Demo | DONE | 既有评估修订/API + 页面 | 8/5 分真实数据库浏览器；缺失/旧复评路径 |
| DEMO-V2-04 | 后端版本化 Demo 规则 | DONE | `demo_rule.py`、`demo_grade_results`、确认 API | 0/3/4/6/7/9/10/12 和缺失边界单测；42 后端测试初轮通过 |
| DEMO-V2-05 | 方案页、动作组合 | DONE | Demo API/Next 页面 | 数据库等级、刷新恢复、IV/缺失无自主组合；真实浏览器 |
| DEMO-V2-06 | 12 条动作库、搜索/筛选/详情 | DONE | 种子、API、页面 | 幂等种子；真实 Chromium 卡片操作 |
| DEMO-V2-07 | 训练状态、反馈、兼容与交接 | DONE | `demo_runs`、原训练/反馈、`0006`/`0007` 增量迁移、E2E/文档 | 后端 42 passed/4 opt-in skipped、临时 PostgreSQL 5 API、浏览器 7 passed；本机 `0007`、旧对象 4 条保留、动作 12 条；完成动作独立保存 |
| DEMO-V2-61 | 本地双回环地址登录 403 修复 | DONE | `backend/app/api.py`、登录 API/Chromium 回归、交接文档 | AT-DEMO-06；真实登录 API 127/localhost 均 200、外部来源 403；后端 43 passed/4 skipped、浏览器 8 passed；Research 门禁保持 |
| DEMO-V2-08 | 明亮配色与练习视频区域 | DONE | 前端全局样式、动作详情/训练页视频区域、组件测试 | 2026-11-05：隔离 Docker 构建、lint、typecheck、23 项前端测试通过；浏览器登录页视觉核对。本机登录来源运行配置由临时外链改回 `127.0.0.1:3000`，错误测试账号 401、异源 403、ready 200。视频尚无素材，明确显示待添加；AT-DEMO-07 |
| DEMO-V2-09 | 临时外网演示入口与本机登录共存 | DONE | `backend/app/api.py`、认证测试、`infra/compose.yaml`、本机运行配置 | 2026-11-05：后端 43 passed/4 skipped、Ruff/Compose config 通过。原隧道 QUIC 超时导致 1033，已改用 HTTP/2 新隧道；新外网 `/login` 200，外网/本机无效测试凭据均 401，ready 200。无真实密码跨网测试；临时域名不保证持续可用 |

| Task ID | Sprint | 目标 | 优先级 | 依赖 | 负责人/分支 | 状态 | 预计修改范围 | 验收与测试 | 完成证据 |
|---|---:|---|---|---|---|---|---|---|---|
| S0-01 | 0 | 工程骨架、版本锁定和本地命令 | P0 | 文档基线 | `feat/s0-bootstrap-handoff` | DONE | `frontend/`, `backend/`, 根配置 | 前端构建/检查、后端 lint/pytest | 2026-10-30：前端 lint/typecheck/test 2/build；后端 Ruff/pytest 2；见 STATUS |
| S0-02 | 0 | PostgreSQL、Alembic、Compose、合成种子 | P0 | S0-01 | `feat/s0-bootstrap-handoff` | DONE | `backend/`, `infra/`, `.env.example`, `database/seed/` | 迁移升降级、DB 就绪、Compose config | 2026-10-30：Compose 构建/启动、Postgres 17 健康、迁移升降升、ready 200；合成 fixture 为未来业务测试编号，尚无业务表可入库 |
| S0-03 | 0 | 基础 CI 与复现说明 | P0 | S0-01/02 | `feat/s0-bootstrap-handoff` | DONE | `.github/`, `README.md` | CI 同等本地命令 | 2026-10-30：本地同等检查通过；远端 Actions 待 PR 触发 |
| S0-04 | 0 | 持久交接协议和恢复检查 | P0 | 文档基线 | `feat/s0-bootstrap-handoff` | DONE | `AGENTS.md`, `docs/`, `scripts/` | 交接脚本与新会话恢复问题 | 2026-10-30：check_handoff 通过；恢复问题见 testing/RECOVERY_TEST.md |
| S1-01 | 1 | 登录、会话、RBAC、研究分配与编码对象只读权限 | P0 | Sprint 0 | `feat/s1-01-auth-scope` | DONE | `frontend/`, `backend/`, migration | FR-001；AT-05 读取/角色部分；跨研究与跨对象 403、审计、CSRF/限流、迁移测试 | 2026-10-30：后端 14 tests、前端 4 tests、容器登录/越权/注销与演示密码重置、迁移升降升、Alembic check；导出部分待 S5-01 |
| S1-02 | 1 | 合成对象建档、同意和筛查 | P0 | S1-01；Q-01/07 的合成数据回退边界 | `feat/s1-02-synthetic-intake` | DONE | `frontend/`, `backend/`, migration | FR-002, AT-03/14 合成部分；缺项与同意测试；真实身份/照片关闭 | 2026-10-30：后端 Ruff/pytest 18、前端 Node 容器 lint/typecheck/test 7/build；PostgreSQL 迁移升降升/check、授权/同意/筛查烟测；前端代理页面 200/状态复核。AT-14 真实数据准入待人工签核 |
| S2-01 | 2 | 评估录入、缺失与历史版本 | P0 | S1-01/02；Q-02 未决时仅 PRD 明许的人工确认总分合成路径 | `feat/s2-01-manual-assessments` | DONE | `frontend/`, `backend/`, migration | FR-003, AT-01/02 录入部分；草稿与更正测试；无分项自动计分 | 2026-10-30：Ruff/pytest 22；Node 26/pnpm 10 lint/typecheck/test 11/build；临时 PostgreSQL 17 升降升/check、权限/同意/幂等与重启持久化、Next 代理页面烟测；详见 STATUS |
| S3-01 | 3 | 版本化临床规则与自动/人工决策 | P0 | Sprint 2；67授权，68参数契约 | 项目指定专家（软件账号待绑定） | NOT_STARTED | `backend/`, `frontend/`, `ml/` | FR-004/005, AT-02/04/10 | 2026-11-26批件及用户授权已记录，解除旧笼统审批阻断；按68/69开发配置/自动方案/专家调参，具体参数版本及来源待落地；不是已交付临床规则 |
| S4-01 | 4 | 训练会话、结构反馈和安全事件 | P0 | Sprint 3；Q-04/12 | 未分配 | NOT_STARTED | `backend/`, `frontend/`, migration | FR-006/007, AT-06/07/08 | — |
| S5-01 | 5 | 周期复评、冻结与去标识导出 | P0 | Sprint 4；Q-05/06/07 | 未分配 | NOT_STARTED | `backend/`, `frontend/`, migration | FR-008/009/011, AT-01/05 导出部分/09 | — |
| S6-01 | 6 | 可选拍照演示壳 | P1 | Q-01/10 或纯合成演示 | `feat/s6-01-synthetic-pose-demo` | DONE | `frontend/`, `backend/` | AT-12 合成部分；明确未接入识别；仅本地预览，不持久上传 | 2026-10-31 检查点：后端 Ruff/pytest 23（无图片 API）；前端 lint/typecheck/test 12/build、DOM 生成/清除；临时 PostgreSQL + Next HTTP 授权/未授权/跨研究及模拟照片范围烟测；浏览器手工 E2E 未运行，详见 STATUS |
| S6-02 | 6 | 合成姿态页浏览器验收 | P1 | S6-01；仅合成 API 夹具 | `feat/s6-02-synthetic-browser-e2e` | DONE | `frontend/e2e/`, 测试依赖/配置、文档 | AT-12 合成浏览器部分：未登录重定向、对象范围拒绝、明示未接入识别、生成/切换/清除，交互不采集或上传 | 2026-10-31：Playwright/Chromium 3 passed（本地合成 API 夹具）；前端 lint/typecheck/test 12/build、后端 Ruff/pytest 23；首轮选择器失败已修复，见 STATUS |
| S6-03 | 6 | 本地视频姿态与基础运动学技术原型 | P1 | S6-01/02；仅合成、公开测试或明确授权素材；不依赖临床评分 | `codex/demo-patient-report-order` | DONE | `frontend/app/participants/[id]/pose-lab/`、本地固定模型/WASM、E2E、文档 | AT-POSE-01：功能默认关闭；本地视频→33 点/骨架→关节角度范围、二维轨迹、时间→JSON/CSV；无上传/持久化/临床评分 | 2026-11-14：前端 lint/typecheck/build/47 tests；隔离 PostgreSQL→FastAPI→Next→Chromium 11 passed，生成合成 WebM 实际返回 33 点并导出，分析无非 GET 请求；临时容器/网络/镜像清理成功 |
| S6-05 | 6 | 姿态质量覆盖与人工标注准备 | P1 | S6-03；不需要真实样本或临床阈值 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、结果页、单元/E2E、文档 | 全采样帧为分母的逐关键点/关节角覆盖率、最长连续漏检采样数；按采样时间导出空白人工事件/次数/阶段/参考角模板；无合格判定 | 2026-11-14：前端 lint/typecheck/49 tests；隔离生产 build 与 PostgreSQL→Chromium 11 passed，标注模板实际下载，无上传，临时资源清理成功 |
| S6-06 | 6 | 浏览器本地人工时间点标注助手 | P1 | S6-05；不需要真实样本或动作语义 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、单元/E2E、文档 | 播放/拖动后记录自定义事件时间，可选重复/阶段/参考角/备注；内存排序、删除和 CSV；不预设阶段、不自动计次、不上传/持久化 | 2026-11-14：前端 lint/typecheck/52 tests；隔离生产 build 与 PostgreSQL→Chromium 11 passed，合成视频标注及 CSV 实际下载，无上传，临时资源清理成功 |
| S6-07 | 6 | 人工参考角与模型角分离 | P1 | S6-06；不需要真实样本或临床阈值 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、单元/E2E、文档 | 人工角、最近采样模型角和绝对差值独立显示/导出；缺失传播为未知；0–180 仅为几何角度域；无质量门禁或临床结论 | 2026-11-15：前端 lint/typecheck/53 tests；隔离生产 build 与 PostgreSQL→Chromium 11 passed，分列 CSV 实际下载，无上传，临时资源清理成功 |
| S6-08 | 6 | 本地角度对照描述性摘要 | P1 | S6-07；不需要真实样本或误差阈值 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、单元/E2E、文档 | 总体/分关节的可比较数、缺失数、平均/中位/最大绝对差值；聚合 JSON 不含自由文本/视频；未知不补零，无 pass/fail | 2026-11-15：前端 lint/typecheck/54 tests；首轮选择器问题 10/11，修正后隔离生产 build 与 PostgreSQL→Chromium 11 passed，摘要 JSON 实际下载，无上传，临时资源清理成功 |
| S6-09 | 6 | 本地关节角度时间曲线 | P1 | S6-03/05；不需要动作阈值 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、样式、单元/E2E、文档 | 可切换关节；默认最高覆盖率；未知采样断开且不补零/插值；无自动计次、阶段或质量判断 | 2026-11-17：前端 lint/typecheck/55 tests、生产 build；获授权 5STS 本机 Edge 右膝曲线 4 个连续段、0 个非 GET 请求 |
| S6-10 | 6 | 角度曲线与视频时间联动 | P1 | S6-09；不需要动作定义或阈值 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、样式、单元/E2E、文档 | 视频时间同步曲线游标/滑块；滑块同步视频、骨架与人工标注时刻；无上传、计次、阶段或质量判断 | 2026-11-17：前端 lint/typecheck/56 tests、生产 build；获授权 5STS 本机 Edge 验证 1.2 秒播放同步和 4.0 秒反向定位，0 个非 GET 请求 |
| S6-11 | 6 | 角度曲线人工标注位置 | P1 | S6-10；不需要动作定义或阈值 | `codex/demo-patient-report-order` | DONE | `pose-video-lab.tsx`、样式、E2E、文档 | 人工标注显示为曲线标记和定位按钮；点击同步视频/骨架/游标，删除后全部消失；无预置语义或上传 | 2026-11-17：前端 lint/typecheck/56 tests、生产 build；获授权 5STS 本机 Edge 验证 4.0 秒新增/回跳/删除，0 个非 GET 请求 |
| S6-12 | 6 | 本地导入人工标注 CSV | P1 | S6-11；使用既有导出格式 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、单元/E2E、文档 | 固定表头/1 MB/字段与时间范围校验；非空防覆盖；只恢复人工字段，模型角/差值按当前视频重算；无上传 | 2026-11-17：前端 lint/typecheck/58 tests、生产 build；获授权 5STS 本机 Edge 导出→删除→导入恢复，陈旧 0°/100°派生值重算为 170°/70°，0 个非 GET 请求 |
| S6-13 | 6 | 标注 CSV 导入前预览确认 | P1 | S6-12；不需要动作定义 | `codex/demo-patient-report-order` | DONE | `pose-analysis.ts`、`pose-video-lab.tsx`、样式、E2E、文档 | 校验后仅预览数量/时段/人工角/关节，不显示文件名；确认后才导入，取消不改变标注；派生值仍重算 | 2026-11-17：前端 lint/typecheck/58 tests、生产 build；获授权 5STS 本机 Edge 预览→取消保持 0→确认恢复 1，敏感文件名不可见、0 个非 GET 请求 |
| S6-14 | 6 | 编辑已有人工标注 | P1 | S6-11；不需要动作定义 | `codex/demo-patient-report-order` | DONE | `pose-video-lab.tsx`、组件/E2E、文档 | 编辑恢复人工字段并定位原时刻；保存替换不重复、时刻不变、模型角按新关节重算；取消不改变记录 | 2026-11-17：前端 lint/typecheck/58 tests、生产 build；获授权 5STS 本机 Edge 编辑 4.0 秒事件保持 1 行/1 标记、右髋模型角重算 164.5°，取消保持原值，0 个非 GET 请求 |
| S6-04 | 6 | 获授权样本的姿态误差与失败模式验证 | P1 | S6-03；可核验授权的五次坐站/太极样本；人工标注方案 | `codex/demo-patient-report-order` | IN_PROGRESS | `frontend/` 或 `ml/`、测试夹具、验证报告 | 分开验证五次坐站时序/次数与太极关键动作；报告角度/时间误差、缺失率和失败案例，不预设临床合格线或康复分级 | 自动选侧复跑，第一个样本右侧 5 个，第二个样本左侧 3 个。独立计时、参考角及太极样本待补。[验证报告](testing/S6-04-5STS-LOCAL-VALIDATION.md) |
| S6-15 | 6 | 姿态实验室坐站候选与回看 | P1 | S6-03/04/10/11 的现有代码与授权样本 | `codex/demo-patient-report-order` | DONE | `frontend/`、合成测试、验证文档 | 对应 AT-POSE-01；浏览器复现离线髋膝方案，展示候选、选侧和时间，支持定位、数据不足与换片清除 | 本机 Edge 双视频 5/3 个候选与离线一致，回看与换片清空通过；前端 65 项、生产构建、隔离 Chromium 11 项通过 |
| S6-16 | 6 | 坐站候选与人工标注对照 | P1 | S6-11/15 的本地姿态结果和人工标注 | `codex/demo-patient-report-order` | DONE | `frontend/`、合成测试、文档 | 对应 AT-POSE-01。人工一对一选择，显示早晚差值与双方未配对时刻，可下载 CSV | 本机两段视频已验证配对、导出和删除联动，前端 67 项及隔离 Chromium 11 项通过 |
| S6-17 | 6 | 坐站对照摘要 | P1 | S6-16 手动配对 | `codex/demo-patient-report-order` | DONE | 姿态对照组件、测试、文档 | 对应 AT-POSE-01。显示配对及双方未配对数量、平均/最大绝对时间差；无配对显式提示；变更即更新 | lint/typecheck/67 项、生产构建、隔离 Chromium 11 项通过；本机样本配对与取消摘要通过 |
| S6-18 | 6 | 姿态实验室仅看原视频模式 | P1 | S6-06/15/16 的本地标注与分析 | `codex/demo-patient-report-order` | DONE | 姿态实验室前端、测试、文档 | AT-POSE-01：分析前可仅看原视频并定位、标注、下载；退出后可用同一批标注分析对照 | 前端 lint、typecheck、67 项测试、生产构建及隔离 Chromium 11 项通过；本机前端已更新 |
| S6-19 | 6 | 五次坐站辅助计时与人工复核 | P1 | S6-15/16/18 | `codex/demo-patient-report-order` | DONE | 姿态实验室前端、测试、文档 | AT-POSE-01 技术子集。人工标记起点和第五次站直，选配程序候选，用共同起点计算差值；显式记录未知原因，确认后导出 CSV。 | 2026-11-18：lint、typecheck、69 项前端测试、生产构建、17 项隔离 Chromium 测试通过；换片清空并下载未知结果，无上传 |
| S7-01 | 7 | 冻结数据离线评估与发布门禁 | P1 | Sprint 5；Q-06/09 | 未分配 | NOT_STARTED | `ml/`, `backend/` | AT-10/11；审批与泄漏测试 | — |
| S8-01 | 8 | 试点加固与部署演练 | P1 | 审批与前序阶段 | 未分配 | NOT_STARTED | `infra/`, `docs/` | AT-13/14；恢复与临床 UAT | — |

## 独立非临床工程任务（2026-10-31 开发负责人授权）

这些任务只使用合成数据；不解除 `S3-01` 对 Q-03/Q-09 的阻断，也不把演示标签、训练反馈或描述性变化解释为临床疗效。父任务的完整验收依赖其子任务及下游能力，子任务可独立检查点。

| Task ID | Sprint | 目标 | 优先级 | 依赖 | 负责人/分支 | 状态 | 预计修改范围 | 验收与测试 | 完成证据 |
|---|---:|---|---|---|---|---|---|---|---|
| ENG-01 | 工程 | 合成数据 Demo 全链路：建档、评估、候选状态、训练反馈、复评、导出 | P0 | S1-02/S2-01；ENG-04A；非临床会话/周期/导出子任务；临床候选分级仍受 S3-01/Q-03/09 阻断 | `feat/eng-01a-synthetic-reassessment` | IN_PROGRESS | `backend/`, `frontend/`, `database/seed/`, `docs/` | 仅合成对象端到端；未实现项按现有需求补齐并单独验收；任何训练适配建议仅明确标注为不生效的演示草稿；不能把缺失当零或生成临床处方 | ENG-01A 子范围完成；候选/训练/周期/导出未实现 |
| ENG-01A | 工程 | 可重放的合成建档至人工复评 Demo 夹具 | P0 | S1-02/S2-01；ENG-04A | `feat/eng-01a-synthetic-reassessment` | DONE | `backend/app/seed_reassessment_demo.py`, `backend/tests/`, `README.md`, `docs/` | 基于真实迁移库创建编码对象、同意/筛查、基线与复评；可重复、可隔离，展示缺失和历史；不生成候选等级 | 2026-10-31：普通 pytest 25 passed/2 opt-in skipped；临时 PostgreSQL 升降升和相关 3 passed；Ruff；见 STATUS |
| ENG-02 | 工程 | 研究工作台指标与周期趋势 | P0 | ENG-02A；训练完成率/RPE 依赖 ENG-01 的非临床会话记录；周期汇总依赖非临床周期数据 | `feat/eng-02a-assessment-trends` | IN_PROGRESS | `backend/`, `frontend/`, `docs/` | 按研究/对象服务端权限，从数据库记录展示功能指标、完成率、RPE、缺失及复评趋势；不硬编码科研结果 | A/B/C 合成子集已有对象级人工总分序列、训练观察/RPE 序列和手工访视关联详情；正式周期完成率缺获批计划分母，研究级汇总仍未实现 |
| ENG-02A | 工程 | 已有人工 SPPB 记录的研究趋势与缺失视图 | P0 | S1-02/S2-01；ENG-04A | `feat/eng-02a-assessment-trends` | DONE | `backend/`, `frontend/`, tests, `scripts/`, `docs/` | 只读、按对象授权、从已确认数据库版本计算基线/复评序列；草稿和缺失分别呈现，缺失不当零；数据库/API/页面测试 | 2026-10-31：后端 Ruff/pytest 27 + 2 opt-in；临时 PostgreSQL 3 passed；前端 lint/typecheck/test 15/build；临时 PostgreSQL→API→Next 页面/跨研究烟测；见 STATUS |
| ENG-03 | 工程 | 离线数据质量、患者级隔离、V0 基线及候选评估框架 | P1 | ENG-03A；67授权，结局标签/冻结样本为输入 | `feat/eng-03a-synthetic-offline-dataset` | IN_PROGRESS | `ml/`, `docs/`, tests | 合成可复现；对象及时间隔离；版本/泄漏/缺失报告；无真实标签只报合成验证，不改官方量表定义 | 伦理依据及训练优化开发已开放；后续70落实回归/候选比较，S7-01落实版本生效 |
| ENG-03A | 工程 | 合成离线数据集、质量报告及对象级划分基础 | P1 | S1-02/S2-01 | `feat/eng-03a-synthetic-offline-dataset` | DONE | `ml/`, tests, `docs/` | 固定合成种子可重复；校验缺失/重复/跨对象泄漏；不推导临床疗效标签或阈值 | 2026-10-31：ml Ruff/pytest 4、CLI 导出/重复运行、单测异内容拒绝覆盖；见 STATUS |
| ENG-04 | 工程 | 自动化质量门禁与可恢复交接 | P0 | S1-02/S2-01/S6-02；完整业务 E2E 随 ENG-01/02 能力完成 | `feat/eng-04a-postgres-contract` | IN_PROGRESS | `backend/tests/`, `frontend/e2e/`, `.github/`, `scripts/`, `docs/` | 后端/前端、权限与隔离、迁移、API 契约、核心业务浏览器流程和新会话恢复均有可执行证据；每个子任务单独验证 | A–H 的合成门禁、清理、恢复、纵向流程和红色远端附件上传已验证；正式临床流程受审批阻断 |
| ENG-04A | 工程 | 临时 PostgreSQL 核心 API、迁移和契约门禁及 ENG ID 交接校验 | P0 | S1-02/S2-01/S6-02 | `feat/eng-04a-postgres-contract` | DONE | `backend/tests/`, `.github/workflows/`, `scripts/`, `docs/` | 临时数据库升降升/check；真实 PostgreSQL 合成建档、同意、筛查、人工基线/复评、缺失/历史和跨对象/角色拒绝；OpenAPI 快照一致；交接脚本接受 ENG Task ID；本地与 CI 可复现 | 2026-10-31：临时 tmpfs PostgreSQL 17 升→check→降→升与真实 API 测试通过；后端 Ruff/pytest 24 + 1 opt-in；交接校验通过；远端 CI 待 PR，详见 STATUS |
| ENG-04B | 工程 | 现有合成建档至人工评估/趋势的真实数据库浏览器 E2E | P0 | S1-02/S2-01；ENG-01A/ENG-02A/ENG-04A | `feat/real-01-profile-isolation` | DONE | `frontend/e2e/`, `scripts/`, tests, `docs/` | 临时 PostgreSQL + 实际 FastAPI/Next；浏览器覆盖登录、建档、模拟同意、人工评估/确认、复评缺失/趋势和越权拒绝；只用合成数据，失败可诊断，临时服务可清理 | 2026-10-31：修复已有测试返回链接导航竞态；`scripts/run_eng04b_browser.py` Chromium 4 passed（其中 3 项 ENG-04B 原场景），临时容器已停止 |
| ENG-04C | 工程 | 将隔离 PostgreSQL 浏览器链路接入 CI | P1 | ENG-04B；既有 `run_eng04b_browser.py` | Codex 本地 | DONE | `.github/workflows/ci.yaml`, docs | push/PR 运行现有合成浏览器脚本；失败附件限合成测试目录、临时服务由脚本清理；本地浏览器复现、YAML 解析、资源核对，远端运行另行验收 | 2026-11-07：本地 Chromium 10 passed、一次性容器/网络清理；[远端 Actions #19](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42356649612) 5 作业通过、Chromium 10 passed、无失败附件；远端未独立核对清理后残留 |
| ENG-04D | 工程 | 隔离浏览器资源清理核对 | P1 | ENG-04C；既有一次性 Docker 脚本 | Codex 本地 | DONE | `scripts/run_eng04b_browser.py`, `scripts/test_run_eng04b_browser.py`, `.github/workflows/ci.yaml`, docs | 成功和失败退出均核对本次容器/网络/镜像已消失；残留或 Docker 查询失败使作业失败；保留原始测试错误；不触碰共享资源；本地完整浏览器与远端 CI 验收 | 2026-11-07：本地 4 项清理测试、Ruff、隔离 Chromium 10 passed，清理核对成功；[远端 Actions #21](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42357806932) 5 作业通过、清理 4 tests、浏览器 10 passed、资源已消失、无失败附件 |
| ENG-04E | 工程 | 独立克隆的新会话恢复演练与测试范围核对 | P1 | ENG-04D；现有交接脚本和浏览器用例 | Codex 本地 | DONE | `docs/testing/RECOVERY_TEST.md`, `docs/testing/TEST_STRATEGY.md`, 交接文档 | 不依赖聊天记忆，从干净独立克隆确认 Git/任务/已通过证据/临床阻断/下一任务；实际运行交接脚本；按代码列出浏览器覆盖与缺口；清理临时克隆 | 2026-11-07：`1bfd730` 独立克隆工作区干净、handoff 61 Task ID/链接通过、10 项真实浏览器用例与迁移/清理脚本存在；临时克隆已清理，见 RECOVERY_TEST |
| ENG-04F | 工程 | 同一合成编号对象的纵向浏览器回归 | P1 | ENG-04B/C/D；既有合成建档/评估/训练/周期/导出能力 | Codex 本地 | DONE | `frontend/e2e/real-business.real.ts`, tests, docs | 一次真实 PostgreSQL→Next→Chromium 用例从建档、模拟同意、人工基线/复评到已发生训练与反馈、手工周期/趋势及单对象 CSV；刷新后同一对象记录与缺失/版本仍可核对；不测试未批准临床审核、处方、正式访视或冻结快照 | 2026-11-07：首轮错误断言 9 passed/1 failed；修正后本地 Chromium 10 passed、清理成功；[远端 Actions #24](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42359796120) 5 作业通过、Chromium 10 passed、无失败附件 |
| ENG-04G | 工程 | 早期隔离浏览器失败的合成诊断附件 | P1 | ENG-04C/D；现有失败附件工作流 | Codex 本地 | DONE | `scripts/run_eng04b_browser.py`, `scripts/test_run_eng04b_browser.py`, docs | 构建/迁移/启动阶段失败也保留本次唯一目录的简短阶段和错误类型；不写命令、密码或患者信息，不覆盖已有文件；原失败与资源清理保留；本地故障注入和成功全链路通过；远端实际上传另行验证 | 2026-11-07：本地 5 项单测/Ruff、受控构建前失败生成 `failure.txt`、完整 Chromium 10 passed；[远端 Actions #26](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42374281253) 5 作业通过、5 项单测/10 项浏览器及清理成功。红色上传另由 ENG-04H 在 2026-11-11 实测 |
| ENG-04H | 工程 | 红色远端合成失败附件上传验收 | P1 | ENG-04G；现有 CI 上传步骤 | `codex/eng04h-failure-artifact` | DONE | 临时工作流探针、`docs/`；最终工作流恢复原样 | 受控合成失败后 GitHub 真实上传附件、下载核对仅有无敏感内容的 `failure.txt`；移除探针后正常 CI 五作业通过，浏览器 10 项及清理成功 | 2026-11-11：[红色运行](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42936844446) 的上传步骤成功，附件 ID `13818941730`，ZIP 仅有 `eng04b-eng04h-probe/failure.txt`；[恢复运行](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42937146970) 五作业通过、Chromium 10 passed、临时资源清理成功。探针已从最终工作流移除 |
| ENG-04I | 工程 | 累积合成双端增量的远端 CI 验收 | P1 | DEMO-V2-22；现有 ENG-04C/D 门禁 | `codex/demo-patient-report-order` | DONE | 只推送现有功能分支并记录远端证据；无应用或工作流改动 | 当前提交对应 push 运行五作业均成功，前后端/ML/文档与隔离 Chromium、临时资源清理核对；不合并 main | 2026-11-11：[Actions 42953445347](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42953445347) 对 `ce964bc` 完成且成功；前端 33 tests、后端 58 passed、浏览器 10 passed、清理契约 5 tests；临时容器/网络/镜像已消失，失败附件为空 |
| ENG-04J | 工程 | 消除 GitHub Actions Node.js 20 运行时弃用提示 | P1 | ENG-04I；官方 Action 的 Node.js 24 版本 | `codex/demo-patient-report-order` | DONE | `.github/workflows/ci.yaml`、工程交接文档 | 五作业通过且日志无 Node.js 20 Action 弃用提示；保留前端原缓存行为与合成浏览器清理；失败附件新版本另做红色验收 | 2026-11-11：[Actions 42954953230](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/42954953230) 对 `2ba611b` 完成且成功；后端 58、前端 33、ML 4、浏览器 10、清理契约 5 项通过，资源已消失、无 Node.js 20 提示；上传步骤因成功跳过 |
| ENG-04K | 工程 | 升级后合成失败附件红色复验 | P1 | ENG-04J；ENG-04H 的受控探针方法 | `codex/demo-patient-report-order` | DONE | 临时合成失败探针、交接文档；最终工作流恢复原样 | 功能分支受控失败上传仅合成摘要，再恢复五作业成功 | 2026-11-11：[红色运行](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43029229695) 上传成功，附件 13860666093 下载与内容/哈希核对通过；[恢复运行](https://github.com/PLANCK234/taiji-rehab-ai/actions/runs/43029483196) 五作业通过、浏览器 10/清理契约 5、资源清理成功，无失败附件；最终工作流与任务前一致 |

## REAL-01 真实业务工程目标（功能开发使用合成数据）

真实业务代码可先实现并用合成数据验证；Research 环境、真实数据导入和正式运行均需独立机构、伦理、同意、安全与部署签核。旧 S1/S2/ENG 证据只能算这些任务的子范围，不能直接升级为 REAL 完成状态。

| Task ID | Sprint | 目标 | 优先级 | 依赖 | 负责人/分支 | 状态 | 预计修改范围 | 验收与测试 | 完成证据 |
|---|---:|---|---|---|---|---|---|---|---|
| REAL-01 | 工程 | 医护登录→档案→多指标评估→训练反馈→复评→趋势→编号化导出纵向闭环 | P0 | REAL-01P/A/B/C/D/E/F | `feat/real-01-profile-isolation` | IN_PROGRESS | `backend/`, `frontend/`, `infra/`, `docs/` | 所有业务写读走 API/PostgreSQL；合成 E2E、权限/更正/缺失/导出核验；真实数据上线单独批准 | 分项按下列任务独立验收 |
| REAL-01P | 工程 | Demo/Research 配置、数据库和准入隔离 | P0 | 既有 S1/S2 合成骨架 | `feat/real-01-profile-isolation` | DONE | `backend/app/runtime.py`, `infra/`, config/tests/docs | Demo 仍可用独立合成库；Research 独立 DB/凭据/网络且无演示种子，审批前 API 503；改 `ALLOW_SYNTHETIC_ONLY` 不能解锁；配置与临时 DB 测试 | 2026-10-31：后端 Ruff/pytest 30 passed/2 opt-in skipped，临时 PostgreSQL 迁移/API 3 passed，双 Compose config；见 STATUS |
| REAL-01A | 工程 | 医疗人员账号、角色授权与操作审计管理 | P0 | REAL-01P；既有 S1-01 | 未分配 | IN_PROGRESS | `backend/`, `frontend/`, migrations/tests | 授权管理员可审计地配置人员、研究和对象权限；登录/撤权/跨角色拒绝；Research 身份导入须批准 | REAL-01A0 合成管理子集完成；真实身份导入、机构角色流程和生产账号治理尚无批准与实现 |
| REAL-01A0 | 工程 | 合成工作人员管理与授权撤销 | P0 | REAL-01P；既有 S1-01 | Codex 本地 | DONE | `backend/app/staff_admin_api.py`, `backend/app/seed_demo.py`, `frontend/app/admin/`, `backend/alembic/versions/0012_synthetic_staff_admin.py`, tests | Demo 管理员可建立/停用合成员工、改角色、分配/撤销 SYN 研究及对象；变更追加历史和审计、现有会话与种子重跑不得恢复撤权；API/浏览器持久化 | 仅合成工程子集；真实身份导入、机构角色审批与生产账号治理仍阻断，REAL-01A 父任务保持 IN_PROGRESS |
| REAL-01B | 工程 | 研究对象档案、基础字段、同意状态和可追溯更正 | P0 | REAL-01P；既有 S1-02 | 未分配 | IN_PROGRESS | `backend/`, `frontend/`, migrations/tests | 编码档案、查询/更正与同意历史持久化；字段最小化、权限隔离；真实身份映射与同意签署须审批 | REAL-01B0 合成展示资料修订子集完成；真实业务字段、身份映射与正式同意签署仍未批准/实现 |
| REAL-01B0 | 工程 | 合成展示资料追加式更正 | P0 | REAL-01P；既有 S1-02 | Codex 本地 | DONE | `backend/app/intake_api.py`, `backend/app/models.py`, `backend/alembic/versions/0013_demo_profile_revisions.py`, `frontend/app/participants/[id]/profile-section.tsx`, tests | 演示资料完整快照、修订原因/人员/时间、旧资料来源未知、幂等/版本冲突、对象隔离及刷新持久化 | 仅合成展示资料；不增加真实身份、正式同意、临床判定。REAL-01B 父任务继续 IN_PROGRESS |
| REAL-01C | 工程 | SPPB、FRAIL、步速、坐站、握力等结构化评估 | P0 | REAL-01B；Q-02 未决只可人工录入、不自动计分 | 未分配 | IN_PROGRESS | `backend/`, `frontend/`, migrations/tests | 原始值/单位/有效性/缺失原因/人员时间/更正版本；刷新持久；无未经批准的自动分项规则 | 既有合成人工 SPPB 总分与 C1 四种合成原始观察已实现；正式 FRAIL/SPPB 分项版本与研究级流程未实现 |
| REAL-01D0 | 工程 | 独立的非临床“已发生训练观察”会话、反馈与事件入口 | P0 | REAL-01P；既有 S1-02/S2-01；无获批处方/周期时只记观察，不生成计划 | `feat/real-01-profile-isolation` | DONE | `backend/`, `frontend/`, migration/tests/docs | 动作/日期/时长/完成、RPE 及文字观察入 PostgreSQL；反馈未填/缺失/有效零值分离、版本更正、幂等、角色/对象隔离；无反馈也能报事件；合成浏览器和 API 测试 | 2026-10-31：`0005` 迁移升/降/升及 PostgreSQL 4 passed，后端 32 passed/3 opt-in skipped，前端 lint/typecheck/21 tests/build，真实浏览器 4 passed；见 STATUS/ADR-0012 |
| REAL-01D | 工程 | 正式周期/规则版本关联的训练会话与反馈 | P0 | REAL-01D0、REAL-01E；Q-03/09 未签核时不发布适配处方 | 未分配 | NOT_STARTED | `backend/`, `frontend/`, migrations/tests | 与已确认周期/版本关联，保留 D0 原始观察与事件历史；任何建议需临床审批 | — |
| REAL-01E0 | 工程 | 非临床研究周期容器与人工复评关联 | P0 | REAL-01D0；既有 S2-01/ENG-02A；Q-05 未决不自动生成访视日程 | `codex/real-01e0-synthetic-cycles` | DONE | `backend/`, `frontend/`, migration/tests/docs | 手工命名周期/访视、关联现有评估和训练观察、未到/拒测/未测分离、历史/趋势刷新持久；研究方案字段明确待批准；合成 PostgreSQL/浏览器验证 | 2026-11-06：Ruff、pytest 47 passed/4 skipped，前端 24 tests/build，临时 PostgreSQL 5 passed，隔离 Chromium 8 passed；仅合成工程子范围，见 ADR-0018 |
| REAL-01E | 工程 | 可配置研究周期、访视复评与冻结快照 | P0 | REAL-01E0、REAL-01C；Q-05/06 决定实际方案/终点 | 未分配 | NOT_STARTED | `backend/`, `frontend/`, migrations/tests | 周期/访视持久、缺失和更正、描述性趋势、不可变数据快照；默认无真实研究日程 | — |
| REAL-01F0 | 工程 | 合成纵向记录的单对象编号化实时导出 | P0 | REAL-01D0、既有 S2-01/ENG-02A；Q-07 待真实导出批准，周期冻结另属 E | `feat/real-01f0-coded-export` | DONE | `backend/`, `frontend/`, tests/docs | 限定研究/对象范围、无身份/自由文本、CSV 字典与审计、零/缺失/版本/行数/哈希可复核；仅 Demo 合成数据、非冻结快照 | 2026-10-31：临时 PostgreSQL 5 API passed，后端 32 passed/4 opt-in skipped，真实 Chromium 下载及越权 4 passed；见 ADR-0013/STATUS |
| REAL-01F | 工程 | 研究工作台、质量检查、纵向趋势与编号化导出 | P0 | REAL-01B/C/D/E；Q-07/09 决定真实导出/冻结审批 | 未分配 | BLOCKED | `backend/`, `frontend/`, migrations/tests | 服务器端研究/角色/对象范围；CSV 字典、审计、缺失/版本/行数/hash；合成数据库与浏览器 E2E | F0–F4 仅完成独立合成 Demo 切片；完整研究级导出依赖未完的 B/C/D/E 与 Q-07/09 批准，不得把 Demo CSV 当作正式导出 |

下一可执行 Task ID 及限制以 [HANDOFF.md](HANDOFF.md) 的实际检查点为准。

2026-10-31：S6-01 的实现和本地合成验收已完成，后续为审查及获准后的提交/PR；尚无依赖已满足的新业务任务。S3-01 仍因 Q-03/09 阻断，不能跳过审批直接进入 Sprint 3。`DONE` 不代表真实照片、临床研究准入或远端集成已获批准。

| REAL-01C0 | 工程设计 | 合成多指标人工录入契约 | P0 | 既有 S2-01、REAL-01B0 | Codex 本地 | DONE | `docs/product/MANUAL_METRICS_CONTRACT.md` | 字段/单位/缺失/更正/权限/兼容与验收清单明确；不引入自动计分 | 2026-11-07：现有代码核对、Ruff 与人工评估 5 tests 通过；仅设计 |
| REAL-01C1 | 工程 | 合成多指标原始观察实现 | P0 | REAL-01C0、REAL-01B0 | Codex 本地 | DONE | `backend/`, `frontend/`, migrations/tests | 按 C0 契约录入/更正/授权；旧 SPPB 不回归；PostgreSQL 与浏览器验证 | 2026-11-07：0014 与四指标 API/UI；Ruff、pytest 52 passed/4 skipped；临时 PostgreSQL 迁移 5 passed；隔离 Chromium 10 passed；前端门禁见 STATUS。仅合成，不自动计分或纳入旧 CSV |
| REAL-01F1 | 工程 | 合成原始观察编号化导出 | P1 | REAL-01C1、REAL-01F0 | Codex 本地 | DONE | `backend/`, `frontend/`, tests/docs | 增量纳入四指标观察及全部修订、缺失和单位；授权、审计、字典、行数与哈希；合成 PostgreSQL/浏览器验收 | 2026-11-07：临时 PostgreSQL 5 passed、实际 Chromium 10 passed、后端 52 passed/4 skipped；前端门禁见 STATUS。仅 Demo 合成数据；真实导出仍待 Q-07 批准 |
| REAL-01F2 | 工程 | 合成周期/访视历史编号化导出 | P1 | REAL-01E0、REAL-01F1 | Codex 本地 | DONE | `backend/`, tests/docs | 单对象 CSV 增量纳入手工周期和访视修订及关联 ID，排除自由文本；零/缺失/版本、权限、审计、行数/哈希与合成 PostgreSQL/浏览器验收 | 2026-11-07：后端 Ruff/52 passed、4 skipped；临时 PostgreSQL 5 passed；实际 Chromium 10 passed；前端 build/lint/typecheck/24 tests。仅 Demo；无正式日程或冻结快照 |
| REAL-01F3 | 工程 | 合成患者自报事实编号化导出 | P1 | REAL-01F2、已实现合成患者自报 | Codex 本地 | DONE | `backend/`, tests/docs | 单对象 CSV 增量纳入本人训练/不适结构化状态与修订、零/未知和时间；排除不适描述和更正原因；对象权限、审计、行数/哈希与合成 PostgreSQL/浏览器验收 | 2026-11-07：后端 Ruff/52 passed、4 skipped；临时 PostgreSQL 5 passed；实际 Chromium 10 passed；前端门禁见 STATUS。仅合成事实，无风险/处置结论 |
| REAL-01F4 | 工程 | 合成模拟同意与筛查记录编号化导出 | P1 | REAL-01F3、既有 S1-02 | Codex 本地 | DONE | `backend/`, `frontend/e2e/real-business.real.ts`, tests/docs | 单对象 CSV 增量纳入模拟同意决定及筛查三态历史、来源/时间；不导出自由文本或真实签署信息；权限、审计、行数/哈希与合成 PostgreSQL/浏览器验收 | 2026-11-07：Ruff、后端 52 passed/4 skipped；临时 PostgreSQL 5 passed；实际 Chromium 10 passed；前端 build/lint/typecheck/24 tests。仅合成记录，不推断安全、资格或真实同意；真实导出待 Q-07/09 批准 |
| ENG-02B | 工程 | 合成训练观察只读序列 | P1 | ENG-02A、REAL-01D0 | Codex 本地 | DONE | `backend/app/research_*`, `backend/app/training_schemas.py`, `frontend/app/participants/[id]/`, tests/docs | 单对象会话时间、状态、实际分钟及最新反馈/RPE；缺失不作零；角色/研究/对象权限与审计、刷新持久、合成 PostgreSQL/浏览器验收 | 2026-11-07：后端 Ruff/53 passed、4 skipped；临时 PostgreSQL 5 passed；实际 Chromium 10 passed，含零/未知、更正/刷新与跨研究拒绝；前端 build/lint/typecheck/24 tests。无计划分母的完成率、临床安全或疗效结论；见 ADR-0021 |
| ENG-02C | 工程 | 合成周期关联观察的描述性汇总 | P1 | ENG-02B、REAL-01E0 | Codex 本地 | DONE | `frontend/app/participants/[id]/cycle-forms.tsx`, page, tests/docs | 核对已有最新访视、关联评估和训练次数后，仅补逐条关联训练状态、实际分钟、最新反馈/RPE 与未知提示；沿用授权 API、历史和刷新，浏览器验收 | 2026-11-07：后端基线 Ruff/53 passed、4 skipped；前端 build/lint/typecheck/25 tests；隔离 PostgreSQL→Chromium 10 passed，含访视更正、刷新和跨研究拒绝。无计划完成率、疗效或正式终点 |

## DEMO-V2 运维补充（2026-11-21）

| Task ID | 目标 | 依赖 | 状态 | 验证 |
|---|---|---|---|---|
| ENG-05 | macOS单人合成数据库自动备份及隔离恢复验证 | 现有Demo和PostgreSQL | IN_REVIEW | 12单测、21表真实恢复、两轮短间隔调度；见 [证据](testing/ENG-05-BACKUP.md) |

## 患者 B 组四步开发增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-44 | 学习、准备、训练、反馈四步页面框架 | 用户确认 B 组首个小任务；DEMO-V2-11/13 | DONE | AT-PAT-04：可访问导航、保持反馈草稿、显式占位、不创建训练；lint/typecheck、72 组件测试、生产构建、18 隔离 Chromium 测试通过，本机前端已更新；未做真机摄像头，见 [证据](testing/DEMO-V2-38-PATIENT-JOURNEY.md) |

## 自录教学片试播增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-45 | 团队自录视频本机学习页试播 | 用户明确提供13段录像；DEMO-V2-44 | DONE | AT-PAT-05；受保护只读媒体、播放/切换/暂停/重试、默认关闭。79项前端测试、构建与1项本机实际素材Chromium验证通过；不等于DEMO-V2-16或临床发布。见[说明](product/LOCAL_TEACHING_PREVIEW.md) |

## 患者摄像头准备增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-46 | 准备步骤主动打开本机摄像头、异常重试与生命周期释放 | 用户确认；DEMO-V2-44 | DONE | AT-PAT-06工程子集；89项前端测试、构建、18项隔离回归和2项fake-camera浏览器专项通过。无录制/上传/麦克风/算法；用户已确认电脑画面和切步关闭/返回不重开正常，目标手机待实测，见[证据](testing/DEMO-V2-40-CAMERA-PREVIEW.md) |

## 患者反馈易用性增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-47 | 反馈字段提示、失败保留、手动重试和提交保护 | 用户确认；既有患者自报接口 | DONE | AT-PAT-07；102项前端测试、构建、18项隔离浏览器通过，实际成功响应丢失后同键重试仅1条。无后台/数据库变更。见[证据](testing/DEMO-V2-41-FEEDBACK-RETRY.md) |

## 教学播放器易用性增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-42 | 观看速度、前后切片、当前视频信息 | 用户确认；DEMO-V2-45 | DONE | AT-PAT-08；106项前端测试、构建及1项实际13片浏览器专项通过，320/390px无溢出。未改变视频发布或数据库，见[证据](testing/DEMO-V2-42-PLAYER-CONTROLS.md) |

## 患者草稿保护增量（2026-11-25）

| Task ID | 目标 | 依赖 | 状态 | 最小范围 / 验收 |
|---|---|---|---|---|
| DEMO-V2-43 | 未保存反馈通知、文档离开/退出保护 | 用户确认；既有患者反馈 | DONE | AT-PAT-09；111项前端测试、构建、19项隔离浏览器通过。只提醒不自动保存，四步切换保留；手机系统强杀等限制见[证据](testing/DEMO-V2-43-UNSAVED-FEEDBACK.md) |

### DEMO-V2-44～47、42～43 阶段交付

五个本地功能检查点已推送并创建 [PR #9](https://github.com/PLANCK234/taiji-rehab-ai/pull/9)，等待团队审核；本地工程验收记录保留上述DONE状态，未合并主分支。B-01/B-02全量、任务接口、识别及正式发布仍未完成。

### DEMO-V2-43 PR #9 审核跟进（2026-11-26）

学长报告CI通知消失断言偶发失败。本次仅修复异步等待并增强其他草稿及浏览器断言；生产组件未改。本地111项完整测试连续5次、lint/typecheck及19项隔离浏览器通过；远端须以本次推送后的CI结果为准。详见[证据](testing/DEMO-V2-43-UNSAVED-FEEDBACK.md)。

## PR #9 合并团队主分支（2026-11-26）

个人分支早期的 DEMO-V2-38/39/40/41 与团队已合并任务重复，现分别改记为 DEMO-V2-44/45/46/47；历史证据文件名保留，原提交不重写。DEMO-V2-42/43 不变。

| ID | 工作 | 状态 | 验证 |
|---|---|---|---|
| DEMO-V2-48 | PR #9 整合团队 main 与患者四步/反馈保护 | DONE | 前端126、后端64、隔离Chromium19、生产构建及临时PostgreSQL迁移检查通过；[证据](testing/PR9-MAIN-INTEGRATION.md)。同一个PR待团队审核，未升级现用数据库。 |

## 2026-12-08 潘相均：患者连续流程

| Task ID | 目标 | 依赖 | 状态 | 验收 |
|---|---|---|---|---|
| DEMO-V2-72 | 学习可跳过及当前教学片结束自动进入准备 | 用户本周患者端分工；既有四步与本机试播 | DONE | 146前端/20隔离浏览器/1真实13片专项、生产构建通过。AT-PAT-10：可跳过、自动衔接可关闭、异常/后台/其他步骤不跳转、不自动开相机/开始训练、草稿保留；见[证据](testing/PATIENT-CONTINUOUS-FLOW.md)。 |
| DEMO-V2-73 | 准备阶段入镜检测与节制的语音引导 | 72；现有姿态模型与手机方向约定 | IN_PROGRESS | 文字和本机语音已实现，用户确认声音正常；第三阶段具体方向／占比提示与镜像约定已接入，最终验证见[具体引导](testing/PREPARATION-GUIDANCE.md)。用户确认声音／方向正常；追加左右大字显示，用户已确认iPhone声音／大字正常；站远及多场景取景仍待实测。不把检测缺失推断为动作低分。 |
| DEMO-V2-74 | 准备至训练预览接续及资源释放 | 72/73工程能力；已有发布训练入口 | DONE | AT-PAT-14：同流一次申请、保留镜像、显式开始、样本隔离及离开释放；186前端／生产构建／最终21隔离浏览器通过，3001已部署。此前GitHub同步阻断已恢复，功能检查点e6311a7已随56b0efb推送至PR #12；最新CI另核验。手机体验另验，见[验证](testing/PATIENT-CAMERA-HANDOFF.md)。 |
| DEMO-V2-75 | 训练后取景分析、明确缺失及反馈保存状态 | 74本机工程／已有三计数摘要 | DONE | 本地工程完成：204前端/lint/typecheck、生产构建、最终单独21浏览器通过；零／非法不提交、草稿与保存状态保留。已随56b0efb与74一起同步至PR #12，最新CI另核验，见[验证](testing/PATIENT-TRAINING-ANALYSIS.md)。 |
| DEMO-V2-76 | iPhone局域网HTTPS入口与真机验收 | 74/75本机工程；用户同Wi-Fi iPhone | IN_PROGRESS | 4脚本单测／实际TLS登录CSRF及HTTP隔离通过，电脑入口及反馈条数保持；用户确认iPhone安装信任并登录成功，摄像／中文语音／左右大字及准备→训练结束分析由用户确认正常，另确认后台停止／手动重开及反馈保存刷新历史正常；其余异常／双端分支待测，见[说明](operations/PATIENT-MOBILE-GATEWAY.md)／[清单](testing/PATIENT-MOBILE-UAT.md)。 |
| DEMO-V2-77 | 任务动作与本机教学试播关联、训练上下文 | 已发布动作编码／现有13片本机素材 | DONE | 11个明确对应试播、缺失／单鞭歧义保留；210前端、生产构建、21隔离浏览器及1真实13片专项通过；正式视频审核不变，见[验证](testing/PATIENT-TASK-VIDEOS.md)。 |
| DEMO-V2-78 | AI结果接口与双端联调准备材料 | 已有患者反馈／取景计数；评分方接口约定 | DONE | 已完成[接口与联调准备材料](product/PATIENT-AI-INTEGRATION.md)：现有能力／缺口、待确认结果与建议版本、无法评估状态及J01–J07。仅材料完成，实际评分／建议接入仍待提供方。 |

## 2026-12-08 独立验收与异常恢复收尾

| Task ID | 目标 | 依赖 | 状态 | 验收 |
|---|---|---|---|---|
| DEMO-V2-79 | 手机教学视频播放／跳过／重播及横竖屏验收 | 77；用户iPhone | DONE | AT-PAT-18；真实13片与320／390／844px布局、44px按钮专项通过；用户另确认iPhone播放／跳过／重播／横竖屏全部正常。 |
| DEMO-V2-80 | 摄像头及模型失败／卡住后的手动恢复 | 73/74 | DONE | AT-PAT-19；权限恢复说明、30秒模型加载超时、显式重试及迟到资源释放已实现；212前端／生产构建／最终21隔离浏览器通过，见[独立验收](testing/PATIENT-INDEPENDENT-UAT.md)。实体机异常分支仍另验，不自动开始训练。 |
| DEMO-V2-81 | 反馈断网提示及手动幂等重试验证 | 47/43 | DONE | 断网／联网仅提示、无自动提交；212前端/lint/typecheck及21浏览器通过，写入前失败未存记录、写入成功响应丢失同键仅一条。AT-PAT-20；草稿保留，恢复联网不自动提交，失败重试不重复创建。 |
| DEMO-V2-82 | 手机反馈与医护端只读回看核对 | 用户已保存合成反馈 | DONE | 本机真实合成记录只读浏览器专项通过：患者／获分配医护完整API投影一致、双方界面版本与摘要一致、患者访问医护接口403，未写业务记录。AT-PAT-21；本人／医护投影逐条核对版本、事实及三计数，不修改用户记录。 |
| DEMO-V2-83 | 两段单鞭素材对应关系人工确认 | 用户核对原片 | DONE | 用户明确确认单鞭→09、单鞭2→11，已接入并经单测／构建验证，共13片明确对应；不替代正式视频审核。 |
