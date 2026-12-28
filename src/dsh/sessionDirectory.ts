/**
 * 会话当前工作目录。
 *
 * DSH 0.4 起工作区可以拥有多个目录，当前会话目录的权威读取面是
 * `workingDirectory.get(session)`；`session.header.cwd` 只是创建时记录。
 * 旧宿主若没有 `get`，继续回退到 header，保持旧宿主兼容。
 */
import type { PluginContext, SessionLike, SessionsService } from './types.js'

/** 解析一个已知会话对象的工作目录；不存在的字段一律视为未知。 */
export function sessionWorkingDirectory(
  ctx: PluginContext,
  session: SessionLike | undefined,
): string | undefined {
  if (!session) return undefined
  if (typeof ctx.workingDirectory.get === 'function') {
    try {
      const current = ctx.workingDirectory.get(session)
      if (typeof current === 'string' && current.length > 0) return current
    } catch (error) {
      ctx.logger.debug(`dsh-canvas: 读取当前会话工作目录失败，回退 header.cwd：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const recorded = session.header?.cwd
  return typeof recorded === 'string' && recorded.length > 0 ? recorded : undefined
}

/** 按会话 id 从宿主会话表解析当前工作目录。 */
export function sessionWorkingDirectoryById(
  ctx: PluginContext,
  sessionId: string,
): string | undefined {
  const sessions = ctx.get('sessions') as SessionsService | undefined
  if (typeof sessions?.get !== 'function') return undefined
  return sessionWorkingDirectory(ctx, sessions.get(sessionId))
}
