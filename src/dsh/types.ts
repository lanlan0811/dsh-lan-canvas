/**
 * DSH 宿主的最小结构类型。
 *
 * 插件不 import 任何 `@deepseek-ai/*`（运行期零依赖，宿主升级不改锁文件），
 * 因此这里手写用到的宿主契约子集：只描述本插件真正调用的字段与方法。
 * 真实形状已按运行中的 DSH 0.4.0-rc.1 的 Service/Event 契约核对（2026-12-28），
 * 并按 v0.2.2-rc.5 → v0.4.0-rc.1 的升级指南逐项检查过被移除的成员。
 */

/** 宿主日志（Cordis logger 的子集）。 */
export interface HostLogger {
  debug(message: string): void
  warn(message: string): void
}

export type Disposer = () => void

/** 工具调用上下文（ToolRunContext 的子集）。 */
export interface ToolRunContext {
  readonly agent?: { readonly id: string }
  readonly signal: AbortSignal
}

/** 工具输出定义：schema + 渲染成模型可见内容。 */
export interface ToolOutputDefinition {
  schema: Record<string, unknown>
  render(args: unknown, value: unknown): { type: 'text'; text: string }[]
}

/** 工具定义（ToolDefinition 的子集，字段名与宿主一致）。 */
export interface HostToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: ToolOutputDefinition
  execute(args: unknown, exec: ToolRunContext): Promise<unknown>
  timeoutMs?: number
  isConcurrencySafe?(args: unknown): boolean
}

/** `ctx.tools` 的子集。 */
export interface ToolsService {
  /** `ctx.tools.register(tool)`：只有单参数；`{ when }` 已在 DSH 0.2.3-alpha.2 移除。 */
  register(definition: HostToolDefinition): Disposer
}

/** `ctx.workingDirectory` 的子集。 */
export interface WorkingDirectoryService {
  readonly defaultDirectory: string
  /**
   * 当前会话目录的权威读取面（已按 DSH 0.4.0-rc.1 核对）。
   * 旧宿主可能没有此方法，调用点必须回退 `session.header.cwd`。
   */
  get?(session: SessionLike): string
  ensure(agent: { readonly id: string }, signal?: AbortSignal): Promise<string>
}

/** `ctx.skills` 的子集。 */
export interface SkillsService {
  register(skill: {
    name: string
    description: string
    whenToUse?: string
    content: string
    source: string
    resourceBase?: { kind: 'directory'; path: string }
    invocation?: { modelInvocable: boolean; userInvocable: boolean }
  }): Disposer
}

/** `ctx.webServer` 的子集。 */
export type WebAuthPolicy = 'anonymous' | 'required' | 'deny'

export interface WebServerService {
  getOrigin(): string
  /** 路由准入：省略 `auth` 时 DSH 按 `required` 处理（自 0.2.2-rc.2 起）。 */
  register(route:
    | { kind: 'exact' | 'prefix'; path: string; auth?: WebAuthPolicy; handler: (req: unknown, res: unknown, peer?: unknown) => void | Promise<void> }
    | { kind: 'exact' | 'prefix'; path: string; auth?: WebAuthPolicy; resource: (request: Request, peer?: unknown) => Promise<Response> }
  ): Disposer
}

/** `ctx.agents` 的子集（只读活代理，用于设计模式注入）。 */
export interface AgentsService {
  get(id: string): AgentLike | undefined
}

/** 宿主 Agent 的子集。 */
export interface AgentLike {
  readonly id: string
  inject(message: UserMessageLike): void
}

/** 宿主的 user 消息（`createUserMessage` 的产物形状）。 */
export interface UserMessageLike {
  id: string
  role: 'user'
  content: { type: 'text'; text: string }[]
  source: { kind: 'user' }
}

/** 会话对象里目录解析所需的字段。 */
export interface SessionLike {
  readonly id: string
  readonly header?: { readonly cwd?: string }
}

/** `ctx.sessions` 的子集（宿主内存会话表）。 */
export interface SessionsService {
  get(id: string): SessionLike | undefined
}

/** `ctx.commands`（可选；仅在需要 Host 命令回退时使用）。 */
export interface CommandsService {
  register(definition: {
    name: string
    description: string
    handler: (invocation: { agent: { id: string }; rawInput: string; signal: AbortSignal }) => unknown
  }): Disposer
}

/** 插件 apply 收到的 Cordis Context 子集。 */
export interface PluginContext {
  readonly logger: HostLogger
  effect(callback: () => Disposer | void, label?: string): Disposer
  get(name: string): unknown
  on(name: string, listener: (...args: never[]) => void): Disposer
  /**
   * Cordis 的子 fiber 注入：返回的是 Fiber（由父上下文持有并随其卸载），
   * 不是 disposer；回调的返回值作为该子 fiber 的 effect 清理。
   */
  inject(deps: string[], callback: (scope: PluginContext) => void): unknown
  readonly tools: ToolsService
  readonly workingDirectory: WorkingDirectoryService
}
