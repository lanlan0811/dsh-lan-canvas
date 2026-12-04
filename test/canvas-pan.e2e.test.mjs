/**
 * 端到端（真实浏览器）：Issue #11 低缩放平移回归。
 *
 * 锁定的是修复机制，而不只是“看起来不卡”：
 *  - 30 个页面、10% 缩放时，页面 iframe 必须仍然可见（禁止用隐藏内容换性能）；
 *  - 平移只改变网格 tile 的 transform，不再改 background-position（旧实现逐帧全屏重绘）；
 *  - 平移后页面级选中仍可用，且没有脚本错误；
 *  - 视口确实发生移动，防止“没平移所以很顺”的假绿。
 *
 * 普通本机无浏览器可跳过；CI / 正式验收缺少浏览器必须失败。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { loadBundle } from './helpers/dsh.mjs'
import { launchTestBrowser, resolveTestBrowser } from './helpers/browser.mjs'

const root = resolve(import.meta.dirname, '..')
const browserPath = resolveTestBrowser()
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

test('低缩放 30 页平移回归', { skip: !browserPath && '未找到浏览器' }, async () => {
  const puppeteer = (await import('puppeteer-core')).default
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-pan-'))
  let browser
  try {
    const open = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    const url = open.content.match(
      /http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/,
    )?.[0]
    assert.ok(url, `未返回合法画布 URL：${open.content}`)

    const ids = []
    for (let index = 0; index < 30; index++) {
      const added = await tools.dsh_canvas_upsert_page.execute({
        input: {
          html: `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font-family:system-ui;background:#fafafa}.hero{height:420px;background:linear-gradient(135deg,#6366f1,#ec4899)}</style></head><body><div class="hero"></div><h1>页面 ${index + 1}</h1></body></html>`,
          title: `平移 ${index + 1}`,
        },
        cwd,
      })
      assert.ok(!added.isError, added.content)
      ids.push(added.content.match(/id=([\w-]+)/)[1])
    }

    // 复现条件：所有页面缩到最小 10%。直接写项目视口，避免 fitView 动画干扰断言。
    const projectFile = join(cwd, '.dsh-canvas', 'project.json')
    const project = JSON.parse(readFileSync(projectFile, 'utf8'))
    const minX = Math.min(...project.nodes.map((node) => node.x))
    const minY = Math.min(...project.nodes.map((node) => node.y))
    const maxX = Math.max(...project.nodes.map((node) => node.x + node.width))
    const maxY = Math.max(...project.nodes.map((node) => node.y + node.height))
    const width = 1600
    const height = 1000
    const zoom = 0.1
    project.viewport = {
      x: (width - (maxX - minX) * zoom) / 2 - minX * zoom,
      y: (height - (maxY - minY) * zoom) / 2 - minY * zoom,
      zoom,
    }
    writeFileSync(projectFile, `${JSON.stringify(project, null, 2)}\n`)

    browser = await launchTestBrowser(puppeteer, {
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    })
    const page = await browser.newPage()
    await page.setViewport({ width, height })
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForFunction(
      (expected) => document.querySelectorAll('.page-node__iframe').length === expected,
      { timeout: 30000 },
      30,
    )
    await page.waitForSelector('.grid-layer__dots', { timeout: 10000 })
    await sleep(2000)

    const viewportTransform = () =>
      page.$eval('.react-flow__viewport', (element) => element.style.transform)
    assert.match(await viewportTransform(), /scale\(0\.1/, '复现条件必须是 10% 缩放')

    const gridState = () =>
      page.$eval('.grid-layer__dots', (element) => {
        const style = getComputedStyle(element)
        return {
          transform: element.style.transform,
          backgroundPosition: style.backgroundPosition,
          backgroundSize: style.backgroundSize,
        }
      })
    const before = await gridState()
    assert.ok(before.transform.includes('translate3d'), '网格位移必须走 transform')
    const beforeViewport = await viewportTransform()

    // 6 × 73px 平移：不是网格步长（19.2px）的整数倍，确保 tile 相位一定变化。
    await page.mouse.move(800, 500)
    for (let index = 0; index < 6; index++) {
      await page.mouse.wheel({ deltaX: 0, deltaY: 73 })
      await sleep(40)
    }
    await page.waitForFunction(
      (previous) => document.querySelector('.react-flow__viewport')?.style.transform !== previous,
      { timeout: 5000 },
      beforeViewport,
    )
    await sleep(300)

    const after = await gridState()
    assert.notEqual(after.transform, before.transform, '平移后网格 tile 应移动')
    assert.equal(after.backgroundPosition, before.backgroundPosition, '平移不得再逐帧改 background-position')
    assert.equal(after.backgroundSize, before.backgroundSize, '未缩放时网格步长不变')
    assert.notEqual(await viewportTransform(), beforeViewport, '视口必须真的发生平移')

    // 30 个 iframe 都还在渲染：本次修复不允许用隐藏内容换性能。
    const visibility = await page.$$eval('.page-node__iframe', (elements) =>
      elements.map((element) => getComputedStyle(element).visibility),
    )
    assert.equal(visibility.length, 30)
    assert.ok(visibility.every((value) => value === 'visible'), '低缩放时页面内容必须保持可见')

    // 页面级选中仍可用：找一条在视口内、避开顶栏的标题栏点一下。
    const header = await page.evaluate(() => {
      for (const element of document.querySelectorAll('.page-node__header')) {
        const rect = element.getBoundingClientRect()
        if (rect.left > 40 && rect.right < innerWidth - 40 && rect.top > 90 && rect.bottom < innerHeight - 40) {
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        }
      }
      return null
    })
    assert.ok(header, '视口内应存在可点击的页面标题栏')
    await page.mouse.click(header.x, header.y)
    await page.waitForFunction(
      () => document.querySelectorAll('.page-node--selected').length === 1,
      { timeout: 5000 },
    )
    const selected = JSON.parse(readFileSync(join(cwd, '.dsh-canvas', 'selection.json'), 'utf8'))
    assert.ok(ids.includes(selected.pageId), `选中项应为页面节点：${JSON.stringify(selected)}`)
    assert.equal(selected.kind, 'page')

    assert.deepEqual(pageErrors, [], '低缩放平移不应出现脚本错误')
    console.log('OK 低缩放平移 e2e: 30 页 / 10% 平移只移动网格合成层，内容与选中保持')
  } finally {
    if (browser) await browser.close().catch(() => {})
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
