/**
 * DSH 宿主兼容门禁（0.4.0-rc.1 适配）。
 *
 * 覆盖四类“下一次宿主升级会静默失效”的面：
 *  - engines.dsh：DSH 的实现是 `semver.satisfies(..., { includePrerelease: true })`
 *    （dsh-app-boot 的 plugin-compatibility），第三方市场/工具可能用普通 semver，
 *    所以两种语义都必须接受三条已声明版本线，并拒绝 0.5.0 起；
 *  - engines.node：与 DSH 0.4.0-rc.1 的 Node 要求一致；
 *  - Host 手写契约不残留已移除 API（connection.requestRejection、tools.register 的 when）；
 *  - Client 半不引入 react-dom，也不使用 React 19 已移除的 API。
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import semver from 'semver'

const root = resolve(import.meta.dirname, '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))

const dshRange = pkg.engines?.dsh
const dshMatcher = (version) => semver.satisfies(version, dshRange, { includePrerelease: true })
const plainMatcher = (version) => semver.satisfies(version, dshRange)

test('engines.dsh：两种 matcher 都接受 0.2.x、0.3.x 与 0.4.x', () => {
  assert.equal(typeof dshRange, 'string')
  for (const version of [
    '0.2.2-rc.5', '0.2.9',
    '0.3.0-rc.1', '0.3.0', '0.3.9',
    '0.4.0-rc.1', '0.4.0', '0.4.9',
  ]) {
    assert.equal(dshMatcher(version), true, `DSH matcher 必须接受 ${version}`)
    assert.equal(plainMatcher(version), true, `普通 semver 也必须接受 ${version}`)
  }
})

test('engines.dsh：两种 matcher 都拒绝过旧宿主、0.4.0-rc.1 之前与 0.5.0 起', () => {
  for (const version of [
    '0.2.1-rc.5', '0.2.2-rc.4',
    '0.4.0-0', '0.4.0-rc.0', '0.4.0-alpha.9',
    '0.5.0-0', '0.5.0',
  ]) {
    assert.equal(dshMatcher(version), false, `DSH matcher 必须拒绝 ${version}`)
    assert.equal(plainMatcher(version), false, `普通 semver 也必须拒绝 ${version}`)
  }
})

test('engines.dsh：0.2.3 预发布沿用既有语义（DSH matcher 接受）', () => {
  assert.equal(dshMatcher('0.2.3-alpha.4'), true)
  assert.equal(plainMatcher('0.2.3-alpha.4'), false)
})

test('engines.node：与 DSH 0.4.0-rc.1 的 Node 要求一致', () => {
  const nodeRange = pkg.engines?.node
  assert.equal(typeof nodeRange, 'string')
  for (const version of ['24.22.3', '24.99.0', '26.13.1', '27.0.0']) {
    assert.equal(semver.satisfies(version, nodeRange), true, `必须接受 Node ${version}`)
  }
  for (const version of ['24.22.2', '25.0.0', '26.13.0']) {
    assert.equal(semver.satisfies(version, nodeRange), false, `必须拒绝 Node ${version}`)
  }
})

test('版本一致性：package.json 与 package-lock.json 两处', () => {
  assert.match(pkg.version, /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/)
  assert.equal(lock.version, pkg.version)
  assert.equal(lock.packages?.['']?.version, pkg.version)
  assert.equal(lock.packages?.['']?.engines?.dsh, pkg.engines.dsh)
  assert.equal(lock.packages?.['']?.engines?.node, pkg.engines.node)
})

test('dsh.client 清单保持 web 动态插件契约', () => {
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.equal(pkg.dsh?.client?.immediately, true)
  assert.deepEqual(pkg.dsh?.client?.inject, [])
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
})

test('Host 手写契约不残留已移除的 DSH API', () => {
  const source = ['routes.ts', 'types.ts', 'index.ts']
    .map((file) => readFileSync(join(root, 'src/dsh', file), 'utf8'))
    .join('\n')
  // 只拦截真实调用，注释里保留「已在 rc.2 移除」的说明不算回归。
  assert.doesNotMatch(source, /requestRejection\s*\(/)
  assert.doesNotMatch(source, /register\([^)]*,\s*\{\s*when/)
})

test('Client 半不引入 react-dom / React 19 已移除 API', () => {
  const files = []
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path)
    }
  }
  walk(join(root, 'client/src'))
  assert.ok(files.length > 0, 'client/src 不得为空')
  const source = files.map((file) => readFileSync(file, 'utf8')).join('\n')
  for (const pattern of [
    /from ['"]react-dom/,
    /require\(['"]react-dom/,
    /findDOMNode/,
    /unmountComponentAtNode/,
    /ReactDOM\.render/,
    /\.defaultProps\s*=/,
    /\.propTypes\s*=/,
  ]) {
    assert.doesNotMatch(source, pattern, `client/src 不得出现 ${String(pattern)}`)
  }
})
