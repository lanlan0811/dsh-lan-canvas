/**
 * 端到端（真实浏览器）：Tianshu-Canvas 1.1.3 移植验收。
 *
 * 覆盖 DSH 风 + product-launch 模板 + split-button + 独立动效库：
 *  - 暗色 token、玻璃卡片与纯白胶囊按钮真实渲染；
 *  - 分裂按钮菜单可点击/键盘操作，选中项回写文案且保留图标；
 *  - 入场/滚动动效运行时与交互运行时并存；
 *  - 无脚本错误或控制台错误。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { loadBundle } from './helpers/dsh.mjs'
import { launchTestBrowser, resolveTestBrowser } from './helpers/browser.mjs'

const root = resolve(import.meta.dirname, '..')
const browserPath = resolveTestBrowser()
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function templateHtml(content) {
  const index = content.indexOf('\n\n')
  assert.ok(index >= 0, '模板响应缺少 HTML 说明')
  return content.slice(index + 2)
}

test('DSH 风 + product-launch + split-button/动效运行时', { skip: !browserPath && '未找到浏览器', timeout: 180000 }, async () => {
  const puppeteer = (await import('puppeteer-core')).default
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-dsh-'))
  let browser
  try {
    const canvasOpened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    assert.ok(!canvasOpened.isError, canvasOpened.content)
    const url = canvasOpened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)?.[0]
    assert.ok(url, `未返回合法画布 URL：${canvasOpened.content}`)

    const styled = await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepseek-harness' }, cwd })
    assert.ok(!styled.isError, styled.content)
    const template = await tools.dsh_canvas_style.execute({ input: { action: 'template', template_id: 'product-launch' }, cwd })
    assert.ok(!template.isError, template.content)
    assert.ok(template.content.includes('产品发布页'), template.content.slice(0, 120))
    const added = await tools.dsh_canvas_upsert_page.execute({ input: { html: templateHtml(template.content), title: 'DSH 产品发布页' }, cwd })
    assert.ok(!added.isError, added.content)
    const pageId = added.content.match(/id=([\w-]+)/)[1]

    browser = await launchTestBrowser(puppeteer, {
      executablePath: browserPath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    })
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 1100 })
    const pageErrors = []
    const consoleErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
    await page.waitForSelector('.page-node__iframe', { timeout: 20000 })

    const frame = await (async () => {
      for (let attempt = 0; attempt < 50; attempt++) {
        const found = page.frames().find((candidate) => candidate.url().includes(`/page/${pageId}`))
        if (found) return found
        await sleep(100)
      }
      return null
    })()
    assert.ok(frame, '应找到 product-launch 页面 iframe')
    await frame.waitForSelector('.ts-i-split', { timeout: 15000 })
    await frame.waitForSelector('.ts-i-split__menu', { timeout: 15000 })
    await sleep(900)

    const initial = await frame.evaluate(() => {
      const body = getComputedStyle(document.body)
      const primary = document.querySelector('.ts-i-split__action')
      const toggle = document.querySelector('.ts-i-split__toggle')
      const label = document.querySelector('.ts-i-split__action [data-ts-split-label]')
      const menu = document.querySelector('.ts-i-split__menu')
      return {
        background: body.backgroundColor,
        color: body.color,
        primaryBackground: primary ? getComputedStyle(primary).backgroundColor : '',
        primaryRadius: primary ? getComputedStyle(primary).borderRadius : '',
        expanded: toggle?.getAttribute('aria-expanded') ?? '',
        menuHidden: menu?.hidden ?? true,
        label: label?.textContent ?? '',
        icon: Boolean(primary?.querySelector('svg')),
        motionsStyle: Boolean(document.querySelector('style#tianshu-motions')),
        motionsRuntime: Boolean(window.__tianshu_motions__),
        interactionsRuntime: Boolean(window.__tianshu_interactions__),
        gridColumns: getComputedStyle(document.querySelector('.ts-grid--2')).gridTemplateColumns.split(' ').length,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
      }
    })
    assert.equal(initial.background, 'rgb(10, 10, 10)', 'DSH 画布应为近黑')
    assert.equal(initial.color, 'rgb(255, 255, 255)', 'DSH 正文应为白色')
    assert.equal(initial.primaryBackground, 'rgb(255, 255, 255)', '主操作应为纯白胶囊')
    assert.match(initial.primaryRadius, /9999px/, '主操作应为胶囊圆角')
    assert.equal(initial.expanded, 'false')
    assert.equal(initial.menuHidden, true)
    assert.equal(initial.label, '下载桌面端')
    assert.equal(initial.icon, true, '主按钮应保留下载图标')
    assert.equal(initial.motionsStyle, true, 'product-launch 应注入动效样式')
    assert.equal(initial.motionsRuntime, true, 'product-launch 的 rise-in 应注入动效运行时')
    assert.equal(initial.interactionsRuntime, true, 'split-button 应注入交互运行时')
    assert.equal(initial.gridColumns, 2, '能力卡应为两列网格，stagger 不得破坏 grid 布局')
    assert.equal(initial.overflow, false, 'product-launch 不应横向溢出')

    // 点击切换按钮打开菜单；选中项回写标签，且不能把按钮图标一起覆盖。
    await frame.evaluate(() => document.querySelector('.ts-i-split__toggle')?.click())
    await sleep(150)
    const menuOpened = await frame.evaluate(() => ({
      expanded: document.querySelector('.ts-i-split__toggle')?.getAttribute('aria-expanded'),
      hidden: document.querySelector('.ts-i-split__menu')?.hidden,
      open: document.querySelector('.ts-i-split')?.classList.contains('ts-i-split--open'),
    }))
    assert.deepEqual(menuOpened, { expanded: 'true', hidden: false, open: true })

    await frame.evaluate(() => document.querySelector('.ts-i-split__item')?.click())
    await sleep(200)
    const selected = await frame.evaluate(() => ({
      label: document.querySelector('.ts-i-split__action [data-ts-split-label]')?.textContent,
      icon: Boolean(document.querySelector('.ts-i-split__action svg')),
      expanded: document.querySelector('.ts-i-split__toggle')?.getAttribute('aria-expanded'),
      announcement: document.getElementById('ts-i-announcer')?.textContent ?? '',
    }))
    assert.equal(selected.label, 'Windows（64 位）')
    assert.equal(selected.icon, true, '回写文案后图标必须保留')
    assert.equal(selected.expanded, 'false')
    assert.match(selected.announcement, /已选择/)

    // 键盘：Enter 打开并聚焦首项，Esc 关闭并归还焦点到 toggle。
    await frame.evaluate(() => document.querySelector('.ts-i-split__toggle')?.focus())
    await page.keyboard.press('Enter')
    await sleep(150)
    const keyboardOpen = await frame.evaluate(() => ({
      expanded: document.querySelector('.ts-i-split__toggle')?.getAttribute('aria-expanded'),
      focused: document.activeElement?.classList.contains('ts-i-split__item'),
    }))
    assert.deepEqual(keyboardOpen, { expanded: 'true', focused: true })
    await page.keyboard.press('Escape')
    await sleep(150)
    const keyboardClosed = await frame.evaluate(() => ({
      expanded: document.querySelector('.ts-i-split__toggle')?.getAttribute('aria-expanded'),
      hidden: document.querySelector('.ts-i-split__menu')?.hidden,
      focusToggle: document.activeElement?.classList.contains('ts-i-split__toggle'),
    }))
    assert.deepEqual(keyboardClosed, { expanded: 'false', hidden: true, focusToggle: true })

    // 滚动入场：滚动到第二个 rise 区块后应出现终态。
    await frame.evaluate(() => {
      const sections = [...document.querySelectorAll('.ts-m-rise')]
      sections[sections.length - 1]?.scrollIntoView({ block: 'center' })
    })
    await sleep(1500)
    const rise = await frame.evaluate(() => {
      const items = [...document.querySelectorAll('.ts-m-rise')]
      return {
        count: items.length,
        visible: items.filter((item) => item.classList.contains('ts-m-rise--visible')).length,
      }
    })
    assert.ok(rise.count >= 2)
    assert.ok(rise.visible >= 1, '滚动/进入视口后应至少有一个 rise 区块进入终态')

    assert.deepEqual(pageErrors, [], '页面不应有未捕获错误')
    assert.deepEqual(consoleErrors, [], '页面不应有控制台错误')
    console.log('OK DSH e2e：DSH token、product-launch、split-button、动效运行时全部通过')
  } finally {
    if (browser) await browser.close().catch(() => {})
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
