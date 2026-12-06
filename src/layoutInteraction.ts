/**
 * 交互排版：按页面之间的跳转关系，把页面排成「入口分区 + 逐层扩散」的流程图。
 *
 * 为什么要分区（1.3.3）：
 *  - 1.3.2 只做「全局分层」，多个入口的子页会在同一层里交错（X1｜Y1｜X2｜Y2），
 *    看不出「这些页面属于哪个入口」；
 *  - 现在每个入口（以及被降噪成入口的公共页）各占一个横向分区，区内从入口逐层往下扩散，
 *    分区之间留出更大的间距，一眼就能看出「谁和谁交互」。
 *
 * 降噪规则（都不改数据，只影响分层）：
 *  1. 双向互链（A→B 且 B→A）折叠成一条：保留创建更早的一端作为方向。
 *     侧边栏菜单天然互链，不折叠的话环会把所有页面压成一层。
 *  2. 高入度公共页（入边来源 ≥ max(3, ⌈0.6 × 页面数⌉））的入边不参与分层：
 *     这类边几乎都来自菜单，会让所有页面挤到第 1 层；公共页通常因此成为自己的分区入口。
 *  3. 过滤后没有任何可用边时返回 null，由调用方回退网格并提示。
 *
 * 其余原则保持 1.3.2：只依赖创建序与连线（与当前坐标无关，重复点击幂等）、
 * 层内按实测内容高度计算行高、层内做重心法降低交叉、同父页保持创建序。
 */

/** 与网格排布共用的页间距：交互排版也用它，保证两种排布的呼吸感一致。 */
export const LAYOUT_GAP_X = 120
export const LAYOUT_GAP_Y = 140
/** 分区之间的水平间距：明显大于层间距，让「多个入口」一眼分开。 */
export const LAYOUT_ZONE_GAP = 260

export interface LayoutNodeInput {
  id: string
  width: number
  height: number
  /** 浏览器实测的渲染高度；缺省按设计高度算。 */
  measuredHeight?: number
}

export interface LayoutLinkInput {
  source: string
  target: string
}

/** 一个入口分区：root 是入口页，layers[d] 是距离入口 d 跳的页面（按最终顺序）。 */
export interface LayoutZone {
  root: string
  layers: string[][]
}

export interface InteractionLayout {
  positions: Map<string, { x: number; y: number }>
  /** 分区顺序即从左到右的摆放顺序。 */
  zones: LayoutZone[]
  /** 收进最后一个网格区的页面：没有任何连线，或过滤后没有流程连线。 */
  loose: string[]
  /** 诊断用：折叠的双向互链条数、被忽略的公共页入边条数。 */
  folded: { reciprocal: number; hubIncoming: number }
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
 * 交叉最小化：重心法来回扫两轮。
 * 邻居都在同一区时按平均位置排序；分不出高低（同父页、无邻居）时保持上一轮顺序，
 * 最后按创建序兜底——保证「同一个父页的子页」不会莫名其妙左右互换。
 */
function orderLayers(
  layers: string[][],
  outgoing: Map<string, string[]>,
  incoming: Map<string, string[]>,
  creation: Map<string, number>,
): string[][] {
  const result = layers.map((layer) => [...layer])
  const indexOf = new Map<string, number>()
  const reindex = (): void => {
    indexOf.clear()
    for (const layer of result) layer.forEach((id, index) => indexOf.set(id, index))
  }
  reindex()

  const barycenter = (id: string, neighbors: readonly string[]): number => {
    let sum = 0
    let count = 0
    for (const neighbor of neighbors) {
      const position = indexOf.get(neighbor)
      if (position === undefined) continue
      sum += position
      count += 1
    }
    return count === 0 ? Number.POSITIVE_INFINITY : sum / count
  }

  const sortLayer = (layer: string[], neighborsOf: (id: string) => readonly string[]): string[] => {
    const previous = new Map<string, number>()
    layer.forEach((id, index) => previous.set(id, index))
    return [...layer].sort((left, right) => {
      const leftKey = barycenter(left, neighborsOf(left))
      const rightKey = barycenter(right, neighborsOf(right))
      if (Number.isFinite(leftKey) && Number.isFinite(rightKey) && leftKey !== rightKey) return leftKey - rightKey
      const previousDelta = (previous.get(left) ?? 0) - (previous.get(right) ?? 0)
      if (previousDelta !== 0) return previousDelta
      return (creation.get(left) ?? 0) - (creation.get(right) ?? 0)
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

/** 一层按 1–4 列的局部网格铺开。 */
function placeLayer(layer: readonly string[], sizes: Map<string, { width: number; height: number }>): {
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

/** 公共页阈值：入边来源数达到它就算「几乎所有页面都指向它」。 */
function hubThreshold(count: number): number {
  return Math.max(3, Math.ceil(count * 0.6))
}

export function interactionLayout(
  nodes: readonly LayoutNodeInput[],
  links: readonly LayoutLinkInput[],
): InteractionLayout | null {
  const ids: string[] = []
  const creation = new Map<string, number>()
  const sizes = new Map<string, { width: number; height: number }>()
  for (const node of nodes) {
    if (sizes.has(node.id)) continue
    creation.set(node.id, ids.length)
    ids.push(node.id)
    sizes.set(node.id, { width: safeSize(node.width), height: effectiveHeight(node) })
  }
  if (ids.length === 0) return null

  // 1) 去重、去自环、丢弃悬空端点。
  const pairs = new Set<string>()
  const edges: Array<{ source: string; target: string }> = []
  for (const link of links) {
    const { source, target } = link
    if (!sizes.has(source) || !sizes.has(target) || source === target) continue
    const key = `${source}\u0000${target}`
    if (pairs.has(key)) continue
    pairs.add(key)
    edges.push({ source, target })
  }
  if (edges.length === 0) return null

  // 2) 双向互链折叠：保留创建序更早的一端作为方向，避免菜单环把分层打平。
  let reciprocal = 0
  const foldedEdges = edges.filter((edge) => {
    if (!pairs.has(`${edge.target}\u0000${edge.source}`)) return true
    const sourceFirst = (creation.get(edge.source) ?? 0) < (creation.get(edge.target) ?? 0)
    if (!sourceFirst) reciprocal += 1
    return sourceFirst
  })

  // 3) 公共页降噪：入边来源数达到阈值的页面，其入边不参与分层。
  const sourceSets = new Map<string, Set<string>>()
  for (const edge of foldedEdges) {
    const set = sourceSets.get(edge.target) ?? new Set<string>()
    set.add(edge.source)
    sourceSets.set(edge.target, set)
  }
  const threshold = hubThreshold(ids.length)
  const hubs = new Set<string>()
  for (const [target, sources] of sourceSets) {
    if (sources.size >= threshold) hubs.add(target)
  }
  let hubIncoming = 0
  const flowEdges = foldedEdges.filter((edge) => {
    if (!hubs.has(edge.target)) return true
    hubIncoming += 1
    return false
  })
  if (flowEdges.length === 0) return null

  // 4) 分层图与分区。
  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, string[]>()
  const touched = new Set<string>()
  for (const edge of flowEdges) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target])
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge.source])
    touched.add(edge.source)
    touched.add(edge.target)
  }

  const owned = new Map<string, number>()
  const zones: LayoutZone[] = []
  const buildZone = (root: string): void => {
    if (owned.has(root)) return
    const zoneIndex = zones.length
    const depth = new Map<string, number>([[root, 0]])
    owned.set(root, zoneIndex)
    const queue: string[] = [root]
    for (let index = 0; index < queue.length; index++) {
      const id = queue[index]!
      const next = (depth.get(id) ?? 0) + 1
      for (const target of outgoing.get(id) ?? []) {
        if (!touched.has(target) || owned.has(target)) continue
        owned.set(target, zoneIndex)
        depth.set(target, next)
        queue.push(target)
      }
    }
    const layers: string[][] = []
    for (const id of ids) {
      const level = depth.get(id)
      if (level === undefined) continue
      while (layers.length <= level) layers.push([])
      layers[level]!.push(id)
    }
    zones.push({ root, layers: orderLayers(layers, outgoing, incoming, creation) })
  }

  // 入口 = 没有（流程）入边的页面；按创建序各成一区。
  for (const id of ids) {
    if (touched.has(id) && !incoming.has(id)) buildZone(id)
  }
  // 残余（纯环等）：按创建序补成新区，保证每个有连线的页面都有归属。
  for (const id of ids) {
    if (touched.has(id) && !owned.has(id)) buildZone(id)
  }
  // 分区从左到右按「页面多的在前」排，同规模按入口创建序：主流程在左，附属流程在右。
  const zoneSize = (zone: LayoutZone): number => zone.layers.reduce((total, layer) => total + layer.length, 0)
  zones.sort((left, right) => zoneSize(right) - zoneSize(left) || (creation.get(left.root) ?? 0) - (creation.get(right.root) ?? 0))

  // 5) 摆放：分区从左到右并排、入口对齐在顶部；区内在总宽里居中。
  const positions = new Map<string, { x: number; y: number }>()
  const shapes = zones.map((zone) => {
    const placed = zone.layers.map((layer) => placeLayer(layer, sizes))
    const width = Math.max(...placed.map((shape) => shape.width))
    return { root: zone.root, layers: zone.layers, placed, width }
  })
  let cursorX = 0
  for (const shape of shapes) {
    let y = 0
    for (const layer of shape.placed) {
      const offsetX = Math.round((shape.width - layer.width) / 2)
      for (const [id, spot] of layer.spots) {
        positions.set(id, { x: cursorX + offsetX + spot.x, y: y + spot.y })
      }
      y += layer.height + LAYOUT_GAP_Y
    }
    cursorX += shape.width + LAYOUT_ZONE_GAP
  }

  // 6) 最后一区：没有连线 / 过滤后没有流程连线的页面按网格排开。
  const loose = ids.filter((id) => !owned.has(id))
  if (loose.length > 0) {
    const layer = placeLayer(loose, sizes)
    for (const [id, spot] of layer.spots) positions.set(id, { x: cursorX + spot.x, y: spot.y })
  }

  return {
    positions,
    zones: shapes.map((shape) => ({ root: shape.root, layers: shape.layers })),
    loose,
    folded: { reciprocal, hubIncoming },
  }
}
