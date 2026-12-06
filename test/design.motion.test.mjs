/**
 * 独立动效库契约：与交互库平行、互不侵入、可被真实页面注入并生效。
 *
 * 动效库和交互库的分工是硬边界：动效只管「怎么动」，交互只管「怎么响应操作」。
 * 因此这里既验证正向产物，也用负例证明校验器会在两个库互相侵入时失败。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { validateMotions } from '../scripts/design/design-validate.mjs'
import { loadBundle } from './helpers/dsh.mjs'

const root = resolve(import.meta.dirname, '..')
const doc = JSON.parse(readFileSync(join(root, 'design-systems', 'motions', 'motions.json'), 'utf8'))
const css = readFileSync(join(root, 'design-systems', 'motions', 'motions.css'), 'utf8')
const js = readFileSync(join(root, 'design-systems', 'motions', 'motions.js'), 'utf8')
const manifest = JSON.parse(readFileSync(join(root, 'dist/design/styles/tianshu-original/tokens.manifest.json'), 'utf8'))

function motionErrors(docValue, cssValue, jsValue) {
  const errors = []
  validateMotions(docValue, cssValue, jsValue, { vars: manifest.vars, componentClasses: manifest.componentClasses }, errors)
  return errors
}

function readZipEntries(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  assert.ok(eocd >= 0, '应能找到 zip EOCD')
  const count = buf.readUInt16LE(eocd + 10)
  let off = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(off), 0x02014b50, '中央目录头签名')
    const nameLen = buf.readUInt16LE(off + 28)
    const extraLen = buf.readUInt16LE(off + 30)
    const commentLen = buf.readUInt16LE(off + 32)
    entries.push(buf.subarray(off + 46, off + 46 + nameLen).toString('utf8'))
    off += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function exportZip(cwd) {
  const open = await (await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)).tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
  assert.ok(!open.isError, open.content)
  const match = open.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)
  assert.ok(match, `未返回合法画布 URL：${open.content}`)
  const token = new URL(match[0]).searchParams.get('ws')
  const base = new URL(match[0]).origin
  const res = await fetch(`${base}/api/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-DSH-Canvas': '1' },
    body: JSON.stringify({ ws: token, kind: 'zip' }),
  })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(body.ok, JSON.stringify(body))
  const file = body.files.find((item) => item.name.endsWith('.zip'))
  assert.ok(file, '应产出 zip')
  return { names: readZipEntries(readFileSync(file.path)), path: file.path }
}

test('真实动效库通过契约校验', () => {
  assert.deepEqual(motionErrors(doc, css, js), [])
})

test('动效库 45 个模式，id 唯一，全部 ts-m- 前缀与 data-ts-m-* 根属性', () => {
  assert.equal(doc.motions.length, 45)
  const ids = new Set()
  for (const entry of doc.motions) {
    assert.ok(!ids.has(entry.id), `动效 id 重复：${entry.id}`)
    ids.add(entry.id)
    assert.match(entry.rootAttr, /^data-ts-m-/)
    for (const cls of entry.classes) assert.ok(cls.startsWith('ts-m-'), `${entry.id} 的类 ${cls} 不是 ts-m- 前缀`)
    assert.ok(['shorten', 'disable'].includes(entry.reducedMotion))
    assert.ok(entry.skeletonHtml.length > 0)
    if (entry.trigger !== undefined) {
      assert.ok(['load', 'hover', 'scroll', 'loop', 'interaction'].includes(entry.trigger), `${entry.id} 的 trigger 非法：${entry.trigger}`)
    }
  }
  // 分类覆盖：新引入的五类都必须在 JSON 里真实存在（防止只改计数不改内容）。
  const categories = new Set(doc.motions.map((entry) => entry.category))
  for (const category of ['entrance', 'feedback', 'ambient', 'scroll', 'text']) {
    assert.ok(categories.has(category), `缺少动效分类：${category}`)
  }
})

test('负例：trigger 只能是 load / hover / scroll / loop / interaction', () => {
  const broken = JSON.parse(JSON.stringify(doc))
  broken.motions[0].trigger = 'click'
  assert.ok(motionErrors(broken, css, js).some((e) => e.includes('trigger')))
})

test('动效库与交互库完全独立：源码不引用交互运行时与类', () => {
  for (const source of [css, js]) {
    assert.ok(!/tianshu-interactions/.test(source), '动效库不得引用交互运行时')
    assert.ok(!/\bts-i-[a-z]/.test(source), '动效库不得使用交互类')
    assert.ok(!/\bdata-ts-(?!m-)[a-z]/.test(source), '动效库不得使用交互根属性')
  }
  for (const entry of doc.motions) {
    for (const cls of entry.classes) assert.ok(!cls.startsWith('ts-i-'), `${entry.id} 使用了交互类`)
  }
})

test('动效运行时禁用能力与减少动效策略', () => {
  assert.ok(!/\bfetch\s*\(/.test(js))
  assert.ok(!/localStorage|sessionStorage/.test(js))
  assert.ok(!/https?:\/\//.test(js))
  assert.ok(/prefers-reduced-motion/.test(css), 'motions.css 必须有减少动效块')
  assert.ok(!/(?:^|[;{\s])animation\s*:\s*none/.test(css), '不能用 animation: none（会吞掉 animationend）')
})

test('负例：动效骨架使用交互根属性/交互类必须报错', () => {
  const broken = JSON.parse(JSON.stringify(doc))
  broken.motions[0].skeletonHtml = '<div class="ts-m-enter" data-ts-tabs>x</div>'
  assert.ok(motionErrors(broken, css, js).some((e) => e.includes('交互根属性')))
  broken.motions[0].skeletonHtml = '<div class="ts-m-enter ts-i-tabs" data-ts-m-enter>x</div>'
  assert.ok(motionErrors(broken, css, js).some((e) => e.includes('交互类')))
})

test('负例：未定义变量、非法 rootAttr 与重复 id 必须报错', () => {
  assert.ok(motionErrors(doc, css + '\n.ts-m-ghost { color: var(--ts-nope); }', js).some((e) => e.includes('未定义的变量')))
  const broken = JSON.parse(JSON.stringify(doc))
  broken.motions[0].rootAttr = 'data-ts-enter'
  broken.motions.push({ ...broken.motions[1] })
  const errors = motionErrors(broken, css, js)
  assert.ok(errors.some((e) => e.includes('data-ts-m-*')))
  assert.ok(errors.some((e) => e.includes('重复')))
})

test('注入链路：纯 CSS 动效只注入 motions.css，且不注入交互运行时', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    const html = '<html><head></head><body><div class="ts-m-enter" data-ts-m-enter>标题</div><div class="ts-m-pulse" data-ts-m-pulse></div></body></html>'
    const r = await tools.dsh_canvas_upsert_page.execute({ input: { html, title: '动效页' }, cwd })
    const id = r.content.match(/id=([\w-]+)/)[1]
    const saved = readFileSync(join(cwd, '.dsh-canvas', 'pages', `${id}.html`), 'utf8')
    assert.ok(saved.includes('<style id="tianshu-motions"'), '应注入动效样式')
    assert.ok(!saved.includes('<script id="tianshu-motions"'), '纯 CSS 动效不应注入运行时')
    assert.ok(!saved.includes('id="tianshu-interactions"'), '未用交互不应注入交互运行时')
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('注入链路：rise-in 注入动效运行时，与交互运行时互不覆盖', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-js-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    const html = '<html><head></head><body><div class="ts-m-rise" data-ts-m-rise>区块</div><div class="ts-tabs" data-ts-tabs><button class="ts-tab" data-ts-tab="a">A</button></div><div data-ts-panel="a">A</div></body></html>'
    const r = await tools.dsh_canvas_upsert_page.execute({ input: { html, title: '动效+交互' }, cwd })
    const id = r.content.match(/id=([\w-]+)/)[1]
    const saved = readFileSync(join(cwd, '.dsh-canvas', 'pages', `${id}.html`), 'utf8')
    assert.ok(saved.includes('<script id="tianshu-motions"'), 'rise-in 需要动效运行时')
    assert.ok(saved.includes('<script id="tianshu-interactions"'), 'tabs 需要交互运行时')
    assert.equal(saved.split('id="tianshu-motions"').length - 1, 2, 'motions 样式 + 脚本各一处')
    assert.equal(saved.split('id="tianshu-interactions"').length - 1, 2, 'interactions 样式 + 脚本各一处')
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('注入链路：页面暂停标记注入动效运行时', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-pause-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    const html = '<div data-ts-m-pausable><button data-ts-m-pause-toggle>暂停演示</button><div class="ts-m-float" data-ts-m-float></div></div>'
    const r = await tools.dsh_canvas_upsert_page.execute({ input: { html, title: '暂停页' }, cwd })
    const id = r.content.match(/id=([\w-]+)/)[1]
    const saved = readFileSync(join(cwd, '.dsh-canvas', 'pages', `${id}.html`), 'utf8')
    assert.ok(saved.includes('<style id="tianshu-motions"'))
    assert.ok(saved.includes('<script id="tianshu-motions"'), '暂停需要动效运行时')
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('dsh_canvas_style action=motion 取骨架，未知 id 报错，get 列出动效库', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-get-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    const one = await tools.dsh_canvas_style.execute({ input: { action: 'motion', motion_id: 'enter-blur' }, cwd })
    assert.ok(!one.isError, one.content)
    assert.ok(one.content.includes('data-ts-m-enter'))
    assert.match(one.content, /触发方式：页面加载即播放（无需操作）（trigger=load）/, one.content)
    // 非交互触发必须显式提示抓帧审计不适用（否则用户会以为审计能证明它动起来了）。
    const looped = await tools.dsh_canvas_style.execute({ input: { action: 'motion', motion_id: 'float-x' }, cwd })
    assert.ok(!looped.isError, looped.content)
    assert.match(looped.content, /trigger=loop/, looped.content)
    assert.match(looped.content, /抓帧审计只适用于交互触发/, looped.content)
    const bad = await tools.dsh_canvas_style.execute({ input: { action: 'motion', motion_id: 'nope' }, cwd })
    assert.equal(bad.isError, true)
    const list = await tools.dsh_canvas_style.execute({ input: { action: 'get' }, cwd })
    assert.match(list.content, /动效库（45，独立于交互库）/)
    assert.match(list.content, /交互库（26）/)
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('lint：用了动效但缺动效样式报 motion，ts-m-* 不误报组件类', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-lint-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    const r = await tools.dsh_canvas_check_style.execute({
      input: { html: '<div class="ts-m-enter" data-ts-m-enter>标题</div><div class="ts-m-rise" data-ts-m-rise>区块</div>' },
      cwd,
    })
    assert.match(r.content, /\[motion\]/)
    assert.doesNotMatch(r.content, /组件目录无此类/)
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('导出：纯 CSS 动效只挂 motions.css；混合页面才挂 motions.js，且不误挂交互资产', async () => {
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-motion-export-'))
  try {
    await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    await tools.dsh_canvas_upsert_page.execute({ input: { html: '<div class="ts-m-enter" data-ts-m-enter>标题</div>', title: '纯动效' }, cwd })
    const pure = await exportZip(cwd)
    assert.ok(pure.names.includes('assets/motions.css'))
    assert.ok(!pure.names.includes('assets/motions.js'), '纯 CSS 动效不应导出 motions.js')
    assert.ok(!pure.names.includes('assets/interactions.css'), '动效不能误触发交互资产')

    await tools.dsh_canvas_upsert_page.execute({ input: { html: '<div class="ts-m-rise" data-ts-m-rise>区块</div><div class="ts-tabs" data-ts-tabs><button class="ts-tab" data-ts-tab="a">A</button></div><div data-ts-panel="a">A</div>', title: '混合' }, cwd })
    const mixed = await exportZip(cwd)
    assert.ok(mixed.names.includes('assets/motions.css'))
    assert.ok(mixed.names.includes('assets/motions.js'), 'rise-in 应导出 motions.js')
    assert.ok(mixed.names.includes('assets/interactions.css'), 'tabs 应导出交互资产')
    assert.ok(mixed.names.includes('assets/interactions.js'))
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
