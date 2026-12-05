/**
 * 自动排布使用页面实测内容高度的回归（Issue #12）。
 *
 * 只走真实 HTTP API 与工具，不启浏览器：
 *  - 请求携带的高度参与行高计算，并写入 project.pageHeights 缓存；
 *  - 缓存不改变节点结构，HTML/尺寸变化后失效；
 *  - 相同输入幂等，不重复写盘；
 *  - 非法/未知高度被拒绝或忽略，不写坏项目。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { loadBundle } from './helpers/dsh.mjs'

const root = resolve(import.meta.dirname, '..')
const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
const cwd = mkdtempSync(join(tmpdir(), 'dshc-layout-height-'))
const projectFile = join(cwd, '.dsh-canvas', 'project.json')

function readProject() {
  return JSON.parse(readFileSync(projectFile, 'utf8'))
}

test('自动排布使用实测内容高度并维护缓存', async () => {
  try {
    const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    assert.ok(!opened.isError, opened.content)
    const url = new URL(opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)[0])
    const ws = url.searchParams.get('ws')
    const layout = async (heights) => {
      const body = { ws, op: 'layout' }
      if (heights !== undefined) body.heights = heights
      const res = await fetch(`${url.origin}/api/nodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-DSH-Canvas': '1' },
        body: JSON.stringify(body),
      })
      const text = await res.text()
      return { status: res.status, body: text ? JSON.parse(text) : null }
    }

    const ids = ['page-a', 'page-b', 'page-c', 'page-d', 'page-e', 'page-f']
    for (const id of ids) {
      const added = await tools.dsh_canvas_upsert_page.execute({
        input: { id, title: id, x: 0, y: 0, width: 800, height: 600, html: `<html><body><p>${id}</p></body></html>` },
        cwd,
      })
      assert.ok(!added.isError, added.content)
    }

    // 1) 三列两行；第一行有 1402 高页面，第二行必须从 1402 + 140 开始。
    const measured = {
      'page-a': 1402,
      'page-b': 302,
      'page-c': 1402,
      'page-d': 302,
      'page-e': 1402,
      'page-f': 302,
    }
    const first = await layout(measured)
    assert.equal(first.status, 200, JSON.stringify(first.body))
    assert.equal(first.body.ok, true)
    const positions = new Map(first.body.positions.map((position) => [position.id, position]))
    assert.equal(positions.get('page-a').y, 0)
    assert.equal(positions.get('page-d').y, 1542, '第二行行高必须取第一行最大实测高度 1402 + 间距 140')
    assert.equal(positions.get('page-e').y, 1542)
    assert.deepEqual(positions.get('page-b').y, 0)
    assert.ok(positions.get('page-b').x >= 800, '列宽仍按设计宽度计算')

    const afterFirst = readProject()
    assert.deepEqual(afterFirst.pageHeights, measured, '实测高度应写入项目缓存')
    assert.ok(afterFirst.nodes.every((node) => !Object.hasOwn(node, 'contentHeight')), '缓存不能改变节点结构')

    // 2) 相同高度与坐标再次排布：幂等，不写盘。
    const bytesAfterFirst = readFileSync(projectFile)
    const second = await layout(measured)
    assert.equal(second.status, 200)
    assert.equal(second.body.moved, 0)
    assert.deepEqual(readFileSync(projectFile), bytesAfterFirst, '幂等排布不得重复写盘')

    // 3) 不带高度时使用缓存，坐标不变。
    const third = await layout(undefined)
    assert.equal(third.status, 200)
    assert.equal(third.body.moved, 0)
    assert.deepEqual(readFileSync(projectFile), bytesAfterFirst)

    // 4) HTML 更新 / 尺寸变化让对应缓存失效，排布回退到设计高度。
    const updatedA = await tools.dsh_canvas_upsert_page.execute({
      input: { id: 'page-a', html: '<html><body><p>new a</p></body></html>' },
      cwd,
    })
    assert.ok(!updatedA.isError, updatedA.content)
    const updatedC = await tools.dsh_canvas_upsert_page.execute({
      input: { id: 'page-c', html: '<html><body><p>new c</p></body></html>' },
      cwd,
    })
    assert.ok(!updatedC.isError, updatedC.content)
    let project = readProject()
    assert.equal(project.pageHeights['page-a'], undefined, 'HTML 变化应清除该页缓存')
    assert.equal(project.pageHeights['page-c'], undefined)
    assert.equal(project.pageHeights['page-b'], 302, '未变化页面缓存保留')

    const afterInvalidation = await layout(undefined)
    assert.equal(afterInvalidation.status, 200)
    const invalidated = new Map(afterInvalidation.body.positions.map((position) => [position.id, position]))
    assert.equal(invalidated.get('page-d').y, 740, '第一行没有实测高度时应回退到设计高度 600 + 140')

    const changedE = await tools.dsh_canvas_upsert_page.execute({
      input: { id: 'page-e', device_type: 'mobile' },
      cwd,
    })
    assert.ok(!changedE.isError, changedE.content)
    project = readProject()
    assert.equal(project.pageHeights['page-e'], undefined, '设备/宽度变化应清除该页缓存')

    // 5) 复制继承缓存，删除清理缓存。
    const again = await layout({ 'page-a': 1402 })
    assert.equal(again.status, 200)
    project = readProject()
    assert.equal(project.pageHeights['page-a'], 1402)
    const duplicated = await tools.dsh_canvas_arrange.execute({ input: { action: 'duplicate', id: 'page-a' }, cwd })
    assert.ok(!duplicated.isError, duplicated.content)
    const duplicateId = duplicated.content.match(/id=([\w-]+)/)[1]
    project = readProject()
    assert.equal(project.pageHeights[duplicateId], 1402, '复制同 HTML/同尺寸页面应继承实测高度')
    const removed = await tools.dsh_canvas_arrange.execute({ input: { action: 'remove', id: duplicateId }, cwd })
    assert.ok(!removed.isError, removed.content)
    project = readProject()
    assert.equal(project.pageHeights[duplicateId], undefined, '删除页面应清理缓存')

    // 6) 非法条目被忽略，合法条目照常生效；未知 id 不报错。
    const partial = await layout({
      'page-missing': 5000,
      '../evil': 9999,
      'page-b': -1,
      'page-c': 0,
      'page-d': '1400',
      'page-e': 500.4,
      'page-f': 200000,
    })
    assert.equal(partial.status, 200, JSON.stringify(partial.body))
    project = readProject()
    assert.equal(project.pageHeights['page-e'], 500, '合法小数高度取整')
    assert.equal(project.pageHeights['page-f'], 100000, '高度封顶 100000')
    assert.equal(project.pageHeights['page-missing'], undefined)
    assert.equal(project.pageHeights['../evil'], undefined)
    assert.equal(project.pageHeights['page-b'], 302, '非法高度不覆盖原缓存')

    // 7) 非对象与超量条目直接 400，且项目字节不变。
    const beforeBad = readFileSync(projectFile)
    for (const heights of [[], '1400', 42]) {
      const bad = await layout(heights)
      assert.equal(bad.status, 400, `heights=${JSON.stringify(heights)} 应 400`)
    }
    const tooMany = Object.fromEntries(Array.from({ length: 1001 }, (_, index) => [`page-${index}`, 900]))
    const overflow = await layout(tooMany)
    assert.equal(overflow.status, 400)
    assert.deepEqual(readFileSync(projectFile), beforeBad, '被拒绝的请求不得写盘')

    // 8) 手工写入畸形 pageHeights：读取时丢弃但项目仍健康，排布不崩。
    project = readProject()
    project.pageHeights = { 'page-a': 'bad', '../evil': 900, 'page-missing': 800 }
    writeFileSync(projectFile, `${JSON.stringify(project, null, 2)}\n`)
    const state = await tools.dsh_canvas_get_state.execute({ input: {}, cwd })
    assert.ok(!state.isError, state.content)
    assert.doesNotMatch(state.content, /已损坏|无效的节点或连线/)
    const corrupted = await layout(undefined)
    assert.equal(corrupted.status, 200)
    assert.equal(readProject().pageHeights, undefined, '畸形缓存应被静默丢弃')

    console.log('OK 自动排布高度：实测高度、缓存失效、幂等与非法输入全部通过')
  } finally {
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
