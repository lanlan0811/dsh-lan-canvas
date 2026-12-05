/**
 * 设计系统构建产物契约：目录完整性、跨风格同构、无外链/无 Trae 绑定痕迹。
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const designDir = join(root, 'dist', 'design')
const catalog = JSON.parse(readFileSync(join(designDir, 'index.json'), 'utf8'))
const STYLES = [
  'apple',
  'google',
  'claude',
  'tianshu-original',
  'barbie',
  'nerv',
  'minimalist',
  'tianshu-inkstone',
  'tianshu-vapor',
  'tianshu-saffron',
  'tianshu-aurora',
  'deepmind-gemini',
  'deepseek-harness',
]

const FORBIDDEN = [
  'library-consumption',
  'soloDesignConsumption',
  'uikit-plan',
  'preview-contract',
  'readOrder',
  '.trae-cn',
  'dl_builtin',
  'fill-html-head',
  'solo-design',
  '--trae-',
  '--doubao-',
  '--apple-',
  '--google-',
  '--claude-',
]

function readAll(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? readAll(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

test('设计系统：清单与全部风格产物齐全', () => {
  assert.equal(catalog.schemaVersion, 1)
  assert.ok(catalog.notice.includes('无隶属'), '必须有与品牌无隶属关系的声明')
  assert.deepEqual(catalog.styles.map((s) => s.id), STYLES)
  for (const id of STYLES) {
    for (const file of ['meta.json', 'tokens.css', 'tokens.manifest.json', 'components.css', 'icons.json', 'templates.json', 'interactions.json', 'interactions.css', 'interactions.js', 'motions.json', 'motions.css', 'motions.js']) {
      assert.ok(existsSync(join(designDir, 'styles', id, file)), `缺少 ${id}/${file}`)
    }
  }
})

test('设计系统：各风格的变量/组件类/模板同构', () => {
  const manifests = STYLES.map((id) =>
    JSON.parse(readFileSync(join(designDir, 'styles', id, 'tokens.manifest.json'), 'utf8')),
  )
  const base = manifests[0]
  for (const m of manifests.slice(1)) {
    assert.deepEqual([...m.vars].sort(), [...base.vars].sort(), `${m.id} 的变量集合与 ${base.id} 不一致`)
    assert.deepEqual([...m.componentClasses].sort(), [...base.componentClasses].sort())
    assert.deepEqual([...(m.interactionClasses ?? [])].sort(), [...(base.interactionClasses ?? [])].sort())
    assert.deepEqual([...(m.interactionIds ?? [])].sort(), [...(base.interactionIds ?? [])].sort())
    assert.deepEqual([...(m.motionClasses ?? [])].sort(), [...(base.motionClasses ?? [])].sort())
    assert.deepEqual([...(m.motionIds ?? [])].sort(), [...(base.motionIds ?? [])].sort())
    const templates = JSON.parse(readFileSync(join(designDir, 'styles', m.id, 'templates.json'), 'utf8'))
    const baseTemplates = JSON.parse(readFileSync(join(designDir, 'styles', base.id, 'templates.json'), 'utf8'))
    assert.deepEqual(Object.keys(templates).sort(), Object.keys(baseTemplates).sort())
  }
  assert.ok(base.vars.length > 80, '变量数量应覆盖颜色/字体/间距/圆角/阴影/尺寸')
  assert.equal((base.interactionIds ?? []).length, 26, '交互库应有 26 个模式')
  assert.equal((base.motionIds ?? []).length, 10, '动效库应有 10 个模式')
})

test('设计系统：Gemini 风登记与 token 契约齐全', () => {
  const gemini = catalog.styles.find((style) => style.id === 'deepmind-gemini')
  assert.ok(gemini, '清单应包含第 12 套风格 deepmind-gemini')
  assert.equal(gemini.name, 'Gemini 风')
  assert.deepEqual(gemini.swatches, ['#ffffff', '#f8f9fc', '#3186ff', '#121317'])
  assert.ok(gemini.tags.includes('ai') && gemini.tags.includes('dark'))
  const tokens = JSON.parse(readFileSync(join(designDir, 'styles', 'deepmind-gemini', 'tokens.manifest.json'), 'utf8'))
  assert.deepEqual([...tokens.vars].sort(), [...JSON.parse(readFileSync(join(designDir, 'styles', 'apple', 'tokens.manifest.json'), 'utf8')).vars].sort())
  const css = readFileSync(join(designDir, 'styles', 'deepmind-gemini', 'tokens.css'), 'utf8')
  assert.match(css, /--ts-color-action-primary:\s*#121317/, 'Gemini 主操作应为石墨黑')
  assert.match(css, /--ts-radius-full:\s*9999px/, 'Gemini 应保留胶囊圆角')
})

test('设计系统：DSH 风登记与动效 token 契约齐全', () => {
  const dsh = catalog.styles.find((style) => style.id === 'deepseek-harness')
  assert.ok(dsh, '清单应包含第 13 套风格 deepseek-harness')
  assert.equal(dsh.name, 'DSH 风')
  assert.deepEqual(dsh.swatches, ['#0a0a0a', '#141414', '#4d6bfe', '#ffffff'])
  assert.ok(dsh.tags.includes('dark') && dsh.tags.includes('glass'))
  assert.equal(dsh.counts.motions, 10)
  const css = readFileSync(join(designDir, 'styles', 'deepseek-harness', 'tokens.css'), 'utf8')
  assert.match(css, /--ts-color-action-primary:\s*#ffffff/, 'DSH 主操作应为纯白')
  assert.match(css, /--ts-color-brand-300:/, 'DSH 应保留深空蓝品牌色')
})

test('设计系统：交互库产物受约束（26 个、无禁用能力/外链）', () => {
  assert.equal(catalog.styles[0].counts.interactions, 26)
  const interactions = JSON.parse(readFileSync(join(designDir, 'styles', STYLES[0], 'interactions.json'), 'utf8'))
  assert.equal(interactions.interactions.length, 26)
  const ids = interactions.interactions.map((i) => i.id)
  assert.equal(new Set(ids).size, 26, '交互 id 不得重复')
  for (const entry of interactions.interactions) {
    assert.ok(entry.rootAttr.startsWith('data-ts-'), `交互 ${entry.id} 的 rootAttr 必须是 data-ts-*`)
    assert.ok(typeof entry.requiresScript === 'boolean')
    assert.ok(entry.skeletonHtml && entry.skeletonHtml.length > 0)
    for (const cls of entry.classes) assert.ok(cls.startsWith('ts-'), `交互 ${entry.id} 类名须 ts- 前缀`)
  }
  // 运行时禁用的浏览器能力（画布沙箱与导出站都禁用）
  const js = readFileSync(join(designDir, 'styles', STYLES[0], 'interactions.js'), 'utf8')
  for (const bad of [/\bfetch\s*\(/, /\bXMLHttpRequest\b/, /\blocalStorage\b/, /\bsessionStorage\b/, /document\s*\.\s*cookie/, /https?:\/\//, /<\/script/i]) {
    assert.ok(!bad.test(js), `interactions.js 命中了禁用模式 ${bad}`)
  }
})

test('设计系统：图标数量与模板内容受约束', () => {
  for (const id of STYLES) {
    const icons = JSON.parse(readFileSync(join(designDir, 'styles', id, 'icons.json'), 'utf8'))
    const names = Object.keys(icons.icons)
    assert.ok(names.length >= 60 && names.length <= 80, `${id} 图标数量 ${names.length} 不在 60–80`)
    for (const name of names) assert.ok(icons.icons[name].length > 0)

    const templates = JSON.parse(readFileSync(join(designDir, 'styles', id, 'templates.json'), 'utf8'))
    assert.deepEqual(Object.keys(templates).sort(), ['dashboard', 'landing', 'product-launch', 'showcase'])
    for (const [key, tpl] of Object.entries(templates)) {
      assert.ok(!/<script\b|<style\b|<html\b/i.test(tpl.html), `${id}/${key} 模板不得含脚本/样式/文档标签`)
      assert.ok(!/https?:\/\//.test(tpl.html), `${id}/${key} 模板不得含外链`)
      assert.ok(tpl.html.includes('ts-'), `${id}/${key} 模板应使用组件类`)
    }
  }
})

test('设计系统：产物中没有任何 Trae 绑定痕迹', () => {
  for (const file of readAll(designDir)) {
    const text = readFileSync(file, 'utf8')
    for (const token of FORBIDDEN) {
      assert.ok(!text.includes(token), `${file} 含被禁用标识：${token}`)
    }
    assert.ok(!/https?:\/\//.test(text), `${file} 含外链 URL`)
  }
})

test('设计系统：tokens.css 只声明 --ts- 前缀变量', () => {
  for (const id of STYLES) {
    const css = readFileSync(join(designDir, 'styles', id, 'tokens.css'), 'utf8')
    for (const match of css.matchAll(/(--[A-Za-z0-9-]+)\s*:/g)) {
      assert.ok(match[1].startsWith('--ts-'), `${id} 出现非 --ts- 变量：${match[1]}`)
    }
  }
})
