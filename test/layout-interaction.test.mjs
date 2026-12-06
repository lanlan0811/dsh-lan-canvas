/**
 * 交互排版 HTTP 端到端（不启浏览器）。
 *
 * 1.3.3 起按「入口分区」排布，锁定这些行为：
 *  - 每个入口一个分区，入口对齐在顶部，区内逐层往下扩散；
 *  - 多入口各自成区（并排），互不交错；共享页归到创建早的入口分区；
 *  - 双向互链折叠成一个方向，菜单互链不会把分层打平；
 *  - 高入度公共页的入边不参与分层；过滤后没有可用边时回退网格；
 *  - 分层严格递增、无重叠、坐标非负整数；
 *  - 幂等：同输入第二次 moved=0 且 project.json 逐字节不变；
 *  - 只改坐标与实测高度缓存，保留连线/批注/视口；
 *  - 缺 mode 等价于 grid；未知 mode 400；缺 X-DSH-Canvas 403。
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

async function addPage(workspace, id, title, x = 0, y = 0, html = `<html><body><p>${title}</p></body></html>`) {
  const added = await tools.dsh_canvas_upsert_page.execute({
    input: { id, title, x, y, width: 1440, height: 900, html },
    cwd: workspace.cwd,
  })
  assert.ok(!added.isError, added.content)
}

async function link(workspace, source, target) {
  const linked = await tools.dsh_canvas_arrange.execute({ input: { action: 'link', source, target }, cwd: workspace.cwd })
  assert.ok(!linked.isError, linked.content)
}

function assertNoOverlaps(nodes) {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      assert.equal(overlaps(nodes[i], nodes[j]), false, `不应重叠：${nodes[i].id} / ${nodes[j].id}`)
    }
  }
}

function assertIntegerNonNegative(nodes) {
  for (const node of nodes) {
    assert.ok(Number.isInteger(node.x) && Number.isInteger(node.y), `${node.id} 坐标必须是整数`)
    assert.ok(node.x >= 0 && node.y >= 0, `${node.id} 坐标必须非负`)
  }
}

const main = await openWorkspace('dshc-ia-layout-')
const zones = await openWorkspace('dshc-ia-zones-')
const menu = await openWorkspace('dshc-ia-menu-')
const hubs = await openWorkspace('dshc-ia-hubs-')
const gridOnly = await openWorkspace('dshc-ia-grid-')
const empty = await openWorkspace('dshc-ia-empty-')
try {
  // ---------------- 1. 单入口链路 + 环组件 + 无连线页 ----------------
  for (const [id, title, x, y] of [
    ['page-a', '登录', 2000, 1500],
    ['page-b', '列表', 0, 0],
    ['page-c', '详情', 900, 3000],
    ['page-d', '打包', 3000, 0],
    ['page-e', '打印', 0, 4000],
    ['page-f', '孤立页', 500, 500],
    ['page-g', '环一', 1200, 2400],
    ['page-h', '环二', 2600, 3600],
  ]) {
    await addPage(main, id, title, x, y)
  }
  await link(main, 'page-a', 'page-b')
  await link(main, 'page-b', 'page-c')
  await link(main, 'page-g', 'page-h')
  await link(main, 'page-h', 'page-g')
  // 派生连线 c→d、d→e：页面 HTML 里的可解析跳转。
  await addPage(main, 'page-c', '详情', 900, 3000, '<html><body><p>详情</p><a href="page-d.html">去打包</a></body></html>')
  await addPage(main, 'page-d', '打包', 3000, 0, '<html><body><p>打包</p><a href="page-e.html">去打印</a></body></html>')

  const navProject = await (await fetch(`${main.url.origin}/api/project?ws=${main.ws}`, { headers: { 'X-DSH-Canvas': '1' } })).json()
  assert.ok(
    (navProject.navLinks ?? []).some((entry) => entry.source === 'page-c' && entry.target === 'page-d'),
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
  const viewport = readProject(main.cwd).viewport

  const first = await postJson(main.url, main.ws, '/api/nodes', {
    op: 'layout',
    mode: 'interaction',
    heights: { 'page-a': 1200 },
  })
  assert.equal(first.status, 200)
  const firstBody = await first.json()
  assert.equal(firstBody.usedMode, 'interaction', '有连线时必须真的按交互排版')
  assert.equal(firstBody.positions.length, 8)
  assert.ok(firstBody.moved >= 5, `初始坐标错开，至少 5 个节点应被移动：${firstBody.moved}`)

  const after = readProject(main.cwd)
  assert.deepEqual(after.viewport, viewport, '交互排版不应改视口')
  assert.equal(after.edges.length, 4, '交互排版不应改手动连线')
  assert.equal(after.comments.length, 1, '交互排版不应丢批注')
  assert.equal(after.comments[0].note, '交互排版后保留')
  assert.equal(after.pageHeights?.['page-a'], 1200, '交互排版要保留实测高度缓存')
  assertIntegerNonNegative(after.nodes)
  assertNoOverlaps(after.nodes)

  const byId = Object.fromEntries(after.nodes.map((node) => [node.id, node]))
  // 主流程分区：a→b→c→d→e 逐层往下。
  const chain = ['page-a', 'page-b', 'page-c', 'page-d', 'page-e']
  for (let index = 1; index < chain.length; index++) {
    assert.ok(byId[chain[index]].y > byId[chain[index - 1]].y, `${chain[index]} 应在 ${chain[index - 1]} 下一层`)
  }
  // 环组件单独一个分区：入口与大入口对齐在同一行、整体在主流程右侧。
  assert.equal(byId['page-g'].y, byId['page-a'].y, '第二分区入口应与主入口顶部对齐')
  assert.ok(byId['page-h'].y > byId['page-g'].y, '环组件内部也要分层')
  assert.ok(byId['page-g'].x > byId['page-e'].x, '第二分区应整体位于主流程右侧')
  // 没有任何连线的页面收进最后的网格区，不占主流程的层。
  assert.ok(byId['page-f'].x > byId['page-h'].x, '无连线的页面应排在所有分区之后')

  // 幂等
  const beforeBytes = readFileSync(join(main.cwd, '.dsh-canvas', 'project.json'))
  await sleep(20)
  const second = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(second.status, 200)
  assert.equal((await second.json()).moved, 0, '第二次交互排版应幂等')
  assert.deepEqual(readFileSync(join(main.cwd, '.dsh-canvas', 'project.json')), beforeBytes, '幂等时不应写盘')

  // 回边 e→a：主流程仍是主分区（页面多者在前），层级关系不变。
  await link(main, 'page-e', 'page-a')
  const cyclic = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(cyclic.status, 200)
  assert.equal((await cyclic.json()).usedMode, 'interaction')
  const cyclicProject = readProject(main.cwd)
  const cyclicById = Object.fromEntries(cyclicProject.nodes.map((node) => [node.id, node]))
  for (let index = 1; index < chain.length; index++) {
    assert.ok(cyclicById[chain[index]].y > cyclicById[chain[index - 1]].y, `有回边时 ${chain[index]} 仍应在下一层`)
  }
  assert.ok(cyclicById['page-a'].y < cyclicById['page-g'].y || cyclicById['page-g'].y === cyclicById['page-a'].y, '回边不应打乱分区结构')
  assertNoOverlaps(cyclicProject.nodes)

  // 未知 mode / 鉴权
  const badMode = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'explode' })
  assert.equal(badMode.status, 400, '未知排布方式应 400')
  const noHeader = await postJson(main.url, main.ws, '/api/nodes', { op: 'layout', mode: 'interaction' }, false)
  assert.equal(noHeader.status, 403, '缺少 X-DSH-Canvas 必须拒绝')

  // ---------------- 2. 多入口分区：各自成区、互不交错 ----------------
  const zoneSpecs = [
    ['page-x0', 'X 入口'],
    ['page-x1', 'X 子页一'],
    ['page-x2', 'X 子页二'],
    ['page-s', '共享页'],
    ['page-y0', 'Y 入口'],
    ['page-y1', 'Y 子页一'],
    ['page-y2', 'Y 子页二'],
    ['page-y3', 'Y 子页三'],
  ]
  for (const [id, title] of zoneSpecs) await addPage(zones, id, title)
  for (const [source, target] of [
    ['page-x0', 'page-x1'], ['page-x0', 'page-x2'], ['page-x0', 'page-s'],
    ['page-y0', 'page-y1'], ['page-y0', 'page-y2'], ['page-y0', 'page-y3'], ['page-y0', 'page-s'],
  ]) await link(zones, source, target)

  const zoneRun = await postJson(zones.url, zones.ws, '/api/nodes', { op: 'layout', mode: 'interaction', heights: {} })
  assert.equal(zoneRun.status, 200)
  assert.equal((await zoneRun.json()).usedMode, 'interaction')
  const zoneProject = readProject(zones.cwd)
  const zoneById = Object.fromEntries(zoneProject.nodes.map((node) => [node.id, node]))
  assertNoOverlaps(zoneProject.nodes)
  assertIntegerNonNegative(zoneProject.nodes)
  assert.equal(zoneById['page-x0'].y, zoneById['page-y0'].y, '两个入口应在同一行顶部对齐')
  assert.ok(zoneById['page-x0'].x < zoneById['page-y0'].x, 'X 入口分区应在左，Y 入口分区在右')
  const bounds = (ids) => {
    const xs = ids.map((id) => zoneById[id].x)
    return { left: Math.min(...xs), right: Math.max(...xs) + 1440 }
  }
  const xBounds = bounds(['page-x0', 'page-x1', 'page-x2', 'page-s'])
  const yBounds = bounds(['page-y0', 'page-y1', 'page-y2', 'page-y3'])
  assert.ok(xBounds.right < yBounds.left, '两个入口分区必须完全分开，不能交错')
  for (const child of ['page-x1', 'page-x2', 'page-s']) {
    assert.ok(zoneById[child].x >= xBounds.left && zoneById[child].x + 1440 <= xBounds.right, `${child} 必须留在 X 分区`)
  }
  for (const child of ['page-y1', 'page-y2', 'page-y3']) {
    assert.ok(zoneById[child].x >= yBounds.left && zoneById[child].x + 1440 <= yBounds.right, `${child} 必须留在 Y 分区`)
  }
  assert.ok(zoneById['page-y1'].y > zoneById['page-y0'].y, 'Y 的子页应在入口下一层')
  assert.ok(zoneById['page-s'].x + 1440 <= xBounds.right, '共享页归创建更早的入口分区')

  // ---------------- 3. 菜单互链降噪：折叠后仍能看出真实流程 ----------------
  for (const [id, title] of [
    ['menu-login', '登录'],
    ['menu-list', '列表'],
    ['menu-detail', '详情'],
    ['menu-pack', '打包'],
    ['menu-settings', '设置'],
  ]) {
    await addPage(menu, id, title)
  }
  for (const [source, target] of [
    ['menu-login', 'menu-list'],
    ['menu-list', 'menu-detail'], ['menu-detail', 'menu-list'],
    ['menu-list', 'menu-pack'], ['menu-pack', 'menu-list'],
    ['menu-list', 'menu-settings'], ['menu-settings', 'menu-list'],
    ['menu-detail', 'menu-pack'],
  ]) await link(menu, source, target)

  const menuRun = await postJson(menu.url, menu.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(menuRun.status, 200)
  assert.equal((await menuRun.json()).usedMode, 'interaction')
  const menuProject = readProject(menu.cwd)
  const menuById = Object.fromEntries(menuProject.nodes.map((node) => [node.id, node]))
  assertNoOverlaps(menuProject.nodes)
  assert.ok(menuById['menu-list'].y > menuById['menu-login'].y, '登录 → 列表 的下游关系要保留')
  assert.ok(menuById['menu-detail'].y > menuById['menu-list'].y, '列表 → 详情 的下游关系要保留')
  assert.ok(menuById['menu-pack'].y > menuById['menu-list'].y, '列表 → 打包 的下游关系要保留')
  for (const id of ['menu-detail', 'menu-pack', 'menu-settings']) {
    assert.ok(menuById[id].y > menuById['menu-list'].y, `${id} 应在列表下一层（菜单互链不应把它压回同层）`)
  }

  // ---------------- 4. 公共页降噪后无流程边 → 回退网格 ----------------
  for (const [id, title] of [['hub-a', 'A 页'], ['hub-b', 'B 页'], ['hub-c', 'C 页'], ['hub', '公共页']]) {
    await addPage(hubs, id, title)
  }
  for (const source of ['hub-a', 'hub-b', 'hub-c']) await link(hubs, source, 'hub')
  const hubRun = await postJson(hubs.url, hubs.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(hubRun.status, 200)
  const hubBody = await hubRun.json()
  assert.equal(hubBody.usedMode, 'grid', '只剩公共页入边时应回退网格')
  assert.equal(hubBody.moved > 0, true)

  // ---------------- 5. 网格默认行为 / 空项目 ----------------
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
  assert.equal((await gridRun.json()).usedMode, 'grid')
  const gridBytes = readFileSync(join(gridOnly.cwd, '.dsh-canvas', 'project.json'))
  const fallbackRun = await postJson(gridOnly.url, gridOnly.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(fallbackRun.status, 200)
  const fallbackBody = await fallbackRun.json()
  assert.equal(fallbackBody.usedMode, 'grid', '没有任何连线时应回退网格')
  assert.equal(fallbackBody.moved, 0, '回退网格后位置应与网格排布一致')
  assert.deepEqual(readFileSync(join(gridOnly.cwd, '.dsh-canvas', 'project.json')), gridBytes, '回退时也不应写盘')
  const defaultRun = await postJson(gridOnly.url, gridOnly.ws, '/api/nodes', { op: 'layout' })
  assert.equal(defaultRun.status, 200)
  const defaultBody = await defaultRun.json()
  assert.equal(defaultBody.usedMode, 'grid')
  assert.equal(defaultBody.moved, 0, '缺 mode 应等价于 grid')

  const emptyBefore = existsSync(join(empty.cwd, '.dsh-canvas', 'project.json'))
  const emptyRun = await postJson(empty.url, empty.ws, '/api/nodes', { op: 'layout', mode: 'interaction' })
  assert.equal(emptyRun.status, 200)
  const emptyBody = await emptyRun.json()
  assert.deepEqual(emptyBody.positions, [])
  assert.equal(emptyBody.moved, 0)
  assert.equal(emptyBody.usedMode, 'grid')
  assert.equal(existsSync(join(empty.cwd, '.dsh-canvas', 'project.json')), emptyBefore, '空项目排布不应创建/改写项目文件')

  console.log('OK 交互排版 1.3.3：入口分区 / 多入口并排不交错 / 环组件分区 / 菜单互链折叠 / 公共页降噪 / 网格回退 / 幂等 / 鉴权 / 空项目，全部通过')
} finally {
  await api.dispose().catch(() => {})
  for (const workspace of [main, zones, menu, hubs, gridOnly, empty]) {
    rmSync(workspace.cwd, { recursive: true, force: true })
  }
}
