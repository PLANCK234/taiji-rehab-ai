# 实施状态

## 2026-12-08 患者端开发

DEMO-V2-76：iPhone同Wi-Fi HTTPS入口已启动，4脚本单测及严格TLS／登录／CSRF／HTTP隔离验证通过，原电脑入口和反馈保持。用户安装／信任证书及真机报告待回，见[运行说明](operations/PATIENT-MOBILE-GATEWAY.md)和[真机记录](testing/PATIENT-MOBILE-UAT.md)。77／78随后推进。

DEMO-V2-75 DONE（工程）：结束后的取景分析面板、缺失原因、重新取景与显式保存状态已接入。204项前端检查、生产构建与最终单独21项隔离浏览器通过，代码已随56b0efb同步至PR #12；见[验证](testing/PATIENT-TRAINING-ANALYSIS.md)。无动作评分／临床建议或新接口。74／75的GitHub代码同步已恢复，56b0efb功能代码10项远端CI通过，PR保持可审核未合并。

DEMO-V2-74 DONE（工程）：准备到训练沿用同一摄像头预览及镜像，训练仍手动确认开始；准备检测与训练计数分离，未就绪切步取消权限等待，离开／后台／版本变化释放。186项前端检查、生产构建与最终21隔离浏览器通过，3001前端已部署，HTTP 200；见[验证](testing/PATIENT-CAMERA-HANDOFF.md)。检查点e6311a7已随56b0efb推送至PR #12，此前GitHub连接阻断解除。

用户确认方向提示正确，反馈左右标记偏小；本轮改为预览两侧居中、箭头及24–48px高对比标记，显示验证见[记录](testing/PREPARATION-GUIDANCE.md)。

DEMO-V2-73第三阶段：具体方向／画面占比／手机角度提示与可切换镜像已接入，见[验证](testing/PREPARATION-GUIDANCE.md)。lint/typecheck、175测试、生产构建及21项隔离浏览器通过；真人方向和手机待实测，无API或数据库变化。

DEMO-V2-73第二阶段：本机中文准备语音、显式开启/关闭/重播、8秒自动间隔与离开取消已接入；169项前端/lint/typecheck、生产构建及21项隔离浏览器通过（语音接口模拟），后续见[验证](testing/PREPARATION-SPEECH.md)。用户已确认本机声音正常；手机与方向提示当时待后续，无API/数据库变更。

DEMO-V2-73 IN_PROGRESS（第一阶段）：准备页入镜状态、稳定和停滞处理、失败重试已接入，160项前端/lint/typecheck、生产构建及21项隔离浏览器通过，见[验证](testing/PREPARATION-FRAMING.md)。语音/方向/真机未完成，无后端或数据库更改。

DEMO-V2-72 DONE：个人分支实现教学跳过及当前片段结束进入准备（可关闭），不自动开摄像头/开始训练，草稿及离开保护保留。lint/typecheck/146测试和生产构建通过，20项隔离浏览器及1项真实13片媒体专项通过，3001仅更新前端；见[证据](testing/PATIENT-CONTINUOUS-FLOW.md)。无后端或数据库更改。下方为团队此前状态，临床AI授权继续有效。

> 本文件只记录**当前**状态。旧的逐任务验证日志：AI 姿态分支见 [STATUS_HISTORY](archive/STATUS_HISTORY.md)，团队主分支见 [STATUS_HISTORY_MAIN](archive/STATUS_HISTORY_MAIN.md)。

更新：2026-11-26 · PR #10 已合并 main `5ea8c44`；分支 `feat/sppb-measure-v1` · 迁移头 `0024_sppb_measurements`（只在隔离测试库应用）

本轮67 DONE：已记录[伦理批件CKLL-20260904与用户授权](evidence/CKLL-20260904.md)，将临床分级、剂量/禁忌、AI自动方案及准确率模块列为已授权待开发；固定seed初始化、专家调参和训练结局回归见[计划](product/CLINICAL_AI_DEVELOPMENT_BACKLOG.md)。本轮文档/公开副本已做页内容/哈希/视觉、143任务ID/链接及diff检查，见[验收](testing/CLINICAL_SCOPE_VALIDATION.md)；无API/数据库/运行开关或临床数值变更。

DEMO-V2-64/65 DONE：AI页可从已存骨架生成五次坐站候选用时，人工指定起点、修正/重测并保留独立版本；含数据库持久化、分页、失败重试和冲突恢复。[接口证据](testing/SPPB_SERVICE_VALIDATION.md) / [网页证据](testing/SPPB_UI_VALIDATION.md)。[PR #11](https://github.com/PLANCK234/taiji-rehab-ai/pull/11)现已含67范围更新并转为可审核，尚未合并；新提交CI不以旧基线代替。现有运行没有量表分或评估草稿副作用。

## 能做什么（合成数据 Demo）

| 模块 | 状态 | 说明 |
|---|---|---|
| 登录 / RBAC / 审计 | DONE | Argon2 登录、会话 + CSRF、对象级授权；登录页显示后端连接状态与演示账号快填 |
| 编码建档 + 模拟同意 | DONE | 一张表单：只填编号 → 建档；勾选同意 → 同时记录同意；再填 SPPB → 一步生成 Demo 分级与方案 |
| 人工 SPPB 总分 | DONE | 草稿 / 确认 / 追加更正；零分 ≠ 缺失 ≠ 无效；更正原因为自由文本（≤240 字，不进入导出） |
| Demo 分级与方案 | DONE | `demo-rule-v1`（10–12 Ⅰ / 7–9 Ⅱ / 4–6 Ⅲ / 0–3 Ⅳ），`DEMO_ONLY`；12 个动作含完整要领与步骤 |
| 训练运行 | DONE | 开始/暂停/继续/上下动作/两步确认中止/结束/反馈/完成，刷新可恢复 |
| 训练观察 / 反馈 / 事件 | DONE | 追加版本，缺失不当作 0；事件可在反馈前单独报告 |
| 编号化 CSV 导出 | DONE | 单对象实时导出，不含自由文本与身份信息，附 SHA-256 |
| AI 视频动作评估 | DONE（工程） | 浏览器本地 MediaPipe 33 点 → 后端 `pose-geometry-v3`：6 关节角度/幅度、平滑与噪声、**躯干倾斜、骨盆左右/上下移动、左右幅度差** → 人工复核（可逐项修正） |
| 五次坐站候选计时 | DONE（合成） | 已存骨架→候选计时→人工起止复核；AI/人工分存，支持分页/刷新/失败重试；不自动换算SPPB分 |
| 患者端（四步流程） | DONE（合成） | 患者账号、发布卡片与教学视频、本机摄像预览、自报反馈与离开保护（团队主分支） |
| 医护发布 / 自报复核 / 周期 / 人员管理 | DONE（合成） | 合成卡片发布与撤回、患者自报复核、训练时间线与合成周期、`/admin` 人员授权（团队主分支） |
| 本地视频姿态实验室 | 开关启用 | `POSE_PROTOTYPE_ENABLED=true` 时出现；坐站计时对照（团队主分支） |
| 微信小程序 | 准备中 | 设计令牌与页面映射见 [设计系统](product/DESIGN_SYSTEM.md)、[小程序方案](product/MINIPROGRAM_PLAN.md) |

## 应用最近验证基线（2026-11-26，本地；本轮文档任务未重跑）

- 后端Ruff通过，pytest **125 passed / 8 opt-in skipped**；OpenAPI快照已生成。
- 隔离PostgreSQL迁移0001→0024升/check/空库降/升、带旧数据升级及拒绝破坏性回退；PG测试 **9 passed**，含真实并发201/409。
- 前端lint/typecheck通过，**141 tests / 36 files**；Next生产构建通过。
- 全套真实浏览器 **25 passed**，含模型识别、旧训练/患者流程和坐站网页；1366/390截图已查看，无横向溢出，本面板按钮≥44px。固定3000端口127登录用例沿用[A0 Docker证据](testing/PR10-MERGE-VALIDATION.md)，本轮未重复。
- 本机 Chrome 运行需设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`；单独跑某个用例可设 `E2E_SPECS="demo-v2.real.ts"`。本轮为本地证据，远端CI以PR最新提交结果为准。

## 未完成 / 阻断

- **临床**：S3-01已解除旧笼统审批阻断，改为待实施；68–71开发参数/剂量禁忌、AI自动方案、回归和评测。具体规则及数值版本由后续专家调参落地，既有Demo语义保留。
- **AI**：SPPB自动评分、阶段/动作分和AI方案尚未实现；识别率/结局评测模块已授权开发，当前没有人体精度或疗效实测数字；实体手机/遮挡/辅具场景未测。
- **真实数据**：研究伦理批件已登记；现有运行仍合成，Research配置未改。平台真实接入、留存/存储/部署及逐对象同意记录按具体协议与工程输入继续落实，不再称“无伦理依据”。
- **小程序**：尚未建工程；需要先加 token 鉴权（见方案文档）。

下一步见 [HANDOFF](HANDOFF.md)。

2026-12-08补充：用户确认iPhone已安装信任证书并成功登录。77任务试播筛选已实现，210前端测试及生产构建通过，浏览器证据见[验证](testing/PATIENT-TASK-VIDEOS.md)。78[接口与联调材料](product/PATIENT-AI-INTEGRATION.md)已准备；不宣称真实评分或全部手机验收完成。

本轮最终：210前端/lint/typecheck、生产构建、21隔离浏览器（1.4分钟）和1项实际13片专项通过。素材专项首次3000来源登录失败，改用仅测试3001代理后通过，未改Origin策略。用户另确认iPhone预览／声音／左右大字及准备→训练开始／暂停／继续／结束分析全过程正常；手机异常／后台／反馈保存与双端仍按清单待验。77工程、78准备材料DONE，真实AI评分与建议尚未接入。

本轮收尾：远端48f1c3b的push／PR共10项检查全部通过（task-video-ci.log）。本地c3c2d51仅将播放器清理回调捕获稳定ref对象以消除lint提示，最终210测试／lint无警告／typecheck及构建通过，已部署；该提交3次正常推送均低速超时，未强推或改历史。PR当前仍48f1c3b，后续先正常推送本地后续提交，再按最新HEAD检查CI。手机后台／反馈问题已向用户提出，尚无回复，不代填通过。
