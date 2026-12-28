/**
 * 会话当前目录契约（DSH 0.4 工作区多目录语义）。
 *
 * `workingDirectory.get(session)` 是当前目录的权威来源；旧宿主没有该方法时
 * 仍回退 `session.header.cwd`。同时覆盖事件监听与按 sessionId 的设计模式路由，
 * 防止只修其中一条路径。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { loadBundle } from './helpers/dsh.mjs'

const root = resolve(import.meta.dirname, '..')
const entry = pathToFileURL(join(root, 'dist', 'index.mjs')).href

function styleOf(directory) {
  return JSON.parse(readFileSync(join(directory, '.dsh-canvas', 'project.json'), 'utf8')).design?.styleId
}

test('当前会话目录与 header.cwd 不同时，事件记忆和路由都使用 workingDirectory.get', async () => {
  const oldCwd = mkdtempSync(join(tmpdir(), 'dsh-canvas-old-dir-'))
  const newCwd = mkdtempSync(join(tmpdir(), 'dsh-canvas-new-dir-'))
  const sessionId = 'session-current-directory'
  const { api, harness } = await loadBundle(entry, {
    sessions: [[sessionId, { id: sessionId, header: { cwd: oldCwd } }]],
    currentDirectories: { [sessionId]: newCwd },
  })

  try {
    // 两个项目锁定不同风格，随后通过项目的当前风格判断实际选中的目录。
    const seededOld = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'seed-old', cwd: oldCwd, enabled: true, styleId: 'tianshu-original' }),
    })
    assert.equal(seededOld.status, 200, seededOld.body)
    const seededNew = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'seed-new', cwd: newCwd, enabled: true, styleId: 'apple' }),
    })
    assert.equal(seededNew.status, 200, seededNew.body)

    // 把最近目录设为旧目录，事件必须靠 workingDirectory.get 把它刷新为新目录。
    const enabled = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, cwd: oldCwd, enabled: true, styleId: 'tianshu-original' }),
    })
    assert.equal(enabled.status, 200, enabled.body)
    harness.emitEvent('session/event', { id: sessionId, header: { cwd: oldCwd } }, { type: 'user/message' })

    const styles = await harness.callRoute('GET', '/dsh-canvas/styles')
    assert.equal(styles.status, 200, styles.body)
    assert.equal(JSON.parse(styles.body).current, 'apple', '事件监听必须记住 workingDirectory.get 返回的当前目录')

    // 路由只带 sessionId 时也必须作用于新目录，不能写回旧 header。
    const viaSession = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, enabled: true, styleId: 'apple' }),
    })
    assert.equal(viaSession.status, 200, viaSession.body)
    assert.equal(styleOf(newCwd), 'apple', '当前目录应被锁定为新风格')
    assert.equal(styleOf(oldCwd), 'tianshu-original', '旧 header.cwd 不得被误写')
  } finally {
    await api.dispose()
    rmSync(oldCwd, { recursive: true, force: true })
    rmSync(newCwd, { recursive: true, force: true })
  }
})

test('没有 workingDirectory.get 的旧宿主继续回退 session.header.cwd', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'dsh-canvas-legacy-dir-'))
  const sessionId = 'session-legacy-directory'
  const { api, harness } = await loadBundle(entry, {
    sessions: [[sessionId, { id: sessionId, header: { cwd } }]],
    legacyWorkingDirectory: true,
  })

  try {
    const seeded = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId: 'seed', cwd, enabled: true, styleId: 'tianshu-original' }),
    })
    assert.equal(seeded.status, 200, seeded.body)
    const viaSession = await harness.callRoute('POST', '/dsh-canvas/design-mode', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, enabled: true, styleId: 'apple' }),
    })
    assert.equal(viaSession.status, 200, viaSession.body)
    assert.equal(styleOf(cwd), 'apple', '旧宿主应按 header.cwd 定位项目')
  } finally {
    await api.dispose()
    rmSync(cwd, { recursive: true, force: true })
  }
})
