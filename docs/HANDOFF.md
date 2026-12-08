# 当前交接检查点

更新：2026-12-08。先执行 `git status --short --branch`、`git log -3 --oneline`；文档可能落后于代码，以 Git 为准。

| 项目 | 状态 |
|---|---|
| Branch / HEAD | `feat/human-ui-miniprogram-pose`，已合入 main `720cce2`（PR #12）；以 `git log -1` 为准，经 PR 合并到 main |
| 最近独立任务 | DEMO-V2-84 缺口审计与加固；86 微信小程序首版 + Bearer 令牌（ADR-0032）；87 明亮医疗蓝改版与点击反馈；88 太极姿态第三轮算法（见[报告](testing/POSE_COACH_ROUND3.md)） |
| 验证 | 见 [STATUS](STATUS.md)“最近验证”；远端 CI 以 PR 最新提交为准 |
| 当前缺口 | 姿态第三轮人工真值（89）；后端 `pose-geometry-v4`（90，依赖 89）；小程序真机与上线资质；列表分页与其余写接口回执保护（见[缺口审计](testing/GAP_AUDIT_2026-12-08.md)） |
| 临床与数据阻断 | 无笼统伦理阻断（CKLL-20260904 + 用户授权）；具体临床数值由专家配置，软件不预填；运行数据仍合成 |
| 下一 Task ID | `DEMO-V2-89`：两位标注员按[第三轮报告](testing/POSE_COACH_ROUND3.md)的模板标注左右身份、事件与参考角，然后用已实现的匹配器评估 |
| 下一步文件 | `ml/taichi_pose/`、`frontend/app/participants/[id]/pose-lab/pose-analysis.ts`、`miniprogram/`、`docs/OPEN_QUESTIONS.md`（Q-MP-01…04） |
| 未提交/推送 | 私有资料（`mywork/`、`private-data/`、根目录伦理 PDF）已加入 `.gitignore`，永不提交。本机 `.env` 演示密码为本机自定，不进仓库 |

历史见 [SESSION_LOG](SESSION_LOG.md) 与 [STATUS 归档](archive/STATUS_2026-12-08.md)。
