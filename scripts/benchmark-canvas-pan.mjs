/**
 * 画布平移基准（Issue #11）：30 个页面、最低缩放时拖拽整个画布的帧间隔。
 *
 * 为什么单独做脚本而不是塞进 `npm test`：
 *  - 帧率受机器、浏览器、GPU/软件渲染影响，放进 CI 会产生随机假红；
 *  - 但性能修复又不能只靠“看起来快了”，所以用固定场景 + 固定帧数做同机前后对比，
 *    结果写入 .tmp/*.json，作为发布说明里的可复测证据。
 *
 * 用法：
 *   node scripts/benchmark-canvas-pan.mjs [--pages=30] [--zoom=0.1] [--rounds=5]
 *     [--out=.tmp/canvas-pan.json] [--headed]
 *
 * 注意：必须在本仓库已构建出 dist/ 后运行（读的是真实发行产物）。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import { loadBundle } from '../test/helpers/dsh.mjs'
import { launchTestBrowser, resolveTestBrowser } from '../test/helpers/browser.mjs'

const root = resolve(import.meta.dirname, '..')
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function argValue(name, fallback) {
  const prefix = `--${name}=`
  const hit = process.argv.find((arg) => arg.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : fallback
}

const pages = Math.max(1, Math.min(400, Number(argValue('pages', '30')) || 30))
const zoom = Math.max(0.1, Math.min(5, Number(argValue('zoom', '0.1')) || 0.1))
const rounds = Math.max(1, Math.min(20, Number(argValue('rounds', '5')) || 5))
const outFile = argValue('out', '')
const headed = process.argv.includes('--headed')
const PAN_FRAMES = 120

/**
 * 代表性页面：渐变首屏、正文、深色仪表盘三种，避免只测纯白页面得到“假快”。
 */
function pageHtml(index) {
  const style =
    'body{margin:0;font-family:system-ui;background:#fafafa}' +
    '.hero{height:420px;background:linear-gradient(135deg,#6366f1,#ec4899)}' +
    '.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:40px}' +
    '.card{height:200px;border-radius:16px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.12)}' +
    'h1{padding:24px 40px}'
  return `<!doctype html><html><head><meta charset="utf-8"><style>${style}</style></head>` +
    `<body><div class="hero"></div><div class="cards"><div class="card"></div><div class="card"></div><div class="card"></div></div>` +
    `<h1>页面 ${index + 1}</h1></body></html>`
}

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b)
  const sum = samples.reduce((total, value) => total + value, 0)
  return {
    avgMs: Number((sum / samples.length).toFixed(2)),
    p50Ms: Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)),
    p95Ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)),
    maxMs: Number(Math.max(...samples).toFixed(2)),
    over50: samples.filter((value) => value > 50).length,
  }
}

const browserPath = resolveTestBrowser()
if (!browserPath) throw new Error('未找到 Chrome/Edge：请设置 DSH_CANVAS_BROWSER，性能验收不允许跳过。')

const cwd = mkdtempSync(join(tmpdir(), 'tsc-pan-benchmark-'))
const { tools, api } = await loadBundle(pathToFileURL(join(root, 'dist', 'index.mjs')).href)
let browser
try {
  const open = await tools.dsh_canvas_open.execute({ input: { port: 0 }, cwd })
  const match = open.content.match(
    /http:\/\/127\.0\.0\.1:(\d+)\/w\/[0-9a-f]{32}\/\?ws=([0-9a-f]{32})#([0-9a-f]{64})/,
  )
  if (!match) throw new Error(`未返回合法画布 URL：${open.content}`)
  const port = Number(match[1])
  const ws = match[2]
  const secret = match[3]
  const url = match[0]

  for (let index = 0; index < pages; index++) {
    const added = await tools.dsh_canvas_upsert_page.execute({
      input: { html: pageHtml(index), title: `Bench ${index + 1}` },
      cwd,
    })
    if (added.isError) throw new Error(added.content)
  }

  const project = JSON.parse(readFileSync(join(cwd, '.dsh-canvas', 'project.json'), 'utf8'))
  const minX = Math.min(...project.nodes.map((node) => node.x))
  const minY = Math.min(...project.nodes.map((node) => node.y))
  const maxX = Math.max(...project.nodes.map((node) => node.x + node.width))
  const maxY = Math.max(...project.nodes.map((node) => node.y + node.height))
  const width = 1600
  const height = 1000
  const viewport = {
    x: (width - (maxX - minX) * zoom) / 2 - minX * zoom,
    y: (height - (maxY - minY) * zoom) / 2 - minY * zoom,
    zoom,
  }
  const viewportResponse = await fetch(`http://127.0.0.1:${port}/api/viewport`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DSH-Canvas': '1',
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({ ws, ...viewport }),
  })
  if (!viewportResponse.ok) throw new Error(`写入测试视口失败：HTTP ${viewportResponse.status}`)

  browser = await launchTestBrowser(puppeteer, {
    executablePath: browserPath,
    headless: !headed,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      // 取消 vsync 后，帧间隔直接反映这一帧的排版/绘制成本；前后对比更有区分度。
      '--disable-frame-rate-limit',
      '--disable-gpu-vsync',
    ],
    defaultViewport: { width, height },
  })
  const page = await browser.newPage()
  await page.setViewport({ width, height })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForFunction(
    (expected) => document.querySelectorAll('.page-node__iframe').length === expected,
    { timeout: 30000 },
    pages,
  )
  // 30 个 iframe 的探针、字体与首帧栅格化需要一点时间；留足暖机再测。
  await sleep(6000)

  async function measurePan() {
    return page.evaluate(async (frames) => {
      const pane = document.querySelector('.react-flow__pane') ?? document.querySelector('.react-flow')
      const viewportEl = document.querySelector('.react-flow__viewport')
      const before = viewportEl?.style.transform ?? ''
      const deltas = []
      let last = 0
      let count = 0
      await new Promise((done) => {
        const step = (time) => {
          if (last) deltas.push(time - last)
          last = time
          pane.dispatchEvent(
            new WheelEvent('wheel', { deltaX: 5, deltaY: 20, bubbles: true, cancelable: true }),
          )
          if (++count >= frames) done()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })
      return {
        deltas,
        moved: before !== (viewportEl?.style.transform ?? ''),
        viewport: viewportEl?.style.transform ?? '',
      }
    }, PAN_FRAMES)
  }

  // 丢弃第一轮：包含合成层/字体/iframe 的首次栅格化，不代表稳定拖拽。
  const warmup = await measurePan()
  if (!warmup.moved) throw new Error('滚轮平移没有改变画布视口，基准无效。')
  await sleep(500)

  const samples = []
  for (let round = 0; round < rounds; round++) {
    const result = await measurePan()
    if (!result.moved) throw new Error(`第 ${round + 1} 轮平移无效，基准作废。`)
    samples.push(stats(result.deltas))
    await sleep(500)
  }

  const median = (key) => {
    const values = samples.map((sample) => sample[key]).sort((a, b) => a - b)
    return Number(values[Math.floor(values.length / 2)].toFixed(2))
  }
  const summary = {
    capturedAt: new Date().toISOString(),
    pages,
    zoom,
    panFrames: PAN_FRAMES,
    rounds,
    discardedWarmup: true,
    median: {
      avgMs: median('avgMs'),
      p50Ms: median('p50Ms'),
      p95Ms: median('p95Ms'),
      maxMs: median('maxMs'),
      over50: median('over50'),
    },
    roundsDetail: samples,
    browser: browserPath,
    headless: !headed,
    platform: process.platform,
    node: process.version,
  }
  console.log(JSON.stringify(summary, null, 2))
  if (outFile) {
    const target = resolve(root, outFile)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, `${JSON.stringify(summary, null, 2)}\n`)
    console.log(`\n已写入 ${target}`)
  }
} finally {
  if (browser) await browser.close().catch(() => {})
  await api.dispose().catch(() => {})
  rmSync(cwd, { recursive: true, force: true })
}
