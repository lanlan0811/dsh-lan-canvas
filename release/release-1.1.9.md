# dsh-lan-canvas v1.1.9

> 2026-12-02 · Apache-2.0

画布内直接对话 + 审计产物清理入口。9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、
`dsh-canvas` 技能与 `.dsh-canvas/` 数据格式保持不变。

## 画布内对话（Issue #12）

- 画布左下角悬浮球**不再切回对话主面板**：点它开/收左侧「画布对话」面板，直接在当前会话里继续对话。
- 面板内可以发送消息（Enter 发送、Shift+Enter 换行、发送中本地回显）、停止当前轮次，并实时查看当前会话的
  用户 / 助手 / 工具 / 错误消息（助手流式输出随快照刷新）。
- 宽屏为 360px 左停靠、画布同步收窄；≤900px 改为整屏浮层。展开状态记在浏览器本地，刷新后保持。
- 「在完整对话中打开」保留为面板内的次要入口；没有打开的会话或宿主对话服务暂不可用时降级成可读提示，
  不阻塞画布、不重试破坏会话。
- 只支持文本消息；附件、`@` 引用等仍在完整对话里完成。

## 审计产物清理（Issue #10）

- `dsh_canvas_audit` 新增 `action=clean`，清理 `.dsh-canvas/audit/review/` 截图、`snapshot.json`
  与 `.dsh-canvas/exports/audit/` 契约产物，解决长期使用后审计目录持续累积的问题。
- 默认 `dry_run` 只预览（条目与体积），确认后传 `dry_run=false` 才真正删除；
  `keep_latest`（每个页面保留最新 N 份 review）、`max_age_days`、`max_total_mb` 可组合收窄范围。
- 视觉基线默认不在清理范围，需要显式 `scope=baseline`；删除前按真实路径复核，不跟随符号链接 / 目录联接，
  单项失败如实报告，不回显绝对路径。

## 兼容性

- 工具名、路由、SSE、项目数据格式、CSP 与客户端 `require('react')` 约束不变；`dsh_canvas_audit`
  只在 schema 上追加可选参数。
- 不新增运行期依赖；发行包仍不含 `.map`。
- 行为变化：悬浮球原先的「一键回对话」被移除，完整对话入口移到画布对话面板右上角。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/{index.mjs,client.js}`、`dist/web/*` 已重建 |
| 第三方声明 | `npm run notices` | 37 个组件，无变更 |
| 全量测试 | `npm test` | 334 通过 / 0 失败 / 0 跳过（含真实浏览器 E2E） |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：157 个文件，无 `.map` |
| 代码生成 | `npm run verify:codegen` | 通过（正向编译 2 项、反向拒绝 4 项） |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿（含 38 个原型真实浏览器评审） |

回归重点：Issue #10 的 `clean` 行为与边界用例、Issue #12 的画布内对话 E2E（开合 / 发送 / 停止 /
Chat 渲染 / 完整对话入口 / 无会话降级）全部纳入 `npm test`。
