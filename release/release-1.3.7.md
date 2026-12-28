# dsh-lan-canvas v1.3.7

> 2026-12-28 · Apache-2.0

适配 **DSH 0.4.0-rc.1**：在 `engines.dsh` 增加 0.4 版本线，按多目录工作区语义读取会话当前目录，并修正客户端命令注入的作用域清理。工具、路由、技能、槽位 ID、项目格式与 localStorage 数据不变。

## 背景

升级到 DSH `0.4.0-rc.1` 后，Plugins 页把 1.3.6 判为不兼容并停止插件：

```text
此插件与当前 DSH 版本不兼容
dsh-lan-canvas@1.3.6 与 DSH 0.4.0-rc.1 不兼容（要求 engines.dsh >=0.2.2-rc.5 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0）
```

根因是 1.3.6 的上界 `<0.4.0-0` 同时挡住 0.4.0 正式版与预发布。1.3.7 用独立的 `>=0.4.0-rc.1 <0.5.0-0` 分支放行目标版本，同时不放开 0.5.0。版本号放宽之外，本版也按真实 0.4.0-rc.1 宿主补齐了目录语义与客户端生命周期的适配和实测。

## 变更内容

### 1. `engines.dsh` 增加 0.4 版本线

```jsonc
"engines": {
  "node": "^24.22.3 || >=26.13.1",
  "dsh": ">=0.2.2-rc.5 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0"
}
```

- 0.2.x、0.3.x 的声明支持保留；新增 0.4.0-rc.1 起的 0.4.x。
- Node 要求与 DSH 0.4.0-rc.1 的包清单一致，未提高门槛。
- DSH matcher 与普通 SemVer 两套边界检查共同通过；`0.4.0-rc.0`、`0.4.0-0`、`0.5.0-0`、`0.5.0` 均被拒绝。

### 2. 会话当前目录改用宿主权威读取面

- 事件监听记忆目录、`styles` / `launch` / `design-mode` 按 `sessionId` 回退目录时，统一优先调用 `workingDirectory.get(session)`。
- DSH 0.4 的工作区可拥有多个目录；`session.header.cwd` 是创建记录，当前目录以宿主服务为准。旧宿主没有 `get` 或读取失败时回退 `session.header.cwd`，不扩大客户端可传入目录的信任范围。
- 路由的 owner-only 认证、路径边界校验与画布服务凭证机制均未改动。

### 3. 客户端 `/design` 注入生命周期修正

- `ctx.inject(['commandUi'], ...)` 返回由父 fiber 持有的 Fiber，不是 disposer。1.3.7 不再把它返回给 `ctx.effect`，而是把命令 `register` 返回的清理函数登记到注入作用域。
- `commandUi` 晚到、插件停用、重新启用或客户端热更新时，`/design` 只保留一份注册；服务缺失时仍由常驻设计 chip 提供等价选型入口。
- 测试假宿主改为返回不可调用的 Fiber 替身并校验 effect 清理值，旧实现会在该测试下直接失败。

### 4. 兼容门禁、文档与发布说明

- 更新 [test/dsh-compat.test.mjs](../test/dsh-compat.test.mjs) 的双 matcher 边界表、Node 要求、版本一致性、lockfile engines 与宿主契约检查。
- 新增 [test/dsh-session-directory.test.mjs](../test/dsh-session-directory.test.mjs)，覆盖当前目录与旧 `header.cwd` 不同、事件记忆、按 sessionId 路由，以及无 `get` 的旧宿主回退。
- [test/client.bundle.test.mjs](../test/client.bundle.test.mjs) 增加 `commandUi` 晚到、服务重放、卸载释放、卸载后服务再到达不复活注册的回归用例。
- 同步 README、安装说明、详情页、bundle 自检与 `package.json` / `package-lock.json` 版本；重新生成并提交 `dist/`。历史发布说明不改写。

## 兼容性与边界

- 接口不变：9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`dsh-canvas` 技能、主面板 / 侧栏 / 设计 chip 的槽位 ID、`/design` 命令、项目格式 v1 与 `.dsh-canvas/` 数据。
- localStorage 键与语义不变：`dsh-canvas:ball-pos`、`dsh-canvas:chat-size`、`dsh-canvas:chat-open`。
- 插件仍不 import 任何 `@deepseek-ai/*`；没有新增运行期依赖或 peer 依赖。
- 1.3.7 在真实 DSH 0.4.0-rc.1 上实测目标宿主能力；旧线保留依据 1.3.6 基线与本轮隔离旧宿主 / 回退测试结果，详见验收。
- 仍不支持：DSH 0.5.0 起；主面板 iframe 不继承宿主主题 / locale（既有边界，不属于本版范围）。

## 验收

维度对应：**复现**为 1.3.6 在真实 0.4.0-rc.1 上的拒载；**回归**为全量测试与真实宿主流程；**复发**为重复启用与旧实现负例；**验证**为工具、技能、路由、槽位与命令实操；**核实**为升级指南与真实 Service/Event/Client 形状；**严谨**为无跳过、反向断言与真实凭证拒绝；**归族**为版本范围、目录解析、注入生命周期；**时间维**为旧线与 0.4 rc/正式/下一版本边界；**基线**为 1.3.6 的 dist 与拒绝记录；**假绿**由新假宿主、真实宿主与同 SHA CI 守住。

| 项 | 命令 / 方式 | 结果 |
|---|---|---|
| 复现 | DSH 0.4.0-rc.1 Plugins 页检查 1.3.6 | `incompatible-version`；上界 `<0.4.0-0`，两种 SemVer matcher 都拒绝 |
| 类型检查 | `npm run typecheck` | 通过 |
| 构建与产物 | `npm run build`、`npm run notices` | 通过；`dist/` 与声明已更新 |
| 回归测试 | 兼容 / 目录 / 生命周期 19 项；修复浏览器假作用域后的 11 项真实浏览器 E2E；本地全量因 Windows 临时目录清理抖动不作为最终结论 | 上述复跑均通过、0 跳过；最终全量由同 SHA Linux CI 执行并要求全绿 |
| 兼容边界 | `node --test test/dsh-compat.test.mjs` | 通过；覆盖 0.2 / 0.3 / 0.4 接受边界与 0.4.0-rc.1 之前、0.5.0 起拒绝边界 |
| 目录与回退 | `node --test test/dsh-session-directory.test.mjs` | 通过；`workingDirectory.get` 与旧 `header.cwd` 两条路径均覆盖 |
| 客户端生命周期 | `node --test test/client.bundle.test.mjs` | 通过；晚到、重放、卸载、卸载后晚到均无泄漏或重复注册 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 条 `auth:'required'` 路由 + 新引擎断言 |
| 发行清单 | `npm run check:pack` | 通过：220 个文件，无 `.map` |
| 代码生成 | `npm run verify:codegen` | 通过：正向编译 2 项、反向拒绝 4 项 |
| 真实宿主激活 | DSH 0.4.0-rc.1 + 隔离 profile + 打包 tarball | 插件详情显示 **v1.3.7 / 运行中**，无兼容或加载诊断 |
| Host 能力 | 隔离真实宿主中的只读探针 | 9 个工具全部可发现，均有 execute / output.render；`dsh-canvas` 技能可读取；实际调用 `dsh_canvas_get_state` 成功 |
| 路由与认证 | 探针对宿主实际 HTTP 调用；浏览器认证态操作 | 未认证四条路由全部 401 且 `Cache-Control: no-store`；认证后的 styles、design-mode、design-state 为 200，launch 为 302，iframe 实际进入画布服务 |
| Client UI | Chrome headless 打开真实 DSH Web 页面 | 侧栏「画布」、主面板 iframe、输入框「设计」chip 全部可见；`/design` 菜单列出 14 个选项（自由探索 + 13 种风格） |
| 设计模式 | 点击设计 chip 选择苹果风 | POST 200；chip 变为「设计 · 苹果风」；画布 iframe 显示苹果风，`/dsh-canvas/styles` 返回 `current: "apple"` |
| 画布内对话 | 主面板点击对话悬浮球 | 真实 DSH 会话绑定成功，显示当前会话输入区；无 `no-session` / `not-ready` 降级，无插件告警或页面错误 |
| 停用 / 启用 | 真实 Plugins 页切换 bundle | 停用后侧栏入口消失；重新启用后恢复且仅 1 个入口，版本仍为 1.3.7 |
| 旧线回归 | DSH 0.3.0-rc.1 隔离真实宿主 | 侧栏「画布」、认证 styles 200（13 种风格）与 launch 打开独立画布 iframe 均通过；0.2.2-rc.5 未在本轮重新实跑，保留声明并由「无 `workingDirectory.get` 时回退」单测覆盖 |
| 依赖安全 | `npm audit` | 0 漏洞 |
| CI | `.github/workflows/ci.yml` | 发布门禁要求同提交 main push 全绿；`release.yml` 在创建 Release 前复核同一 SHA |
| npm 与 GitHub Release | 本机 npm 发布、`v1.3.7` 标签工作流 | 发布流程按下方步骤执行，GitHub Release 正文读取本文件并附安装 tarball |

## 升级提示

- 1.3.6 在 DSH `0.4.0-rc.1` 上会被拒绝；升级到 **1.3.7**（npm / 仓库 URL / Release tarball / 本地目录均可），然后在 Plugins 页对 `dsh-lan-canvas` 禁用再启用一次；必要时重启 DSH。
- 不需要迁移 profile、项目数据或 localStorage；已锁定风格、页面、审计产物保持原样。
- 看到 `incompatible-version` 请先升级插件版本，不要申请版本豁免——豁免只跳过校验，不会补上宿主 API 差异。
- DSH 0.5.0 起仍未验证并会被拒绝；旧版本线继续保留。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.3.7`，发布后核对版本，再推送 tag `v1.3.7`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，并附可安装资产 `dsh-lan-canvas-1.3.7.tgz`。
