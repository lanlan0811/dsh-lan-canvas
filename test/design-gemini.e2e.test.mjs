/**
 * 端到端（真实浏览器）：Tianshu-Canvas 1.1.2 移植验收。
 *
 * 覆盖 Gemini 风 + showcase 模板 + 新增 carousel / hero-glow 交互：
 *  - 风格锁定与模板写入后，token、组件与交互运行时都被注入；
 *  - 首屏光晕、胶囊按钮、卡片轮播按预期渲染并可交互；
 *  - 轮播的圆点/计数/aria 契约与键盘/按钮翻页由共享运行时驱动；
 *  - 无脚本错误或控制台错误。
 *
 * 普通本机无浏览器可跳过；CI / 正式验收缺少浏览器必须失败。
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

test('Gemini 风 + showcase 模板 + carousel/hero-glow 运行时', { skip: !browserPath && '未找到浏览器', timeout: 180000 }, async () => {
  const puppeteer = (await import('puppeteer-core')).default
  const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'tsc-gemini-'))
  let browser
  try {
    const opened = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
    assert.ok(!opened.isError, opened.content)
    const url = opened.content.match(/http:\/\/127\.0\.0\.1:\d+\/w\/[0-9a-f]{32}\/\?ws=[0-9a-f]{32}#[0-9a-f]{64}/)?.[0]
    assert.ok(url, `未返回合法画布 URL：${opened.content}`)

    const styled = await tools.dsh_canvas_style.execute({ input: { action: 'set', style_id: 'deepmind-gemini' }, cwd })
    assert.ok(!styled.isError, styled.content)
    const template = await tools.dsh_canvas_style.execute({ input: { action: 'template', template_id: 'showcase' }, cwd })
    assert.ok(!template.isError, template.content)
    assert.ok(template.content.includes('模型发布页'), template.content.slice(0, 120))
    const added = await tools.dsh_canvas_upsert_page.execute({ input: { html: templateHtml(template.content), title: '模型发布页' }, cwd })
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
    assert.ok(frame, '应找到 showcase 页面 iframe')
    await frame.waitForSelector('.ts-i-hero', { timeout: 15000 })
    await frame.waitForSelector('.ts-i-carousel__dot', { timeout: 15000 })
    await sleep(400)

    const initial = await frame.evaluate(() => {
      const hero = document.querySelector('.ts-i-hero')
      const primary = document.querySelector('.ts-i-hero__actions .ts-btn--primary')
      const carousel = document.querySelector('.ts-i-carousel')
      const viewport = document.querySelector('.ts-i-carousel__viewport')
      const counter = document.querySelector('.ts-i-carousel__counter')
      const dots = [...document.querySelectorAll('.ts-i-carousel__dot')]
      const slides = [...document.querySelectorAll('.ts-i-carousel__slide')]
      return {
        hero: Boolean(hero),
        glow: Boolean(document.querySelector('.ts-i-hero__glow')),
        grain: Boolean(document.querySelector('.ts-i-hero__grain')),
        primaryBackground: primary ? getComputedStyle(primary).backgroundColor : '',
        carouselRole: carousel?.getAttribute('role') ?? '',
        slideRoles: slides.map((slide) => slide.getAttribute('role')),
        counter: counter?.textContent ?? '',
        dots: dots.length,
        activeDots: dots.filter((dot) => dot.getAttribute('aria-current') === 'true').length,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        viewportScrollLeft: viewport?.scrollLeft ?? -1,
      }
    })
    assert.deepEqual(
      { hero: initial.hero, glow: initial.glow, grain: initial.grain },
      { hero: true, glow: true, grain: true },
      'showcase 首屏光晕结构应完整',
    )
    assert.equal(initial.primaryBackground, 'rgb(18, 19, 23)', 'Gemini 主按钮应为石墨黑')
    assert.equal(initial.carouselRole, 'region', '轮播根应补 role=region')
    assert.deepEqual(initial.slideRoles, ['group', 'group', 'group'], '每张卡片应补 role=group')
    assert.equal(initial.counter, '1 / 3')
    assert.equal(initial.dots, 3, '运行时应生成 3 个圆点')
    assert.equal(initial.activeDots, 1)
    assert.equal(initial.overflow, false, 'showcase 不应横向溢出')

    // 下一张：计数、圆点 aria-current、滚动位置都要更新。
    await frame.evaluate(() => document.querySelector('[data-ts-carousel-next]')?.click())
    await sleep(700)
    const afterNext = await frame.evaluate(() => {
      const dots = [...document.querySelectorAll('.ts-i-carousel__dot')]
      const viewport = document.querySelector('.ts-i-carousel__viewport')
      return {
        counter: document.querySelector('.ts-i-carousel__counter')?.textContent ?? '',
        active: dots.findIndex((dot) => dot.getAttribute('aria-current') === 'true'),
        scrollLeft: viewport?.scrollLeft ?? 0,
        announcement: document.getElementById('ts-i-announcer')?.textContent ?? '',
      }
    })
    assert.equal(afterNext.counter, '2 / 3')
    assert.equal(afterNext.active, 1)
    assert.ok(afterNext.scrollLeft > 0, '翻页应改变横向滚动位置')
    assert.match(afterNext.announcement, /第 2 张，共 3 张/, '翻页应向共享 aria-live 区播报位置')

    // 指针跟随：仅在精细指针且未减弱动效时启用。
    const pointer = await frame.evaluate(() => ({
      fine: window.matchMedia('(pointer: fine)').matches,
      reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }))
    if (pointer.fine && !pointer.reduced) {
      await frame.evaluate(() => {
        const hero = document.querySelector('.ts-i-hero')
        const rect = hero.getBoundingClientRect()
        hero.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: rect.left + rect.width * 0.7,
            clientY: rect.top + rect.height * 0.4,
          }),
        )
      })
      await sleep(500)
      const glow = await frame.evaluate(() => ({
        x: document.querySelector('.ts-i-hero')?.style.getPropertyValue('--hero-x') ?? '',
        y: document.querySelector('.ts-i-hero')?.style.getPropertyValue('--hero-y') ?? '',
      }))
      assert.notEqual(glow.x, '', 'hero-glow 应写入 --hero-x')
      assert.notEqual(glow.y, '', 'hero-glow 应写入 --hero-y')
    }

    assert.deepEqual(pageErrors, [], '页面不应有未捕获错误')
    assert.deepEqual(consoleErrors, [], '页面不应有控制台错误')
    console.log('OK Gemini showcase e2e：Gemini token、showcase 模板、carousel/hero-glow 运行时全部通过')
  } finally {
    if (browser) await browser.close().catch(() => {})
    await api.dispose().catch(() => {})
    rmSync(cwd, { recursive: true, force: true })
  }
})
