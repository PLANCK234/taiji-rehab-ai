# 文档索引 / Documentation map

**权威层级**：经批准的临床/伦理研究方案（尚待核对） > 本项目 `docs/product/PRD.md` 的产品基线 > 领域设计与 API 合同 > 任务卡。任何冲突先登记 `OPEN_QUESTIONS.md`，不默认实施。

| 阅读顺序 | 文档 | 用途 |
|---|---|---|
| 1 | [PRD](product/PRD.md) / [范围](product/SCOPE.md) | 用户、关键流程、做与不做 |
| 0 | [当前状态](STATUS.md) / [交接](HANDOFF.md) | 先读这两个 |
| Demo | [DEMO-V2 用户流程](product/DEMO_USER_FLOW.md) | 独立合成演示七步闭环与边界 |
| 界面 | [设计系统](product/DESIGN_SYSTEM.md) / [小程序方案](product/MINIPROGRAM_PLAN.md) | 视觉令牌、组件、小程序页面映射与鉴权改造 |
| AI 下一阶段 | [AI视频辅助评估方案](product/AI_VIDEO_ASSESSMENT_PROPOSAL.md) | 手机视频、人体骨架、AI初评、人工审核与开发拆分（提案） |
| 临床AI新授权 | [待开发计划](product/CLINICAL_AI_DEVELOPMENT_BACKLOG.md) / [伦理证据](evidence/CKLL-20260904.md) | 分级/剂量禁忌、AI自动方案、专家调参、训练结局回归及准确率评测展示；开发已授权 |
| AI 已实现验证 | [姿态验证目标](testing/AI_POSE_VALIDATION.md) | 真实模型→关节指标→PostgreSQL→人工观察复核；合成样例，不含临床评分效度 |
| 太极姿态算法第三轮 | [教练样本第三轮算法](testing/POSE_COACH_ROUND3.md) | 冻结基线、左右连续性校验、保峰滤波、候选指标/事件与人工标注任务；单人技术可行性，准确性未验证 |
| 坐站测量 | [算法验证](testing/SPPB_MEASURE_VALIDATION.md) / [持久化复核](testing/SPPB_SERVICE_VALIDATION.md) / [网页操作](testing/SPPB_UI_VALIDATION.md) | AI候选计时、独立人工计时与分页历史；未接入量表分级 |
| 依赖补丁 | [Next补丁验证](testing/DEPENDENCY_PATCH_VALIDATION.md) | 固定修复版本、审计快照与识别链路回归 |
| Demo | [DEMO-V2 用户流程](product/DEMO_USER_FLOW.md) / [双端演示操作](product/PATIENT_DEMO_WALKTHROUGH.md) / [姿态技术原型](product/POSE_PROTOTYPE.md) / [合成视频核对契约](product/SYNTHETIC_VIDEO_REVIEW_CONTRACT.md) | 独立合成演示、患者视频待实现边界与本地姿态可行性 |
| 2 | [验收矩阵](product/ACCEPTANCE.md) / [需求追踪](TRACEABILITY.md) | 可交付标准 |
| 3 | [系统设计](architecture/SYSTEM_DESIGN.md) / [数据流](architecture/DATA_FLOW.md) | 模块边界 |
| 4 | [数据模型](data/DATA_MODEL.md) / [字典](data/DATA_DICTIONARY.md) | 结构与完整性 |
| 5 | [API](api/API_CONTRACT.md) / [错误规范](api/ERRORS.md) | 前后端接口 |
| 6 | [规则引擎](ml/RULE_BASELINE.md) / [优化](ml/MODEL_LIFECYCLE.md) | 分级与模型版本 |
| 7 | [实验设计](research/PROTOCOL_INTERFACE.md) / [数据集](research/DATASET_SPEC.md) | 临床依赖与标签 |
| 8 | [安全](security/SECURITY.md) / [威胁模型](security/THREAT_MODEL.md) | 数据及权限边界 |
| 9 | [测试策略](testing/TEST_STRATEGY.md) / [手工验收](testing/UAT.md) | 质量保障 |
| 10 | [部署](operations/DEPLOYMENT.md) / [运维](operations/RUNBOOK.md) | 上线与恢复 |
| 11 | [路线图](ROADMAP.md) / [状态](STATUS.md) / [问题清单](OPEN_QUESTIONS.md) | 项目执行 |
| 12 | [ADR](decisions/README.md) / [开发提示卡](prompts/README.md) | 长期维护 |
| 13 | [交接](HANDOFF.md) / [任务台账](TASKS.md) / [会话日志](SESSION_LOG.md) | 跨会话开发与恢复 |
| 归档 | [状态历史](archive/STATUS_HISTORY.md) / [S6-01 验收](archive/testing/S6-01-VERIFICATION.md) | 旧的逐任务验证日志，仅供追溯 |

**更新要求**：每次涉及公开行为/数据变更同步改 PRD、API、数据字典、验收与追踪；规则优化改模型文档与研究标签定义。所有文档均为实施设计草案，未代表获批医学方案。

临床 AI 已实施入口及算法：[工作台操作](product/CLINICAL_AI_WORKBENCH.md) / [68～71工程验收](testing/CLINICAL_AI_VALIDATION.md)。
