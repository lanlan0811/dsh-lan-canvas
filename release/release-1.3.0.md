# dsh-lan-canvas v1.3.0

> 2026-12-06 · Apache-2.0

移植上游 **Tianshu-Canvas v1.2.0**（commit `8d36700`）：动效库从 10 种扩到 **45 种**，新增
**独立装饰风格库**（5 套）与 `dsh_canvas_style action=art`，画布支持**空格 + 左键在任意位置平移**
（含页面 iframe 内）。工具仍为 9 个，4 条 `/dsh-canvas/*` 路由、项目格式 v1 与权限模型不变。

## 新增内容

### 动效库 10 → 45（全 CSS，无新运行时）

- 新增 35 种，分五类（实测 45 条）：
  - **entrance（14）**：`enter-blur` / `stagger` / `rise-in` / `clip-reveal` / `fade-in` / `slide-up` /
    `slide-left` / `slide-right` / `zoom-in` / `flip-in` / `rotate-in` / `iris-in` / `wipe-down` / `skew-in`；
  - **feedback（12）**：`press-ripple` / `pulse-dot` / `shimmer` / `disclose` / `shake` / `bounce-soft` /
    `wiggle` / `jelly` / `pop` / `flash` / `ripple-loop` / `border-shimmer`；
  - **ambient（11）**：`float-loop` / `marquee` / `float-x` / `sway` / `breathe` / `spin-slow` /
    `gradient-shift` / `blob-morph` / `glow-pulse` / `wave-bars` / `marquee-y`；
  - **scroll（4，纯 CSS）**：`view-fade` / `view-slide` / `view-scale` / `view-blur`
    （`animation-timeline: view()`；不支持的浏览器直接呈现终态，不会让内容消失）；
  - **text（4）**：`tracking-in` / `word-mask` / `underline-draw` / `gradient-text-flow`。
- 每条动效新增可选 `trigger`（load / hover / scroll / loop / interaction），构建期校验枚举值；
  `dsh_canvas_style action=motion` 显示触发方式，并对非交互触发注明「抓帧审计只适用于交互触发」。
- 循环类全部纳入 `ts-m-paused` 页面级暂停；`prefers-reduced-motion` 覆盖全部新增动画。
- 保留本仓 1.2.4 的两处本地修复：动效库文件头措辞、`ts-m-stagger` 不覆盖 `.ts-grid`
  （网格不再塌成一列）。

### 独立装饰风格库（`design-systems/art-styles/`，5 套）

- `pixel`（像素网格 / 阶梯阴影 / 扫描线）、`constructivist`（粗分割线 / 斜切色块 / 几何构件）、
  `contour`（地形纹理 / 分层色阶 / 细密描边）、`industrial`（警示斜纹 / 铆钉 / 等宽铭牌）、
  `abstract`（自由色块 / 超大圆弧 / 叠色）。
- **与 token 风格正交**：装饰风格只做纹理、构图与构件，颜色全部来自已锁定 token 风格的 `--ts-*`，
  因此**必须先锁定 token 风格**；未锁定时拒绝锁定并给出操作指引，解除 token 风格会连带解除装饰风格。
- 标记：页面级 `data-ts-as-<id>`（任意元素，每页最多一种）；项目级 `<html data-ts-as-project="<id>">`
  （工具写入）。类统一 `ts-as-<id>-*`，全部在 `index.json` 登记。
- 构建期 `scripts/design/art-validate.mjs` 强制：id / rootAttr 一致、类与 CSS 一一对应、
  **每条选择器都必须带 `:where([data-ts-as-<id>], [data-ts-as-project="<id>"])` 作用域**、
  只用 `--ts-*` 与 `--as-*`、无裸 hex / 外链 / `url()` / 脚本 / 动画；目录里多出的 CSS 未登记即失败。
- 注入块 `<!--tianshu-art:start-->` + `<style id="tianshu-art">` 独立于 ds 块，幂等且导出 ZIP 保留。
- `dsh_canvas_style` 新增 `action=art` 与 `art_style_id` / `set_current`：列清单、看单套用法与类、
  项目级锁定、`free` 解锁（`free` 必须显式 `set_current=true`，避免误解锁）。

### 空格 + 左键在任意位置平移

- 新增 `web/src/PanCatcher.tsx` 覆盖层：按住空格时铺在画布最上层，左键拖拽直接平移视口；
  覆盖节点、连线与页面 iframe（它们原本分别被 `nopan` 与独立文档挡住）。
- 空格状态：画布外壳用 `useKeyPress('Space')`；焦点在 iframe 内时由探针转发 `__vd_space`，
  可编辑元素内的空格不拦截；松开空格立即移除覆盖层，节点拖拽与元素选择恢复。
- 覆盖层按 `--z-*` 刻度取层级：在节点之上、顶栏/侧栏/检查器/缩放坞之下，不会挡住外壳操作。
- 拖动结束/滚轮后照常保存视口；空态快捷键与 `dsh_canvas_open` 操作提示同步为「空格 + 左键」。

### 隔离与联动（装饰风格接入既有链路）

- lint 新增 `art` 规则（非法装饰类、有标记缺注入、一页多种标记），未锁定 token 风格时同样检查。
- 契约审计与漂移快照把 `ts-as-*` 计入合法类；`data-ts-as-*` 与 `data-ts-m-*` 不再被误判为
  「缺交互运行时」。
- 装饰注入块被掩码，等高线/警示纹等装饰 CSS 不会被误报成作者页面样式。
- 导出站：装饰标记不触发交互资产（只导出页面内联的 art 块与动效资产）。

## 兼容性与边界

- 项目格式仍为 v1：`artStyle` 是可选字段，旧项目无需迁移；未知/非法值在读取时静默丢弃。
- 现有 10 种动效的 id / 类 / 行为不变，只补 `trigger`。
- 装饰风格是全静态的：要动效请用动效库，两者可叠加（装饰管材质，动效管运动）。
- 自定义设计系统仍只能改 token，复用共享组件/图标/交互/动效/装饰类，不能扩展。
- 不新增运行期依赖；npm 包仍不含 `.map`（发行包 220 个文件）。
- 测试环境修复（不改变生产校验）：`test/net-fetch.test.mjs` 的公网 IPv6 用例原先把 ULA
  （`fc00::/7`，本机 WSL/虚拟网卡存在 `fdfe:…`）当成公网地址，导致本机假红；现改为排除
  ULA 与废弃 site-local，与用例「离线或只有内网地址就跳过，不假绿」的原意一致。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/design/art-styles/**`、45 个动效产物与 `dist/web/canvas.js` 已更新 |
| 全量测试 | `npm test`（`DSH_CANVAS_REQUIRE_BROWSER=1`） | 364 通过 / 0 失败 / 0 跳过 |
| 动效契约 | `test/design.motion.test.mjs` | 通过：45 条、五类齐全、trigger 枚举负例、按需注入、导出 |
| 装饰风格契约 | `test/design.art.test.mjs` | 通过：5 套目录/作用域/负例、`action=art` 四分支、注入幂等、lint 三负例、掩码、导出 ZIP |
| 空格平移 E2E | `test/canvas-space-pan.e2e.test.mjs` | 通过：iframe / 节点 / 空白处均可平移，节点 x/y 不被误拖，iframe 内空格转发，松开后节点拖拽恢复 |
| 回归（低缩放平移） | `test/canvas-pan.e2e.test.mjs` | 通过（Issue #11 网格平移未被覆盖层影响） |
| 代码生成 | `npm run verify:codegen` | 通过（正向 2 项、反向拒绝 4 项） |
| 原型评审 | `npm run verify:prototypes -- --out .tmp/release-1.3.0-prototypes` | 38/38 通过，0 客观失败 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：220 个文件、无 `.map` |
| 反向验证（假绿核查） | 逐项回滚后重跑 | 去掉 `site.ts` 的 `as-` 排除 → 导出用例失败；去掉 `reportArt` → lint 三负例失败；`injectArtStyle` 空实现 → 注入与导出用例失败；去掉探针转发 → iframe 空格用例失败；覆盖层不激活 → 覆盖层用例失败（均确认断言非恒真） |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.3.0 tag 触发，附 `dsh-lan-canvas-1.3.0.tgz` |

## 升级提示

- 设计系统内容更新，纯客户端生效；升级后重启 DSH（或在 **Plugins** 页禁用再启用
  `dsh-lan-canvas`）并刷新页面即可使用 45 个动效、装饰风格与空格平移。
- 无需迁移 profile 或项目数据；已有页面继续使用原锁定风格。
- 动效/装饰运行时在页面写入时注入；已存在且未重新写入的页面不会自动获得新动效或装饰，
  需重新写入或重新应用风格；装饰风格需先锁定 token 风格才能锁定。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.3.0`，
  发布后推送附注 tag `v1.3.0`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，
  并附可安装资产 `dsh-lan-canvas-1.3.0.tgz`。
