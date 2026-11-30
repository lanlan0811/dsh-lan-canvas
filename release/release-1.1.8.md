# dsh-lan-canvas v1.1.8

> 2026-11-30 · Apache-2.0

画布前端 UI 同步 Tianshu-Canvas v1.1.1（commit `47bac2f`）的「极简风」重写；只移植前端 UI，
不改变 9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`dsh-canvas` 技能与项目数据格式。
DSH 专属能力（自动排布、总预览、派生跳转连线、跨源剪贴板兜底、预览几何、设计模式）全部保留。

## 移植范围

- 源：本机 `Tianshu-Canvas` tag `v1.1.1`（commit `47bac2f`），其 `web/` 与 `src/probe.ts` 的两段探针视觉 CSS。
- 目标：`web/src` 画布 SPA 与 `src/probe.ts` 注入样式；Host 工具/路由/领域逻辑不改。
- 不移植：Tianshu 的方向确认 `postConfirm`/`pageBriefs`、audit gate/slop、TPI 运行时、权限模型与品牌文案。

## 界面重写

画布外壳从「手绘白板 / 便签」整体换成单色极简：黑白灰、1px 细线、靠明度与字重分层。

- **设计令牌**：`web/src/tokens.css` 改为 `--surface/--canvas/--line/--ink/--action` 单色体系，系统字体、6/12/16px 圆角、轻投影。
- **顶栏**：48px；左侧页面列表开关与 DSH 专属「自动排布」「总预览」图标动作，品牌标（应用图标 + DSH画布），右侧导出。缩放移入右下缩放坞，设计风格锁定移入左栏底部；无页面时导出禁用；窄屏隐藏 DSH 专属动作，只留页面列表、品牌与导出。
- **页面列表**：232px 全高侧栏、34px 行高，选中用下沉底色；底部只显示当前锁定风格与锁标；窄屏默认收起，展开为浮层。
- **页面节点**：白色纸面 + 1.5px 细线 + 12px 圆角；标题栏继续反缩放，任何缩放级别保持 11px；移除胶带、便签色块与硬偏移阴影。
- **检查器**：右侧 320px 浮层，head / body / foot 三段式；显示元素/页面、xpath、复制修改请求、元素批注与待处理/已解决状态；窄屏改为底部抽屉。批注操作改为图标按钮。
- **空态**：应用图标 + 一句话说明 + 一次说清的 4 行快捷键；删除常驻提示条。
- **缩放坞 / 菜单**：右下缩放坞为 − / % / + / 适应；右键菜单、导出菜单、预览页切换、设备分段统一白面、1px 线、6px 圆角、30px 行高。
- **预览**：设备分段带文字标签，缩放控件移入头部右侧；设备框改 1px 细线与柔和投影；保留 DSH 的 `/page/:id` 鉴权、脚本 404 自动返回与预览 toast。
- **画布容器**：`.canvas-viewport` 让出 48px 顶栏与 232px 侧栏；侧栏开合后自动适应视图；小地图与低价值常驻提示移除；低缩放点阵按 2 倍步长递增（24px 基准）。
- **探针**：悬停 1.5px 半透明墨线、选中 2px 黑虚线；图钉改为黑底白字 18px + 白描边。

## 交互修复（随之移植）

- 拖动节点时增加 `.page-node__drag-shield` 覆盖 iframe，`mouseup` 稳定回到画布，避免指针被页面抢走。
- 页面体不再建立独立层叠层，左右连接点位于 iframe 之上，恢复可点。
- 选中项以现存节点为准，删除页面后检查器不再悬空。
- 空画布导出按钮禁用。
- 窄屏下侧栏浮层、检查器底部抽屉；设备标签与快捷键按断点收敛。

## 保留的 DSH 能力

- 9 个 Host 工具、4 条路由、技能注册与 workspace 边界逻辑不变。
- 自动排布（服务端网格 + 幂等）、总预览、单页预览入口、页面间手动连线。
- 由页面链接派生的只读虚线跳转边与 `dsh-canvas-warning` toast。
- 跨源 iframe「复制修改请求」三态：异步 Clipboard、`execCommand` 兜底、失败时只读全文手动复制。
- 预览设备/自由尺寸/几何矩阵、脚本 404 自动返回与 10 秒 3 次限流。
- 设计模式 chip/`/design`、风格锁定展示、PNG/ZIP 导出与 Bearer 下载、元素批注。

## 兼容性

- 工具名、JSON Schema、路由、SSE 事件、`.dsh-canvas/` 数据格式与 CSP 不变。
- 不新增运行期依赖；发行包仍不含 `.map`。
- 现有类名钩子保留（`.page-node*`、`.selection-panel*`、`.preview-*`、`.topbar__btn`、`.zoom-controls__btn`、`.sidebar__item`、`.export-menu*`、`.app-toast`、`.comment-item__btn` 等）。
- 测试仅调整 UI 选择器/期望（顶栏动作由 4 个变 3 个、复制按钮移入检查器 body、空画布导出禁用），未削弱行为断言。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/{index.mjs,client.js}`、`dist/web/{index.html,canvas.js,canvas.css}` 已重建 |
| 第三方声明 | `npm run notices` | 37 个组件，无变更 |
| 全量测试（本地串行） | `npm test` | 见下方「测试记录」 |
| 定向 UI/交互 E2E | `canvas-a11y` / `canvas-controls` / `canvas-state` / `canvas-errors` / `clipboard-copy` / `probe` / `rendering` / `preview` / `preview-geometry` / `nav` / `nav-feedback` | 通过 |
| codegen | `npm run verify:codegen` | 正向 2 项 / 反向 4 项通过 |
| 插件自检 | `npm run check:bundle` | 9 个工具 + 技能 + 4 条路由 |
| 发行包内容 | `npm run check:pack` | 157 个文件 / 1056.2 KiB，含 `cordis.patch.yml`，无 `.map` |
| 原型客观检查 | `npm run verify:prototypes -- --out .tmp/verify-prototypes-1.1.8` | 38/38 objective passed；审美待人工评审 |
| 视觉核对 | 无头 Edge + 构建产物 | 1600×1000 画布/检查器/预览、390×844 空态已截图；对照 Tianshu 1.1.1 参考图核对顶栏/侧栏/节点/检查器/缩放坞/预览头 |

### 测试记录

- 全量测试：**316 项**。首轮 315 pass / 1 fail（`audit.review.e2e` 长连跑 15s 浏览器等待超时），单文件复跑 **7/7 通过**；第二轮 **316/316 全部通过**（0 fail / 0 skipped）。
- 已知既有易抖动用例（与本次 UI 改动无关）：`audit.review.e2e` 在长连跑中偶发浏览器等待超时；失败时单独复跑通过，CI/release 会重新执行同一套门禁。
- 防假绿：测试期望改动只涉及 UI 位置/数量，保留 disabled、复制全文、焦点、无页面导出禁用、侧栏偏移、无小地图/提示条、拖拽遮罩等实质断言；视觉以真实截图人工核对，不把 lint 当审美通过。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts`，发布 `dsh-lan-canvas@1.1.8`。
- GitHub：推送附注 tag `v1.1.8`，`release.yml` 复核同一 SHA 的 main CI、npm 版本与发布说明后创建 Release，并附 `dsh-lan-canvas-1.1.8.tgz`。
- 发布后核实 npm 版本、tarball 内含 `cordis.patch.yml`、`dist/web/canvas.css`（新令牌/样式）与 `dist/index.mjs`（新探针 CSS），且无 `.map`。

## 升级提示

1.1.8 同时修改 Host 与 Web 画布：

- 重启 DSH；或在 **Plugins** 页禁用再启用 `dsh-lan-canvas`，然后刷新页面（画布静态资源 `no-store`）。
- 不需要迁移 profile；`.dsh-canvas/` 项目数据格式不变。
- 已打开的画布页面不会热更新到新 bundle，需要按上述步骤重新加载。

## 已知边界

- 画布交互仍以鼠标为主：窄屏下侧栏为浮层、检查器为底部抽屉，拖拽与连线不针对触屏重做。
- 小地图按新版 UI 移除；定位页面使用页面列表与适应视图。
- 本次只同步画布 SPA 与探针视觉；DSH 主面板工具条、设计 chip、悬浮球保持原样。
- 顶栏保留 DSH 专属「自动排布」「总预览」图标动作，这是与 Tianshu 原版的有意差异。
