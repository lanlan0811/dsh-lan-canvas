# 画布（dsh-lan-canvas）

无限画布设计工作台。把前端原型写入一块可平移缩放的画布，锁定项目级设计风格，
在 DSH 主面板里查看与迭代；支持 `/design` 设计模式、元素批注、设计审计、
PNG/ZIP 导出与生产代码生成。

由 **Tianshu-Canvas**（`tianshu-canvas@0.9.5`，天枢 TPI 插件）移植为 DSH bundle；
1.1.8 起画布前端 UI 同步 Tianshu-Canvas 1.1.1（commit 47bac2f）的极简风，DSH 专属能力保留。
项目/npm 包名是 `dsh-lan-canvas`（npm 同名）；客户端 bundle 的模块工厂 id 必须等于 npm 包名；面板/槽位 key、
面板 key、`/dsh-canvas/*` 路由、`dsh_canvas_*` 工具与 `dsh-canvas` 技能名是内部稳定标识。

## 安装后你会看到

- 左侧栏多一个「画布」入口，点开是主面板整页画布；
- 新会话里多出 9 个 `dsh_canvas_*` 工具与 `dsh-canvas` 技能；
- 输入框左侧常驻「设计」入口：未进入时点开选设计系统，进入后显示「设计 · 风格名」；
- `/design` 命令弹出设计风格选择器（与 chip 等价，行为不变）。

## 画布交互

- 顶栏：页面列表开关、自动排布、总预览、品牌标与导出；缩放位于右下缩放坞，设计风格锁定显示在左栏底部；没有页面时导出禁用。
- 画布容器让出 48px 顶栏与 232px 侧栏；窄屏侧栏为浮层、检查器为底部抽屉；小地图与常驻提示条按新版 UI 移除，快捷键只在空态展示。
- 选中页面节点后，悬浮工具栏提供**预览此页**、重命名、复制、删除；右侧 320px 检查器展示页面/元素、xpath、复制修改请求与元素批注；预览层支持页面下拉、网页/平板/手机/自定义设备与缩放。
- 页面内 `<a href>` / `<a data-nav>` 的可解析跳转会在画布上派生为只读虚线箭头；派生连线不写入 `project.json`，手动连线优先，新增/删除页面或改 HTML/标题后自动更新。
- 悬停可点击元素时探针加单色描边；点击指向不存在页面的链接、外链或脚本跳到不存在页时，画布 toast 提示并标出本页可点击元素。脚本 404 会落到友好提示页并通知父画布自动返回原页面（10 秒内最多 3 次，防循环）。

## 设计模式

1. 点输入框左侧「设计」chip（或输入 `/design` 回车），选择「自由探索」或一套内置/自定义风格。
2. 选中即进入设计模式（不切走对话），chip 显示「设计 · 风格名」。
3. 发送需求后，画布面板自动打开（主面板切到「画布」）。
4. 画布左下角的悬浮球显示代理运行态/待处理请求，点击在画布内展开/收起对话：可直接发送、停止并看到当前会话的消息，不切走画布；面板内的「在完整对话中打开」才切回对话主面板。
5. 退出：chip 菜单「退出设计模式」，或画布工具条「退出设计模式」。

风格会锁定到工作区的 `.dsh-canvas/project.json`；「自由探索」表示不锁定（`free`）。
设计模式本身是进程内会话状态，刷新页面或重进会话后由客户端重新同步。

## 工具

| 工具 | 用途 |
|---|---|
| `dsh_canvas_open` | 启动/复用本工作区画布服务，返回画布 URL |
| `dsh_canvas_upsert_page` | 新增或更新页面（HTML / 标题 / 位置 / 尺寸；可选资源内联） |
| `dsh_canvas_get_state` | 读取页面、连线、当前选中项、简报与画布 URL |
| `dsh_canvas_arrange` | 删除/复制页面、连线/取消连线 |
| `dsh_canvas_style` | 列出/查看/锁定/切换风格，取模板、交互骨架，或导出生产代码 |
| `dsh_canvas_check_style` | 只读检查页面是否符合当前风格 |
| `dsh_canvas_design_system` | 自定义设计系统：创建/查看/删除、反抽取、仓库主题导入、品牌包 |
| `dsh_canvas_audit` | 设计契约、可访问性、视觉回归、设计漂移、截图评审与审计产物清理 |
| `dsh_canvas_comments` | 读取/处理画布元素批注 |

## 数据与安全

- 项目数据只写工作区的 `.dsh-canvas/`（`project.json`、`pages/*.html`、`library/`、`exports/`、`audit/`）；
  不读旧版 Tianshu 数据目录。
- 画布服务只绑定 `127.0.0.1`，优先端口 43117（占用时自动递增/回退随机端口）；
  画布 URL 的 `#secret` 只经 fragment 交付，页面保存到 `sessionStorage` 并用
  `Authorization: Bearer` 访问 API；页面 iframe 的 GET `/page/*` 支持 `secret`
  查询参数（仅此路径），响应带 `Referrer-Policy: no-referrer`。
- DSH 侧 4 条路由（`/dsh-canvas/*`）通过 `ctx.inject(['webServer'])` 等服务就绪后注册，全部经 `ctx.connection` 的 Host/Origin 检查与浏览器认证；工具/技能不依赖 webServer，先注册。
- 所有文件读写经 `src/paths.ts` 的边界校验：工作区内路径拒绝越界、符号链接与目录联接。
- 审计产物（review 截图、drift 快照、`exports/audit` 契约产物）可用 `dsh_canvas_audit action=clean` 显式清理：
  默认 `dry_run` 只预览，`dry_run=false` 才删除；可用 `keep_latest` / `max_age_days` / `max_total_mb` 收窄范围。
  视觉基线默认不在清理范围，需显式 `scope=baseline`；删除前按真实路径复核，不跟随符号链接。
- 工具错误经 `reportError` 脱敏，不泄露绝对路径与 URL 凭证；插件运行期不依赖任何 `@deepseek-ai/*` 包。

## 已知边界

- 主面板画布用 iframe 承载独立 SPA，切换面板会重载 iframe；视口/选中/批注由 `project.json` 恢复。
- 窄屏为适配布局：侧栏浮层、检查器底部抽屉；拖拽与连线仍以鼠标为主，未针对触屏重做。小地图已按新版 UI 移除，定位页面使用页面列表与适应视图。
- 设计模式状态是进程内状态，不写入会话日志；DSH 重启后需重新开启（风格仍锁定在项目文件里）。
- 若宿主阻止 iframe 嵌入，可在插件配置里设 `openBrowser: system`，改用系统浏览器打开。
- 画布内对话读宿主 `sessions` / `uiConversation` 的运行时服务：宽屏为 360px 左停靠面板，窄屏（≤900px）改为整屏浮层；
  只支持文本消息（附件、@ 引用等仍在完整对话里操作），宿主服务不可用时降级为可读提示，不阻塞画布。
