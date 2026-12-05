/**
 * 端到端（真实浏览器）：Issue #12 自动排布不使用实际内容高度导致的重叠。
 *
 * 场景：7 个页面声明 800×600，内容高度交替 300/1400。
 *  - 首次打开（fitView 加载全部页面）点击自动排布，全部页面两两不重叠；
 *  - 实测高度写入 project.pageHeights，节点结构不被污染；
 *  - 以 200% 聚焦单页重新打开（其余 iframe 可能未加载）后立即排布，
 *    服务端仍能用缓存高度算出无重叠布局。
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

function overlaps(a, b) {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
}

test('自动排布不同高度页面不重叠', { skip: !browserPath && '未找到浏览器', timeout: 180000 }, async () => {
  const puppeteer = (await import('puppeteer-core')).default
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-layout-overlap-'))
  const projectFile = join(cwd, '.dsh-canvas', 'project.json')
  const readProject = () => JSON.parse(readFileSync(projectFile, 'utf8'))
  let browser
  try {
    const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    assert.ok(!opened.isError, opened.content)
    const url = opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)?.[0]
    assert.ok(url, `未返回合法画布 URL：${opened.content}`)

    for (let index = 0; index < 7; index++) {
      const contentHeight = index % 2 === 0 ? 300 : 1400
      const added = await tools.dsh_canvas_upsert_page.execute({
        input: {
          html: `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}.box{height:${contentHeight}px;background:#ddd}</style></head><body><div class="box">P${index}</div></body></html>`,
          title: `重叠 ${index}`,
          width: 800,
          height: 600,
        },
        cwd,
      })
      assert.ok(!added.isError, added.content)
    }

    browser = await launchTestBrowser(puppeteer, {
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
    const page = await browser.newPage()
    await page.setViewport({ width: 1600, height: 1000 })
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    const boxes = () =>
      page.$$eval('.page-node', (elements) =>
        elements.map((element) => {
          const rect = element.getBoundingClientRect()
          return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        }),
      )
    const assertNoOverlap = async (label) => {
      const all = await boxes()
      assert.equal(all.length, 7)
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          assert.equal(overlaps(all[i], all[j]), false, `${label}：第 ${i} 与第 ${j} 个页面重叠`)
        }
      }
    }
    const clickLayout = async () => {
      const response = page.waitForResponse(
        (candidate) =>
          candidate.url().includes('/api/nodes') &&
          candidate.request().method() === 'POST' &&
          JSON.parse(candidate.request().postData() || '{}').op === 'layout',
        { timeout: 30000 },
      )
      await page.click('button[aria-label="自动排布页面"]')
      const res = await response
      assert.equal(res.status(), 200)
      const body = await res.json()
      assert.equal(body.ok, true)
      await sleep(1500)
      return body
    }

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForFunction(() => document.querySelectorAll('.page-node__iframe').length === 7, { timeout: 30000 })
    // 等待 4 个长内容页把节点高度撑到 1400 左右（探针按 load 上报一次）。
    await page.waitForFunction(
      () => [...document.querySelectorAll('.page-node')].filter((element) => parseFloat(element.style.height) > 1000).length === 3,
      { timeout: 30000 },
    )

    const firstLayout = await clickLayout()
    assert.equal(firstLayout.moved >= 0, true)
    await assertNoOverlap('首次排布')

    let project = readProject()
    assert.equal(Object.keys(project.pageHeights ?? {}).length, 7, '排布后应缓存全部 7 页实测高度')
    assert.ok(
      project.nodes.every((node) => !Object.hasOwn(node, 'contentHeight')),
      '实测高度缓存不能写进节点结构',
    )
    const tallHeights = Object.values(project.pageHeights).filter((height) => height > 1000)
    assert.equal(tallHeights.length, 3, '三个长内容页应记录约 1400 的高度')

    // 以 200% 聚焦第一页重新打开：其余 iframe 可能未加载，但缓存可用于排布。
    project = readProject()
    const focus = project.nodes[0]
    project.viewport = {
      x: 800 - (focus.x + focus.width / 2) * 2,
      y: 500 - (focus.y + focus.height / 2) * 2,
      zoom: 2,
    }
    writeFileSync(projectFile, `${JSON.stringify(project, null, 2)}\n`)
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForSelector('.page-node__header', { timeout: 20000 })
    // 不等待全部 iframe 加载；此时客户端高度表可能为空，必须依赖服务端缓存。
    await clickLayout()
    await assertNoOverlap('缓存排布')

    project = readProject()
    const belowFirstRow = project.nodes.filter((node) => node.y > 0)
    assert.equal(belowFirstRow.length, 4)
    assert.ok(belowFirstRow.every((node) => node.y >= 1542), '后续行必须落在 1402 实测高度 + 140 间距之后')

    assert.deepEqual(pageErrors, [], '自动排布不应产生脚本错误')
    console.log('OK 自动排布重叠 e2e: 首次与聚焦重开均无重叠，缓存参与行高计算')
  } finally {
    if (browser) await browser.close().catch(() => {})
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
