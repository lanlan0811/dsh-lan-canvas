# dsh-lan-canvas v1.2.2

> 2026-12-05 · Apache-2.0

修复 [Issue #12](https://github.com/lanlan0811/dsh-lan-canvas/issues/12)：不同页面内容高度不一致时，
点击「自动排布」后页面相互堆叠。原因是排布只使用设备设计高度，而画布实际渲染高度是
`max(设计高度, 实测内容高度)`；长内容页会越过下一行的起点。

## 问题复现

- 7 个页面声明为 800×600，内容高度交替 300/1400。
- 1.2.1 点击自动排布后，行坐标按 600 计算：`0 / 740 / 1480`；实际页面高 1402，
  第二行从 740 开始，与第一行重叠。
- 修复后行坐标按实测高度计算：`0 / 1542 / 3084`，真实 DOM 两两不重叠。

## 修复

- `layoutNodes` 接受浏览器上报的页面实测高度，行高取
  `max(node.height, 请求高度 ?? 缓存高度 ?? 0)`；列宽仍按设计宽度计算。
- 实测高度写入 `project.json` 的可选缓存 `pageHeights`，与坐标在同一次原子提交中落盘；
  页面 HTML、宽度或高度变化时自动失效，删除页面时清理，复制页面时继承。
- 画布端点击自动排布时发送当前测量值；刷新后先用缓存高度显示，避免首帧按设计高度跳动。
- 缓存只用于排布，不改变节点结构、工具 schema 或路由；旧版本会忽略该字段，删除后下次
  排布会重新测量。

## 兼容性与边界

- 9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、页面节点字段、CSP 与认证均不变。
- `project.json.pageHeights` 是可选缓存，不参与 AI 工具数据结构；旧版本降级不会损坏项目。
- 从未实测过、且没有历史缓存的页面仍退回设计高度；正常打开画布时适应视图会加载全部页面，
  用户显式排布一次后缓存覆盖后续会话。该边界不影响 Issue #12 的复现场景。
- 排布请求最多 1000 条高度，校验有限正数并封顶 100000；非法条目忽略，类型错误/超量返回 400。
- 不新增运行期依赖；发行包仍不含 `.map`。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/index.mjs`、`dist/web` 已更新 |
| 第三方声明 | `npm run notices` | 无变更 |
| 全量测试 | `npm test` | 337 通过 / 0 失败 / 0 跳过（含新增回归） |
| 高度排布 HTTP 回归 | `test/layout-content-height.test.mjs` | 通过：实测高度、缓存失效、幂等、非法输入 |
| 重叠 E2E | `test/layout-overlap.e2e.test.mjs` | 通过：首次排布与聚焦重开均不重叠 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：无 `.map`，含 `cordis.patch.yml` |
| 代码生成 | `npm run verify:codegen` | 通过 |
| 原型评审 | `npm run verify:prototypes -- --out .tmp/release-1.2.2-prototypes` | 通过 |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.2.2 tag 触发，附 `dsh-lan-canvas-1.2.2.tgz` |
