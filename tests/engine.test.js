import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadEngine, Flow } from '../public/flow.js'
import { grid } from '../bench/fixture.js'
const wasm = await loadEngine(readFileSync('public/hemangion.wasm'))
test('isolated Wasm instances, empty and malformed input', () => {
  const f = new Flow(wasm)
  assert.deepEqual(f.getNodesBounds(), { x: 0, y: 0, width: 0, height: 0 })
  assert.deepEqual(f.order(), [])
  const { nodes, edges } = grid(10)
  const other = new Flow(wasm, nodes, edges)
  assert.throws(() => other.setGraph([nodes[0], nodes[0]], []))
  assert.throws(() => other.setGraph(nodes, [{ source: 'none', target: '0' }]))
  assert.equal(other.nodes.length, 10)
  assert.equal(f.nodes.length, 0)
})
test('seeded arbitrary links, parallel edges and self loops match scans', () => {
  let seed = 341
  const rand = (limit) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % limit
  const { nodes } = grid(193)
  const edges = Array.from({ length: 3000 }, (_, i) => ({
    id: String(i),
    source: String(rand(193)),
    target: String(rand(193)),
  }))
  const f = new Flow(wasm, nodes, edges)
  assert.throws(() => f.order(), /Cycle/)
  for (const node of nodes) {
    const outgoing = new Set(edges.filter((e) => e.source === node.id).map((e) => e.target))
    assert.deepEqual(
      f.getOutgoers(node),
      nodes.filter((n) => outgoing.has(n.id)),
    )
    assert.deepEqual(
      f.getConnectedEdges(node),
      edges.filter((e) => e.source === node.id || e.target === node.id),
    )
  }
  for (let i = 0; i < 200; i++) {
    const x = rand(5000) - 1000,
      y = rand(5000) - 1000
    f.update(String(rand(nodes.length)), { x, y })
    const rect = { x, y, width: 500, height: 300 }
    assert.deepEqual(
      f.getNodesInside(rect, true),
      nodes.filter(
        (n) =>
          n.position.x < x + 500 &&
          n.position.y < y + 300 &&
          n.position.x + n.width > x &&
          n.position.y + n.height > y,
      ),
    )
    assert.equal(f.getNodesBounds().x, Math.min(...nodes.map((n) => n.position.x)))
  }
})
test('memory growth, high fan-out and topology rebuilds', () => {
  const f = new Flow(wasm)
  for (const n of [3, 50000, 2]) {
    const { nodes } = grid(n)
    const edges = nodes
      .slice(1)
      .reverse()
      .map((v) => ({ source: '0', target: v.id }))
    f.setGraph(nodes, edges)
    assert.deepEqual(f.getOutgoers('0'), nodes.slice(1))
    f.layout()
    assert.equal(f.order().length, n)
    assert.equal(f.getNodesBounds().width, 570)
  }
  f.dispose()
})
test('batched layout matches a fresh bounds tree for variable sizes in either direction', () => {
  const { nodes, edges } = grid(301)
  nodes.forEach((n, i) => {
    n.width += i % 17
    n.height += i % 11
  })
  const f = new Flow(wasm, nodes, edges)
  for (const vertical of [false, true, false]) {
    f.layout(vertical)
    const reference = new Flow(wasm, nodes, edges)
    assert.deepEqual(f.getNodesBounds(), reference.getNodesBounds())
    for (const n of nodes) {
      const region = { ...n.position, width: n.width, height: n.height }
      assert.deepEqual(f.getNodesInside(region), [n])
    }
    reference.dispose()
  }
  const b = f.getNodesBounds()
  assert.throws(() => f.layout(true, -2))
  assert.deepEqual(f.getNodesBounds(), b)
})
test('visibility prefixes stop at capacity without changing full query results', () => {
  const { nodes, edges } = grid(1000)
  const flow = new Flow(wasm, nodes, edges)
  const rect = flow.getNodesBounds()
  for (const n of [0, 1, 451, 1000, 1001]) {
    assert.deepEqual(flow.getNodesInside(rect, true, n), nodes.slice(0, n))
  }
  assert.deepEqual(flow.getNodesInside(rect, false), nodes)
})
test('rebuilding with reordered IDs or a resized graph preserves valid endpoints', () => {
  const { nodes, edges } = grid(8)
  const f = new Flow(wasm, nodes, edges)
  f.setGraph([...nodes].reverse(), edges)
  assert.deepEqual(
    f.getOutgoers('0').map((n) => n.id),
    ['3', '1'],
  )
  f.setGraph(nodes, edges.slice(0, 4))
  assert.deepEqual(
    f.getOutgoers('0').map((n) => n.id),
    ['1', '3'],
  )
  assert.throws(() => f.setGraph(nodes, [edges[1], { source: 'x', target: '1' }]))
  assert.deepEqual(
    f.getOutgoers('0').map((n) => n.id),
    ['1', '3'],
  )
  assert.throws(() => f.setGraph([...nodes.slice(0, 7), nodes[0]], []))
  f.setGraph(nodes, edges)
  nodes.push({ id: 'extra', position: { x: -20, y: 10 } })
  f.setGraph(nodes, edges)
  assert.equal(f.getNodesBounds().x, -20)
  assert.deepEqual(
    f.getOutgoers('0').map((n) => n.id),
    ['1', '3'],
  )
})

test('Blood design queries handle sparse and dense canvases, equal spacing and reverse direction', () => {
  const { nodes, edges } = grid(100000)
  const f = new Flow(wasm, nodes, edges)
  const box = f.prepareDesign([nodes[1]])
  const out = f.design(box, 4, 0, 0, 0, false, 0, 5, 720, true, true)
  assert.equal(out[0], 310)
  assert.equal(out[24], 1)
  assert.equal(out[9] - out[8], 88)
  assert.equal(out[12] - out[11], 88)
  assert.deepEqual([...f.distance('1', '0').slice(0, 4)], [310, 61, 222, 61])
  assert.equal(f.signal(-9, 100, 1, 3)[3], -1)
  assert.equal(f.signal(0, 100, 1, 3)[0], 0)
  assert.ok(f.signal(99, 100, 1, 3)[0] < f.signal(1, 100, 1, 3)[0])
  assert.deepEqual([...f.trend([0, 5, 10])], [41, 22, 3])
  assert.ok(f.path({ x: -2, y: 4 }, { x: 52, y: 39 }, 'smoothstep', true).includes('Q'))
  f.align(['0', '1', '2'], 'x', 4, 40)
  assert.equal(nodes[2].position.x, 524)
  assert.deepEqual(f.getNodesInside({ x: 525, y: 1, width: 1, height: 1 }, true), [nodes[2]])
})

test('gesture snap memory is isolated, zoom-scaled, cleared by bypass and works while resizing', () => {
  const { nodes, edges } = grid(4)
  const f = new Flow(wasm, nodes, edges)
  for (const zoom of [0.25, 1, 2.5]) {
    const box = f.prepareDesign([nodes[0]], true)
    const query = (dx, sx = 0, skip = false) =>
      f.design(box, dx, 0, sx, 0, false, 0, skip ? -1 : 5 / zoom, 720 / zoom, false)
    const target = 88
    assert.equal(query(target - 3 / zoom, 1)[2], 310)
    f.signal(-5, 10, 1, 2)
    assert.equal(query(target + 7 / zoom, 1)[2], 310)
    assert.equal(query(target + 10 / zoom, 1)[5], -1)
    assert.equal(query(target + 6 / zoom, 1)[5], -1)
    assert.equal(query(target + 4 / zoom, 1)[2], 310)
    assert.equal(query(target + 2 / zoom, 1, true)[5], -1)
    assert.equal(query(target + 6 / zoom, 1)[5], -1)
    assert.equal(query(target + 4 / zoom, 1)[2], 310)
    const next = f.prepareDesign([nodes[0]], true)
    assert.equal(f.design(next, target + 6 / zoom, 0, 1, 0, false, 0, 5 / zoom, 720 / zoom, false)[5], -1)
  }
})

test('wave travels through cyclic, reversed and parallel edges and survives scratch reuse', () => {
  const { nodes } = grid(5)
  const edges = [
    [0, 1],
    [0, 2],
    [3, 1],
    [1, 3],
    [2, 2],
  ].map(([a, b], i) => ({ id: String(i), source: nodes[a].id, target: nodes[b].id }))
  const f = new Flow(wasm, nodes, edges)
  const fired = f.wave(nodes[0].id)
  assert.deepEqual(f.wave(nodes[4].id), [])
  assert.throws(() => f.wave('missing'), /Unknown node/)
  assert.deepEqual(fired, [
    { to: 1, hop: 1, edge: 0 },
    { to: 2, hop: 1, edge: 1 },
    { to: 3, hop: 2, edge: 2 },
  ])
})
