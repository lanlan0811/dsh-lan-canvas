# dsh-lan-canvas 官网（official-website）

静态三页站，无框架、无 CDN：直接打开 `index.html` 就能看。要发布时跑一遍构建
`npm run site:build`，它会把本目录复制成 `dist-site/`，并按 GitHub Releases 重写更新日志与版本号。

## 页面

| 文件 | 内容 |
|---|---|
| `index.html` | 首页：主张、数字证据、三步工作流、画布能力示意、设计系统与审计、导出表、安装 CTA |
| `install.html` | 安装与上手：环境要求、四条安装路径、装完自检、设计模式用法、旧包名迁移、FAQ、安全边界 |
| `changelog.html` | 更新日志：构建期从 GitHub Releases（离线时回退 `release/*.md`）生成，详情 + 归档 |

## 结构

```text
official-website/
  index.html
  install.html
  changelog.html
  assets/
    icon.svg              品牌图标（同时作为 favicon）
    css/tokens.css        设计 token（由画布设计系统导出，勿手改）
    css/components.css    ts-* 组件样式（同上）
    css/site.css          本站版式与响应式
    js/site.js            手机导航、复制、入视口渐显、首屏光晕跟随、按钮按压反馈
```

构建脚本在仓库根的 `scripts/build-official-site.mjs`，产物 `dist-site/` 已被 `.gitignore` 忽略（Pages 上传的就是它）。

## 本地预览

直接双击 `index.html`，或起一个静态服务器（避免个别浏览器对 `file://` 的剪贴板限制）：

```powershell
cd official-website
python -m http.server 8080
# 打开 http://127.0.0.1:8080
```

`site.js` 用 `document.execCommand('copy')` 作为 `navigator.clipboard` 的回退，所以 `file://` 下复制按钮也能工作。

## 部署

推送到 `main`（改动命中 `official-website/**`、`release/**` 或构建脚本）、发布 GitHub Release，
都会触发 `.github/workflows/pages.yml`：先构建 `dist-site/`，再把它作为站点根通过 artifact 发布，不新建分支。
首次使用需在仓库 Settings → Pages 把 Source 选为 **GitHub Actions**。
站点地址：`https://<owner>.github.io/dsh-lan-canvas/`。

其他静态托管一样：跑 `npm run site:build`，把 `dist-site/` 整个上传，入口 `index.html`。
站内链接均为相对路径，部署在 `/<仓库名>/` 子路径下也能正常工作。

## 发布数据如何自动同步

`scripts/build-official-site.mjs`（`npm run site:build`）在构建期做三件事：

1. **更新日志**：拉取 GitHub Releases（最多 100 条，带 `GITHUB_TOKEN` 免限流），并与仓库
   `release/release-<版本>.md` 合并（同名标签以 API 为准）；最新 6 个版本展开成详情，其余 18 个压成归档行。
2. **版本号**：把页面里带 `data-site-version` / `data-site-version-short` 的元素改写成最新标签，
   页脚、顶栏、更新日志标题、安装页 tarball 文件名与下载地址一起跟着变。
3. **失败即停**：没有发布数据、或 `changelog.html` 里的 `<!--AUTO:RELEASES-->` / `<!--AUTO:OLDER-->`
   标记缺失时直接退出非零，不会把半成品发上线。

没有网络或 API 失败时自动回退到 `release/` 目录，所以本地也能预览到完整更新日志。
归档区只列最新 18 条，更早的版本给出去 GitHub 的入口与总条数。

## 设计系统

视觉锁定画布项目的 **Gemini 风（`deepmind-gemini`）**：

- `tokens.css` / `components.css` 由画布 `dsh_canvas_style` 的注入产物导出，与画布上看到的页面同源，**不要手改这两个文件**；要换风格请回画布切换后重新导出。
- 页面只用 `var(--ts-*)` 变量与 `ts-*` 组件类；`site.css` 只负责版式、响应式与少量自绘装饰。
- 小字号辅助文字用 `--site-text-soft`（muted 与 secondary 的混合色），保证纯白底上 4.5:1 对比度。
- 全部图标是内联 SVG，没有字体图标、没有 emoji。

## 验收记录

- 三种尺寸（1440 / 768 / 390）截图核对，无横向溢出。
- `dsh_canvas_check_style` 三页均 0 命中；`dsh_canvas_audit action=contract` 100% / 90%→已修至 0 lint；`a11y` 0 error 0 warning。
- 站内链接、锚点、本地资源与外链（无 CDN）由脚本逐条核对通过。

## 改稿约定

- 文案与事实以仓库 `docs/DETAIL.md`、`docs/INSTALL.md` 和 `release/*.md` 为准；新增数字前先核实。
- 画布上的预览副本（`.dsh-canvas/pages/site-*.html`）是本站源码的「去外链 + 内联 CSS/JS」版本，仅用于画布审阅；正式交付以本目录文件为准。
