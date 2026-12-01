/**
 * 端到端（真实浏览器）：页面内点击链接时，「元素选中」与「跳转页选中」两次写盘
 * 必须按请求顺序落盘。
 *
 * 复现的真实故障：探针在同一个点击里先 post 元素选中、紧接着 post 请求跳转，
 * 画布为两者各发一条独立 POST /api/selection。两条请求并发，元素那条后到就会把
 * 刚完成的跳转覆盖回源页的元素选中（画布已跳到目标页，selection.json 却停在源页
 * 元素），表现为 nav e2e 偶发失败。
 *
 * 断言方式是确定性的：把「元素选中」那条写盘人为延迟，制造必然后到；修复后
 * 画布串行写盘——第二条写盘要等第一条结束才发出，最终落盘必然是跳转页。
 * 未修复时该用例必然失败，因此它同时防「假绿」。
 *
 * 普通本机无浏览器可跳过；CI / 正式验收缺少浏览器必须失败。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { loadBundle } from './helpers/dsh.mjs'
import { launchTestBrowser, resolveTestBrowser } from './helpers/browser.mjs'

const root = resolve(import.meta.dirname, '..')
const browserPath = resolveTestBrowser()

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 元素选中写盘的人为延迟；足够大到让「后到」稳定复现，又不拖慢整轮测试。 */
const ELEMENT_WRITE_DELAY_MS = 400

const SOURCE = 'order-source'
const TARGET = 'order-target'

const fixture =
  '<!doctype html><html><head><meta charset="utf-8"><style>' +
  'body{margin:0;font:16px sans-serif}.scope{padding:24px}a{display:block;margin:8px 0;padding:6px}' +
  '</style></head><body><div class="scope">' +
  '<a href="order-target.html"><span id="nested">嵌套文本</span></a>' +
  '</div></body></html>'

async function until(check, message, timeout = 8000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await check()) return
    await sleep(25)
  }
  assert.fail(message)
}

test('选中写盘顺序：链接点击的元素选中不能覆盖跳转页选中', { skip: !browserPath && '未找到浏览器' }, async () => {
  const { tools } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const puppeteer = (await import('puppeteer-core')).default
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-order-'))
  let browser
  try {
    const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    assert.ok(!opened.isError, opened.content)
    const url = opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)[0]
    const add = async (input) => {
      const result = await tools.dsh_canvas_upsert_page.execute({ input, cwd })
      assert.ok(!result.isError, result.content)
    }
    await add({ id: TARGET, title: '目标页', x: 800, y: 0, width: 320, height: 240, html: '<html><head></head><body><h1>目标页</h1></body></html>' })
    await add({ id: SOURCE, title: '首页', x: 0, y: 0, width: 640, height: 320, html: fixture })

    const readSelection = () => {
      try {
        return JSON.parse(readFileSync(join(cwd, '.dsh-canvas', 'selection.json'), 'utf8'))
      } catch {
        return null
      }
    }

    browser = await launchTestBrowser(puppeteer, {
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
    })
    // 阶段日志：这个用例的价值在于「延迟后到仍然不覆盖」，失败时要能一眼看出
    // 卡在启动/加载/写盘哪一步，而不是只看到一句断言失败。
    console.log('order-e2e: 浏览器已启动')
    const page = await browser.newPage()
    await page.setViewport({ width: 1600, height: 1000 })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForSelector('.sidebar__item', { timeout: 15000 })
    await page.waitForSelector('iframe[src*="' + SOURCE + '"]', { timeout: 15000 })

    let frame
    await until(() => {
      frame = page.frames().find((item) => {
        try {
          return new URL(item.url()).pathname.endsWith('/page/' + SOURCE)
        } catch {
          return false
        }
      })
      return !!frame
    }, '应找到源页面 iframe')
    await frame.waitForSelector('#nested', { timeout: 10000 })
    await frame.waitForFunction(() => window.__tianshu_probe__ === true)
    console.log('order-e2e: 源页面探针就绪')

    // 只延迟「元素选中」那条写盘：修复前它必然后到并覆盖跳转页选中。
    await page.evaluate((delayMs) => {
      const original = window.fetch.bind(window)
      window.__elementWriteDone = 0
      window.__elementWriteDelayed = 0
      window.fetch = (input, init) => {
        const target = typeof input === 'string' ? input : input?.url ?? ''
        const body = init && typeof init.body === 'string' ? init.body : ''
        const isElementSelection = target.includes('/api/selection') && body.includes('"kind":"element"')
        if (!isElementSelection) return original(input, init)
        window.__elementWriteDelayed += 1
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            const pending = original(input, init)
            pending.then(
              (value) => {
                window.__elementWriteDone += 1
                resolve(value)
              },
              reject,
            )
          }, delayMs)
        })
      }
    }, ELEMENT_WRITE_DELAY_MS)

    // 真实探针路径：在页面内点击指向目标页的链接（探针会连发元素选中 + 请求跳转）。
    await frame.evaluate(() => {
      const element = document.querySelector('#nested')
      const rect = element.getBoundingClientRect()
      element.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      }))
    })

    await until(async () => (await page.evaluate(() => window.__elementWriteDone)) >= 1, '元素选中写盘应已发生（防止延迟钩子没命中而假绿）')
    console.log('order-e2e: 延迟的元素选中写盘已发出')
    const delayed = await page.evaluate(() => window.__elementWriteDelayed)
    assert.ok(delayed >= 1, '必须命中元素选中写盘的延迟路径，否则本用例不构成复现')

    // 让两次写盘都落盘后再判定最终状态：修复前这里会停在源页元素选中。
    await until(() => {
      const current = readSelection()
      return current?.pageId === TARGET && current.kind === 'page'
    }, '点击链接后应最终落盘为跳转页的页面选中，实际=' + JSON.stringify(readSelection()) + '，延迟写盘次数=' + delayed)
    await sleep(600)
    const settled = readSelection()
    assert.equal(settled.pageId, TARGET, '落盘稳定后仍应是跳转页，实际=' + JSON.stringify(settled))
    assert.equal(settled.kind, 'page', '落盘稳定后不应被元素选中覆盖，实际=' + JSON.stringify(settled))

    console.log('OK 写盘顺序 e2e: 元素选中后到也不能覆盖跳转页选中')
  } finally {
    if (browser) await browser.close().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
