# dsh-lan-canvas v1.2.1

> 2026-12-05 · Apache-2.0

修复 [Issue #11](https://github.com/lanlan0811/dsh-lan-canvas/issues/11)：30 个页面缩到最小（10%）后，
拖拽/平移整个画布卡顿。根因是网格层每帧修改 `background-position`，在 30 个 iframe 同时可见时
反复重绘整屏点阵；1.2.1 把网格改为「一次栅格化、平移只移动合成层」，同机基准 p95 帧间隔
16.9ms → 10.8ms（-36%），页面内容与交互保持不变。

## 问题复现

- 30 个页面，全部缩到画布最小缩放 10%，用滚轮/中键拖拽平移整个画布。
- 1.2.0：拖拽时明显掉帧；页面越多、越低缩放越明显。
- 页面内容本身、选中与视口保存都正常，问题只在平移的渲染开销。

## 根因

`web/src/GridLayer.tsx` 旧实现把视口坐标写进 `.grid-layer` 的 `background-position`：

- 每一帧平移都会改变 `background-position`，浏览器只能重绘整屏点阵背景；
- 低缩放时 30 个页面 iframe 同时进入视口，绘制预算本来就紧，整屏背景重绘直接把帧预算吃满；
- 对照测量：把网格层完全隐藏后平移耗时大幅下降；只把「平移网格」改成合成位移就已接近该水平。
- React Flow 节点在平移时不会重渲染；视口保存已有 500ms 去抖，均不是主因。

## 修复

- 网格点阵画在内层 tile 上，tile 只栅格化一次；平移时只更新 `transform: translate3d(...)`，
  由合成层完成位移，不再触发 repaint。
- tile 尺寸为「视口 + 2 × 网格步长」，偏移取模到 `(-step, 0]`；与旧 `background-position`
  的相位只差 step 的整数倍，点距与起点保持一致。
- 低缩放步长翻倍规则不变（屏幕点距不小于 16px）。
- 平移恢复为 `translate3d` 后仍使用 `will-change: transform`，避免浏览器把 tile 当成普通绘制元素。
- 不移除 iframe、不做低缩放占位；30 个页面在 10% 下仍渲染真实内容。

## 性能基准

同机、同场景前后对比（脚本可复测）：

```bash
node scripts/benchmark-canvas-pan.mjs --pages=30 --zoom=0.1 --rounds=5 --out=.tmp/pan-1.2.1.json
```

场景：1600×1000、30 个桌面页面、10% 缩放、每轮 120 帧平移；丢弃首轮暖机，取 5 轮中位数。
浏览器为 headless Edge，带 `--disable-frame-rate-limit --disable-gpu-vsync`，用于放大渲染成本差异；
这是同机相对对比，不代表任何机器的绝对 FPS。

| 指标 | 1.2.0 | 1.2.1 | 变化 |
|---|---|---|---|
| 平均帧间隔 | 10.93ms | 7.80ms | **-28.6%** |
| p50 帧间隔 | 10.80ms | 7.20ms | **-33.3%** |
| p95 帧间隔 | 16.90ms | 10.80ms | **-36.1%** |
| 最大帧间隔 | 29.90ms | 13.90ms | **-53.5%** |
| >50ms 帧数 | 0 | 0 | — |

## 兼容性与边界

- 9 个 `dsh_canvas_*` 工具、4 条 `/dsh-canvas/*` 路由、`.dsh-canvas/` 数据格式、CSP、认证与
  sandbox 均不变；仅 Web 客户端渲染层变化，`dist/index.mjs`、`dist/client.js` 无改动。
- 不新增运行期依赖；发行包仍不含 `.map`。
- 网格颜色、点距、层叠顺序与导出/审计截图一致；10% 与常规缩放截图中点阵正常。
- 帧率仍受浏览器、GPU、页面自身复杂度影响；基准数据用于确认本次改动的方向与幅度，不承诺固定 FPS。
- 低缩放时页面内容仍完整渲染，元素级选中需要放大到可点击的尺寸；页面级选中、平移、缩放、预览不受影响。

## 验收

| 项 | 命令/方式 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | 通过 |
| 构建 | `npm run build` | 通过；`dist/web` 已重建 |
| 第三方声明 | `npm run notices` | 无变更 |
| 全量测试 | `npm test` | 335 通过 / 0 失败 / 0 跳过（含新增低缩放平移 E2E） |
| 低缩放平移 E2E | `test/canvas-pan.e2e.test.mjs` | 30 页 / 10% 下平移只改网格 transform，iframe 全部可见，页面选中正常 |
| Bundle 自检 | `npm run check:bundle` | 通过：9 工具 + 技能 + 4 路由 |
| 发行清单 | `npm run check:pack` | 通过：无 `.map`，含 `cordis.patch.yml` |
| 代码生成 | `npm run verify:codegen` | 通过 |
| 原型评审 | `npm run verify:prototypes -- --out .tmp/release-1.2.1-prototypes` | 通过 |
| 性能基准 | 上表脚本 | p95 16.90ms → 10.80ms（-36.1%） |
| CI | `.github/workflows/ci.yml` | 同提交 main push 全绿 |
| 发布 | `.github/workflows/release.yml` | v1.2.1 tag 触发，附 `dsh-lan-canvas-1.2.1.tgz` |
