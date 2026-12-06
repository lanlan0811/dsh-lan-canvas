/**
 * 画布面板内浮层几何：悬浮球位置、画布对话窗的位置与尺寸。
 *
 * 坐标统一用「相对 .dshc-stage 的 left / bottom（px）」表达，与 CSS absolute 定位一致：
 *  - 球贴着底部时，画布高度变化（侧栏开合、窗口缩放）不会把它推离底部；
 *  - 对话窗以球为锚点选边（上 / 右 / 左 / 下），并始终被夹在画布内，不盖住球。
 *
 * 这里全部是纯函数 + 存储读写，不碰 DOM，便于按确定坐标做浏览器 E2E 断言。
 */

export interface StageSize {
  width: number
  height: number
}

/** 相对 stage 的左下角偏移（px）。 */
export interface BallBox {
  left: number
  bottom: number
}

export interface ChatSize {
  width: number
  height: number
}

export interface ChatBox extends ChatSize {
  left: number
  bottom: number
}

export type ChatSide = 'above' | 'right' | 'left' | 'below'

export const BALL_SIZE = 40
export const BALL_MARGIN = 8
export const CHAT_MARGIN = 14
export const CHAT_GAP = 12
export const CHAT_MIN_WIDTH = 320
export const CHAT_MIN_HEIGHT = 240
/** 空间极度受限时允许压到的地板值；再小就没有可读性了。 */
export const CHAT_FLOOR_HEIGHT = 160
export const CHAT_DEFAULT_WIDTH = 440
export const CHAT_DEFAULT_HEIGHT = 300

export const BALL_STORAGE_KEY = 'dsh-canvas:ball-pos'
export const CHAT_SIZE_STORAGE_KEY = 'dsh-canvas:chat-size'

/** 默认贴左下角（与 1.3.1 的视觉一致）。 */
export const DEFAULT_BALL: BallBox = { left: 14, bottom: 14 }

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  const upper = Math.max(min, max)
  return Math.min(Math.max(value, min), upper)
}

/** 球必须完整留在画布内，距边 8px。 */
export function clampBall(ball: BallBox, stage: StageSize): BallBox {
  const maxLeft = Math.max(BALL_MARGIN, stage.width - BALL_SIZE - BALL_MARGIN)
  const maxBottom = Math.max(BALL_MARGIN, stage.height - BALL_SIZE - BALL_MARGIN)
  return {
    left: Math.round(clamp(ball.left, BALL_MARGIN, maxLeft)),
    bottom: Math.round(clamp(ball.bottom, BALL_MARGIN, maxBottom)),
  }
}

export interface SizeLimits {
  minWidth: number
  maxWidth: number
  minHeight: number
  maxHeight: number
}

export function chatSizeLimits(stage: StageSize): SizeLimits {
  const maxWidth = Math.max(220, stage.width - CHAT_MARGIN * 2)
  const maxHeight = Math.max(CHAT_FLOOR_HEIGHT, stage.height - CHAT_MARGIN * 2)
  return {
    minWidth: Math.min(CHAT_MIN_WIDTH, maxWidth),
    maxWidth,
    minHeight: Math.min(CHAT_MIN_HEIGHT, maxHeight),
    maxHeight,
  }
}

export function clampChatSize(size: ChatSize, stage: StageSize): ChatSize {
  const limits = chatSizeLimits(stage)
  return {
    width: Math.round(clamp(size.width, limits.minWidth, limits.maxWidth)),
    height: Math.round(clamp(size.height, limits.minHeight, limits.maxHeight)),
  }
}

/** 首次打开：440×300；画布很小时按可用空间收缩。 */
export function defaultChatSize(stage: StageSize): ChatSize {
  return clampChatSize({ width: CHAT_DEFAULT_WIDTH, height: CHAT_DEFAULT_HEIGHT }, stage)
}

/** 球四向还能放多高的窗口（已扣掉边距与间隙）。 */
export function chatSpace(stage: StageSize, ball: BallBox): Record<ChatSide, number> {
  const ballTop = stage.height - ball.bottom - BALL_SIZE
  return {
    above: ballTop - CHAT_GAP - CHAT_MARGIN,
    right: stage.width - (ball.left + BALL_SIZE) - CHAT_GAP - CHAT_MARGIN,
    left: ball.left - CHAT_GAP - CHAT_MARGIN,
    below: ball.bottom - BALL_SIZE - CHAT_GAP - CHAT_MARGIN,
  }
}

/**
 * 选边：优先球的正上方（与 1.2.0 起的观感一致），放不下就依次退到右、左、下；
 * 四边都放不下时选可用面积最大的一侧，由 placeChat 压缩尺寸。
 */
export function chooseChatSide(stage: StageSize, ball: BallBox, size: ChatSize): ChatSide {
  const space = chatSpace(stage, ball)
  const { width, height } = clampChatSize(size, stage)
  if (space.above >= height) return 'above'
  if (space.right >= width) return 'right'
  if (space.left >= width) return 'left'
  if (space.below >= Math.min(height, CHAT_MIN_HEIGHT)) return 'below'
  const candidates: Array<[ChatSide, number]> = [
    ['above', space.above * Math.max(1, Math.min(stage.width, width))],
    ['right', space.right * Math.max(1, height)],
    ['left', space.left * Math.max(1, height)],
    ['below', space.below * Math.max(1, Math.min(stage.width, width))],
  ]
  candidates.sort((a, b) => b[1] - a[1])
  return candidates[0]?.[0] ?? 'above'
}

/**
 * 把窗口夹进画布：极端情况（球被拖到角落、画布极窄）下保证窗口仍然完整可见，
 * 允许此时与球部分重叠——不然窗口会被推出画布。
 */
function fitChatInStage(box: ChatBox, stage: StageSize): ChatBox {
  const limits = chatSizeLimits(stage)
  const width = Math.round(clamp(box.width, Math.min(220, limits.maxWidth), limits.maxWidth))
  const height = Math.round(clamp(box.height, Math.min(CHAT_FLOOR_HEIGHT, limits.maxHeight), limits.maxHeight))
  return {
    width,
    height,
    left: Math.round(clamp(box.left, CHAT_MARGIN, Math.max(CHAT_MARGIN, stage.width - CHAT_MARGIN - width))),
    bottom: Math.round(clamp(box.bottom, CHAT_MARGIN, Math.max(CHAT_MARGIN, stage.height - CHAT_MARGIN - height))),
  }
}

/**
 * 按固定边把窗口摆到球旁边，并夹进画布：
 *  - 边一旦选定就不再随尺寸变化而换边（窗口尺寸变化时不会突然跳）；
 *  - 球被拖到另一侧时由调用方重新选边；
 *  - 空间不足时压缩宽/高，但不低于可读地板值。
 */
export function placeChat(stage: StageSize, ball: BallBox, size: ChatSize, side: ChatSide): ChatBox {
  const limits = chatSizeLimits(stage)
  const space = chatSpace(stage, ball)
  const width = Math.round(clamp(size.width, limits.minWidth, limits.maxWidth))
  const height = Math.round(clamp(size.height, limits.minHeight, limits.maxHeight))

  switch (side) {
    case 'right': {
      const left = ball.left + BALL_SIZE + CHAT_GAP
      const maxWidth = Math.max(limits.minWidth, stage.width - CHAT_MARGIN - left)
      const finalWidth = Math.round(Math.min(width, maxWidth))
      const bottom = Math.round(clamp(ball.bottom, CHAT_MARGIN, stage.height - CHAT_MARGIN - height))
      return fitChatInStage({ left, bottom, width: finalWidth, height }, stage)
    }
    case 'left': {
      const maxWidth = Math.max(limits.minWidth, ball.left - CHAT_GAP - CHAT_MARGIN)
      const finalWidth = Math.round(Math.min(width, maxWidth))
      const left = Math.round(Math.max(CHAT_MARGIN, ball.left - CHAT_GAP - finalWidth))
      const bottom = Math.round(clamp(ball.bottom, CHAT_MARGIN, stage.height - CHAT_MARGIN - height))
      return fitChatInStage({ left, bottom, width: finalWidth, height }, stage)
    }
    case 'below': {
      const maxHeight = Math.max(CHAT_FLOOR_HEIGHT, Math.min(limits.maxHeight, space.below))
      const finalHeight = Math.round(Math.min(height, maxHeight))
      const bottom = Math.round(Math.max(CHAT_MARGIN, ball.bottom - BALL_SIZE - CHAT_GAP - finalHeight))
      const left = Math.round(clamp(ball.left, CHAT_MARGIN, stage.width - CHAT_MARGIN - width))
      return fitChatInStage({ left, bottom, width, height: finalHeight }, stage)
    }
    case 'above':
    default: {
      const maxHeight = Math.max(CHAT_FLOOR_HEIGHT, Math.min(limits.maxHeight, space.above))
      const finalHeight = Math.round(Math.min(height, maxHeight))
      const bottom = Math.round(ball.bottom + BALL_SIZE + CHAT_GAP)
      const left = Math.round(clamp(ball.left, CHAT_MARGIN, stage.width - CHAT_MARGIN - width))
      return fitChatInStage({ left, bottom, width, height: finalHeight }, stage)
    }
  }
}

/** 拖动尺寸时只改宽高，位置由 placeChat 重新推导（边不变，因此不会跳）。 */
export function resizedChatSize(start: ChatSize, dx: number, dy: number, stage: StageSize): ChatSize {
  return clampChatSize({ width: start.width + dx, height: start.height + dy }, stage)
}

/** 八向缩放的手柄：四条边 + 四个角，像浏览器窗口一样拖哪条边动哪条边。 */
export type ChatHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export const CHAT_HANDLES: readonly ChatHandle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

/**
 * 八向缩放：拖哪条边只动那条边，对角边保持不动。
 *
 * 坐标是「left + 距底 bottom」，所以：
 *  - `e` 只改宽；`w` 改宽并移动 left（右边缘固定）；
 *  - `n` 改高（底边固定，顶边上移/下移）；`s` 改高并移动 bottom（顶边固定）；
 *  - 角同时作用两个方向。
 *
 * 尺寸触到最小/最大或画布边界时该方向停住，对角边仍然不动；结果始终完整落在画布内。
 */
export function resizeChatBox(start: ChatBox, handle: ChatHandle, dx: number, dy: number, stage: StageSize): ChatBox {
  const limits = chatSizeLimits(stage)
  const horizontal = handle.includes('e') || handle.includes('w')
  const vertical = handle.includes('n') || handle.includes('s')
  const right = start.left + start.width
  const top = stage.height - start.bottom - start.height

  let width = start.width
  let height = start.height
  if (horizontal) {
    if (handle.includes('e')) {
      const room = Math.max(limits.minWidth, stage.width - CHAT_MARGIN - start.left)
      width = clamp(start.width + dx, limits.minWidth, Math.min(limits.maxWidth, room))
    } else {
      const room = Math.max(limits.minWidth, right - CHAT_MARGIN)
      width = clamp(start.width - dx, limits.minWidth, Math.min(limits.maxWidth, room))
    }
  }
  if (vertical) {
    if (handle.includes('s')) {
      // 底边向下长：顶边固定，所以最多长到画布底部留白。
      const room = Math.max(limits.minHeight, stage.height - CHAT_MARGIN - top)
      height = clamp(start.height + dy, limits.minHeight, Math.min(limits.maxHeight, room))
    } else {
      // 顶边向上长：底边固定，所以最多长到画布顶部留白。
      const room = Math.max(limits.minHeight, stage.height - CHAT_MARGIN - start.bottom)
      height = clamp(start.height - dy, limits.minHeight, Math.min(limits.maxHeight, room))
    }
  }

  return {
    left: Math.round(handle.includes('w') ? right - width : start.left),
    bottom: Math.round(handle.includes('s') ? stage.height - top - height : start.bottom),
    width: Math.round(width),
    height: Math.round(height),
  }
}

/** localStorage 读 JSON：隐私模式/损坏数据一律当没有。 */
export function readStored(key: string): unknown {
  try {
    if (typeof window === 'undefined') return null
    const raw = window.localStorage.getItem(key)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 隐私模式：不持久化不影响本次使用 */
  }
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 读回悬浮球位置；越界或损坏时回到默认位置并夹进当前画布。 */
export function readStoredBall(stage: StageSize): BallBox {
  const raw = readStored(BALL_STORAGE_KEY)
  if (!raw || typeof raw !== 'object') return clampBall(DEFAULT_BALL, stage)
  const record = raw as Record<string, unknown>
  const left = finite(record.left)
  const bottom = finite(record.bottom)
  if (left === null || bottom === null) return clampBall(DEFAULT_BALL, stage)
  return clampBall({ left, bottom }, stage)
}

/** 读回对话窗尺寸；没有或损坏时用默认 440×300。 */
export function readStoredChatSize(stage: StageSize): ChatSize {
  const raw = readStored(CHAT_SIZE_STORAGE_KEY)
  if (!raw || typeof raw !== 'object') return defaultChatSize(stage)
  const record = raw as Record<string, unknown>
  const width = finite(record.width)
  const height = finite(record.height)
  if (width === null || height === null || width <= 0 || height <= 0) return defaultChatSize(stage)
  return clampChatSize({ width, height }, stage)
}
