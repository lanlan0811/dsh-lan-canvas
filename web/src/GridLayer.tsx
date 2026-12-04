/**
 * 自绘网格层（替代 React Flow 的 <Background>，与 Trae SOLO 的做法一致）。
 *
 * 性能（Issue #11）：点阵只栅格化一次，平移时只移动合成分层。
 * 旧实现每帧改 `background-position`，会让整屏点阵背景重新绘制；30 个页面缩到
 * 10% 时所有 iframe 同时可见，逐帧全屏重绘直接吃掉帧预算，表现为拖拽发卡。
 *
 * 做法：
 *  - 外层只负责裁剪与底色；
 *  - 内层 tile 画一次点阵，尺寸为「视口 + 2×step」，留出取模位移的余量；
 *  - 偏移取模到 (-step, 0]，与旧 background-position 的相位一致（只差 step 的整数倍），
 *    视觉上点距与起点不变；
 *  - 平移只改 transform，浏览器可在合成层完成，不再触发 repaint。
 *
 * 缩得太小时把网格步长翻倍，保持屏幕上的点距不小于 16px，避免低缩放下变成噪声。
 */
import { useViewport } from '@xyflow/react'
import { GRID_MIN_SCREEN_STEP, GRID_STEP } from './canvasConfig'

export function GridLayer() {
  const { x, y, zoom } = useViewport()
  let step = GRID_STEP * zoom
  while (step > 0 && step < GRID_MIN_SCREEN_STEP) step *= 2
  // JS 的 % 对负数返回负值；先归一化到 [0, step)，再减一个 step，
  // 让偏移始终落在 (-step, 0]，tile 向左上多留的 2×step 足以覆盖视口。
  const offsetX = ((x % step) + step) % step - step
  const offsetY = ((y % step) + step) % step - step
  return (
    <div className="grid-layer" aria-hidden="true">
      <div
        className="grid-layer__dots"
        style={{
          ['--grid-step' as string]: `${step}px`,
          backgroundSize: `${step}px ${step}px`,
          transform: `translate3d(${offsetX}px, ${offsetY}px, 0)`,
        }}
      />
    </div>
  )
}
