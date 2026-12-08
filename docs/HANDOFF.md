# 当前交接检查点

## 2026-12-08 姿态算法第三轮（DEMO-V2-84）

| 项目 | 状态 |
|---|---|
| 分支 | `worktree-agent-acf30cb3d34669c6a`，基于 `feat/human-ui-miniprogram-pose` `bc6bbd8`；未推送 |
| 完成 | 冻结基线（Python mediapipe 1.3.0 + 产品同源 Chrome/tasks-vision 1.2.3，复跑逐字节一致）、左右连续性守卫、保峰滤波、缺口留出、候选指标/事件/匹配器；实验室候选处理默认关闭。见[第三轮](testing/POSE_COACH_ROUND3.md) |
| 验证 | `cd ml && uv run ruff check . && uv run pytest`（38通过）；前端姿态实验室 vitest 37、typecheck、eslint通过；未跑后端/浏览器E2E（无后端变更） |
| 私有资料 | 视频、关键点、round3表格/图表在 `private-data/coach-pose-2026-12-06/`；完整报告 `mywork/ROUND3_ALGORITHM_REPORT.md`；均不入库 |
| 下一步 | DEMO-V2-85 两名标注员独立标注（BLOCKED：无标签）→ 匹配器/守卫/滤波真值评估 → DEMO-V2-86 后端v4（需世界坐标输入） |

更新：2026-11-26（America/Chicago）。先核对 git status / git log；本文件记录68～71开发检查点，最终联测进行中。

| 项目 | 状态 |
|---|---|
| 分支 | feat/sppb-measure-v1，基于已合并PR10/main 5ea8c44；最终HEAD以git log为准 |
| 当前任务 | DEMO-V2-68～71 IN_PROGRESS：0025四表/专家参数/自动方案与覆盖/患者推送/回归CLI/独立等级计时方案评测；操作见[工作台](product/CLINICAL_AI_WORKBENCH.md) |
| 验证 | 初验后端138/9skip、PG10、前端149、Chromium26；方案评测增量后专项14通过，最终全量联测进行中。见[证据](testing/CLINICAL_AI_VALIDATION.md) |
| 下一个动作 | 完成最终联测与1366/390/患者截图视觉复核，更新台账和证据后推送现有PR11；不合并main或升级共享库 |
| 未完成范围 | 66三维对照、真实SPPB分项协议评分/专家数值标定、独立老年人体精度/实体手机、小程序及真实数据部署。开发授权已具备，无笼统伦理开发阻断 |
| 文件与证据 | clinical_api/schemas/engine、0025、/clinical、clinical-plan-card、ml/clinical_train；API/数据/ML/PRD/验收契约及ADR0029已更新 |
| PR/原件 | 所有更新进入[PR11](https://github.com/PLANCK234/taiji-rehab-ai/pull/11)，open/非draft；用户原始含电话PDF保持本地未跟踪，公开遮盖副本已在PR。生产库未改变 |

历史见[SESSION_LOG](SESSION_LOG.md)和[STATUS](STATUS.md)。
