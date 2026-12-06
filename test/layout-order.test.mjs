/**
 * 自动排布顺序（HTTP，无浏览器）：网格必须按「左侧页面列表顺序」= project.nodes 数组顺序
 * = 页面创建顺序，从左到右、从上到下填格子，与页面当前坐标无关。
 *
 * 这是 1.3.4 的行为约定：交互排版把页面按分区摆开后，切回自动排布不应再按坐标散乱。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadBundle } from './helpers/dsh.mjs'

const root = resolve(import.meta.dirname, '..')
const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
const cwd = mkdtempSync(join(tmpdir(), 'dshc-layout-order-'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function readProject() {
  return JSON.parse(readFileSync(join(cwd, '.dsh-canvas', 'project.json'), 'utf8'))
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

try {
  const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
  assert.ok(!opened.isError, opened.content)
  const url = new URL(opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)[0])
  const ws = url.searchParams.get('ws')

  // 创建顺序：先 second（坐标在最右），再 first（坐标在 0,0），最后 third。
  // 旧实现按坐标排序会得到 first → second → third；新实现必须保持创建序 second → first → third。
  for (const [id, x, y] of [
    ['page-second', 5000, 0],
    ['page-first', 0, 0],
    ['page-third', 1200, 4000],
  ]) {
    const added = await tools.dsh_canvas_upsert_page.execute({
      input: { id, title: id, x, y, width: 640, height: 480, html: `<html><body><p>${id}</p></body></html>` },
      cwd,
    })
    assert.ok(!added.isError, added.content)
  }

  const project = readProject()
  assert.deepEqual(project.nodes.map((node) => node.id), ['page-second', 'page-first', 'page-third'], 'project.json 的 nodes 顺序就是左侧列表顺序')

  const post = (body) =>
    fetch(`${url.origin}/api/nodes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-DSH-Canvas': '1' },
      body: JSON.stringify({ ws, ...body }),
    })

  const first = await post({ op: 'layout', mode: 'grid' })
  assert.equal(first.status, 200)
  const firstBody = await first.json()
  assert.equal(firstBody.usedMode, 'grid')

  const after = readProject()
  const byId = Object.fromEntries(after.nodes.map((node) => [node.id, node]))
  assert.ok(byId['page-second'].x < byId['page-first'].x, '列表第一个页面应排在网格最左')
  assert.equal(byId['page-second'].y, byId['page-first'].y, '前两个页面应在同一行（3 页排 2 列）')
  assert.ok(byId['page-third'].y > byId['page-second'].y, '第三个页面应换到下一行')
  assert.equal(byId['page-third'].x, byId['page-second'].x, '换行后从最左列开始（行优先）')
  for (let i = 0; i < after.nodes.length; i++) {
    for (let j = i + 1; j < after.nodes.length; j++) {
      assert.equal(overlaps(after.nodes[i], after.nodes[j]), false, '网格排布不得重叠')
    }
  }

  // 幂等：再次点击不写盘。
  const bytes = readFileSync(join(cwd, '.dsh-canvas', 'project.json'))
  await sleep(20)
  const second = await post({ op: 'layout', mode: 'grid' })
  assert.equal(second.status, 200)
  assert.equal((await second.json()).moved, 0, '第二次网格排布应幂等')
  assert.deepEqual(readFileSync(join(cwd, '.dsh-canvas', 'project.json')), bytes, '幂等时不应写盘')

  // 新增页面追加到列表末尾 → 网格末尾（第二行第一个）。
  const added = await tools.dsh_canvas_upsert_page.execute({
    input: { id: 'page-late', title: 'page-late', width: 640, height: 480, html: '<html><body><p>late</p></body></html>' },
    cwd,
  })
  assert.ok(!added.isError, added.content)
  const third = await post({ op: 'layout', mode: 'grid' })
  assert.equal(third.status, 200)
  const late = Object.fromEntries(readProject().nodes.map((node) => [node.id, node]))
  assert.equal(late['page-late'].y, late['page-third'].y, '新页面应接在列表末尾（第二行）')
  assert.ok(late['page-late'].x > late['page-third'].x, '新页面应排在同一行的右侧')

  console.log('OK 自动排布顺序：按列表（创建序）从左到右/从上到下、忽略旧坐标、幂等、新页面追加末尾，全部通过')
} finally {
  await api.dispose().catch(() => {})
  rmSync(cwd, { recursive: true, force: true })
}
