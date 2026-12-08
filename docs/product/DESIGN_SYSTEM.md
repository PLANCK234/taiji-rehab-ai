# 设计系统 · 明亮医疗蓝

Web 端与微信小程序共用同一套视觉语言。实现位于 `frontend/app/style.css`（CSS 变量）、`frontend/components/` 与 `frontend/app/patient/*.module.css`。视觉参考为“今日太极训练”样稿：浅蓝背景、白色圆角卡片、蓝色渐变主按钮、柔和阴影、宽松留白。太极图标保留为品牌标识；朱红只用于危险/错误。

## 设计原则

1. **清爽可信**：浅蓝页面 + 白卡片 + 一种主蓝色；黄色只用于“等级/强度”小标签，红色只用于错误与危险操作。
2. **永远告诉用户下一步**：对象页有流程进度条和“下一步”卡片；空状态、错误状态都写明该做什么。
3. **未知就是未知**：缺失、未记录、未配置显示为“未记录 / 未设定 / —”，绝不显示为 0、“正常”或假数字。方案页的剂量（分钟/次、RPE 上限、频次、强度）只有接口提供时才显示数值。
4. **每次点击都有反馈**：按下态（下沉 1px）、处理中（按钮转圈 + 禁用 + “处理中…”）、顶部进度条（页面跳转或写入进行中）、结果提示条（`role="status"`，服务器确认后才说“已保存”）。
5. **触屏优先**：可点区域 ≥ 44px；760px 以下方案页单列，等级标签和分类栏横向滚动；390px 宽无横向溢出。
6. **演示标识常驻但不打扰**：顶部一条浅蓝细横幅，不在每张卡片重复免责声明。

## 设计令牌

| 令牌 | 值 | 小程序（rpx 换算后） | 用途 |
|---|---|---|---|
| `--bg` / `--bg-2` | `#eef4fc` / `#e3ecf9` | 同色 | 页面背景 / 次级底色、禁用 |
| `--surface` / `--surface-2` | `#ffffff` / `#f5f8fe` | 同色 | 卡片 / 次级块、统计格 |
| `--line` / `--line-strong` | `#e2e9f4` / `#c8d5e9` | 1px → `2rpx` | 分隔线 / 输入框边框 |
| `--ink` / `--ink-2` / `--ink-3` | `#15213a` / `#43506a` / `#66748c` | 同色 | 正文 / 次要 / 辅助文字（白底对比度 ≥ 4.5:1） |
| `--primary` / `--primary-strong` | `#1d6fe8` / `#1558c4` | 同色 | 主按钮、链接、当前项 / 悬停 |
| `--primary-soft` / `--primary-line` | `#eaf2ff` / `#c3d9fb` | 同色 | 选中底色、信息提示 / 描边 |
| `--primary-gradient` | `linear-gradient(135deg, #3d8ffb, #1764e0)` | 同值 | “开始训练”大按钮、选中的等级标签、讲解角标 |
| `--success` / `--success-soft` | `#0f8a5f` / `#e6f6ee` | 同色 | 已确认、已完成 |
| `--warn` / `--warn-soft` | `#a15c07` / `#fff5e3` | 同色 | 草稿、待处理、警告 |
| `--danger` / `--danger-soft` | `#cf3a1b` / `#fff0eb` | 同色 | 错误、危险操作（中止、撤回） |
| `--gold` / `--gold-soft` | `#9a6200` / `#fff3cf` | 同色 | 动作卡等级标签、强度标签 |
| `--emblem` | `#1c2533` | 同色 | 动作卡中间圆形“太极”徽记 |
| 圆角 `--radius-sm` / `--radius` / `--radius-lg` | 10 / 14 / 18 px | `20` / `28` / `36rpx` | 小控件 / 输入与列表 / 卡片 |
| 胶囊 `--radius-pill` | 999px | `999rpx` | 搜索框、“重新测试”、状态标签 |
| 阴影 `--shadow` | `0 1px 2px rgb(21 33 58/4%), 0 6px 18px rgb(29 111 232/6%)` | `0 2rpx 4rpx …, 0 12rpx 36rpx …` | 卡片 |
| 阴影 `--shadow-lg` | `0 2px 6px …, 0 20px 48px rgb(29 111 232/14%)` | ×2 | 悬停卡片、对话框、提示条 |
| 字体 | PingFang SC / HarmonyOS Sans SC / 微软雅黑 | 系统默认 | 标题 750–800 字重，正文 15px（`30rpx`） |
| 触控高度 `--tap` | 44px | `88rpx` | 按钮、输入框、分类项 |
| 大按钮 | 52px 高，14px 圆角 | `104rpx` / `28rpx` | 开始/继续训练 |

**小程序换算**：以 375px 设计宽度为基准，`1px = 2rpx`（例：卡片圆角 18px → `36rpx`，触控高度 44px → `88rpx`，正文 15px → `30rpx`，卡片内边距 22/24px → `44/48rpx`）。颜色、渐变与阴影色值直接复用。

## 关键版式：方案页（今日太极训练）

| 区域 | Web 实现 | 数据来源 |
|---|---|---|
| 等级胶囊“当前III级” + “重新测试” | `.grade-chip` / `.retest-pill` | `plan.grade`；重新测试创建复评草稿（已有草稿则打开它） |
| 方案名 + 一句说明 | `.plan-title` / `.plan-desc` | `grade.demo_training_mode`、`evidence.sppb_total`、动作数 |
| 三个统计格 | `.plan-stats` | 分钟/次、RPE 上限：接口无剂量 → “未设定”；7天完成率 = 近7天已完成 ÷ 已开始（`recent_runs`），无数据 → “—” |
| 开始训练（渐变大按钮） | `.start-button` | 有进行中训练时变为“继续本次训练” |
| 今日动作组合 | `.combo-list`（编号方块 + 名称 + 要点 + 强度标签） | `plan.actions`；强度未配置 → “强度未设定” |
| 查看完整处方 | 对话框 `.dose-table` | 剂量字段逐项列出，未配置一律“未设定” |
| 训练打卡 | 卡片 | 训练时间在结束训练时填写；近7天开始/完成次数 |
| 搜索 + 等级标签 + 分类栏 + 动作网格 | `.search-box` / `.grade-tabs` / `.category-rail` / `.action-grid` | `GET /demo-actions`；“N步”= `steps.length` |
| 动作卡 | `.action-card`（“讲解”角标、`太极`徽记、黄色等级、名称、“N步 · 强度未设定”） | 点开为要领对话框 |

760px 以下：单列；等级标签、分类栏改为横向滚动；动作网格保持两列。

## 交互反馈规范

| 场景 | Web | 小程序建议 |
|---|---|---|
| 按下 | `:active` 下沉 1px + 内阴影 | `hover-class` 同效果 |
| 请求进行中 | `apiSend` 自动给刚按下的按钮加 `aria-busy`（转圈、不可再点）；`PendingButton` 显示“处理中…” | 按钮 `loading` + `disabled` |
| 页面跳转/写入中 | 顶部 3px 蓝色进度条 `.route-progress` | `wx.showNavigationBarLoading` |
| 结果 | 右下角提示条 `.toaster`（`role="status"`），成功 3 秒、失败 6 秒；服务器确认后才提示成功 | `wx.showToast`（成功）/ 页面内错误条 |
| 错误详情 | 表单下方 `role="alert"` 文案说明怎么办 | 同 |

## 组件清单（Web → 小程序对应）

| Web 组件 | 位置 | 小程序建议 |
|---|---|---|
| `AppShell`（顶栏 + 演示横幅 + 主导航） | `components/app-shell.tsx`、`shell-nav.tsx` | 自定义导航栏 + 顶部提示条；底部 TabBar |
| `PageHeader` / `Crumbs` / `.back-link` | `components/ui.tsx` | 页面标题区（小程序靠返回键） |
| `Card` / `Badge` / `Notice` / `Empty` / `Stat` | `components/ui.tsx` | `view.card` 等同名样式 |
| `FlowSteps` + 下一步卡片 | `components/ui.tsx` | 同样的横向步骤条，置顶 |
| `Toaster` / `RouteProgress` / `PendingButton` | `components/` | 见交互反馈规范 |
| `.grade-seal` / `.grade-chip` | `style.css` | 蓝色渐变方块 / 浅蓝胶囊 |
| `.action-card` + 对话框 | 方案页 | 两列卡片网格 + 底部弹出层 |
| `TaijiMark` | `components/taiji-mark.tsx` | 导出为 SVG/PNG 用作小程序图标 |
| 线性图标 | `components/icons.tsx`（Lucide，许可见 `frontend/public/ATTRIBUTION.md`） | 同一 SVG 转为图片资源 |

## 文案规范

- 按钮用动词开头：“创建编号对象”“开始训练”“确认当前记录”“重新测试”。
- 不向用户显示内部代码：等级、状态、证据类型等枚举都映射成中文；专家工作台需要追溯时写成“中文（代码）”。
- 数字带单位：“12 分钟”“8 分”“3步”；缺失写“未记录 / 未设定 / —”。
- 错误提示说明**怎么办**，例如“录入 SPPB 总分前，请先勾选‘明确记录模拟同意’”。
- 只在必须的地方说明合规边界（顶部横幅、方案卡、导出卡、AI 报告各一处）。
