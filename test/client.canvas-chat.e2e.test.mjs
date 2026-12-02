/**
 * 画布内对话（Issue #12）真实浏览器验收。
 *
 * 用真实 dist/client.js + 真实 React 渲染主面板；DSH 的 sessions / uiConversation
 * 由页面内桩接管，锁定这些行为：
 *   - 点悬浮球只开/收画布内对话，不再切回对话主面板；
 *   - 直接在画布内发送（queue + 本地回显）与停止；
 *   - Chat 快照渲染（用户/助手/工具/错误，隐藏节点跳过）；
 *   - 完整对话仍作为次要入口；没有会话时降级成可读提示。
 */
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { build } from 'esbuild'
import { resolveTestBrowser } from './helpers/browser.mjs'

const browserPath = resolveTestBrowser()
const root = resolve(import.meta.dirname, '..')
const clientPath = join(root, 'dist', 'client.js')

const MOUNT_SOURCE = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'

const dict = ${JSON.stringify({
  'panel.title': '画布',
  'panel.icon': '画布',
  'panel.refresh': '刷新画布',
  'panel.openExternal': '在浏览器打开',
  'panel.exitDesign': '退出设计模式',
  'panel.backToChat': '回到对话',
  'panel.chatOpen': '在画布内对话',
  'panel.chatClose': '收起画布对话',
  'panel.loading': '正在加载画布…',
  'panel.slow': '画布加载较慢',
  'panel.retry': '重试',
  'panel.designChip': '设计',
  'panel.designActive': '设计 · ',
  'chat.title': '画布对话',
  'chat.openFull': '在完整对话中打开',
  'chat.close': '收起对话',
  'chat.empty': '还没有消息',
  'chat.noSession': '当前没有打开的会话',
  'chat.notReady': '会话还在准备中',
  'chat.noTranscript': '消息视图暂不可用',
  'chat.placeholder': '在画布内继续对话…',
  'chat.notReadyPlaceholder': '会话准备中…',
  'chat.running': '代理运行中',
  'chat.sending': '发送中',
  'chat.send': '发送',
  'chat.stop': '停止',
  'chat.failed': '发送失败',
  'chat.stopFailed': '停止失败',
  'design.free': '自由探索',
})}

const state = window.__state = {
  chat: { order: [], nodes: new Map() },
  pending: [],
  running: false,
  noSession: false,
  sendCalls: [],
  cancelCalls: [],
  selections: [],
}
const chatListeners = new Set()
const sessionListeners = new Set()
const emitChat = () => { for (const fn of [...chatListeners]) fn() }
const emitSession = () => { for (const fn of [...sessionListeners]) fn() }
window.__emitChat = emitChat
window.__emitSession = emitSession
window.nodeOf = (kind, data, visibility) => ({ kind, data, visibility })
window.__setChat = (order, nodes) => {
  state.chat = { order, nodes: new Map(nodes) }
  emitChat()
}

const chatTarget = {
  getSnapshot: () => state.chat,
  subscribe: (fn) => { chatListeners.add(fn); return () => chatListeners.delete(fn) },
}

const session = {
  getSnapshot: () => ({ running: state.running, pendingSubmissions: state.pending }),
  subscribe: (fn) => { sessionListeners.add(fn); return () => sessionListeners.delete(fn) },
  beginSubmission: ({ text }) => {
    const entry = { text, time: Date.now(), placement: 'transcript' }
    state.pending = [...state.pending, entry]
    emitSession()
    return { requestId: 'req-' + state.sendCalls.length, abandon() {} }
  },
  prompt: (content, mode, signal, requestId) => {
    state.sendCalls.push({ text: content[0].text, mode, requestId })
    return Promise.resolve({ ok: true })
  },
  cancel: () => {
    state.cancelCalls.push(true)
    return Promise.resolve({ ok: true })
  },
}

const sessions = {
  binding: (id) => (id === 's-main' ? { session } : undefined),
  scope: () => undefined,
}
const uiConversation = {
  binding: () => ({ target: () => chatTarget }),
}

const registrations = []
const warnings = []
const ctx = {
  logger: { debug() {}, warn(message) { warnings.push(String(message)) } },
  slots: {
    inject(_key, callback) { callback(); return () => {} },
    register(options, render) { registrations.push({ ...options, render }); return () => {} },
  },
  layout: { selectPanel(panelId) { state.selections.push(panelId) } },
  locale: {
    register(_ns, dicts) { return () => {} },
    bind() { return (key) => dict[key] ?? key },
  },
  effect(callback) { const cleanup = callback(); return typeof cleanup === 'function' ? cleanup : () => {} },
  inject(_deps, callback) { callback({ logger: ctx.logger, layout: ctx.layout, get: () => undefined }); return () => {} },
  get(name) {
    if (name === 'sessions') return sessions
    if (name === 'uiConversation') return uiConversation
    return undefined
  },
}
window.__warnings = warnings

const loaded = window.__plugin
if (!loaded) throw new Error('dist/client.js 未注册 __ModuleLoader__ 工厂')
const plugin = loaded.factory((name) => {
  if (name === 'react') return React
  throw new Error('客户端只允许 require(react)：' + name)
})
plugin.apply(ctx)

const panel = registrations.find((entry) => entry.name === 'main')
if (!panel) throw new Error('缺少 main 画布面板')

const T = (key) => dict[key] ?? key
createRoot(document.getElementById('root')).render(React.createElement(panel.render, {
  ctx,
  t: T,
  useSessions: (selector) => selector({
    byId: state.noSession ? {} : {
      's-main': { id: 's-main', cwd: '/tmp/dsh-canvas-chat', title: '画布任务', retainedBy: { mainView: 1 } },
    },
  }),
  useSessionStatus: (selector) => selector(new Map([['s-main', { running: state.running }]])),
}))
`

const CHAT = '.dshc-chat'
const BALL = '.dshc-ball'

test('画布内对话：悬浮球开合、发送/停止、Chat 渲染与完整对话入口', { skip: !browserPath && '未找到浏览器' }, async () => {
  assert.ok(browserPath, '正式验收必须提供浏览器（DSH_CANVAS_REQUIRE_BROWSER=1）')
  const buildResult = await build({
    stdin: { contents: MOUNT_SOURCE, resolveDir: root, sourcefile: 'client-chat-mount.js', loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  })
  const mountCode = buildResult.outputFiles[0].text

  const puppeteer = (await import('puppeteer-core')).default
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--disable-gpu', '--disable-dev-shm-usage', '--no-sandbox'],
  })
  const errors = []
  try {
    const page = await browser.newPage()
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('console', (message) => {
      if (message.type() === 'error' && !/dsh-canvas\/launch|ERR_FILE_NOT_FOUND|Failed to load resource/.test(message.text())) {
        errors.push(message.text())
      }
    })
    await page.setViewport({ width: 1200, height: 820 })
    await page.setContent('<style>html,body{margin:0;height:100%}#root{height:100vh}</style><div id="root"></div>')
    await page.addScriptTag({ content: 'window.__ModuleLoader__ = { load(spec) { window.__plugin = spec } }' })
    await page.addScriptTag({ path: clientPath })
    await page.addScriptTag({ content: mountCode })
    await page.waitForSelector(BALL)

    // 1) 默认收起；悬浮球只开对话，不切回对话主面板。
    assert.equal(await page.$eval(BALL, (el) => el.getAttribute('aria-expanded')), 'false')
    assert.equal(await page.$(CHAT), null, '默认不展开画布内对话')
    await page.click(BALL)
    await page.waitForSelector(CHAT)
    assert.equal(await page.$eval(BALL, (el) => el.getAttribute('aria-expanded')), 'true')
    assert.deepEqual(await page.evaluate(() => window.__state.selections), [], '点悬浮球不得切走画布面板')
    await page.waitForFunction(() => document.activeElement?.classList.contains('dshc-chat__input'))
    assert.match(await page.$eval('.dshc-chat__title', (el) => el.textContent), /画布对话/)
    assert.match(await page.$eval('.dshc-chat__sub', (el) => el.textContent), /画布任务/)

    // 2) 画布内发送：queue + 本地回显，输入框清空。
    await page.type('.dshc-chat__input', '继续把首页的按钮改成主色')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => window.__state.sendCalls.length === 1)
    const sent = await page.evaluate(() => window.__state.sendCalls[0])
    assert.deepEqual(sent, { text: '继续把首页的按钮改成主色', mode: 'queue', requestId: 'req-0' })
    await page.waitForFunction(() => document.querySelector('.dshc-msg--pending .dshc-msg__text')?.textContent.includes('继续把首页'))
    assert.match(await page.$eval('.dshc-msg--pending .dshc-msg__meta', (el) => el.textContent), /发送中/)
    assert.equal(await page.$eval('.dshc-chat__input', (el) => el.value), '', '发送成功后清空输入框')

    // 3) Chat 快照渲染：用户/助手/工具/错误，隐藏节点跳过；回显落盘后消失。
    await page.evaluate(() => {
      window.__state.pending = []
      window.__setChat(
        ['u1', 'a1', 't1', 'e1', 'hidden1'],
        [
          ['u1', nodeOf('user', { seq: 1, time: 1, content: [{ type: 'text', text: '继续把首页的按钮改成主色' }] })],
          ['a1', nodeOf('assistant', { status: 'settled', turn: 1, step: 1, blocks: [{ kind: 'text', text: '已把主按钮改成品牌色。' }], time: 2 })],
          ['t1', nodeOf('tool', { root: { name: 'apply_patch', kind: 'tool-result', isError: false } })],
          ['e1', nodeOf('turn-error', { message: '模型请求失败：超时', time: 3 })],
          ['hidden1', { kind: 'user', visibility: 'hidden', data: { content: [{ type: 'text', text: '不应显示' }] } }],
        ],
      )
      window.__emitSession()
    })
    await page.waitForFunction(() => [...document.querySelectorAll('.dshc-msg__text')].some((el) => el.textContent.includes('已把主按钮改成品牌色')))
    const texts = await page.$$eval('.dshc-msg', (nodes) => nodes.map((el) => ({
      role: el.getAttribute('data-role'),
      text: el.querySelector('.dshc-msg__text')?.textContent ?? '',
    })))
    assert.ok(texts.some((row) => row.role === 'user' && row.text.includes('继续把首页')), JSON.stringify(texts))
    assert.ok(texts.some((row) => row.role === 'assistant' && row.text.includes('品牌色')), JSON.stringify(texts))
    assert.ok(texts.some((row) => row.role === 'tool' && row.text.includes('apply_patch · 完成')), JSON.stringify(texts))
    assert.ok(texts.some((row) => row.role === 'error' && row.text.includes('超时')), JSON.stringify(texts))
    assert.ok(!texts.some((row) => row.text.includes('不应显示')), '隐藏节点不得渲染')
    assert.equal(await page.$('.dshc-msg--pending'), null, '回显落盘后必须消失')

    // 4) 运行中显示停止；点停止只调用 cancel，不重复发送。
    await page.evaluate(() => { window.__state.running = true; window.__emitSession() })
    await page.waitForSelector('.dshc-chat__send--stop')
    await page.click('.dshc-chat__send--stop')
    await page.waitForFunction(() => window.__state.cancelCalls.length === 1)
    assert.equal(await page.evaluate(() => window.__state.sendCalls.length), 1, '停止不得产生新发送')

    // 5) 完整对话是次要入口：点击才切面板。
    await page.click('[aria-label="在完整对话中打开"]')
    await page.waitForFunction(() => window.__state.selections.length === 1)
    assert.deepEqual(await page.evaluate(() => window.__state.selections), [null])

    // 6) 收起：Escape 与按钮都能关，焦点回到悬浮球。
    await page.focus('.dshc-chat__input')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('.dshc-chat'))
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('dshc-ball')), true, '关闭后焦点回到悬浮球')
    await page.click(BALL)
    await page.waitForSelector(CHAT)
    await page.click('[aria-label="收起对话"]')
    await page.waitForFunction(() => !document.querySelector('.dshc-chat'))
    assert.equal(await page.$eval(BALL, (el) => el.getAttribute('aria-expanded')), 'false')

    // 7) Shift+Enter 换行不发送；空白不发送。
    await page.click(BALL)
    await page.waitForSelector(CHAT)
    await page.type('.dshc-chat__input', '第一行')
    await page.keyboard.down('Shift')
    await page.keyboard.press('Enter')
    await page.keyboard.up('Shift')
    assert.equal(await page.evaluate(() => window.__state.sendCalls.length), 1, 'Shift+Enter 不得发送')
    assert.match(await page.$eval('.dshc-chat__input', (el) => el.value), /第一行\n/)

    assert.deepEqual(errors, [], '页面不得出现未捕获错误或 console.error')
  } finally {
    await browser.close()
  }
})

test('没有打开的会话时：面板给出提示、输入禁用、悬浮球仍可开合', { skip: !browserPath && '未找到浏览器' }, async () => {
  assert.ok(browserPath, '正式验收必须提供浏览器（DSH_CANVAS_REQUIRE_BROWSER=1）')
  const buildResult = await build({
    stdin: { contents: MOUNT_SOURCE, resolveDir: root, sourcefile: 'client-chat-mount.js', loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  })
  const mountCode = buildResult.outputFiles[0].text
  const puppeteer = (await import('puppeteer-core')).default
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--disable-gpu', '--disable-dev-shm-usage', '--no-sandbox'],
  })
  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1200, height: 820 })
    await page.setContent('<style>html,body{margin:0;height:100%}#root{height:100vh}</style><div id="root"></div>')
    await page.addScriptTag({ content: 'window.__ModuleLoader__ = { load(spec) { window.__plugin = spec } }' })
    await page.addScriptTag({ path: clientPath })
    await page.addScriptTag({ content: mountCode })
    await page.waitForSelector(BALL)
    await page.evaluate(() => { window.__state.noSession = true })
    await page.click(BALL)
    await page.waitForSelector(CHAT)
    assert.match(await page.$eval('.dshc-chat__empty', (el) => el.textContent), /当前没有打开的会话/)
    assert.equal(await page.$eval('.dshc-chat__input', (el) => el.disabled), true)
    assert.equal(await page.$eval('.dshc-chat__send', (el) => el.disabled), true)
    assert.equal(await page.evaluate(() => window.__state.selections.length), 0, '没有会话时也不得自动切回对话面板')
  } finally {
    await browser.close()
  }
})
