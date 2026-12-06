/**
 * 交互排版 HTTP 端到端（不启浏览器）。
 *
 * 锁定这些行为：
 *  - 按页面跳转关系（手动连线 + 派生的链接连线）竖向分层，层号严格递增；
 *  - 同层/跨层都不重叠，坐标是非负整数；
 *  - 幂等：同输入第二次 moved=0 且 project.json 逐字节不变；
 *  - 排布只改坐标与实测高度缓存，保留连线/批注/视口；
 *  - 没有任何可用连线时回退成网格并如实返回 usedMode=grid；
 *  - 环（回边）不会把层号推高，孤立页面排在最深层之后；
 *  - 缺 mode 等价于 mode=grid；未知 mode 400；缺 X-DSH-Canvas 403。
 */
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadBundle } from './helpers/dsh.mjs'

const root = resolve(import.meta.dirname, '..')
const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

async function openWorkspace(prefix) {
  const cwd = mkdtempSync(join(tmpdir(), prefix))
  const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
  assert.ok(!opened.isError, opened.content)
  const url = new URL(opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)[0])
  return { cwd, url, ws: url.searchParams.get('ws') }
}

function readProject(cwd) {
  return JSON.parse(readFileSync(join(cwd, '.dsh-canvas', 'project.json'), 'utf8'))
}

async function postJson(url, ws, path, body, header = true) {
  return fetch(url.origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(header ? { 'X-DSH-Canvas': '1' } : {}) },
    body: JSON.stringify({ ws, ...body }),
  })
}

const main = await openWorkspace('dshc-ia-layout-')
const gridOnly = await openWorkspace('dshc-ia-grid-')
const empty = await openWorkspace('dshc-ia-empty-')
try {
  /** 建页：初始坐标故意错开，排布必须无视当前坐标重新分层。 */
  async function addPage(id, title, x, y, html = `<html><body><p>${title}</p></body></html>`) {
    const added = await tools.dsh_canvas_upsert_page.execute({
      input: { id, title, x, y, width: 1440, height: 900, html },
      cwd: main.cwd,
    })
    assert.ok(!added.isError, added.content)
  }

  for (const [id, title, x, y] of [
    ['page-a', '登录', 2000, 1500],
    ['page-b', '列表', 0, 0],
    ['page-c', '详情', 900, 3000],
    ['page-d', '打包', 3000, 0],
    ['page-e', '打印', 0, 4000],
    ['page-f', '入口页', 500, 500],
    ['page-g', '环一', 1200, 2400],
    ['page-h', '环二', 2600, 3600],
  ]) {
    await addPage(id, title, x, y)
  }

  // 手动连线 a→b、b→c（画布上的流程表达）；g↔h 组成一个没有入口的环组件。
  for (const [source, target] of [['page-a', 'page-b'], ['page-b', 'page-c'], ['page-g', 'page-h'], ['page-h', 'page-g']]) {
    const linked = await tools.dsh_canvas_arrange.execute({ input: { action: 'link', source, target }, cwd: main.cwd })
    assert.ok(!linked.isError, linked.content)
  }
  // 派生连线 c→d、d→e：页面 HTML 里的可解析跳转（页面都在之后写入，链接能解析成真实 id）。
  await addPage('page-c', '详情', 900, 3000, '<html><body><p>详情</p><a href="page-d.html">去打包</a></body></html>')
  await addPage('page-d', '打包', 3000, 0, '<html><body><p>打包</p><a href="page-e.html">去打印</a></body></html>')

  const projectResponse = await fetch(`${main.url.origin}/api/project?ws=${main.ws}`, {
    headers: { 'X-DSH-Canvas': '1' },
  })
  const navProject = await projectResponse.json()
  assert.ok(
    (navProject.navLinks ?? []).some((link) => link.source === 'page-c' && link.target === 'page-d'),
    '页面内的跳转应派生成 c→d 连线',
  )

  const comment = await postJson(main.url, main.ws, '/api/comments', {
    op: 'add',
    pageId: 'page-a',
    xpath: '/html[1]/body[1]/p[1]',
    tagName: 'p',
    note: '交互排版后保留',
  })
  assert.equal(comment.status, 200)

  const before = readProject(main.cwd)
  const viewport = before.viewport

  const first = await postJson(main.url, main.ws, '/api/nodes', {
    op: 'layout',
    mode: 'interaction',
    heights: { 'page-a': 1200 },
  })
  assert.equal(first.status, 200)
  const firstBody = await first.json()
  assert.equal(firstBody.ok, true)
  assert.equal(firstBody.mode, 'interaction')
  assert.equal(firstBody.usedMode, 'interaction', '有连线时必须真的按交互排版')
  assert.equal(firstBody.positions.length, 8)
  assert.ok(firstBody.moved >= 5, `初始坐标错开，至少 5 个节点应被移动：${firstBody.moved}`)

  const after = readProject(main.cwd)
  assert.deepEqual(after.viewport, viewport, '交互排版不应改视口')
  assert.equal(after.edges.length, 4, '交互排版不应改手动连线')
  assert.equal(after.comments.length, 1, '交互排版不应丢批注')
  assert.equal(after.comments[0].note, '交互排版后保留')
  assert.equal(after.pageHeights?.['page-a'], 1200, '交互排版要保留实测高度缓存')

  const byId = Object.fromEntries(after.nodes.map((node) => [node.id, node]))
  for (const node of after.nodes) {
    assert.ok(Number.isInteger(node.x) && Number.isInteger(node.y), `${node.id} 坐标必须是整数`)
    assert.ok(node.x >= 0 && node.y >= 0, `${node.id} 坐标必须非负`)
  }
  for (let i = 0; i < after.nodes.length; i++) {
    for (let j = i + 1; j < after.nodes.length; j++) {
      assert.equal(overlaps(after.nodes[i], after.nodes[j]), false, `不应重叠：${after.nodes[i].id} / ${after.nodes[j].id}`)
    }
  }
  // a→b→c→d→e 是一条链：必须一层一层往下（y 严格递增）。
  const chain = ['page-a', 'page-b', 'page-c', 'page-d', 'page-e']
  for (let index = 1; index < chain.length; index++) {
    const previous = byId[chain[index - 1]]
    const current = byId[chain[index]]
    assert.ok(current.y > previous.y, `${chain[index]} 应在 ${chain[index - 1]} 下一层：${current.y} <= ${previous.y}`)
  }
  // 没有任何连线的页面统一排在最深层之后（不占主流程的层）。
  assert.ok(byId['page-f'].y > byId['page-h'].y, '无连线的页面应排在所有连线流程之后')
  // 只有环的组件（g↔h）：以创建序第一个为入口，层号仍严格递增，不会塌成一层。
  assert.ok(byId['page-g'].y > byId['page-e'].y, '整片是环的组件应排在主流程之后')
  assert.ok(byId['page-h'].y > byId['page-g'].y, '环组件内部也应逐层排开')

  // 幂等：同输入第二次不写盘、字节不变。
  const beforeBytes = readFileSync(join(main.cwd, '.dsh-canvas', 'project.json'))
  await sleep(20)
  const second = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(second.status, 200)
  const secondBody = await second.json()
  assert.equal(secondBody.moved, 0, '第二次交互排版应幂等（位置只取决于连线与创建序）')
  assert.deepEqual(readFileSync(join(main.cwd, '.dsh-canvas', 'project.json')), beforeBytes, '幂等时不应写盘')

  // 回边（环）：e→a 不应把任何页面推到更深的层，也不应打乱已排好的顺序。
  const backEdge = await tools.dsh_canvas_arrange.execute({ input: { action: 'link', source: 'page-e', target: 'page-a' }, cwd: main.cwd })
  assert.ok(!backEdge.isError, backEdge.content)
  const cyclic = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(cyclic.status, 200)
  const cyclicBody = await cyclic.json()
  assert.equal(cyclicBody.usedMode, 'interaction')
  const cyclicProject = readProject(main.cwd)
  const cyclicById = Object.fromEntries(cyclicProject.nodes.map((node) => [node.id, node]))
  for (let index = 1; index < chain.length; index++) {
    assert.ok(
      cyclicById[chain[index]].y > cyclicById[chain[index - 1]].y,
      `有回边时 ${chain[index]} 仍应在 ${chain[index - 1]} 下一层`,
    )
  }
  for (let i = 0; i < cyclicProject.nodes.length; i++) {
    for (let j = i + 1; j < cyclicProject.nodes.length; j++) {
      assert.equal(
        overlaps(cyclicProject.nodes[i], cyclicProject.nodes[j]),
        false,
        `有回边时不应重叠：${cyclicProject.nodes[i].id} / ${cyclicProject.nodes[j].id}`,
      )
    }
  }

  // 未知 mode / 鉴权
  const badMode = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'explode' })
  assert.equal(badMode.status, 400, '未知排布方式应 400')
  const noHeader = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' }, false)
  assert.equal(noHeader.status, 403, '缺少 X-DSH-Canvas 必须拒绝')

  // 网格回退：没有任何连线的项目，交互排版应回退为网格，并如实报告 usedMode。
  for (const [id, title, x, y] of [
    ['page-x', 'X', 0, 0],
    ['page-y', 'Y', 900, 400],
    ['page-z', 'Z', 1800, 800],
  ]) {
    const added = await tools.dsh_canvas_upsert_page.execute({
      input: { id, title, x, y, width: 640, height: 480, html: `<html><body><h1>${title}</h1></body></html>` },
      cwd: gridOnly.cwd,
    })
    assert.ok(!added.isError, added.content)
  }
  const gridRun = await postJson(gridOnly.url, gridOnly.ws, '/api/nodes', { op: 'layout', mode: 'grid' })
  assert.equal(gridRun.status, 200)
  const gridBody = await gridRun.json()
  assert.equal(gridBody.usedMode, 'grid')
  const gridBytes = readFileSync(join(gridOnly.cwd, '.dsh-canvas', 'project.json'))
  const fallbackRun = await postJson(gridOnly.url, gridOnly.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(fallbackRun.status, 200)
  const fallbackBody = await fallbackRun.json()
  assert.equal(fallbackBody.usedMode, 'grid', '没有连线时应回退为网格')
  assert.equal(fallbackBody.moved, 0, '回退网格后位置应与网格排布一致（不重复移动）')
  assert.deepEqual(readFileSync(join(gridOnly.cwd, '.dsh-canvas', 'project.json')), gridBytes, '回退时也不应写盘')

  // 缺 mode 等价于 grid：再点「自动排布」仍然是同一份结果。
  const defaultRun = await postJson(gridOnly.url, gridOnly.ws, '/api/nodes', { op: 'layout' })
  assert.equal(defaultRun.status, 200)
  const defaultBody = await defaultRun.json()
  assert.equal(defaultBody.usedMode, 'grid')
  assert.equal(defaultBody.moved, 0, '缺 mode 应等价于 grid')

  // 空项目：交互排版不创建/改写项目文件。
  const emptyBefore = existsSync(join(empty.cwd, '.dsh-canvas', 'project.json'))
  const emptyRun = await postJson(empty.url, empty.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(emptyRun.status, 200)
  const emptyBody = await emptyRun.json()
  assert.deepEqual(emptyBody.positions, [])
  assert.equal(emptyBody.moved, 0)
  assert.equal(emptyBody.usedMode, 'grid')
  assert.equal(existsSync(join(empty.cwd, '.dsh-canvas', 'project.json')), emptyBefore, '空项目排布不应创建/改写项目文件')

  console.log('OK 交互排版：分层递增 / 无重叠 / 幂等 / 回边 / 网格回退 / 缺 mode / 未知 mode / 鉴权 / 空项目，全部通过')
} finally {
  await api.dispose().catch(() => {})
  rmSync(main.cwd, { recursive: true, force: true })
  rmSync(gridOnly.cwd, { recursive: true, force: true })
  rmSync(empty.cwd, { recursive: true, force: true })
}
