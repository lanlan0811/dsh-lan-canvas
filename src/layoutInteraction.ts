/**
 * 交互排版：按页面之间的跳转关系（连线）做竖向分层流程布局。
 *
 * 为什么需要独立算法：
 *  - 网格排布只看坐标，完全不看「谁跳到谁」，页面一多连线就会跨行乱穿；
 *  - 页面是 1440×900 这类宽屏，竖向分层（入口在上、一层层往下）比横向更省空间、更好读；
 *  - 用户会反复点按钮，布局必须完全确定：同一份输入逐字节产出同一结果。
 *
 * 输入顺序使用 `project.nodes` 的数组顺序（创建序），不读当前坐标——
 * 因此「排布 → 再排布」不会因为坐标变化而抖动，第二次必然 moved=0。
 *
 * 无任何可用连线时返回 null，由调用方回退到网格排布（避免把页面排成一长排）。
 */

/** 与网格排布共用的页间距：交互排版也用它，保证两种排布的呼吸感一致。 */
export const LAYOUT_GAP_X = 120
export const LAYOUT_GAP_Y = 140

export interface LayoutNodeInput {  id: string
  width: number
  height: number
  /** 浏览器实测的渲染高度；缺省按设计高度算。 */
  measuredHeight?: number
}

export interface LayoutLinkInput {
  source: string
  target: string
}

export interface InteractionLayout {
  positions: Map<string, { x: number; y: number }>
  /** 分层结果（每层按最终顺序列出页面 id），供测试与日志核对。 */
  layers: string[][]
}

/** 层内每行最多放几页（与网格排布的上限一致，避免单层过宽）。 */
const MAX_COLS = 4

function safeSize(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 1
}

function effectiveHeight(node: LayoutNodeInput): number {
  return Math.max(safeSize(node.height), safeSize(node.measuredHeight ?? 0))
}

/**
 * 分层：
 *  - 先按「弱连通分量」把页面分成若干片，片大小降序（主流程在上），同分按创建序；
 *  - 片内没有入边的页面是入口（第 0 层），从所有入口 BFS 取最小层号；
 *  - 整片都是环时以创建序第一个页面为入口，环不会把层号无限推高；
 *  - 完全没有任何连线的页面统一放在最深层之后（避免一页一层拉成长条）。
 */
function layerNodes(ids: string[], outgoing: Map<string, string[]>, incoming: Map<string, string[]>): string[][] {
  const creation = new Map<string, number>()
  ids.forEach((id, index) => creation.set(id, index))

  const degree = new Map<string, number>(ids.map((id) => [id, 0]))
  const adjacency = new Map<string, Set<string>>(ids.map((id) => [id, new Set<string>()]))
  for (const [source, targets] of outgoing) {
    for (const target of targets) {
      degree.set(source, (degree.get(source) ?? 0) + 1)
      degree.set(target, (degree.get(target) ?? 0) + 1)
      adjacency.get(source)!.add(target)
      adjacency.get(target)!.add(source)
    }
  }

  const visited = new Set<string>()
  const components: string[][] = []
  for (const id of ids) {
    if ((degree.get(id) ?? 0) === 0 || visited.has(id)) continue
    const queue = [id]
    visited.add(id)
    const component: string[] = []
    for (let index = 0; index < queue.length; index++) {
      const node = queue[index]!
      component.push(node)
      for (const neighbor of adjacency.get(node) ?? []) {
        if (visited.has(neighbor)) continue
        visited.add(neighbor)
        queue.push(neighbor)
      }
    }
    components.push(component)
  }
  components.sort((left, right) => right.length - left.length || (creation.get(left[0]!) ?? 0) - (creation.get(right[0]!) ?? 0))

  const layerOf = new Map<string, number>()
  let maxLayer = -1
  for (const component of components) {
    const inComponent = new Set(component)
    const localIndegree = new Map<string, number>()
    for (const id of component) {
      localIndegree.set(id, (incoming.get(id) ?? []).filter((source) => inComponent.has(source)).length)
    }
    let roots = component.filter((id) => (localIndegree.get(id) ?? 0) === 0)
    if (roots.length === 0) roots = [component[0]!]
    roots.sort((left, right) => (creation.get(left) ?? 0) - (creation.get(right) ?? 0))

    const offset = maxLayer + 1
    const distance = new Map<string, number>()
    const queue: string[] = []
    for (const root of roots) {
      distance.set(root, 0)
      queue.push(root)
    }
    for (let index = 0; index < queue.length; index++) {
      const id = queue[index]!
      const next = (distance.get(id) ?? 0) + 1
      for (const target of outgoing.get(id) ?? []) {
        if (!inComponent.has(target)) continue
        const current = distance.get(target)
        if (current !== undefined && current <= next) continue
        distance.set(target, next)
        queue.push(target)
      }
    }
    for (const id of component) {
      const level = distance.get(id)
      layerOf.set(id, level === undefined ? maxLayer + 1 : offset + level)
    }
    maxLayer = Math.max(maxLayer, ...component.map((id) => layerOf.get(id) ?? maxLayer))
  }

  const isolated = ids.filter((id) => (degree.get(id) ?? 0) === 0)
  if (isolated.length > 0) {
    const layer = maxLayer + 1
    for (const id of isolated) layerOf.set(id, layer)
    maxLayer = layer
  }

  const layers: string[][] = []
  for (const id of ids) {
    const level = layerOf.get(id) ?? 0
    while (layers.length <= level) layers.push([])
    layers[level]!.push(id)
  }
  return layers.filter((layer) => layer.length > 0)
}


/**
 * 交叉最小化：重心法来回扫两轮。
 * 每轮按前驱（正向）/后继（反向）在相邻层的平均位置排序；同分时保持上一层顺序，
 * 再相同则按创建序，保证确定性。
 */
function orderLayers(layers: string[][], outgoing: Map<string, string[]>, incoming: Map<string, string[]>): string[][] {
  const baseIndex = new Map<string, number>()
  layers.forEach((layer) => layer.forEach((id, index) => baseIndex.set(id, index)))
  const result = layers.map((layer) => [...layer])
  const indexOf = new Map<string, number>()
  const reindex = (): void => {
    indexOf.clear()
    for (const layer of result) layer.forEach((id, index) => indexOf.set(id, index))
  }
  reindex()

  const barycenter = (id: string, neighbors: string[]): number => {
    const values = neighbors.map((neighbor) => indexOf.get(neighbor)).filter((value): value is number => value !== undefined)
    if (values.length === 0) return Number.POSITIVE_INFINITY
    return values.reduce((sum, value) => sum + value, 0) / values.length
  }

  const sortLayer = (layer: string[], neighborsOf: (id: string) => string[]): string[] => {
    const previous = new Map(layer.map((id, index) => [id, index]))
    return [...layer].sort((left, right) => {
      const delta = barycenter(left, neighborsOf(left)) - barycenter(right, neighborsOf(right))
      if (Number.isFinite(delta) && delta !== 0) return delta
      const previousDelta = (previous.get(left) ?? 0) - (previous.get(right) ?? 0)
      if (previousDelta !== 0) return previousDelta
      return (baseIndex.get(left) ?? 0) - (baseIndex.get(right) ?? 0)
    })
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let index = 1; index < result.length; index++) {
      result[index] = sortLayer(result[index]!, (id) => incoming.get(id) ?? [])
      reindex()
    }
    for (let index = result.length - 2; index >= 0; index--) {
      result[index] = sortLayer(result[index]!, (id) => outgoing.get(id) ?? [])
      reindex()
    }
  }
  return result
}

/** 层内按 1–4 列的局部网格铺开，返回每层的高度与节点相对坐标。 */
function placeLayer(layer: string[], sizes: Map<string, { width: number; height: number }>): {
  width: number
  height: number
  spots: Map<string, { x: number; y: number }>
} {
  const cols = Math.min(MAX_COLS, Math.max(1, Math.ceil(Math.sqrt(layer.length))))
  const rows = Math.ceil(layer.length / cols)
  const columnWidths: number[] = new Array<number>(cols).fill(0)
  const rowHeights: number[] = new Array<number>(rows).fill(0)
  layer.forEach((id, index) => {
    const size = sizes.get(id)!
    const col = index % cols
    const row = Math.floor(index / cols)
    columnWidths[col] = Math.max(columnWidths[col]!, size.width)
    rowHeights[row] = Math.max(rowHeights[row]!, size.height)
  })
  const xs: number[] = new Array<number>(cols).fill(0)
  for (let col = 1; col < cols; col++) xs[col] = xs[col - 1]! + columnWidths[col - 1]! + LAYOUT_GAP_X
  const ys: number[] = new Array<number>(rows).fill(0)
  for (let row = 1; row < rows; row++) ys[row] = ys[row - 1]! + rowHeights[row - 1]! + LAYOUT_GAP_Y
  const width = (xs[cols - 1] ?? 0) + (columnWidths[cols - 1] ?? 0)
  const height = (ys[rows - 1] ?? 0) + (rowHeights[rows - 1] ?? 0)
  const spots = new Map<string, { x: number; y: number }>()
  layer.forEach((id, index) => {
    spots.set(id, { x: xs[index % cols]!, y: ys[Math.floor(index / cols)]! })
  })
  return { width, height, spots }
}

/**
 * 计算交互排版坐标；没有任何可用连线时返回 null。
 */
export function interactionLayout(nodes: readonly LayoutNodeInput[], links: readonly LayoutLinkInput[]): InteractionLayout | null {
  const ids: string[] = []
  const sizes = new Map<string, { width: number; height: number }>()
  for (const node of nodes) {
    if (sizes.has(node.id)) continue
    ids.push(node.id)
    sizes.set(node.id, { width: safeSize(node.width), height: effectiveHeight(node) })
  }
  if (ids.length === 0) return null

  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, string[]>()
  const seen = new Set<string>()
  let usable = 0
  for (const link of links) {
    const { source, target } = link
    if (!sizes.has(source) || !sizes.has(target) || source === target) continue
    const key = `${source}\u0000${target}`
    if (seen.has(key)) continue
    seen.add(key)
    outgoing.set(source, [...(outgoing.get(source) ?? []), target])
    incoming.set(target, [...(incoming.get(target) ?? []), source])
    usable++
  }
  if (usable === 0) return null

  let layers = layerNodes(ids, outgoing, incoming)
  layers = orderLayers(layers, outgoing, incoming)

  const shapes = layers.map((layer) => placeLayer(layer, sizes))
  const totalWidth = Math.max(...shapes.map((shape) => shape.width))
  const positions = new Map<string, { x: number; y: number }>()
  let y = 0
  for (const shape of shapes) {
    const offsetX = Math.round((totalWidth - shape.width) / 2)
    for (const [id, spot] of shape.spots) {
      positions.set(id, { x: offsetX + spot.x, y: y + spot.y })
    }
    y += shape.height + LAYOUT_GAP_Y
  }
  return { positions, layers }
}
