// One Wasm instance per graph. No global mutable state or cross-graph pointers.
export async function loadEngine(source = new URL('./hemangion.wasm', import.meta.url)) {
  if (source instanceof WebAssembly.Module) return source
  if (!(source instanceof URL)) return WebAssembly.compile(source)
  const response = await fetch(source)
  if (!response.ok) throw Error('Unable to fetch Blood engine')
  if (response.headers.get('content-type') === 'application/wasm' && WebAssembly.compileStreaming)
    return WebAssembly.compileStreaming(response)
  return WebAssembly.compile(await response.arrayBuffer())
}

const dimensions = (n) => [n.measured?.width ?? n.width ?? 224, n.measured?.height ?? n.height ?? 104]
const coordinate = (x) => Number.isFinite(x) && Math.abs(x) < 1e15

/** Indexed xyflow-shaped graph. Treat nodes as read-only between update calls. */
export class Flow {
  constructor(module, nodes = [], edges = []) {
    this.wasm = new WebAssembly.Instance(module).exports
    this.wasm.__wasm_call_ctors?.()
    this.setGraph(nodes, edges)
  }
  setGraph(nodes, edges) {
    const n = nodes.length,
      m = edges.length
    // A topology edit often leaves the node ID order intact. Verify each
    // slot and allocate a replacement map only at the first discrepancy.
    let ids = this.ids?.size === n ? this.ids : new Map()
    for (let i = 0; i < n; ++i) {
      const v = nodes[i],
        width = v.measured?.width ?? v.width ?? 224,
        height = v.measured?.height ?? v.height ?? 104
      if (
        !v.id ||
        !coordinate(v.position.x) ||
        !coordinate(v.position.y) ||
        !coordinate(width) ||
        !coordinate(height) ||
        width <= 0 ||
        height <= 0
      )
        throw new Error('Invalid node bounds or ID')
      if (ids === this.ids && ids.get(v.id) !== i) {
        ids = new Map()
        for (let j = 0; j < i; ++j) ids.set(nodes[j].id, j)
      }
      if (ids !== this.ids) ids.set(v.id, i)
    }
    if (ids.size !== n) throw new Error('Duplicate node')
    // Resolve endpoints exactly once. The last build's endpoint buffer is
    // scratch after compression. Staging here keeps the active indexes intact
    // if validation fails, including when a new graph has a different shape.
    const reuse = this.ptr && this.ids.size === n && this.links[1] >= 2 * m
    const packed = reuse
      ? new Uint32Array(this.wasm.memory.buffer, this.links[0], 2 * m)
      : new Uint32Array(2 * m)
    for (let i = 0; i < m; ++i) {
      const e = edges[i],
        a = ids.get(e.source),
        b = ids.get(e.target)
      if (a === undefined || b === undefined) throw new Error('Missing edge endpoint')
      packed[2 * i] = a
      packed[2 * i + 1] = b
    }
    const cap = 2 ** Math.ceil(Math.log2(Math.max(1, n)))
    const lengths = [cap * 8, 2 * m, 3 * (n + 1 + 2 * m), Math.max(3 * n, m + n, 1), Math.max(128, 2 * n)]
    const bytes = lengths.map(
      (len, i) => 16 * Math.max(1, Math.ceil((len * (i === 0 || i === 4 ? 8 : 4)) / 16)),
    )
    const size = bytes.reduce((a, b) => a + b)
    const w = this.wasm
    if (size >= 2 ** 31) throw new RangeError('Graph exceeds Wasm capacity')
    if (!this.ptr || this.size < size) {
      const ptr = w.blood_alloc(size, 16) >>> 0
      if (!ptr) throw new RangeError('Cannot allocate graph')
      this.dispose()
      this.ptr = ptr
      this.size = size
    }
    let p = this.ptr
    const [tree, links, index, out, view] = bytes.map((b, i) => {
      const a = [p, lengths[i]]
      p += b
      return a
    })
    const memory = w.memory.buffer
    const rects = new Float64Array(memory, ...tree)
    nodes.forEach((v, i) => {
      const { x, y } = v.position,
        [width, height] = dimensions(v),
        k = (cap + i) * 4
      rects[k] = x
      rects[k + 1] = y
      rects[k + 2] = x + width
      rects[k + 3] = y + height
    })
    if (!reuse) new Uint32Array(memory, ...links).set(packed)
    w.px_tree(...tree, n)
    if (!w.px_index(n, ...links, ...index)) throw new Error('Invalid graph')
    // Sorting high-degree rows may have grown memory.
    Object.assign(this, {
      nodes,
      edges,
      ids,
      tree,
      links,
      index,
      out,
      view,
      coordinates: new Float64Array(w.memory.buffer, ...view),
      result: new Uint32Array(w.memory.buffer, ...out),
      root: new Float64Array(w.memory.buffer, tree[0] + 32, 4),
    })
    return this
  }
  dispose() {
    if (this.ptr) this.wasm.blood_free(this.ptr, this.size)
    this.ptr = 0
  }
  read(k, values = this.nodes) {
    const a = new Array(k)
    for (let i = 0; i < k; i++) a[i] = values[this.result[i]]
    return a
  }
  adjacent(node, mode) {
    const i = this.ids.get(node.id ?? node)
    if (i === undefined) return []
    return this.read(
      this.wasm.px_neighbors(this.index[0], this.index[1], mode, i, this.out[0], this.out[1]),
      mode === 2 ? this.edges : this.nodes,
    )
  }
  getIncomers(node) {
    return this.adjacent(node, 1)
  }
  getOutgoers(node) {
    return this.adjacent(node, 0)
  }
  getConnectedEdges(node) {
    return this.adjacent(node, 2)
  }
  // The overview only needs to know when the detail threshold is crossed.
  getNodesInside({ x, y, width, height }, partial = false, limit = this.out[1]) {
    const length = Math.max(0, Math.min(this.out[1], limit))
    return this.read(
      this.wasm.px_inside(this.tree[0], this.tree[1], x, y, width, height, +partial, this.out[0], length),
    )
  }
  // Copy the active prefix before a hit test reuses the query scratch space.
  wave(id) {
    const seed = this.ids.get(id)
    if (seed === undefined) throw Error('Unknown node')
    const n = this.nodes.length
    const count = this.wasm.px_wave(n, ...this.index, ...this.links, seed, ...this.out)
    const arrivals = []
    for (let i = 1; i < count; i++) {
      const to = this.result[i]
      arrivals.push({ to, hop: this.result[n + to], edge: this.result[2 * n + to] })
    }
    return arrivals
  }
  getNodesBounds() {
    const [x, y, r, b] = this.nodes.length ? this.root : [0, 0, 0, 0]
    return { x, y, width: r - x, height: b - y }
  }
  update(id, { x, y }, width, height) {
    const i = this.ids.get(id)
    if (i === undefined) return
    const node = this.nodes[i],
      [w, h] = dimensions(node)
    width ??= w
    height ??= h
    if (
      !coordinate(x) ||
      !coordinate(y) ||
      !coordinate(width) ||
      !coordinate(height) ||
      width <= 0 ||
      height <= 0
    )
      throw new Error('Invalid bounds')
    this.wasm.px_update(this.tree[0], this.tree[1], i, x, y, width, height)
    node.position = { x, y }
    if (width !== w || height !== h) {
      Object.assign(node, { width, height, measured: { width, height } })
    }
  }
  order() {
    const n = this.nodes.length
    const count = this.wasm.px_order(n, ...this.index, ...this.out)
    if (count !== n) throw new Error('Cycle detected. Remove a loop to continue.')
    const ordered = new Array(n)
    for (let j = 0; j < n; j++) {
      const i = this.result[j]
      ordered[j] = { node: this.nodes[i], depth: this.result[n + i] }
    }
    return ordered
  }
  layout(vertical = false, gap = 126, spacing = 84) {
    const n = this.nodes.length,
      w = this.wasm
    if (w.px_order(n, ...this.index, ...this.out) !== n)
      throw new Error('Cycle detected. Remove a loop to continue.')
    if (!coordinate(gap) || !coordinate(spacing) || gap < 0 || spacing < 0)
      throw new RangeError('Invalid layout spacing')
    w.px_layout(...this.tree, this.out[0] + 4 * n, n, +vertical, gap, spacing, ...this.view)
    this.result = new Uint32Array(w.memory.buffer, ...this.out)
    this.root = new Float64Array(w.memory.buffer, this.tree[0] + 32, 4)
    this.coordinates = new Float64Array(w.memory.buffer, ...this.view)
    const xy = this.coordinates
    for (let i = 0; i < 2 * n; i++)
      if (!coordinate(xy[i])) throw new RangeError('Layout exceeds coordinate limits')
    w.px_relocate(...this.tree, this.view[0], 2 * n)
    for (let i = 0; i < n; ++i) this.nodes[i].position = { x: xy[2 * i], y: xy[2 * i + 1] }
  }
  zoomAt(v, center, factor) {
    this.wasm.px_zoom(v.x, v.y, v.zoom, center.x, center.y, factor, this.view[0], this.view[1])
    const [x, y, zoom] = this.coordinates
    return { x, y, zoom }
  }
  fitView(width, height, padding = 40, min = 0.05, max = 2, bounds = this.getNodesBounds()) {
    const { x, y, width: w, height: h } = bounds
    this.wasm.px_fit(x, y, w, h, width, height, padding, min, max, this.view[0], this.view[1])
    const [tx, ty, zoom] = this.coordinates
    return { x: tx, y: ty, zoom }
  }
  screenToFlowPosition({ x, y }, v, grid = 0) {
    return { x: this.wasm.px_project(x, v.x, v.zoom, grid), y: this.wasm.px_project(y, v.y, v.zoom, grid) }
  }
  flowToScreenPosition({ x, y }, v) {
    return { x: x * v.zoom + v.x, y: y * v.zoom + v.y }
  }
  // Reserve the tail of the topological sort buffer during a gesture. A
  // visibility or incidence query uses at most max(n,m) slots at the front.
  prepareDesign(entries, sticky = false) {
    if (!entries.length) throw Error('Empty selection')
    const multi = entries.length > 1
    let x = Infinity,
      y = Infinity,
      r = -Infinity,
      b = -Infinity
    const offset = this.out[1] - this.nodes.length
    if (multi) this.result.fill(0, offset)
    for (const n of entries) {
      if (multi) this.result[offset + this.ids.get(n.id)] = 1
      x = Math.min(x, n.position.x)
      y = Math.min(y, n.position.y)
      r = Math.max(r, n.position.x + n.width)
      b = Math.max(b, n.position.y + n.height)
    }
    return {
      x,
      y,
      width: r - x,
      height: b - y,
      // Gesture state must outlive unrelated calls into the shared Wasm scratch buffer.
      previous: sticky ? new Float64Array(25) : null,
      skip: this.ids.get(entries[0].id),
      count: multi ? this.nodes.length : 0,
    }
  }
  design(box, dx, dy, sx, sy, ratio, grid, tolerance, reach, measure, equal = false) {
    const previous = box.previous
    const mode = +ratio | (+measure << 1) | (+equal << 2)
    const retain = previous && box.mode === mode && tolerance >= 0
    if (retain) this.coordinates.set(previous)
    this.wasm.px_design(
      ...this.tree,
      this.out[0] + 4 * (this.out[1] - box.count),
      box.count,
      box.skip,
      box.x,
      box.y,
      box.width,
      box.height,
      dx,
      dy,
      sx,
      sy,
      retain ? mode | 8 : mode,
      grid,
      tolerance,
      reach,
      ...this.view,
    )
    if (previous) {
      box.mode = tolerance < 0 ? undefined : mode
      for (let i = 0; i < 8; ++i) previous[i] = this.coordinates[i]
      previous[24] = this.coordinates[24]
    }
    return this.coordinates
  }
  place(x, y, w, h, margin = 24) {
    this.wasm.px_place(...this.tree, x, y, w, h, margin, ...this.view)
    return { x: this.coordinates[0], y: this.coordinates[1] }
  }
  trend(samples) {
    const n = Math.min(128, samples.length)
    this.coordinates.set(samples.slice(0, n))
    this.wasm.px_trend(this.view[0], n)
    return this.coordinates.subarray(0, n)
  }
  distance(a, b) {
    const i = this.ids.get(a),
      j = this.ids.get(b)
    if (i === undefined || j === undefined) throw Error('Missing node')
    this.wasm.px_distance(...this.tree, i, j, ...this.view)
    return this.coordinates
  }
  align(ids, axis, mode, gap = 0) {
    const items = Array.from(ids, (id) => this.nodes[this.ids.get(id)])
    if (items.length < 2) return
    if (items.length > this.nodes.length || !Number.isFinite(gap) || items.some((n) => !n))
      throw Error('Invalid selection')
    if (mode >= 3) items.sort((a, b) => a.position[axis] - b.position[axis])
    for (let i = 0; i < items.length; i++) this.result[i] = this.ids.get(items[i].id)
    this.wasm.px_align(...this.tree, this.out[0], items.length, +(axis === 'y'), mode, gap, ...this.view)
    for (let i = 0; i < items.length; i++)
      this.update(items[i].id, { ...items[i].position, [axis]: this.coordinates[i] })
  }
  signal(value, scale, speed, width) {
    this.wasm.px_signal(value, scale, speed, width, ...this.view)
    return this.coordinates
  }
  path(a, b, type = 'bezier', vertical = false, radius = 14) {
    if (type === 'smoothstep') {
      const x = vertical ? a.y : a.x,
        y = vertical ? a.x : a.y
      const u = vertical ? b.y : b.x,
        v = vertical ? b.x : b.y
      const mid = (x + u) / 2
      const bend = this.wasm.px_bend(u - x, v - y, radius)
      const dx = Math.sign(u - x) * bend,
        dy = Math.sign(v - y) * bend
      const point = (p, q) => (vertical ? q + ',' + p : p + ',' + q)
      return (
        'M' +
        point(x, y) +
        ' L' +
        point(mid - dx, y) +
        ' Q' +
        point(mid, y) +
        ' ' +
        point(mid, y + dy) +
        ' L' +
        point(mid, v - dy) +
        ' Q' +
        point(mid, v) +
        ' ' +
        point(mid + dx, v) +
        ' L' +
        point(u, v)
      )
    }
    if (vertical && type !== 'straight') {
      const c = this.wasm.px_control(b.y - a.y, 0.25)
      if (type === 'step') return `M${a.x},${a.y} V${(a.y + b.y) / 2} H${b.x} V${b.y}`
      return `M${a.x},${a.y} C${a.x},${a.y + c} ${b.x},${b.y - c} ${b.x},${b.y}`
    }
    const dx = b.x - a.x,
      mid = a.x + dx / 2
    if (type === 'straight') return `M${a.x},${a.y} L${b.x},${b.y}`
    if (type === 'step') return `M${a.x},${a.y} H${mid} V${b.y} H${b.x}`
    const c = this.wasm.px_control(dx, 0.25)
    return `M${a.x},${a.y} C${a.x + c},${a.y} ${b.x - c},${b.y} ${b.x},${b.y}`
  }
}
