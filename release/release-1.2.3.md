# dsh-lan-canvas v1.2.3

> 2026-12-05 · Apache-2.0

移植上游 **Tianshu-Canvas v1.1.2**（commit `082b1f2`）的设计系统更新：新增第 12 套内置风格
「Gemini 风」，交互库从 23 个扩展到 25 个，并新增「模型发布页」模板。画布 UI、9 个工具、
4 条路由、项目格式与权限模型均保持不变。

## 新增内容

### Gemini 风（`deepmind-gemini`）

- 纯白纸面配石墨黑主操作 `#121317`，Gemini 蓝只用于链接、焦点与数据强调；
- 48px 胶囊按钮、16px 卡片、36px 大圆角面板与发丝分隔线；
- 首屏蓝色光晕、入视口渐显动效，并提供浅色/深色语义 token；
- 配色、组件与模板均重新整理，不含第三方 CSS、脚本、图片或字体文件；无隶属/授权/背书声明已写入 `design-systems/NOTICE.md`。

### 交互库 23 → 25

- **`hero-glow` 首屏光晕**：指针在首屏内移动时平滑跟随，离开后回到默认位置；仅精细指针且未减弱动效时启用，触摸与键盘不受影响。
- **`carousel` 卡片轮播**：横向滚动 + scroll-snap，上/下一张、圆点、←→/Home/End 键都能翻页；
  运行时补 `role=region` / 每张 `role=group`，通过共享 `aria-live` 区播报位置。
- 两个模式都复用现有 DSH 共享运行时，保留本地焦点陷阱、tooltip 与减少动效修复；未新增网络、
  本地存储、cookie 或外链能力。

### `showcase` 模型发布页模板

- 光晕首屏 → 能力卡三栏 → 基准数据表 → 用户评价轮播 → 双入口行动区；
- 已登记 `dashboard / landing / showcase` 三个模板，工具说明、技能与文档计数同步更新；
- 轮播在宽屏下加了 `max-width:900px` 限宽，保证三张卡片不会全部同屏导致翻页按钮失效；
  这是相对上游模板的一处功能性适配。

## 兼容性与边界

- 9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`.dsh-canvas/project.json` 格式 v1 与 CSP/认证均不变。
- 新增风格只增加 token 与展示元数据；自定义设计系统仍只能改 token，不能扩展组件、图标或交互。
- 模板构建校验只放开「已声明的交互类」，仍未声明的 `ts-*` 类继续拒绝。
- 不新增运行期依赖；npm 包仍不含 `.map`。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/design/**` 与 `dist/index.mjs` 已更新 |
| 第三方声明 | `npm run notices` | 通过；无变更 |
| 全量测试 | `npm test` | 339 通过 / 0 失败 / 0 跳过 |
| Gemini + showcase E2E | `test/design-gemini.e2e.test.mjs` | 通过：token、模板、carousel 翻页/圆点/aria 播报、hero 光晕跟随 |
| 交互注入契约 | `test/design.interact.inject.test.mjs` | 通过：25 个交互、骨架可取、幂等注入 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：166 个文件、无 `.map` |
| 代码生成 | `npm run verify:codegen` | 通过 |
| 原型评审 | `npm run verify:prototypes -- --out .tmp/tianshu-1.1.2-port-prototypes-rerun` | 38/38 通过，0 客观失败 |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.2.3 tag 触发，附 `dsh-lan-canvas-1.2.3.tgz` |

## 升级提示

- 这是设计系统内容更新，纯客户端生效；升级后重启 DSH（或在 **Plugins** 页禁用再启用
  `dsh-lan-canvas`）并刷新页面即可使用 Gemini 风、carousel/hero-glow 与 showcase 模板。
- 无需迁移 profile 或项目数据；已有页面继续使用原锁定风格，不会自动切换。
- 交互运行时随页面写入时注入；已存在且未重新写入的页面不会自动获得新交互，需要重新写入或重新应用风格。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.2.3`，发布后推送附注 tag `v1.2.3`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，并附可安装资产 `dsh-lan-canvas-1.2.3.tgz`。
