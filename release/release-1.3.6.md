# dsh-lan-canvas v1.3.6

> 2026-12-12 · Apache-2.0

适配 **DSH 0.3.0-rc.1**：放宽并显式化 `engines.dsh`、把四条 Host 路由的 owner-only 认证交给宿主的 `auth: 'required'`、按 0.3.0-rc.1 的 Service/Event/Client 契约刷新手写接口子集，并把 React 运行时对齐到 19.3。工具、路由、技能、槽位 id、项目格式 v1 与三个 localStorage 键都不变。

## 背景

升级到 DSH `0.3.0-rc.1` 后，Plugins 页把 1.3.5 判为不兼容并整包拒绝：

```text
dsh-lan-canvas@1.3.5 与 DSH 0.3.0-rc.1 不兼容（要求 engines.dsh >=0.2.2-rc.5 <0.3.0-0）
```

根因是 DSH 的来源版本校验用 `semver.satisfies(runtimeVersion, range, { includePrerelease: true })`（`@deepseek-ai/dsh-app-boot` 的 plugin-compatibility），1.3.5 的上界 `<0.3.0-0` 把 `0.3.0-rc.1` 挡在门外。被拒绝的 bundle 不插入任何 row：9 个 `dsh_canvas_*` 工具、`dsh-canvas` 技能、4 条 `/dsh-canvas/*` 路由与 3 个客户端槽位全部没有挂载（`Config.listConfigs` 0 条、`main`/`sidebar.panellist`/`conversation.input.left` 都没有 `dsh-canvas` 占用）。这不是版本豁免能解决的问题；本版改的是范围与宿主契约本身。

## 变更内容

### 1. `engines.dsh` 双线覆盖，并顺带修正 `engines.node`

```jsonc
"engines": {
  "node": "^24.22.3 || >=26.13.1",
  "dsh": ">=0.2.2-rc.5 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0"
}
```

- 0.2.x 用户不会被断供：0.2.2-rc.5 起的 0.2.x 继续可用；新增 0.3.0-rc.1 起的 0.3.x。
- 上界写成 `<0.4.0-0`：0.4.0 及其预发布都被挡在门外（下个大版本未验证）。
- 写成并集而不是 `>=0.2.2-rc.5 <0.4.0-0`：后者只在 DSH 的 `includePrerelease` matcher 下才放行 `0.3.0-rc.1`，普通 `semver.satisfies` 会拒绝；并集在两种语义下一致。
- `engines.node` 与 DSH 0.3.0 的要求对齐（24.x 的 24.22.3+，或 26.13.1+）。

边界实测（`test/dsh-compat.test.mjs`，DSH matcher 与普通 semver 两套）：

| 宿主版本 | 结果 |
|---|---|
| `0.2.1-rc.5` / `0.2.2-rc.4` | 拒绝 |
| `0.2.2-rc.5` / `0.2.9` | 接受 |
| `0.2.3-alpha.4` | DSH matcher 接受（沿用 1.3.1 起的既有语义） |
| `0.3.0-rc.1` / `0.3.0` / `0.3.9` | 接受 |
| `0.4.0-0` / `0.4.0` | 拒绝 |

### 2. 四条路由显式 `auth: 'required'`，删除已移除的 `connection.requestRejection`

- `/dsh-canvas/launch`、`/styles`、`/design-mode`、`/design-state` 全部声明 `auth: 'required'`；owner-only 与来源校验由宿主的 WebServer 路由准入 + Connection 统一完成（`required` 自 DSH 0.2.2-rc.2 起就是默认值，本版只是显式化）。
- 删掉 `connection.requestRejection` 探测与「仅回环 Host + 同源」的自研兜底：该方法在 0.2.2-rc.2 已从 Connection 移除，插件一直走的是兜底分支；兜底会在 `connection.allowsRemoteAuthorities` 的受信非回环宿主下误拒合法所有者，也没有任何凭证校验。权限没有放宽：未准入请求仍在进入 handler 之前被宿主拒绝。
- 假宿主（`test/helpers/dsh.mjs`）同步复刻该顺序：`callRoute({ admitted: false })` 在 handler 之前返回 403 + `Cache-Control: no-store`，并断言被拒请求不产生副作用（不写 `project.json`）。

### 3. React 运行时对齐 19.3

- `react` / `react-dom` 升到 `^19.3.1`，`@types/react` / `@types/react-dom` 升到 `^19.3`；DSH 0.3.0-rc.1 页面的模块表提供 React **19.3.1**。
- Client 半仍只 `require('react')`（不打包第二份 React、不加载任何宿主 Client 包）；画布 Web 应用自带 React 19 构建产物。
- 逐项核对 React 19 移除项：无 `ReactDOM.render`、`findDOMNode`、`unmountComponentAtNode`、`defaultProps` / `propTypes`、字符串 ref、`React.FC`、全局 `JSX.Element`。

### 4. 手写宿主契约按 DSH 0.3.0-rc.1 刷新

- `ctx.tools.register(tool)`：单参数（`{ when }` 已移除；调用点本来就没用）。
- `ctx.webServer.register`：路由支持 `auth?: 'anonymous' | 'required' | 'deny'`。
- 删除 `ConnectionService`；`ctx.inject(...)` 的返回类型改为 Cordis Fiber（由父上下文持有），不再误当成 disposer。
- 插件仍不 import 任何 `@deepseek-ai/*`，运行期零依赖。

### 5. 门禁与回归修正

- 新增 `test/dsh-compat.test.mjs`：双 matcher 的宿主边界表、Node 范围、版本一致性、`dsh.client` 清单、Host 契约无已移除 API、Client 半无 react-dom / React 19 移除 API。
- `scripts/check-bundle.mjs` 增加发布门禁：`engines.dsh` 必须接受 0.2.2-rc.5 与 0.3.0-rc.1、拒绝 0.4.0；四条握手路由必须 `auth: 'required'`。
- 修复代码生成验收桩（React 19 不再提供全局 `JSX`）：改为顶层 `declare namespace JSX`；反向用例增加「必须是预期错误」的断言，避免 React 19 的 TS7026 噪声造成假绿。
- 传递依赖 `ws` 8.22.1 → 8.23.2（`npm audit` 的 DoS 公告），`npm audit` 归零。

## 兼容性与边界

- 接口不变：9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`dsh-canvas` 技能、主面板 / 侧栏 / 设计 chip 的槽位 id、`/design` 命令、项目格式 v1 与 `.dsh-canvas/` 数据。
- localStorage 键与语义不变：`dsh-canvas:ball-pos`、`dsh-canvas:chat-size`、`dsh-canvas:chat-open`。
- 行为差异（有意的）：受信的非回环 Host（远程访问）不再被插件自己的回环判断误 403；认证仍由宿主完成。
- 0.2.x 的兼容依据：1.3.5 已在该线实测；本版逐项核对了 v0.2.2-rc.5 → v0.3.0-alpha.1 的升级指南，未使用任何被移除的宿主面；路由 `auth` 在 0.2.2-rc.2 起就是默认值，因此行为等价。
- 仍不支持的：DSH `0.4.0` 起（未验证）；主面板 iframe 不继承宿主主题/locale（既有边界，不属于本版范围）。

## 验收

维度对应：**复现**见「背景」；**回归**为全量测试与代码生成/构图验收；**复发**用重复 `set_bundle` 与重复探测验证幂等；**验证**为真实 0.3.0-rc.1 宿主上的工具/技能/槽位/路由探测；**核实**为双 matcher 的宿主边界表与升级指南逐项核对；**严谨**要求 0 跳过并给反向用例加「必须是预期错误」断言；**归族**是四条路由统一 `auth:'required'`、手写契约一次性刷新；**时间维**覆盖 0.2.2-rc.4/rc.5、0.3.0-rc.1、0.3.0、0.4.0 边界；**基线**是 1.3.5 的拒绝记录与 `dist`/`THIRD-PARTY-NOTICES.md` 差异复核；**假绿**由「浏览器必选、不允许 skip」与 CI 同 SHA 门禁守住。

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 复现 | DSH 0.3.0-rc.1 下 `plugin_manager list_bundles`（1.3.5） | `incompatible-version`，`rows: []`；`Config.listConfigs` 0 条；三个槽位无 `dsh-canvas` |
| 类型检查 | `npm run typecheck` | 通过（Host + Web/Client，含 React 19 类型） |
| 构建 | `npm run build` | 通过；`dist/` 与源码一致 |
| 第三方声明 | `npm run notices` | 通过，37 个组件；react/react-dom 19.3.1、ws 8.23.2 |
| 全量测试 | `DSH_CANVAS_REQUIRE_BROWSER=1 npm test`（真实浏览器 E2E） | **376 通过 / 0 失败 / 0 跳过** |
| 兼容范围 | `node --test test/dsh-compat.test.mjs` | 8 项通过（双 matcher 边界表） |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 条 `auth:'required'` 路由 + engines 断言 |
| 发行清单 | `npm run check:pack` | 通过：220 个文件、无 `.map` |
| 代码生成 | `npm run verify:codegen` | 通过：正向 2 项、反向拒绝 4 项（且必须是预期错误） |
| 构图回归 | `npm run verify:prototypes`（CI 重跑） | Linux CI 上重跑 38 个原型/方向任务 × 三视口截图并生成 3 张联系表；发布门禁要求同 SHA CI 全绿。本地 Windows 三次尝试均在随机任务处被浏览器超时/进程终止打断（已完成任务的目标检查全部 passed，无断言或渲染失败），不作为结论 |
| 依赖安全 | `npm audit` | 0 漏洞 |
| 真实宿主 | `plugin_manager list_bundles` / `set_bundle` / `cordis_inspect` | `include:dsh-canvas` 已注册且 fiber active；Config 1 条；`Tool.listTools` 含 9 个 `dsh_canvas_*`；`main` / `sidebar.panellist` / `conversation.input.left` 的 `dsh-canvas`、`dsh-canvas`、`dsh-canvas-design` 占位均 active；dsh-canvas 技能出现在会话技能目录；无凭证 `POST` 与 `GET /dsh-canvas/*` 均被宿主 401 拒绝（证明路由已注册且准入生效）；再次 `set_bundle` 后仍 applied、行仍 active（幂等） |
| 可视确认 | 实际 DSH 页面 | 左侧栏「画布」、主面板画布、输入框「设计」chip、`/design` 弹窗（由用户在页面确认；agent 无浏览器控制，不冒充截图验收） |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿（发布门禁复核同一 SHA） |
| 发布 | `.github/workflows/release.yml` | `v1.3.6` tag 触发，说明读取本文件，附 `dsh-lan-canvas-1.3.6.tgz` |

> 本地 Windows 的 Edge 144 存在 compat-layer 重启，puppeteer 无法追踪启动进程（`Failed to launch: Code: 0`），本轮 E2E 改用 Chrome for Testing 159；首轮全量出现过 1 次 30s 导航超时，单文件复跑 7/7 通过、次轮全量 376/376 通过，判定为环境抖动而非断言或渲染失败。CI 使用 Linux Chrome，不受该问题影响。

## 升级提示

- 1.3.5 在 DSH `0.3.0-rc.1` 上会被拒绝；升级到 **1.3.6**（npm / 仓库 URL / Release tarball / 本地目录均可），然后在 Plugins 页对 `dsh-lan-canvas` 禁用再启用一次；必要时重启 DSH。
- 不需要迁移 profile、项目数据或 localStorage；已锁定风格、页面、审计产物保持原样。
- 看到 `incompatible-version` 请先升级插件版本，不要申请版本豁免——豁免只跳过校验，不会补上宿主 API 差异。
- 宿主低于 `0.2.2-rc.5` 仍不受支持（与 1.3.1 起一致）。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.3.6`，发布后推送 tag `v1.3.6`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，并附可安装资产 `dsh-lan-canvas-1.3.6.tgz`。
