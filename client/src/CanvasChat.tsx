/**
 * 画布内对话浮窗（Issue #12 修正）。
 *
 * 悬浮球打开一块**悬浮窗**（锚定左下角、覆盖画布、不挤压画布），视觉与交互对齐 DSH 对话：
 * 助手正文按 Markdown 排版、用户消息右对齐气泡、工具调用紧凑行、思考过程折叠，
 * 输入区收成浮窗底栏（一条发丝线分隔，不再嵌套卡片；Enter 发送、Shift+Enter 换行、运行中可停止）。
 *
 * DSH 的实践禁止第三方插件加载宿主 Client 组件，因此这里按宿主对话的 markup / CSS / 行为
 * 重写（不 require 任何 `@deepseek-ai/*`），数据仍读真实会话的 Chat 快照。
 */
import * as React from 'react'
import {
  answerUserQuestion,
  approvalOf,
  cancelChatTurn,
  chatRows,
  decideApproval,
  pendingQuestionOf,
  pendingRowsOf,
  questionFaceOf,
  questionInteractionOf,
  resolveChat,
  sendChatText,
  sessionRunning,
  type ChatRow,
} from './chatBridge.js'
import { Markdown } from './markdown.js'
import {
  CHAT_HANDLES,
  CHAT_SIZE_STORAGE_KEY,
  chooseChatSide,
  placeChat,
  readStoredChatSize,
  resizeChatBox,
  writeStored,
  type BallBox,
  type ChatBox,
  type ChatHandle,
  type ChatSide,
  type ChatSize,
  type StageSize,
} from './panelLayout.js'
import { ArrowUpIcon, CloseIcon, ExpandIcon, FileIcon, ToolIcon } from './ui.js'
import type { ClientContext, SelectorHook, Translate } from './types.js'

interface Props {
  ctx: ClientContext
  t: Translate
  sessionId: string | null
  useSessions?: SelectorHook
  useSessionStatus?: SelectorHook
  /** 悬浮球当前位置：对话窗贴在球旁边打开，并随球移动。 */
  ball: BallBox
  /** 画布可用尺寸：用来选边与夹取窗口。 */
  stage: StageSize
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
      const questions = resolved.binding ? questionFaceOf(resolved.binding) : null
      if (questions) unsubscribers.push(questions.subscribe(bump))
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
  return element.scrollHeight - element.scrollTop - element.clientHeight < 56
}

export function CanvasChat({
  ctx,
  t,
  sessionId,
  useSessions,
  useSessionStatus,
  ball,
  stage,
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
  const title = typeof rawTitle === 'string' && rawTitle.length > 0 ? rawTitle : t('chat.title')

  const [draft, setDraft] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const scroller = React.useRef<HTMLDivElement | null>(null)
  const input = React.useRef<HTMLTextAreaElement | null>(null)
  const follow = React.useRef(true)

  // 窗口尺寸：默认 440×300，用户缩放后记在 localStorage；打开时夹进当前画布。
  const initialSize = React.useRef<ChatSize | null>(null)
  if (initialSize.current === null) initialSize.current = readStoredChatSize(stage)
  const [size, setSize] = React.useState<ChatSize>(initialSize.current)
  const sizeLive = React.useRef(size)
  sizeLive.current = size
  // 选边：打开时按球的四向空间选；球被拖到别处或画布尺寸变化时重选，
  // 但「调整尺寸」不参与——不然调大窗口会突然换边跳走。
  const [side, setSide] = React.useState<ChatSide>(() => chooseChatSide(stage, ball, initialSize.current as ChatSize))
  // 用户八向拖过之后的位置：位置优先用它，球移动/画布变化时清空并重新贴回球旁边。
  const [manualBox, setManualBox] = React.useState<ChatBox | null>(null)
  const placementKey = `${ball.left}:${ball.bottom}:${stage.width}:${stage.height}`
  const lastPlacement = React.useRef(placementKey)
  if (lastPlacement.current !== placementKey) {
    lastPlacement.current = placementKey
    setSide(chooseChatSide(stage, ball, sizeLive.current))
    setManualBox(null)
  }
  const resize = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    handle: ChatHandle
    start: ChatBox
  } | null>(null)
  const [resizing, setResizing] = React.useState(false)

  const box = manualBox ?? placeChat(stage, ball, size, side)

  const startResize = (handle: ChatHandle, event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    event.preventDefault()
    resize.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      handle,
      start: box,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* 指针捕获不可用时仍能拖动，只是移出元素后会中断 */
    }
    setResizing(true)
  }

  const onResizePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const current = resize.current
    if (!current || current.pointerId !== event.pointerId) return
    const next = resizeChatBox(current.start, current.handle, event.clientX - current.startX, event.clientY - current.startY, stage)
    sizeLive.current = { width: next.width, height: next.height }
    setManualBox(next)
    setSize({ width: next.width, height: next.height })
  }

  const endResize = (event: React.PointerEvent<HTMLDivElement>): void => {
    const current = resize.current
    if (!current || current.pointerId !== event.pointerId) return
    resize.current = null
    setResizing(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* 已释放 */
    }
    writeStored(CHAT_SIZE_STORAGE_KEY, { width: sizeLive.current.width, height: sizeLive.current.height })
  }

  /**
   * 键盘缩放：方向键 16px、Shift 48px。
   * 语义跟着手柄走——左右手柄吃 ←/→，上下手柄吃 ↑/↓，角手柄两个方向都吃；
   * 按下的键就是「把这条边往那个方向推」。
   */
  const onResizeKeyDown = (handle: ChatHandle, event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step = event.shiftKey ? 48 : 16
    const horizontal = handle.includes('e') || handle.includes('w')
    const vertical = handle.includes('n') || handle.includes('s')
    let dx = 0
    let dy = 0
    if (horizontal && event.key === 'ArrowLeft') dx = -step
    else if (horizontal && event.key === 'ArrowRight') dx = step
    else if (vertical && event.key === 'ArrowUp') dy = -step
    else if (vertical && event.key === 'ArrowDown') dy = step
    else return
    event.preventDefault()
    const next = resizeChatBox(box, handle, dx, dy, stage)
    setManualBox(next)
    setSize({ width: next.width, height: next.height })
    writeStored(CHAT_SIZE_STORAGE_KEY, { width: next.width, height: next.height })
  }

  const approval = approvalOf(status as { pendingInteraction?: unknown } | undefined)
  const interactionQuestion = questionInteractionOf(status as { pendingInteraction?: unknown } | undefined)
  const projectedQuestion = pendingQuestionOf(resolved.binding)
  const question = interactionQuestion
    ? {
      callId: interactionQuestion.key,
      questions: interactionQuestion.questions,
      planReview: interactionQuestion.kind === 'plan-review',
      answer: async (answers: readonly { id: string; selected: string[]; custom?: string }[]): Promise<void> => {
        await interactionQuestion.answer?.({ answers })
      },
      dismiss: interactionQuestion.dismiss
        ? async (): Promise<void> => { await interactionQuestion.dismiss?.() }
        : undefined,
    }
    : projectedQuestion
      ? {
        callId: projectedQuestion.callId,
        questions: projectedQuestion.questions,
        planReview: false,
        answer: undefined,
        dismiss: undefined,
      }
      : null
  const [questionHiddenFor, setQuestionHiddenFor] = React.useState<string | null>(null)
  const [selected, setSelected] = React.useState<string | null>(null)
  const [custom, setCustom] = React.useState('')
  const [answering, setAnswering] = React.useState(false)
  const [questionError, setQuestionError] = React.useState<string | null>(null)
  const [approvalBusy, setApprovalBusy] = React.useState(false)
  const [approvalError, setApprovalError] = React.useState<string | null>(null)
  const activeQuestion = question && question.callId !== questionHiddenFor ? question : null
  const questionItem = activeQuestion && activeQuestion.questions.length === 1 ? activeQuestion.questions[0] : undefined
  const questionMultiple = (activeQuestion?.questions.length ?? 0) > 1

  React.useEffect(() => {
    setSelected(null)
    setCustom('')
    setQuestionError(null)
  }, [activeQuestion?.callId])

  const answerQuestion = async (): Promise<void> => {    if (!activeQuestion || !sessionId) return
    const item = questionItem
    if (!item) return
    const text = custom.trim()
    if (selected === null && text.length === 0) return
    setAnswering(true)
    setQuestionError(null)
    try {
      const payload = [{
        id: item.id,
        selected: selected === null ? [] : [selected],
        ...(text.length > 0 ? { custom: text } : {}),
      }]
      if (activeQuestion.answer) await activeQuestion.answer(payload)
      else await answerUserQuestion(ctx, sessionId, activeQuestion.callId, payload)
      setQuestionHiddenFor(activeQuestion.callId)
    } catch (err) {
      setQuestionError(t('chat.questionFailed'))
      ctx.logger.warn(`dsh-canvas: 画布内回答失败：${String(err)}`)
    } finally {
      setAnswering(false)
    }
  }

  const dismissQuestion = async (): Promise<void> => {
    if (!activeQuestion) return
    try {
      await activeQuestion.dismiss?.()
    } catch (err) {
      ctx.logger.warn(`dsh-canvas: 画布内关闭提问失败：${String(err)}`)
    }
    setQuestionHiddenFor(activeQuestion.callId)
  }

  const decide = async (outcome: 'allowed-once' | 'rejected'): Promise<void> => {
    if (!approval) return
    setApprovalBusy(true)
    setApprovalError(null)
    try {
      await decideApproval(approval, outcome)
    } catch (err) {
      setApprovalError(t('chat.approvalFailed'))
      ctx.logger.warn(`dsh-canvas: 画布内审批失败：${String(err)}`)
    } finally {
      setApprovalBusy(false)
    }
  }

  React.useEffect(() => {
    input.current?.focus()
  }, [])

  const last = rows.length > 0 ? rows[rows.length - 1] : undefined
  const pendingCardKey = question?.callId ?? (approval ? 'approval' : '')
  React.useEffect(() => {
    const element = scroller.current
    if (!element) return
    // 有提问/授权卡在等回答时，优先把卡片顶部（问题本身）滚进视野，而不是只把按钮怼到最下面。
    const card = pendingCardKey.length > 0 ? element.querySelector('.dshc-question') : null
    if (card) {
      const top = card.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop
      element.scrollTop = Math.max(0, top - 8)
      return
    }
    if (!follow.current) return
    element.scrollTop = element.scrollHeight
  }, [rows.length, last?.text, running, pendingCardKey])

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
  // 有正在流式输出的助手行时，由该行自己显示「正在思考」，避免重复状态。
  const activeAssistant = rows.some((row) => row.role === 'assistant' && row.running === true)
  const emptyText = resolved.reason === 'no-session'
    ? t('chat.noSession')
    : resolved.reason === 'not-ready' || resolved.reason === 'no-sessions'
      ? t('chat.notReady')
      : t('chat.empty')
  const display = approval?.displayReason
  const approvalReason = approval?.reason ?? (display ? (typeof display.zh === 'string' ? display.zh : display.en) : undefined)
  const questionTitle = activeQuestion?.planReview
    ? t('chat.planTitle')
    : (questionItem?.header ?? t('chat.questionTitle'))
  const questionTool = approval?.toolName
  // 标题栏状态：空闲时整条状态信息都不出现，只留标题与两个图标按钮。
  const headState = approval || activeQuestion ? 'pending' : running ? 'running' : 'idle'
  const headMeta = approval
    ? t('chat.waitingApproval')
    : activeQuestion
      ? t('chat.waitingAnswer')
      : running
        ? t('chat.running')
        : ''

  return React.createElement('section', {
    className: 'dshc-chat',
    id: 'dsh-canvas-chat',
    role: 'dialog',
    'aria-label': t('chat.title'),
    'aria-modal': false,
    'data-side': side,
    'data-resizing': resizing ? 'true' : 'false',
    style: { left: box.left, bottom: box.bottom, width: box.width, height: box.height },
  },
  React.createElement('header', { className: 'dshc-chat__head' },
    headState !== 'idle' && React.createElement('span', {
      className: 'dshc-chat__dot',
      'data-state': headState,
      'aria-hidden': true,
    }),
    React.createElement('span', { className: 'dshc-chat__title', title }, title),
    headMeta.length > 0 && React.createElement('span', { className: 'dshc-chat__meta' }, headMeta),
    React.createElement('div', { className: 'dshc-chat__actions' },
      React.createElement('button', {
        type: 'button',
        className: 'dshc-iconbtn',
        title: t('chat.openFull'),
        'aria-label': t('chat.openFull'),
        onClick: onOpenConversation,
      }, React.createElement(ExpandIcon)),
      React.createElement('button', {
        type: 'button',
        className: 'dshc-iconbtn',
        title: t('chat.close'),
        'aria-label': t('chat.close'),
        onClick: onClose,
      }, React.createElement(CloseIcon)))),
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
    : rows.map((row) => React.createElement(ChatRowView, { key: row.key, row, t })),
  running && !activeAssistant && !activeQuestion && !approval && React.createElement('div', { className: 'dshc-chat__thinking' }, t('chat.thinking')),
  resolved.binding && !resolved.target && React.createElement('p', { className: 'dshc-chat__note' }, t('chat.noTranscript')),
  error && React.createElement('p', { className: 'dshc-chat__error', role: 'alert' }, error),
  approval && React.createElement('section', {
    className: 'dshc-question dshc-approval',
    'aria-label': t('chat.approvalTitle'),
  },
  React.createElement('div', { className: 'dshc-question__head' },
    React.createElement('span', { className: 'dshc-question__title' }, t('chat.approvalTitle'))),
  React.createElement('p', { className: 'dshc-question__text' }, t('chat.approvalText')),
  (questionTool || approvalReason) && React.createElement('p', { className: 'dshc-question__detail' },
    questionTool ? `工具：${questionTool}` : '',
    questionTool && approvalReason ? ' · ' : '',
    approvalReason ?? ''),
  approvalError && React.createElement('p', { className: 'dshc-question__error', role: 'alert' }, approvalError),
  React.createElement('div', { className: 'dshc-question__foot' },
    React.createElement('button', {
      type: 'button',
      className: 'dshc-question__skip',
      disabled: approvalBusy,
      onClick: () => { void decide('rejected') },
    }, t('chat.approvalReject')),
    React.createElement('button', {
      type: 'button',
      className: 'dshc-question__submit',
      disabled: approvalBusy,
      onClick: () => { void decide('allowed-once') },
    }, t('chat.approvalAllow')))),
  activeQuestion && !approval && React.createElement('section', {
    className: 'dshc-question',
    'aria-label': questionTitle,
  },
  React.createElement('div', { className: 'dshc-question__head' },
    React.createElement('span', { className: 'dshc-question__title' }, questionTitle),
    React.createElement('button', {
      type: 'button',
      className: 'dshc-iconbtn',
      title: t('chat.questionSkip'),
      'aria-label': t('chat.questionSkip'),
      onClick: () => { void dismissQuestion() },
    }, React.createElement(CloseIcon))),
  questionMultiple
    ? React.createElement('p', { className: 'dshc-question__text' }, t('chat.questionMultiple'))
    : React.createElement(React.Fragment, null,
      questionItem && React.createElement('p', { className: 'dshc-question__text' }, questionItem.question),
      questionItem?.detail && React.createElement('p', { className: 'dshc-question__detail' }, questionItem.detail),
      React.createElement('div', { className: 'dshc-question__options' },
        (questionItem?.options ?? []).map((option, index) => React.createElement('button', {
          key: option.label,
          type: 'button',
          className: 'dshc-question__option',
          'data-selected': selected === option.label ? 'true' : 'false',
          onClick: () => setSelected(selected === option.label ? null : option.label),
        },
        React.createElement('span', { className: 'dshc-question__index' }, String(index + 1)),
        React.createElement('span', { className: 'dshc-question__label' }, option.label),
        option.description && React.createElement('span', { className: 'dshc-question__desc' }, option.description)))),
      React.createElement('input', {
        className: 'dshc-question__input',
        value: custom,
        placeholder: t('chat.questionInput'),
        'aria-label': t('chat.questionInput'),
        onChange: (event: React.ChangeEvent<HTMLInputElement>) => setCustom(event.target.value),
      }),
      questionError && React.createElement('p', { className: 'dshc-question__error', role: 'alert' }, questionError)),
  questionMultiple
    ? React.createElement('div', { className: 'dshc-question__foot' },
      React.createElement('button', { type: 'button', className: 'dshc-question__submit', onClick: onOpenConversation }, t('chat.openFull')))
    : React.createElement('div', { className: 'dshc-question__foot' },
      React.createElement('button', {
        type: 'button',
        className: 'dshc-question__skip',
        onClick: () => { void dismissQuestion() },
      }, t('chat.questionSkip')),
      React.createElement('button', {
        type: 'button',
        className: 'dshc-question__submit',
        disabled: answering || (selected === null && custom.trim().length === 0),
        onClick: () => { void answerQuestion() },
      }, t('chat.questionSubmit'))))),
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
    React.createElement('div', { className: 'dshc-chat__tools' },
      React.createElement('span', { className: 'dshc-chat__hint' }, t('chat.enterHint')),
      running
        ? React.createElement('button', {
          type: 'button',
          className: 'dshc-chat__stop',
          title: t('chat.stop'),
          'aria-label': t('chat.stop'),
          onClick: () => { void stop() },
        }, t('chat.stop'))
        : React.createElement('button', {
          type: 'button',
          className: 'dshc-chat__send',
          title: t('chat.send'),
          'aria-label': t('chat.send'),
          disabled: busy || draft.trim().length === 0 || !resolved.binding,
          onClick: () => { void submit() },
        }, React.createElement(ArrowUpIcon, { size: 16 })))),
  // 四边 + 四角尺寸手柄：拖哪条边只动那条边，方向键同样可用，尺寸写 localStorage。
  ...CHAT_HANDLES.map((handle) => React.createElement('div', {
    key: handle,
    className: 'dshc-chat__handle',
    'data-handle': handle,
    role: 'separator',
    tabIndex: 0,
    'aria-label': t(`chat.resize.${handle}`),
    title: t(`chat.resize.${handle}`),
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => startResize(handle, event),
    onPointerMove: onResizePointerMove,
    onPointerUp: endResize,
    onPointerCancel: endResize,
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => onResizeKeyDown(handle, event),
  })))
}

function ChatRowView({ row, t }: { row: ChatRow; t: Translate }): React.ReactElement {
  if (row.role === 'user') {
    return React.createElement('div', { className: 'dshc-msg', 'data-role': 'user' },
      React.createElement('div', { className: 'dshc-msg__bubble', 'data-pending': row.pending ? 'true' : undefined },
        row.text,
        row.pending && React.createElement('span', { className: 'dshc-msg__pending' }, t('chat.sending'))))
  }
  if (row.role === 'tool') {
    const state = row.tool?.state ?? 'running'
    const label = state === 'done' ? t('chat.toolDone') : state === 'failed' ? t('chat.toolFailed') : t('chat.toolRunning')
    return React.createElement('div', {
      className: 'dshc-tool',
      'data-state': state,
    },
    React.createElement(ToolIcon, { size: 14 }),
    React.createElement('span', { className: 'dshc-tool__name' }, row.tool?.name ?? row.text),
    React.createElement('span', { className: 'dshc-tool__state' }, label))
  }
  if (row.role === 'context') {
    return React.createElement('div', { className: 'dshc-context' },
      React.createElement(FileIcon, { size: 14 }),
      React.createElement('span', null, `${t('chat.contextInjected')} · ${row.text}`))
  }
  if (row.role === 'meta') {
    return React.createElement('div', { className: 'dshc-meta' }, row.text)
  }
  if (row.role === 'error') {
    return React.createElement('div', { className: 'dshc-error', role: 'alert' },
      React.createElement('span', { className: 'dshc-error__dot', 'aria-hidden': true }),
      React.createElement('div', { className: 'dshc-error__body' },
        React.createElement('span', { className: 'dshc-error__title' }, t('chat.errorTitle')),
        React.createElement('span', null, row.text)))
  }
  return React.createElement('div', { className: 'dshc-msg', 'data-role': 'assistant', 'data-running': row.running ? 'true' : undefined },
    row.reasoning && React.createElement('details', { className: 'dshc-reasoning' },
      React.createElement('summary', null,
        React.createElement('span', { className: 'dshc-reasoning__label' }, t('chat.reasoning')),
        React.createElement('span', { className: 'dshc-reasoning__preview' }, ` · ${row.reasoning.replace(/\s+/g, ' ').slice(0, 80)}`)),
      React.createElement('div', { className: 'dshc-reasoning__body' }, row.reasoning)),
    row.text
      ? React.createElement(Markdown, { text: row.text })
      : React.createElement('div', { className: 'dshc-msg__typing' }, t('chat.thinking')))
}
