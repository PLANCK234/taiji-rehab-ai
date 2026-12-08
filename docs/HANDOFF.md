# 当前交接检查点

更新时间：2026-12-08。下方11月26日记录为团队历史。

| 项目 | 当前状态 |
|---|---|
| Branch / HEAD | `feat/patient-continuous-flow`，基线main `992fb32`；最终提交以Git为准。 |
| 最近独立任务 | DEMO-V2-76进行中：iPhone私网HTTPS入口已启动／电脑冒烟通过，用户已确认装证书并登录成功；77／78工程及准备材料完成：210前端／构建／21隔离浏览器／1真实13片专项通过；用户确认iPhone预览、声音、大字及准备到结束分析正常。 |
| 验证 | 本轮210项前端/lint/typecheck、生产构建、21隔离浏览器和1实际13片专项通过，见[任务视频验证](testing/PATIENT-TASK-VIDEOS.md)。56b0efb为此前已通过10项CI的分析基线，最新CI以当前提交为准。 |
| 当前缺口 | 准备取景文字状态已接入；本机中文语音已接入；方向／画面占比提示已接入，设备流接续与训练后取景计数分析已接入；手机主要路径已由用户确认；后台／异常分支／反馈与双端验收，以及动作评分和个体化建议仍待后续。 |
| 临床与数据阻断 | 沿用团队伦理/开发授权和现有合成运行边界，不编造临床参数。旧数据库及新库已有记录保留。 |
| 下一 Task ID | `DEMO-V2-76`继续iPhone摄像／语音等实测，77已验证，78材料完成，真实评分／建议待算法提供方；真实动作评分／临床建议仍需算法及规则来源。 |
| 下一步文件 | `frontend/app/patient/`、`pose-lab/pose-camera.tsx`及相关测试；先核对73范围。 |
| 未提交/推送 | 33a8843手机入口与48f1c3b任务视频检查点已推送至PR #12；最终HEAD以Git为准，最新CI按本轮核验，不合并main。 |

本机新版3001/8001独立项目`taiji-patient-20261208`；现有反馈已由用户保存。只部署前端，不迁移或重建数据库；旧3000项目保留。自动备份原任务仍针对旧项目，新独立库的周期备份不在本次范围。

## 团队上一检查点（历史）

# 当前交接检查点

更新时间：2026-11-26。先执行 `git status --short --branch`、`git log -3 --oneline`，再对照 [STATUS](STATUS.md) 与 [TASKS](TASKS.md)。

| 项目 | 当前状态 |
|---|---|
| Branch / HEAD | `feat/sppb-measure-v1`，基线为 PR #10 合并 main `5ea8c44`；以 `git log -1` 为准。 |
| 最近独立任务 | DEMO-V2-67 DONE：记录CKLL-20260904及用户授权，新增[临床AI待开发计划](product/CLINICAL_AI_DEVELOPMENT_BACKLOG.md)及68–71；[验收](testing/CLINICAL_SCOPE_VALIDATION.md)。公开副本遮盖电话，原件保留；64/65应用功能保持。 |
| 验证 | 本轮仅文档/证据：PDF原件/副本哈希、页面视觉、文档链接及diff检查；应用125/8skip、PG9、前端141、浏览器25为上一检查点，本轮未重跑。 |
| 当前缺口 | 小程序未建工程（需 Bearer 鉴权）；AI 无量表评分/阶段（Q-14/Q-15）；v3 指标无人体视频精度验证；实体手机未测；正式教学视频发布仍 BLOCKED。 |
| 临床与数据阻断 | 研究伦理及临床AI开发授权已记录，S3-01改为待实施；具体参数待专家调参，不阻断配置框架。真实数据接入和部署仍是未交付工程范围，运行开关本轮不变。 |
| 下一 Task ID | `DEMO-V2-68`：临床分级/剂量/禁忌参数注册、版本及专家调参；随后69自动方案、70回归、71评测。66的3D对照保留，不是68前置。 |
| 下一步文件 | `backend/app/`临床参数schema及版本存储、`frontend/`专家编辑、`ml/`seed/参数契约；按[待开发计划](product/CLINICAL_AI_DEVELOPMENT_BACKLOG.md)先登记最小实施范围与验收。 |
| 未提交/推送 | 67范围更新提交`8e30bf8`已推送，[PR #11](https://github.com/PLANCK234/taiji-rehab-ai/pull/11)已更新并转为可审核（open，非draft），尚未合并；用户原始PDF含电话，保留本地未跟踪，公开副本已入PR。最终HEAD以git log为准；本轮无数据库改动。 |

历史检查点见 [SESSION_LOG](SESSION_LOG.md)、[STATUS_HISTORY](archive/STATUS_HISTORY.md) 与团队 main 的 [HANDOFF 历史](archive/HANDOFF_HISTORY_MAIN.md)。

## 本轮手机入口（2026-12-08）

用户选择iPhone Safari／同一Wi-Fi。仅原合成项目新增mobile-gateway，私网IP上3443为HTTPS应用、3442仅准备页／证书；未改OS信任或防火墙。运行信息／证书在仓库外patient-mobile-20261208/connection.json，具体链接已通过本聊天提供。原3001／8001保留，backend仅APP_LOCAL_URL增加手机精确来源，4脚本测试与实际TLS登录／CSRF／Secure Cookie／HTTP隔离通过，反馈前后1条。用户确认iPhone安装信任证书并成功登录；用户确认摄像预览／中文声音／左右大字和准备至训练结束分析正常；其余真机异常／双端分支待测，见[清单](testing/PATIENT-MOBILE-UAT.md)。

本轮收尾：远端48f1c3b的push／PR共10项检查全部通过（task-video-ci.log）。本地c3c2d51仅将播放器清理回调捕获稳定ref对象以消除lint提示，最终210测试／lint无警告／typecheck及构建通过，已部署；该提交3次正常推送均低速超时，未强推或改历史。PR当前仍48f1c3b，后续先正常推送本地后续提交，再按最新HEAD检查CI。手机后台停止与保存后刷新历史已获用户确认，失败／草稿等其他分支仍待实测。

2026-12-08用户追加真机确认：iPhone切到其他应用再返回Safari后摄像头已停止、需要手动重开；合成反馈成功保存且刷新后历史仍可见。M09／M11对应子项已更新；不外推标签切换、失败重试、医护双端或算法评分通过。此次仅更新验收文档，不重新运行应用测试、不写数据库。

同步恢复：dda9207已正常推送至个人分支PR #12，包含此前暂留本地的c3c2d51／e4c2131及本次手机验收记录；此前网络阻断已解除。最新CI需按新HEAD核验，48f1c3b的10项成功仅作上一功能基线。
