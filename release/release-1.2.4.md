# dsh-lan-canvas v1.2.4

> 2026-12-05 · Apache-2.0

移植上游 **Tianshu-Canvas v1.1.3**（commit `1fd78c8`）：新增第 13 套内置风格「DSH 风」、
独立动效库（10 个模式）、交互模式 `split-button`，以及「产品发布页」模板。画布 UI、9 个工具、
4 条路由、项目格式与权限模型保持不变。

## 新增内容

### DSH 风（`deepseek-harness`）

- 近黑画布配半透明玻璃面板、发丝描边与纯白胶囊主操作，深空蓝只作链接与焦点；
- 标题使用 Montserrat 气质字体栈、0.22em 眉标字距，配合模糊上浮入场与循环演示动效；
- 提供浅/深语义 token，正文、次要文字与 muted 均通过对比度校验；
- 无隶属/授权/背书声明已写入 `design-systems/NOTICE.md`。

### 独立动效库（10 个模式）

- 新增 `design-systems/motions/`：`enter-blur` / `stagger` / `rise-in` / `press-ripple` /
  `clip-reveal` / `float-loop` / `pulse-dot` / `shimmer` / `disclose` / `marquee`。
- 动效与交互**完全独立、互不引用**：动效固定 `data-ts-m-*` / `ts-m-*`，构建期拒绝交互根属性、
  `ts-i-*` 类与交互运行时引用。
- 按需注入：只用纯 CSS 动效时只注入 `motions.css`；只有 `rise-in` 或页面级暂停才注入
  `motions.js`。与交互运行时分别使用 `tianshu-motions` / `tianshu-interactions` 标识，可同时存在。
- 减少动效统一缩短到 0.01ms（`rise-in` 直接呈现终态），不删除动画事件。
- `dsh_canvas_style` 新增 `action=motion` 与 `motion_id`；`dsh_canvas_check_style` 新增 `motion` 规则。

### 交互库 25 → 26：`split-button`

- 主操作 + 分隔线 + 下拉箭头；点箭头或 ↓/Enter/Space 打开，↑↓/Home/End 移动，Esc 关闭并归还焦点，
  点外部关闭；选中项把文案回写主按钮、播报并派发 `ts:select`。
- 修复上游实现中「回写目标选中主按钮本身、覆盖 SVG 图标」的隐患：优先回写主按钮内部的
  `[data-ts-split-label]` 文案节点，保留图标。

### `product-launch` 产品发布页模板

- 玻璃光晕首屏（眉标 + 大标题 + 分裂下载按钮）→ 能力卡两列网格 → 开发者命令复制 →
  插件生态 CTA；同时使用交互库与动效库，验证两库并存。
- 修复 `ts-m-stagger` 的 `display: contents` 覆盖 `.ts-grid` 导致能力卡塌成一列的问题：
  现在仅对非网格容器生效，网格保持两列。

## 兼容性与边界

- 9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`.dsh-canvas/project.json` 格式 v1、CSP/认证均不变。
- 自定义设计系统复用共享动效产物，但仍只能改 token，不能扩展组件/图标/交互/动效。
- 模板构建校验允许已声明的交互与动效类；未声明的 `ts-*` 类继续拒绝。
- 旧构建产物缺少 motions 文件时动效库降级为空，不注入、不报错；新构建要求 13 套风格逐项同构。
- 不新增运行期依赖；npm 包仍不含 `.map`。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/design/**`、`dist/index.mjs` 已更新 |
| 全量测试 | `npm test` | 353 通过 / 0 失败 / 0 跳过 |
| DSH + product-launch E2E | `test/design-dsh.e2e.test.mjs` | 通过：暗色 token、两列卡片、split-button 点击/键盘/图标保留、动效运行时 |
| 动效契约 | `test/design.motion.test.mjs` | 通过：10 个模式、独立性负例、纯 CSS/rise-in/暂停注入、导出资产、lint |
| 交互契约 | `test/design.interact.inject.test.mjs` | 通过：26 个交互、split-button 骨架可取、幂等注入 |
| 导出 | `test/export.test.mjs` + 动效导出 | 通过：motions.css/js 按需挂载，不误挂 interactions |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：214 个文件、无 `.map` |
| 代码生成 | `npm run verify:codegen` | 通过 |
| 原型评审 | `npm run verify:prototypes -- --out .tmp/release-1.2.4-prototypes` | 38/38 通过，0 客观失败 |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.2.4 tag 触发，附 `dsh-lan-canvas-1.2.4.tgz` |

## 升级提示

- 设计系统内容更新，纯客户端生效；升级后重启 DSH（或在 **Plugins** 页禁用再启用
  `dsh-lan-canvas`）并刷新页面即可使用 DSH 风、动效库、split-button 与 product-launch 模板。
- 无需迁移 profile 或项目数据；已有页面继续使用原锁定风格。
- 动效/交互运行时在页面写入时注入；已存在且未重新写入的页面不会自动获得新动效，需重新写入或重新应用风格。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.2.4`，发布后推送附注 tag `v1.2.4`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，并附可安装资产 `dsh-lan-canvas-1.2.4.tgz`。
