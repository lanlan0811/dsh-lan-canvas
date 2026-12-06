/**
 * 主面板「画布」：顶部工具条 + 全高 iframe + 可拖动的悬浮球。
 *
 * iframe 承载既有的画布 SPA（独立端口、独立 CSP），状态由服务端
 * `.dsh-canvas/project.json` 恢复；切换回对话时 iframe 卸载。
 *
 * Issue #12 起悬浮球不再切回对话：点它开/收左侧的画布内对话面板，
 * 直接在画布页里继续对话；切回完整对话保留为面板里的次要入口。
 *
 * 1.3.2：悬浮球可用鼠标/触控拖到画布任意位置（位置写 localStorage），
 * 拖动不触发开合；对话悬浮窗以球为锚点打开，并可拖动右下角调整大小。
 */
import * as React from 'react'
import { canvasLaunchUrl, postDesignMode } from './api.js'
import { CanvasChat } from './CanvasChat.js'
import {
  BALL_STORAGE_KEY,
  DEFAULT_BALL,
  clampBall,
  readStoredBall,
  writeStored,
  type BallBox,
  type StageSize,
} from './panelLayout.js'
import { activeDesignForCwd, anyActiveDesign, setDesignView, subscribe, snapshot } from './store.js'
import { Styles, ChatIcon, ChevronDownIcon, ExternalIcon, RefreshIcon } from './ui.js'
import type { ClientContext, SelectorHook, SlotProps, Translate } from './types.js'

/** 拖动判定阈值：小于它仍然算点击（开合对话），避免手抖拖不动却切了窗口。 */
const DRAG_THRESHOLD = 4
/** 键盘微移步长（Shift 为粗调）。 */
const NUDGE_STEP = 8
const NUDGE_STEP_LARGE = 24

interface Props extends SlotProps {
  ctx: ClientContext
  t: Translate
}

/** 首帧慢于该时间就给出「可能被拦截」的提示（不阻塞使用）。 */
const SLOW_MS = 12_000
const CHAT_OPEN_KEY = 'dsh-canvas:chat-open'

/** 画布内对话的展开状态只存在浏览器里；读不到（SSR/隐私模式）按收起处理。 */
function readChatOpen(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(CHAT_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

function writeChatOpen(open: boolean): void {
  try {
    window.localStorage.setItem(CHAT_OPEN_KEY, open ? '1' : '0')
  } catch {
    /* 隐私模式下不持久化也不影响本次使用 */
  }
}

export function CanvasPanel({ ctx, t, useSessions, useSessionStatus }: Props): React.ReactElement {
  useSync()
  const currentSessionId = readCurrentSessionId(useSessions)
  const cwd = readCurrentCwd(useSessions)
  const status = useSessionStatus && currentSessionId
    ? useSessionStatus((map: any) => map?.get?.(currentSessionId))
    : undefined
  const design = activeDesignForCwd(cwd) ?? (cwd === null ? anyActiveDesign() : undefined) ?? null
  const [revision, setRevision] = React.useState(0)
  const [slow, setSlow] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)
  const [exiting, setExiting] = React.useState(false)
  const [chatOpen, setChatOpen] = React.useState<boolean>(readChatOpen)
  const frameRef = React.useRef<HTMLIFrameElement | null>(null)
  const ballRef = React.useRef<HTMLButtonElement | null>(null)
  const stageRef = React.useRef<HTMLDivElement | null>(null)
  const lastRelaunch = React.useRef(0)
  const relaunches = React.useRef(0)
  const src = canvasLaunchUrl(cwd, revision)

  // 悬浮球位置与画布可用尺寸：位置写 localStorage，尺寸随面板/侧栏变化重新夹取。
  const [stage, setStage] = React.useState<StageSize>({ width: 0, height: 0 })
  const stageSize = React.useRef(stage)
  stageSize.current = stage
  const [ball, setBall] = React.useState<BallBox>(DEFAULT_BALL)
  const ballLive = React.useRef(ball)
  ballLive.current = ball
  const [ballDragging, setBallDragging] = React.useState(false)
  const drag = React.useRef<{ pointerId: number; startX: number; startY: number; start: BallBox; moved: boolean } | null>(null)
  /** 拖动结束后浏览器还会补一个 click：用它把这次 click 吃掉，避免误开合对话。 */
  const suppressClick = React.useRef(false)
  const restoredBall = React.useRef(false)

  // 首帧就要有尺寸（对话窗依赖它），否则用户点开球的那一下会用到 0×0 的画布。
  React.useLayoutEffect(() => {
    const element = stageRef.current
    if (!element) return
    const measure = (): void => {
      const rect = element.getBoundingClientRect()
      const next = { width: Math.round(rect.width), height: Math.round(rect.height) }
      if (next.width <= 0 || next.height <= 0) return
      setStage(next)
      if (!restoredBall.current) {
        restoredBall.current = true
        setBall(clampBall(readStoredBall(next), next))
        return
      }
      // 画布变小（侧栏展开、窗口缩放）时把球拉回边界内，不让它跑到画布外。
      setBall((current) => clampBall(current, next))
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)
    return () => observer?.disconnect()
  }, [])

  React.useEffect(() => {
    setSlow(false)
    if (loaded) return
    const timer = window.setTimeout(() => { setSlow(true) }, SLOW_MS)
    return () => { window.clearTimeout(timer) }
  }, [src, loaded])

  // iframe 的旧 token 失效（例如插件重载后服务重启）时，页面会请求父页面重新 launch。
  // 只接受来自本 iframe 的消息，并限速/限次，避免死循环。
  React.useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== frameRef.current?.contentWindow) return
      const data = event.data as { type?: unknown } | null
      if (data?.type !== 'dsh-canvas:relaunch') return
      const now = Date.now()
      if (now - lastRelaunch.current < 3000 || relaunches.current >= 3) return
      lastRelaunch.current = now
      relaunches.current += 1
      setLoaded(false)
      setSlow(false)
      setRevision((value) => value + 1)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const refresh = (): void => {
    setLoaded(false)
    setSlow(false)
    setRevision((value) => value + 1)
  }

  const openExternal = (): void => {
    window.open(src, '_blank', 'noopener,noreferrer')
  }

  const exitDesign = (): void => {
    if (!design || exiting) return
    setExiting(true)
    void postDesignMode({
      sessionId: design.sessionId,
      cwd: design.cwd ?? cwd,
      enabled: false,
    })
      .then(() => {
        setDesignView({ sessionId: design.sessionId, cwd: design.cwd ?? cwd, active: false, styleId: null, styleName: null })
        setExiting(false)
      })
      .catch((err: unknown) => {
        setExiting(false)
        ctx.logger.warn(`dsh-canvas: 退出设计模式失败：${String(err)}`)
      })
  }

  const backToChat = (): void => {
    try {
      ctx.layout.selectPanel(null)
    } catch (err) {
      ctx.logger.warn(`dsh-canvas: 切回对话失败：${String(err)}`)
    }
  }

  /** 悬浮球：只开/收画布内对话，不再切走当前面板（Issue #12）。 */
  const toggleChat = (): void => {
    setChatOpen((open) => {
      const next = !open
      writeChatOpen(next)
      return next
    })
  }

  const closeChat = (): void => {
    setChatOpen(false)
    writeChatOpen(false)
    window.requestAnimationFrame(() => { ballRef.current?.focus() })
  }

  /** 把球移到指定位置：夹进画布、更新状态并写盘。 */
  const moveBall = React.useCallback((next: BallBox, stageSizeNow: StageSize): void => {
    const clamped = clampBall(next, stageSizeNow)
    ballLive.current = clamped
    setBall(clamped)
    writeStored(BALL_STORAGE_KEY, clamped)
  }, [])

  const onBallPointerDown = (event: React.PointerEvent<HTMLButtonElement>): void => {
    if (event.button !== 0) return
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      start: ballLive.current,
      moved: false,
    }
    suppressClick.current = false
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* 指针捕获不可用（极老浏览器）时退化为普通拖动 */
    }
    setBallDragging(true)
  }

  const onBallPointerMove = (event: React.PointerEvent<HTMLButtonElement>): void => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (!current.moved && Math.abs(dx) + Math.abs(dy) < DRAG_THRESHOLD) return
    current.moved = true
    // bottom 轴与屏幕 Y 相反：向下拖 = bottom 变小。
    const next = clampBall({ left: current.start.left + dx, bottom: current.start.bottom - dy }, stageSize.current)
    ballLive.current = next
    setBall(next)
  }

  const endBallDrag = (event: React.PointerEvent<HTMLButtonElement>): void => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    drag.current = null
    setBallDragging(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* 已释放 */
    }
    if (!current.moved) return
    suppressClick.current = true
    writeStored(BALL_STORAGE_KEY, ballLive.current)
    // 拖动结束后按钮保持焦点，键盘可继续微调。
    ballRef.current?.focus()
  }

  const onBallKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    const step = event.shiftKey ? NUDGE_STEP_LARGE : NUDGE_STEP
    let dx = 0
    let dy = 0
    if (event.key === 'ArrowLeft') dx = -step
    else if (event.key === 'ArrowRight') dx = step
    else if (event.key === 'ArrowUp') dy = step
    else if (event.key === 'ArrowDown') dy = -step
    else return
    event.preventDefault()
    moveBall({ left: ballLive.current.left + dx, bottom: ballLive.current.bottom + dy }, stageSize.current)
  }

  const state = status?.pendingInteraction !== undefined
    ? 'pending'
    : status?.running === true
      ? 'running'
      : 'idle'
  const statusTitle = state === 'pending'
    ? t('status.pending')
    : state === 'running'
      ? t('status.running')
      : t('status.idle')

  return React.createElement(React.Fragment, null,
    React.createElement(Styles),
    React.createElement('div', { className: 'dshc-panel' },
      React.createElement('header', { className: 'dshc-toolbar' },
        React.createElement('span', { className: 'dshc-title' }, t('panel.title')),
        design && React.createElement('span', { className: 'dshc-badge' },
          `${t('panel.designActive')}${design.styleName ?? t('design.free')}`),
        React.createElement('div', { className: 'dshc-actions' },
          React.createElement('button', {
            type: 'button', className: 'dshc-btn', title: t('panel.refresh'), 'aria-label': t('panel.refresh'), onClick: refresh,
          }, React.createElement(RefreshIcon)),
          React.createElement('button', {
            type: 'button', className: 'dshc-btn', title: t('panel.openExternal'), 'aria-label': t('panel.openExternal'), onClick: openExternal,
          }, React.createElement(ExternalIcon)),
          design && React.createElement('button', {
            type: 'button', className: 'dshc-btn', onClick: exitDesign, disabled: exiting,
          }, t('panel.exitDesign')))),
      React.createElement('div', { className: 'dshc-body' },
        React.createElement('div', { className: 'dshc-stage', ref: stageRef },
          // 画布与 DSH 页面跨源（画布服务独立端口）。Chromium 的 clipboard-write
          // Permissions Policy 默认只给同源文档；不委派时选中面板的「复制修改请求」
          // 调用 navigator.clipboard 会抛 NotAllowedError。只委派写入，不申请读取。
          React.createElement('iframe', {
            key: src,
            ref: frameRef,
            className: 'dshc-frame',
            title: t('panel.title'),
            src,
            allow: 'clipboard-write',
            onLoad: () => { setLoaded(true); setSlow(false) },
          }),
          !loaded && !slow && React.createElement('div', { className: 'dshc-overlay' }, t('panel.loading')),
          slow && React.createElement('div', { className: 'dshc-overlay' },
            React.createElement('div', null, t('panel.slow')),
            React.createElement('div', { style: { display: 'flex', gap: 8 } },
              React.createElement('button', { type: 'button', className: 'dshc-btn', onClick: refresh }, t('panel.retry')),
              React.createElement('button', { type: 'button', className: 'dshc-btn', onClick: openExternal }, t('panel.openExternal')))),
          React.createElement('button', {
            type: 'button',
            ref: ballRef,
            className: 'dshc-ball',
            style: { left: ball.left, bottom: ball.bottom },
            'data-open': chatOpen ? 'true' : 'false',
            'data-dragging': ballDragging ? 'true' : 'false',
            'aria-expanded': chatOpen,
            'aria-controls': chatOpen ? 'dsh-canvas-chat' : undefined,
            title: chatOpen ? t('panel.chatClose') : `${t('panel.chatOpen')} · ${statusTitle}`,
            'aria-label': chatOpen ? t('panel.chatClose') : `${t('panel.chatOpen')} · ${statusTitle}`,
            onPointerDown: onBallPointerDown,
            onPointerMove: onBallPointerMove,
            onPointerUp: endBallDrag,
            onPointerCancel: endBallDrag,
            onKeyDown: onBallKeyDown,
            onClick: () => {
              if (suppressClick.current) {
                suppressClick.current = false
                return
              }
              toggleChat()
            },
          },
          // 胶囊：收起时是「对话」，展开后换向下箭头与「收起」，一眼看出再点即收起。
          React.createElement(chatOpen ? ChevronDownIcon : ChatIcon, { size: 17 }),
          React.createElement('span', { className: 'dshc-ball__label' },
            chatOpen ? t('panel.ballCollapse') : t('panel.ballOpen')),
          state !== 'idle' && React.createElement('span', {
            className: 'dshc-ball__dot',
            'data-state': state,
            'aria-hidden': true,
          })),
        chatOpen && stage.width > 0 && stage.height > 0 && React.createElement(CanvasChat, {
          ctx,
          t,
          sessionId: currentSessionId,
          useSessions,
          useSessionStatus,
          ball,
          stage,
          onClose: closeChat,
          onOpenConversation: backToChat,
        })))))
}

/** 订阅浏览器内的设计状态镜像。 */
function useSync(): number {
  return React.useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** 当前主视图保留的会话 id（主面板没有 Session 绑定）。 */
function readCurrentSessionId(useSessions: SelectorHook | undefined): string | null {
  if (!useSessions) return null
  return useSessions((state: any) => {
    const values = Object.values(state?.byId ?? {}) as any[]
    const retained = values.find((entry) => (entry?.retainedBy?.mainView ?? 0) > 0)
    return retained?.id ?? null
  }) ?? null
}

/** 当前主视图会话的工作目录。 */
function readCurrentCwd(useSessions: SelectorHook | undefined): string | null {
  if (!useSessions) return null
  return useSessions((state: any) => {
    const values = Object.values(state?.byId ?? {}) as any[]
    const retained = values.find((entry) => (entry?.retainedBy?.mainView ?? 0) > 0)
    return retained?.cwd ?? null
  }) ?? null
}
