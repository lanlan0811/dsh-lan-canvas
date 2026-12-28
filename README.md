# dsh-lan-canvas · DeepSeek Harness 无限画布设计工作台

**项目名：dsh-lan-canvas** ｜ **npm 包名：`dsh-lan-canvas`**

这是一个把「无限画布 + 前端原型 + 设计风格 + 审计」搬进 DeepSeek Harness 主面板的 bundle：代理用 9 个 `dsh_canvas_*` 工具往画布上写页面，人在画布里浏览、批注、预览、导出，用输入区「设计」入口（或 `/design`）选一套设计系统后再让代理生成。

> **官网**：https://lanlan0811.github.io/dsh-lan-canvas/ ｜ 源码在 `official-website/`，由 GitHub Pages 自动发布

> 命名说明：项目/仓库/npm 包名统一使用 **dsh-lan-canvas**（npm 为 `dsh-lan-canvas`）。客户端 bundle 的**模块工厂 id** 必须等于 npm 包名（`dsh-lan-canvas`）；面板/槽位 key（`dsh-canvas`）、`/dsh-canvas/*` 路由、`dsh_canvas_*` 工具名、`dsh-canvas` 技能名与 `.dsh-canvas/` 数据目录是**内部稳定标识**，不随包名变化。

## 与 Tianshu-Canvas 的关系

**dsh-lan-canvas 由 Tianshu-Canvas 移植而来。**

- 原项目：`tianshu-canvas@0.9.5`，天枢 TPI 插件；无限画布、设计风格、原型、审计、导出等设计工作台能力在那边已经成型。
- 本项目：保留同一套设计域（画布/页面/风格/设计系统/审计/导出），把**宿主从 Tianshu TPI 换成 DeepSeek Harness（DSH）bundle**。
- 前端 UI：1.1.8 起画布外壳与 **Tianshu-Canvas 1.1.1（commit 47bac2f）** 的极简风同步；设计系统内容同步到 **Tianshu-Canvas 1.2.0**（45 个独立动效、5 套装饰风格、26 个交互、product-launch 模板）；画布交互同步到 1.2.0 的「空格 + 左键在任意位置平移」；自动排布、总预览、派生跳转连线、复制兜底等 DSH 专属能力保留。
- 移植后的形态：
  - Host 侧 9 个 `dsh_canvas_*` 工具 + 一个 `dsh-canvas` 技能；
  - Client 侧主面板 iframe 画布、左侧栏「画布」入口、输入框常驻「设计」入口与状态 chip、画布悬浮球与画布内对话悬浮窗；
  - `/design` 设计模式流水线（选风格 → 锁定工作区 → 发需求 → 自动打开画布）；
  - 删除 TPI 运行时与旧入口，不再依赖 Tianshu 的插件 API。
- **数据不迁移**：只读写当前工作区的 `.dsh-canvas/`，不读取旧版 Tianshu 数据目录。
- 仓库名与 npm 包名用 `dsh-lan-canvas`，与 npm 上被他人占位的旧名 `dsh-canvas` 区分，避免装错包。

## 功能

- **无限画布**：极简单色画布外壳（UI 同步 Tianshu-Canvas 1.1.1）；React Flow 平移/缩放、页面节点、设备尺寸（desktop/tablet/mobile/free）、页面间连线、自动排布（**按左侧页面列表顺序**从左到右、从上到下，行高按页面实际内容高度计算，长页不堆叠）、交互排版（按页面跳转关系把**每个入口排成独立分区**、区内逐层往下扩散；菜单互链折叠、高入度公共页降噪，层内重心法减少连线交叉；没有可用流程边时回退网格并提示）、由页面链接派生的只读跳转连线。
  **画布操作**：空格 + 左键在任意位置拖拽平移（空白、节点、连线与页面内均可；松开空格后节点可拖、元素可选）；中键拖拽平移；Ctrl+滚轮缩放；普通滚轮平移；右下缩放坞（− / % / + / 适应视图）。
- **原型渲染**：每个节点内嵌 `sandbox` iframe 渲染 HTML 原型；支持元素选中、批注图钉、单页/总预览覆盖层；悬停标出可点击元素，无效跳转提示并高亮本页可交互区域，脚本跳到不存在页面时友好 404 后自动返回。
- **9 个 Host 工具**：打开/写入/读取/编排/风格/检查/设计系统/审计/批注，全部经 DSH 工具系统调用。
- **设计模式**：输入框左侧常驻「设计」入口或 `/design` 命令选择设计系统（内置 + 工作区自定义），选中即进入设计模式；风格锁定后代理生成的内容自动套用 token 与组件样式。
- **设计系统**：13 套内置风格（含 Gemini 风、DSH 风）、26 个交互模式、45 个独立动效、5 套独立装饰风格与 4 个页面模板；支持从 HTML/CSS/URL 反抽取、从 shadcn/AntD 主题导入、导出/导入品牌包。装饰风格只做纹理/构图/构件，颜色全部来自已锁定 token 风格的 `--ts-*` 变量，因此**需先锁定 token 风格**；可项目级锁定，也可在页面级用 `data-ts-as-<id>` 标记局部强调（每页最多一种）。
- **审计**：设计契约、可访问性、视觉回归、设计漂移、多尺寸截图评审。
- **导出与代码生成**：PNG/ZIP 导出，React/CSS/Tailwind/shadcn/AntD 及 iOS/Android/小程序规格导出。
- **主面板与悬浮球**：画布内嵌在 DSH 主面板，不抢输入框；右下角是一枚 `88×40` 的单色胶囊悬浮球（「对话 / 收起」，运行中与待处理只在球角点亮一个小状态点），可拖到画布任意位置（位置按浏览器记住，键盘方向键也能微调）；点开即在球旁边弹出/收起对话悬浮窗（不切走、不挤压画布），窗口可跟随悬浮球选边、**四条边与四个角都能拖动缩放**（像浏览器窗口；方向键同样可用），尺寸记住；浮窗按极简风排版：标题栏只在运行/待处理时显示状态，正文用 Markdown、工具行与思考过程，输入区是底栏而不是嵌套卡片；提问卡与工具授权卡都在可滚动的正文里作答，悬浮窗内仍可一键回完整对话。

## 环境要求

- DeepSeek Harness（Desktop 或 Web），需要 Host 工具与 Web 客户端能力；支持 `0.2.2-rc.5` 起的 0.2.x、`0.3.0-rc.1` 起的 0.3.x 与 `0.4.0-rc.1` 起的 0.4.x（见 `package.json` 的 `engines.dsh`；0.5.0 起未验证）。
- Node.js `^24.22.3 || >=26.13.1`（与 DSH 0.4.0-rc.1 的要求一致，见 `package.json` 的 `engines`）。
- 导出 PNG、审计截图、原型验证需要本机 Chrome/Edge；可用 `DSH_CANVAS_BROWSER` 指定浏览器路径。

## 安装

### 推荐：npm

在 DSH 的 **Plugins** > **Add plugin** 中填：

```text
dsh-lan-canvas
```

或让代理调用 `plugin_manager` 的 `install_bundle`，`target` 为同一包名。安装的是 npm 上的 `dsh-lan-canvas`，不会再撞旧名 `dsh-canvas` 的占位包。

> **建议使用 npm 官方源安装**：`dsh-lan-canvas` 发布在 <https://registry.npmjs.org/>。中国大陆的公共镜像（npmmirror 等）**尚未同步**到最新版本，用镜像安装可能装到旧版本，或报 `ETARGET` / `404` 找不到该版本。安装前把源切回官方源：
>
> ```bash
> npm config set registry https://registry.npmjs.org/   # 安装完成后可切回镜像
> ```
>
> 只在本次安装指定官方源：`npm install dsh-lan-canvas --registry https://registry.npmjs.org/`。让代理安装时，把 `install_bundle` 的 `registry` 参数设为 `https://registry.npmjs.org/`。

### 仓库 URL（开发/未发布时）

```text
https://github.com/lanlan0811/dsh-lan-canvas
```

DSH 会以 git 依赖安装仓库里的 `package.json`、`cordis.patch.yml` 和已提交的 `dist/`。

### Release tarball

每次发布都会在 GitHub Release 附 `dsh-lan-canvas-<版本>.tgz`，可直接用资产 URL 或本地文件安装。

### 本地目录（开发）

**Plugins** > **Add plugin** 选择本仓库绝对目录，或 `install_bundle` 的目标填目录路径。目录安装是 link，改完代码需重启 DSH 生效。

### 不要安装旧的裸包名

npm 公共仓库里的 `dsh-canvas@0.0.1` 是**他人保留的占位包**（只有 `package.json`/`README.md`，没有 `cordis.patch.yml`）。本项目已迁移到 `dsh-lan-canvas`；如果只填旧名 `dsh-canvas`，DSH 会装到占位包并报：

```text
failed to read overlay ... node_modules\dsh-canvas\cordis.patch.yml: ENOENT
```

装错了先移除，再按上面的 npm 名 / 仓库 URL / tarball 重装；详细步骤见 [docs/INSTALL.md](docs/INSTALL.md)。

### 从旧包名 `dsh-canvas` 升级

1.1.0 把包名改为 `dsh-lan-canvas` 后，bundle 行名也随之变化。已有安装如果仍以
`dsh-canvas` 为依赖 key，DSH 会解析不到新行，表现为**左侧栏「画布」消失、`/design`
不出现**。升级时执行一次迁移，然后重启 DSH：

```bash
npm run migrate-profile -- --profile "C:\Users\<你>\.dsh\profiles\desktop"
```

或重新安装 `dsh-lan-canvas` 并移除旧的 `dsh-canvas`。迁移只改 profile 的依赖 key /
bundle 列表，不动工作区 `.dsh-canvas/` 数据。详见 [docs/INSTALL.md](docs/INSTALL.md)。

安装后在 **Plugins** 页面确认：

- 插件标题「画布」/「Canvas」与图标显示正常；
- 详情页展示 [docs/DETAIL.md](docs/DETAIL.md) 的内容；
- 新会话中出现 9 个 `dsh_canvas_*` 工具与 `dsh-canvas` 技能。

## 配置

`cordis.patch.yml` 插入一行；`id` 是内部行 key，`name` 是 npm 包名：

```yaml
- insert:
    - id: dsh-canvas
      name: dsh-lan-canvas
      config:
        port: 43117
        openBrowser: never
```

| 字段 | 含义 | 取值 |
|---|---|---|
| `port` | 画布服务优先端口 | 1024–65535，默认 43117；被占用时自动递增/回退随机端口 |
| `openBrowser` | 打开画布时是否拉起系统浏览器 | `never`（默认，主面板 iframe）或 `system` |

非法配置会让插件激活失败并在 Plugins 页显示原因。

## 工具

| 工具 | 作用 |
|---|---|
| `dsh_canvas_open` | 启动/复用画布服务，返回带凭证的 URL（主面板已内嵌，提示用户点左侧栏「画布」） |
| `dsh_canvas_upsert_page` | 新增/更新页面节点与 HTML 原型 |
| `dsh_canvas_get_state` | 读取项目、节点、连线、风格、选中项与画布 URL |
| `dsh_canvas_arrange` | 删除/复制页面节点、添加/取消页面连线 |
| `dsh_canvas_style` | 列出/读取/锁定设计风格，取模板/交互/动效骨架，查看与锁定装饰风格（`action=art`），或导出生产代码；`free` 表示不锁定 |
| `dsh_canvas_check_style` | 只读检查页面是否符合当前风格 |
| `dsh_canvas_design_system` | 设计系统创建/反抽取/导入/导出/删除 |
| `dsh_canvas_audit` | 设计契约、可访问性、视觉基线/回归/漂移、多尺寸截图评审；`action=clean` 清理审计产物（默认预览） |
| `dsh_canvas_comments` | 画布批注：列出/解决/重开/删除 |

工具名是 API 稳定标识，不随 npm 包名变化；参数/返回结构以 Host 注册的 schema 为准。所有路径参数受工作区边界约束。

## 设计模式

1. 点输入框左侧常驻的「设计」chip（点开即选设计系统），或输入 `/design` 回车；
2. 选「自由探索」或一套风格（内置或工作区自定义）；**选中即进入设计模式**，不会切走对话；
3. 风格锁定到 `.dsh-canvas/project.json`，chip 变成「设计 · 风格名」；
4. 发送需求，画布面板自动打开，代理生成的页面自动套用该风格；
5. 画布悬浮球显示代理运行态/待处理，可拖到画布任意位置；点击在球旁边弹出/收起对话悬浮窗（不切走、不挤压画布），窗口四周/四角都可拖动缩放；需要完整对话时用悬浮窗右上角的「在完整对话中打开」；
6. 退出：chip 菜单「退出设计模式」，或画布工具条「退出设计模式」。

## 数据与目录

只读写当前工作区：

```text
.dsh-canvas/
├── project.json        # 节点/连线/视口/风格/实测内容高度缓存
├── pages/*.html        # 页面原型
├── selection.json      # 当前选中
├── url.txt             # 最近一次画布地址
├── library/            # 工作区自定义设计系统/品牌包
├── exports/            # PNG/ZIP/代码生成/审计截图产物
└── audit/              # 视觉基线、漂移快照、评审报告（dsh_canvas_audit action=clean 清理）
```

不读取旧 Tianshu 数据目录；卸载插件不会删除工作区数据。

## 安全与隐私

- 画布服务只绑定 `127.0.0.1`，优先端口 43117；非本机请求拒绝。
- URL 凭证只经 fragment 交付，页面存入 `sessionStorage`，API 请求用 `Authorization: Bearer`；同源时也写 HttpOnly cookie。
- 页面 iframe 的 `GET /page/*` 支持 `secret` 查询参数（仅此路径），响应带 `Referrer-Policy: no-referrer`；页面在 `sandbox` 中渲染，CSP 限制外链。
- 所有工作区写入经过路径边界检查（拒绝符号链接/目录联接逃逸）。
- 不发送遥测；不访问工作区外文件。
- 发现安全问题请走私密漏洞报告，见 [SECURITY.md](SECURITY.md)（不要用公开 Issue）。

## 开发

```bash
npm ci
npm run typecheck      # Host + Web 类型检查
npm run build          # dist/index.mjs、dist/client.js、dist/web、dist/design
npm test               # 全量测试（含真实浏览器 E2E）
npm run verify         # typecheck + build + notices + test
npm run check:bundle   # 清单/patch/locale/icon/SKILL/9 工具 + 技能 + 4 路由
npm run check:pack     # npm pack 真实发行清单（含 cordis.patch.yml，不得含 .map）
npm run verify:codegen # 代码生成快照
npm run verify:prototypes  # 真实浏览器评审：32 个原型 + 3 个方向 × 2 示例 = 38 个任务，每个出 1440/768/390 三张截图
node scripts/benchmark-canvas-pan.mjs  # 可选：30 页 / 10% 缩放平移基准（Issue #11 前后对比，写入 .tmp/）
```

要求：CI 全绿；只在 `main` 分支提交；中文提交信息；发布前更新 `release/release-<版本>.md`。**npm 包统一在本机发布**：先执行 `npm publish --access public --ignore-scripts`，再推送 tag；`release.yml` 会校验该版本已存在于 npm，随后创建 GitHub Release 并附带 `.tgz`（不再由 workflow 执行 `npm publish`）。

## 目录结构

```text
src/
├── dsh/            # Host bundle：apply、9 工具桥、技能、/dsh-canvas/* 路由
├── server.ts       # 本地画布服务、认证、SSE、静态资源
├── tools.ts        # 领域工具实现
├── project.ts      # 项目/页面/节点/连线/选区/批注
├── design*.ts      # 风格、设计系统、代码生成
├── audit/          # 契约/可访问性/视觉/评审
└── export.ts       # PNG/ZIP 导出
client/src/         # DSH Web 客户端：主面板、侧栏入口、chip、悬浮球
web/src/            # 画布 SPA（React Flow）
skills/SKILL.md     # dsh-canvas 技能
design-systems/     # 内置原型/方向/组件/图标
scripts/            # 构建、校验、发布门禁
test/               # 单元/契约/E2E
```

## 故障排查

- **安装报 `cordis.patch.yml: ENOENT`**：装到了 npm 旧名占位包。移除后改装 `dsh-lan-canvas`（或仓库 URL/tarball），见 [docs/INSTALL.md](docs/INSTALL.md)。
- **装到旧版本 / 报 `ETARGET`、`No matching version found`**：用的是未同步的国内镜像源。切官方源（`npm config set registry https://registry.npmjs.org/`）后重装，见上文「推荐：npm」。
- **画布显示授权错误 / `project 404`**：先刷新画布（工具条刷新或 Ctrl+F5）；仍不行重启 DSH。1.0.2+ 已支持 Bearer 与凭证失效自愈。
- **导出/审计提示找不到浏览器**：设置 `DSH_CANVAS_BROWSER` 指向 Chrome/Edge，或安装浏览器后重试。
- **端口被占用**：服务会自动递增/回退随机端口；也可在 `cordis.patch.yml` 改 `port`。
- **插件激活失败**：看 DSH 日志与 `npm run check:bundle`、`npm run check:pack`。

## 相关文档

- [docs/INSTALL.md](docs/INSTALL.md) — 安装、恢复、自检
- [docs/DETAIL.md](docs/DETAIL.md) — 架构、数据、安全、工具细节
- [SECURITY.md](SECURITY.md) — 安全策略与漏洞报告方式
- [skills/SKILL.md](skills/SKILL.md) — 代理使用画布的技能说明
- [release/](release/) — 版本发布说明
- [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) — 第三方组件清单

## 许可

Apache-2.0，见 [LICENSE](LICENSE)。第三方组件许可见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
