# dsh-lan-canvas v1.3.1

> 2026-12-06 · Apache-2.0

元数据版本：`package.json` 声明 **`engines.dsh`**，让插件市场与 DSH 安装/启动校验能判断本插件支持的宿主范围。**无代码、无产物、无行为变更**：工具集、路由、项目格式 v1、权限模型与 1.3.0 完全一致。

## 变更内容

### 声明宿主兼容范围

```jsonc
"engines": {
  "node": ">=24.22.1 <27",
  "dsh": ">=0.2.2-rc.5 <0.3.0-0"
}
```

- 最低支持 **DSH 0.2.2-rc.5**（本仓实际验证的宿主版本），上界排除 `0.3.0` 起的大版本。
- 上界写成 `<0.3.0-0` 而非 `<0.3.0`：node-semver 只放行「范围内存在同 `major.minor.patch` 元组且自身带预发布标签的比较符」的预发布版本，`<0.3.0-0` 才能把 `0.3.0-0` / `0.3.0-rc.x` 一并挡在门外。
- 边界实测（`semver.satisfies`）：

  | 宿主版本 | 结果 |
  |---|---|
  | `0.2.1-rc.5` | 不满足（挡住旧宿主） |
  | `0.2.2-rc.4` | 不满足 |
  | `0.2.2-rc.5` | 满足 |
  | `0.2.2` / `0.2.3` / `0.2.9` | 满足 |
  | `0.3.0-rc.1` / `0.3.0` / `0.4.0` | 不满足 |

### 影响面

- **DSH 插件市场（Discover / dsh-market）**：卡片可按宿主显示兼容性，不再因为缺少 `engines.dsh` 而显示「未知」；不满足范围的宿主在安装前即被拒绝（`incompatible-version`），不会下载、不会跑构建脚本。
- **npm 安装**：`engines.dsh` 不是 npm 的强制字段，只由 DSH 自己读取；`npm i` / `pnpm add` 行为不变。
- **已有安装**：不影响 profile 的依赖形态（npm / git / tarball / link），升级后无需迁移。

## 兼容性与边界

- 项目格式仍为 v1；工作区 `.dsh-canvas/` 数据、已锁定的设计风格、页面与审计产物均不改动。
- 宿主低于 `0.2.2-rc.5` 的用户装不上本版本（这是本版有意为之的收紧）；如需在更旧宿主上使用，请留在 1.3.0。
- 包内容不变：发行清单仍为 220 个文件、不含 `.map`。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 版本一致性 | `package.json` / `package-lock.json`（含 `packages[""]`） | 均为 1.3.1 |
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/` 与 1.3.0 逐字节一致（`git status -- dist THIRD-PARTY-NOTICES.md` 干净，防假绿） |
| 第三方声明 | `npm run notices` | 通过，37 个组件，无差异 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：220 个文件、无 `.map` |
| 宿主范围 | `semver.satisfies` 逐版本核对 | 见上表，`0.2.2-rc.5` 满足、`0.3.0-rc.1` 不满足 |
| 全量测试 | 同提交 main CI（`npm test`，`DSH_CANVAS_REQUIRE_BROWSER=1`） | 364 通过 / 0 失败 / 0 跳过 |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.3.1 tag 触发，附 `dsh-lan-canvas-1.3.1.tgz` |

## 升级提示

- 纯元数据发布，升级后重启 DSH（或在 **Plugins** 页禁用再启用 `dsh-lan-canvas`）即可，无需刷新页面数据。
- 无需迁移 profile 或项目数据；已锁定风格、页面与审计产物保持原样。
- 若宿主版本低于 0.2.2-rc.5，请勿升级到本版。

## 发布

- npm：本机执行 `npm publish --access public --ignore-scripts` 发布 `dsh-lan-canvas@1.3.1`，发布后推送附注 tag `v1.3.1`。
- GitHub：`release.yml` 复核同一 SHA 的 main CI 与 npm 版本后创建 Release，说明读取本文件，并附可安装资产 `dsh-lan-canvas-1.3.1.tgz`。
- 市场收录：条目文件 `data/plugins/lanlan0811__dsh-lan-canvas.yml`（提交到 `awesome-dsh-plugin/awesome-dsh-plugin`）在收录后会自动展示 1.3.1 的兼容性信息。
