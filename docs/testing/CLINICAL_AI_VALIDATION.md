# 临床 AI 工程验收（DEMO-V2-68～71）

日期：2026-11-26。依据：[工作台契约](../product/CLINICAL_AI_WORKBENCH.md)、[ADR-0029](../decisions/0029-clinical-ai-workbench.md)、CKLL-20260904 开发授权。全部数据为合成；不代表人体识别精度或疗效验证。最终联测已于2026-12-08执行并通过，见下方“最终复验”。

| 验收 | 可执行目标与证据 |
|---|---|
| AT-CLIN-01 参数版本 | 空配置可存不可启用；来源/seed/剂量单位范围、版本与撤回；并发同版本仅一个201另一个409；历史不改。`test_clinical_ai.py`、`test_clinical_postgres.py`、`clinical.real.ts` |
| AT-CLIN-02 决策与推送 | 原始姿态/确认SPPB分离、未知/零/禁忌、默认影子/显式排序、人工完整覆盖、当前患者发布/撤回；更正来源拒绝旧结果重新发布；新冲突暂停旧方案；权限/CSRF/同意/幂等。后端专项、患者卡组件与真实浏览器 |
| AT-CLIN-03 训练 | 同对象客观复评、明确时窗、DB来源、冻结输入/哈希、实际训练分钟不进入先前特征；对象隔离/时间交叉拒绝、训练集预处理、固定seed复现、基线比较、CLI复跑及篡改拒绝。后端专项与浏览器4对象时间队列 |
| AT-CLIN-04 评测 | 独立等级/计时/专家方案三类任务不可混合；未知不计正确，同时报告可评估分母；等级区间/混淆矩阵、场景子组、模板一致/剂量单位误差、规则违反计数；人工覆盖和拟合对象不能冒充独立AI测试；只发布可计算报告；来源/版本/哈希、撤回和引用摘要 |

## 已执行检查点

- 后端 Ruff 通过；完整 pytest 在方案评测增量前为 138 passed / 9 opt-in skipped；新增方案评测后专项14项通过。最终全量复验进行中。
- PostgreSQL 一次性容器：10 passed，0001→0025 升级、Alembic check、空库降/升、旧记录保留、真实并发和非空拒绝降级通过。日志 `exports/clinical-pg-final.log`，返回0；共享数据库未升级。
- 前端 lint/typecheck、149测试/39文件及 Next生产构建通过；新增方案摘要测试后复验进行中。
- 真实 Chrome 全流程26项通过，日志 `exports/clinical-browser-final-2.log`，证据 `exports/pose-browser-8b2400d885/`；最新增加独立方案评测后联测进行中。
- 初轮全套25通过/1失败：新用例先创建同意历史，旧患者用例再次记录缺少更正原因而返回422；旧用例补明确合成更正原因，保留生产端追加历史规则，随后26项通过。非应用故障。
- 桌面1366、手机390工作台及患者推送截图已生成；桌面初版长快照已改为限高滚动。最终视觉复核待本轮联测完成。

## 最终复验（2026-12-08，`bc6bbd8` 及 DEMO-V2-84 修复）

- 基线 `bc6bbd8`：后端 Ruff 通过、pytest 140 passed / 9 skipped；一次性 PostgreSQL 0001→0025 升/check/降/升及 10 passed；前端 lint/typecheck/150 测试、生产构建通过；完整真实 Chrome **26 passed (2.7m)**，含 `clinical.real.ts`。
- 加上 DEMO-V2-84 修复后：后端 145 passed / 9 skipped，前端 152 测试 / 39 文件。1366/390 工作台截图已查看，无横向溢出。详情见[缺口审计](GAP_AUDIT_2026-12-08.md)。

## 复验命令

后端：`cd backend; .\.venv\Scripts\python.exe -m ruff check .`、`python -m pytest`（使用同一虚拟环境）、`python -m app.export_openapi`。前端：`pnpm --dir frontend lint` / `typecheck` / `test`。

PostgreSQL：`backend/.venv/Scripts/python.exe scripts/run_eng04_integration.py`。浏览器：设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向本机 Chrome，再执行 `backend/.venv/Scripts/python.exe scripts/run_pose_browser.py`，含生产构建、API、一次性 PostgreSQL 和模型资产。固定3000端口的127登录单例沿用既有 Docker 验收，不计入本次26项。

## 限制与下一阶段

仅验证软件和合成数据链路；实体手机、独立老年人体视频、关节角参考精度、正式临床参数标定与结局研究未完成。首版回归不提供因果剂量效果或预测区间。真实数据接入、共享库迁移和部署不是本轮测试操作；保留原始PDF本地未跟踪，公开证据使用遮盖电话副本。所有本轮代码和文档进入 PR #11，未自动合并。
