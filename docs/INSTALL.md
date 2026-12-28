# 安装与故障排查（dsh-lan-canvas）

## 支持的四条安装路径

| 方式 | 目标（填给 DSH） | 说明 |
|---|---|---|
| npm（推荐） | `dsh-lan-canvas` | 唯一、不会被旧名 `dsh-canvas` 的占位包劫持 |
| 仓库 URL | `https://github.com/lanlan0811/dsh-lan-canvas` | pnpm 以 git 依赖安装，读取仓库里的 `package.json`、`cordis.patch.yml` 与已提交的 `dist/` |
| Release tarball | `https://github.com/lanlan0811/dsh-lan-canvas/releases/download/v<版本>/dsh-lan-canvas-<版本>.tgz` | 每次发布由 `npm pack` 生成并附到 Release，离线/内网也可先下载再用本地路径 |
| 本地目录 | 仓库的绝对路径（如 `D:\Trae项目\dsh-canvas`） | 开发时使用；`plugin_manager` 会建立 link，改完代码重启 DSH 生效 |

DSH 侧操作：**Plugins** > **Add plugin** 填上述目标；或让代理调用
`plugin_manager` 的 `install_bundle`，`target` 为同一字符串。

## 宿主版本

1.3.7 起声明：

```json
{ "engines": { "dsh": ">=0.2.2-rc.5 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0" } }
```

- `0.2.2-rc.5` 起的 **0.2.x**、`0.3.0-rc.1` 起的 **0.3.x** 与 `0.4.0-rc.1` 起的 **0.4.x** 都可用；
  `0.5.0` 起未验证，DSH 会以 `incompatible-version` 拒绝安装/启动。
- 从 DSH `0.4.0-rc.1` 升级插件时，旧版 1.3.6 的 `engines.dsh` 上界是 `<0.4.0-0`，因此插件页会显示
  `incompatible-version`。把 `dsh-lan-canvas` 升到 **1.3.7 或更高**，再在 Plugins 页禁用/启用一次即可。
- 不要申请**版本豁免**：豁免只跳过校验，不会补上宿主 API 差异；1.3.7 按
  DSH `0.4.0-rc.1` 的 Service/Event/Client 契约适配并实测，同时保留旧宿主回退路径。

## npm 源：建议使用官方源

`dsh-lan-canvas` 发布在 **<https://registry.npmjs.org/>**。中国大陆的公共镜像
（npmmirror 等）**同步有延迟、最新版本可能还未同步**，用镜像源安装常见两种后果：

- 装到旧版本（能装上，但没有最新修复/功能）；
- 直接失败：`ETARGET`、`No matching version found for dsh-lan-canvas@<版本>`，
  或 `404 Not Found - GET https://registry.npmmirror.com/dsh-lan-canvas`。

因此**建议一律用官方源安装**；装完后想恢复镜像可以再改回去。

安装前切回官方源：

```bash
npm config set registry https://registry.npmjs.org/
# 装完想恢复镜像：npm config set registry https://registry.npmmirror.com/
```

只对本次安装指定官方源：

```bash
npm install dsh-lan-canvas --registry https://registry.npmjs.org/
```

让代理安装时显式传源（`plugin_manager` 的 `install_bundle`）：

```json
{ "action": "install_bundle", "target": "dsh-lan-canvas", "registry": "https://registry.npmjs.org/" }
```

DSH 的 **Plugins** > **Add plugin** 界面没有单独的源选项，它用的是本机 npm/pnpm
配置里的源，所以需要先按上面改全局源再在界面里装。仓库 URL、Release tarball、
本地目录三种方式不经过 npm 源，不受镜像同步影响。

## 不要安装旧的裸包名

npm 公共仓库里有一个**他人保留的占位包**：

```text
dsh-canvas@0.0.1   (author: dushaobindoudou, "name reserved; first release in development")
```

它只有 `package.json` 和 `README.md`，既没有 `dsh.bundle.patch`，也没有
`cordis.patch.yml`。本项目早期也用 `dsh-canvas` 作包名；为了让安装目标唯一，
现已迁移到 **`dsh-lan-canvas`**。如果安装时只填旧名 `dsh-canvas`，
DSH 会从 npm 装到占位包，然后在校验阶段报：

```text
Cannot validate installed package dsh-canvas: Error: dsh: failed to read overlay
... node_modules\dsh-canvas\cordis.patch.yml: Error: ENOENT: no such file or directory
```

这不是本仓库的打包问题（npm scoped 包 / 仓库 URL / tarball 都包含该文件，
CI 的 `npm run check:pack` 会验证）。**请安装 `dsh-lan-canvas`，
不要安装旧的裸包名。**

## 从旧包名迁移

1.1.0 起包名是 `dsh-lan-canvas`；旧 profile 若仍以 `dsh-canvas` 为依赖 key，bundle 行
无法解析，会出现**左侧栏「画布」消失、`/design` 不出现**（Host 条目 absent）。用仓库里的
迁移脚本（或重新安装）修复：

```powershell
cd "D:\Trae项目\dsh-canvas"
npm run migrate-profile -- --profile "C:\Users\Lenovo\.dsh\profiles\desktop"
```

脚本会：

- 把 `package.json` 的 `dsh-canvas` 依赖改为 `dsh-lan-canvas`（link 到仓库）；
- 把 `dsh.profile.bundles` 里的旧名换成新名；
- 备份原 `package.json`（`*.bak-migrate-*`），移除旧 `node_modules/dsh-canvas` 链接；
- 执行 `pnpm install`（可加 `--no-install` 跳过）。

然后**重启 DSH**。工作区 `.dsh-canvas/` 数据不受影响。

手动流程：

1. **Plugins** 页面移除旧的 `dsh-canvas`（或 `plugin_manager` `remove_bundle`）；
2. 重新安装 `dsh-lan-canvas`（npm / 仓库 URL / tarball）；
3. 重启 DSH（bundle 行名变了，必须重新加载）；
4. 新建会话，确认 9 个 `dsh_canvas_*` 工具与 `dsh-canvas` 技能出现；
5. 打开左侧栏「画布」，若显示授权错误，刷新画布或重启 DSH。

## 安装后自检

- `npm run check:bundle`：清单、patch、locale、icon、SKILL、9 工具 + 技能 + 4 路由握手；
- `npm run check:pack`：`npm pack` 实际产物必须包含
  `cordis.patch.yml`、`dist/index.mjs`、`dist/client.js`、`locale`、`icon.svg`、
  `docs/DETAIL.md`、`skills/SKILL.md`、`LICENSE`、`THIRD-PARTY-NOTICES.md`，
  且不得包含 `.map` 文件；
- 版本以仓库 `package.json` 的 `version` 为准；Release 标签为 `v<version>`。

## 常见安装报错速查

| 现象 | 原因 | 处理 |
|---|---|---|
| `cordis.patch.yml: ENOENT` | 装到旧名 `dsh-canvas` 占位包 | 移除后改装 `dsh-lan-canvas`（见上文「不要安装旧的裸包名」） |
| `ETARGET` / `No matching version found` | 国内镜像源未同步该版本 | 切官方源后重装（见上文「npm 源」） |
| 装完版本比 Release 低 | 同上，镜像返回旧版本 | 同上；用 `npm view dsh-lan-canvas version --registry https://registry.npmjs.org/` 核对 |
| 左侧栏「画布」消失、`/design` 不出现 | profile 里仍是旧依赖 key | 跑 `npm run migrate-profile` 并重启 DSH（见上文「从旧包名迁移」） |

## 命名对照

| 名称 | 值 | 说明 |
|---|---|---|
| 项目 / 仓库 | `dsh-lan-canvas` | GitHub 仓库名 |
| npm 包 | `dsh-lan-canvas` | 安装目标 |
| 客户端 bundle id / 面板 key | `dsh-canvas` | 内部稳定标识 |
| 工具 | `dsh_canvas_*` | 工具 API 名，不随包名变化 |
| 技能 | `dsh-canvas` | 技能 id，不随包名变化 |
| 数据目录 | `.dsh-canvas/` | 工作区数据 |
