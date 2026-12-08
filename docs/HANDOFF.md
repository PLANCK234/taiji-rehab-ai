# 当前交接检查点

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

## DEMO-V2-72 小程序检查点（2026-12-08）

| 项目 | 状态 |
|---|---|
| 分支 | `worktree-agent-aced73ee33b43b8f4`，基于 `feat/human-ui-miniprogram-pose`（`bc6bbd8`）；未推送 |
| 完成 | ADR-0032；`/auth/token`、`/auth/token/refresh`、`/auth/token/revoke`、Bearer 版 `current_auth`（仅 Bearer 免 CSRF）、`/me/overview`；患者报告 `rpe/difficulty`；迁移 0026；`miniprogram/` 9 页 7 组件、API 客户端、CI 任务 |
| 验证 | 后端 Ruff、pytest 151/11skip；PG 集成脚本 12 passed；小程序 check/typecheck/23 单测。均为本机执行 |
| 未验证 | 微信开发者工具编译/渲染、真机网络、`setKeepScreenOn`、WXSS 兼容；无 miniprogram-ci |
| 下一步 | 在开发者工具导入 `miniprogram/` 冒烟全流程并截图；处理 Q-MP-01…04；与 `main` 的 ADR/迁移编号合并时复核（main 已有 ADR-0029～0031、迁移头 0024） |

历史见[SESSION_LOG](SESSION_LOG.md)和[STATUS](STATUS.md)。
