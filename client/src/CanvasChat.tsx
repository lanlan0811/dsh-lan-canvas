/**
 * 画布内对话面板（Issue #12）。
 *
 * 悬浮球不再切回对话主面板；点它打开/收起这块停靠在画布左侧的对话：
 * 直接读当前会话的 Chat 快照、直接发送与停止，切回完整对话只作为次要入口。
 *
 * 数据面全部经 `chatBridge`，宿主缺少对话服务时降级成可读提示，不抛错。
 */
import * as React from 'react'
import {
  cancelChatTurn,
  chatRows,
  pendingRowsOf,
  resolveChat,
  sendChatText,
  sessionRunning,
  type ChatRow,
} from './chatBridge.js'
import { ExpandIcon, SendIcon, StopIcon, CloseIcon } from './ui.js'
import type { ClientContext, SelectorHook, Translate } from './types.js'

interface Props {
  ctx: ClientContext
  t: Translate
  sessionId: string | null
  useSessions?: SelectorHook
  useSessionStatus?: SelectorHook
  onClose: () => void
  onOpenConversation: () => void
}

const RETRY_MS = 1200
const NO_HOOK: SelectorHook = (selector) => selector(undefined)

/** 订阅 Chat 目标与会话快照；宿主服务晚到时定时重试挂载。 */
function useChatRevision(ctx: ClientContext, sessionId: string | null): number {
  const [revision, setRevision] = React.useState(0)
  React.useEffect(() => {
    if (!sessionId) return
    let closed = false
    let cleanup: () => void = () => {}
    const bump = (): void => {
      if (!closed) setRevision((value) => value + 1)
    }
    const attach = (): void => {
      cleanup()
      const resolved = resolveChat(ctx, sessionId)
      const unsubscribers: (() => void)[] = []
      if (resolved.target) unsubscribers.push(resolved.target.subscribe(bump))
      const session = resolved.binding?.session
      if (session && typeof session.subscribe === 'function') unsubscribers.push(session.subscribe(bump))
      if (unsubscribers.length > 0) {
        cleanup = () => {
          for (const unsubscribe of unsubscribers) {
            try {
              unsubscribe()
            } catch {
              /* 宿主已回收 */
            }
          }
        }
        return
      }
      const timer = window.setTimeout(attach, RETRY_MS)
      cleanup = () => window.clearTimeout(timer)
    }
    attach()
    return () => {
      closed = true
      cleanup()
    }
  }, [ctx, sessionId])
  return revision
}

/** 判断最后一行是否贴近底部，避免用户上翻阅读时被强制拉回。 */
function nearBottom(element: HTMLDivElement | null): boolean {
  if (!element) return true
  return element.scrollHeight - element.scrollTop - element.clientHeight < 48
}

export function CanvasChat({
  ctx,
  t,
  sessionId,
  useSessions,
  useSessionStatus,
  onClose,
  onOpenConversation,
}: Props): React.ReactElement {
  useChatRevision(ctx, sessionId)
  const resolved = resolveChat(ctx, sessionId)
  const rows = chatRows(
    resolved.target ? resolved.target.getSnapshot() : undefined,
    pendingRowsOf(resolved.binding),
  )
  // hook 数量必须恒定：没有会话时也调用宿主 hook，只是选择器返回 undefined。
  const status = (useSessionStatus ?? NO_HOOK)((map: any) => (sessionId ? map?.get?.(sessionId) : undefined))
  const running = status?.running === true || sessionRunning(resolved.binding)
  const rawTitle = (useSessions ?? NO_HOOK)((state: any) => (sessionId ? state?.byId?.[sessionId]?.title ?? '' : ''))
  const title = typeof rawTitle === 'string' ? rawTitle : ''

  const [draft, setDraft] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const scroller = React.useRef<HTMLDivElement | null>(null)
  const input = React.useRef<HTMLTextAreaElement | null>(null)
  const follow = React.useRef(true)

  React.useEffect(() => {
    input.current?.focus()
  }, [])

  const last = rows.length > 0 ? rows[rows.length - 1] : undefined
  React.useEffect(() => {
    if (!follow.current) return
    const element = scroller.current
    if (element) element.scrollTop = element.scrollHeight
  }, [rows.length, last?.text, running])

  const submit = async (): Promise<void> => {
    if (busy) return
    const text = draft.trim()
    if (text.length === 0) return
    const current = resolveChat(ctx, sessionId)
    if (!current.binding) {
      setError(t('chat.notReady'))
      return
    }
    setBusy(true)
    setError(null)
    follow.current = true
    try {
      await sendChatText(current.binding, text)
      setDraft('')
    } catch (err) {
      setError(t('chat.failed'))
      ctx.logger.warn(`dsh-canvas: 画布内发送失败：${String(err)}`)
    } finally {
      setBusy(false)
    }
  }

  const stop = async (): Promise<void> => {
    const current = resolveChat(ctx, sessionId)
    if (!current.binding) return
    setError(null)
    try {
      await cancelChatTurn(current.binding)
    } catch (err) {
      setError(t('chat.stopFailed'))
      ctx.logger.warn(`dsh-canvas: 画布内停止失败：${String(err)}`)
    }
  }

  const empty = rows.length === 0
  const emptyText = resolved.reason === 'no-session'
    ? t('chat.noSession')
    : resolved.reason === 'not-ready' || resolved.reason === 'no-sessions'
      ? t('chat.notReady')
      : t('chat.empty')

  return React.createElement('section', {
    className: 'dshc-chat',
    id: 'dsh-canvas-chat',
    role: 'region',
    'aria-label': t('chat.title'),
  },
  React.createElement('header', { className: 'dshc-chat__head' },
    React.createElement('div', { className: 'dshc-chat__heading' },
      React.createElement('span', { className: 'dshc-chat__title' }, t('chat.title')),
      title.length > 0 && React.createElement('span', { className: 'dshc-chat__sub' }, title))),
  React.createElement('div', { className: 'dshc-chat__actions' },
    React.createElement('button', {
      type: 'button',
      className: 'dshc-btn',
      title: t('chat.openFull'),
      'aria-label': t('chat.openFull'),
      onClick: onOpenConversation,
    }, React.createElement(ExpandIcon)),
    React.createElement('button', {
      type: 'button',
      className: 'dshc-btn',
      title: t('chat.close'),
      'aria-label': t('chat.close'),
      onClick: onClose,
    }, React.createElement(CloseIcon))),
  React.createElement('div', {
    className: 'dshc-chat__scroll',
    ref: scroller,
    role: 'log',
    'aria-live': 'polite',
    onScroll: () => {
      follow.current = nearBottom(scroller.current)
    },
  },
  empty
    ? React.createElement('p', { className: 'dshc-chat__empty' }, emptyText)
    : rows.map((row) => React.createElement(ChatBubble, { key: row.key, row, pendingLabel: t('chat.sending') })),
  running && React.createElement('div', { className: 'dshc-chat__running', 'aria-live': 'polite' },
    React.createElement('span', { className: 'dshc-chat__dot', 'data-state': 'running', 'aria-hidden': true }),
    t('chat.running'))),
  resolved.binding && !resolved.target && React.createElement('p', { className: 'dshc-chat__note' }, t('chat.noTranscript')),
  error && React.createElement('p', { className: 'dshc-chat__error', role: 'alert' }, error),
  React.createElement('div', { className: 'dshc-chat__composer' },
    React.createElement('textarea', {
      ref: input,
      className: 'dshc-chat__input',
      value: draft,
      rows: 1,
      placeholder: resolved.binding ? t('chat.placeholder') : t('chat.notReadyPlaceholder'),
      'aria-label': t('chat.placeholder'),
      disabled: !resolved.binding,
      onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        setDraft(event.target.value)
        setError(null)
      },
      onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          return
        }
        if (event.key !== 'Enter' || event.shiftKey) return
        if ((event.nativeEvent as unknown as { isComposing?: boolean }).isComposing === true) return
        event.preventDefault()
        void submit()
      },
    }),
    running
      ? React.createElement('button', {
        type: 'button',
        className: 'dshc-chat__send dshc-chat__send--stop',
        title: t('chat.stop'),
        'aria-label': t('chat.stop'),
        onClick: () => { void stop() },
      }, React.createElement(StopIcon))
      : React.createElement('button', {
        type: 'button',
        className: 'dshc-chat__send',
        title: t('chat.send'),
        'aria-label': t('chat.send'),
        disabled: busy || draft.trim().length === 0 || !resolved.binding,
        onClick: () => { void submit() },
      }, React.createElement(SendIcon))))
}

function ChatBubble({ row, pendingLabel }: { row: ChatRow; pendingLabel: string }): React.ReactElement {
  return React.createElement('div', {
    className: `dshc-msg${row.pending ? ' dshc-msg--pending' : ''}`,
    'data-role': row.role,
    'data-running': row.running ? 'true' : undefined,
  },
  React.createElement('span', { className: 'dshc-msg__text' }, row.text),
  row.pending && React.createElement('span', { className: 'dshc-msg__meta' }, pendingLabel))
}
