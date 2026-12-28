import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Flow, loadEngine } from '../public/flow.js'
import { grid } from './fixture.js'
import * as xy from './upstream.js'

let checksum = 0
function measure(fn) {
  function batch(n) {
    const t = performance.now()
    for (let i = 0; i < n; ++i) checksum += fn(i)
    return performance.now() - t
  }
  let n = 1
  while (batch(n) < 5 && n < 1e6) n *= 2
  const samples = Array.from({ length: 11 }, () => (batch(n) * 1000) / n).sort((a, b) => a - b)
  return { medianUs: samples[5], p90Us: samples[9], batch: n }
}
export async function engine() {
  const module = await loadEngine(readFileSync('public/hemangion.wasm'))
  const results = []
  for (const n of [100, 1000, 10000, 100000]) {
    const { nodes, edges } = grid(n)
    const lookup = new Map(
      nodes.map((node) => [
        node.id,
        {
          ...node,
          measured: { width: 222, height: 122 },
          internals: { positionAbsolute: node.position, handleBounds: {} },
        },
      ]),
    )
    const f = new Flow(module, nodes, edges)
    const pick = (i) => nodes[(i * 997 + 13) % n]
    const rect = (i) => ({ ...pick(i).position, width: 1240, height: 800 })
    const ids = (list) => list.map((v) => v.id)
    for (let j = 0; j < 20; ++j) {
      const a = pick(j)
      assert.deepEqual(f.getOutgoers(a), xy.getOutgoers(a, nodes, edges))
      assert.deepEqual(f.getIncomers(a), xy.getIncomers(a, nodes, edges))
      assert.deepEqual(f.getConnectedEdges(a), xy.getConnectedEdges([a], edges))
      assert.deepEqual(
        ids(f.getNodesInside(rect(j), true)),
        ids(xy.getNodesInside(lookup, rect(j), [0, 0, 1], true)),
      )
    }
    const bounds = xy.getNodesBounds(nodes)
    assert.deepEqual(f.getNodesBounds(), bounds)
    assert.deepEqual(
      f.fitView(1280, 800, 0, 0.025, 3),
      xy.getViewportForBounds(bounds, 1280, 800, 0.025, 3, 0),
    )
    const row = (name, upstream, hemangion) => {
      const xyflow = upstream ? measure(upstream) : null
      const blood = measure(hemangion)
      const ratio = xyflow ? xyflow.medianUs / blood.medianUs : null
      console.log(n, name, blood.medianUs.toFixed(4) + ' µs', ratio?.toFixed(1) ?? '–')
      results.push({ nodes: n, edges: edges.length, name, xyflow, blood, ratio })
    }
    row('Rebuild indexes', null, () => f.setGraph(nodes, edges).size)
    row(
      'Outgoers',
      (i) => xy.getOutgoers(pick(i), nodes, edges).length,
      (i) => f.getOutgoers(pick(i)).length,
    )
    row(
      'Incomers',
      (i) => xy.getIncomers(pick(i), nodes, edges).length,
      (i) => f.getIncomers(pick(i)).length,
    )
    row(
      'Incident edges',
      (i) => xy.getConnectedEdges([pick(i)], edges).length,
      (i) => f.getConnectedEdges(pick(i)).length,
    )
    row(
      'Bounds',
      () => xy.getNodesBounds(nodes).width,
      () => f.getNodesBounds().width,
    )
    row(
      'Visible nodes',
      (i) => xy.getNodesInside(lookup, rect(i), [0, 0, 1], true).length,
      (i) => f.getNodesInside(rect(i), true).length,
    )
    row(
      'Fit incl. bounds',
      () => xy.getViewportForBounds(xy.getNodesBounds(nodes), 1280, 800, 0.025, 3, 0).zoom,
      () => f.fitView(1280, 800, 0, 0.025, 3).zoom,
    )
    row(
      'Fit known bounds',
      () => xy.getViewportForBounds(bounds, 1280, 800, 0.025, 3, 0).zoom,
      () => f.fitView(1280, 800, 0, 0.025, 3, bounds).zoom,
    )
    row(
      'Project',
      (i) => xy.pointToRendererPoint({ x: i, y: 11 }, [20, 20, 0.75]).x,
      (i) => f.screenToFlowPosition({ x: i, y: 11 }, { x: 20, y: 20, zoom: 0.75 }).x,
    )
    row(
      'Bézier path',
      (i) =>
        xy.getBezierPath({
          sourceX: i,
          sourceY: 0,
          targetX: i + 70,
          targetY: 13,
          sourcePosition: 'right',
          targetPosition: 'left',
        })[0].length,
      (i) => f.path({ x: i, y: 0 }, { x: i + 70, y: 13 }).length,
    )
    row('Topological order', null, () => f.order().length)
    row('Move one node in place', null, (i) => {
      f.update('0', { x: i % 100, y: 1 })
      return nodes[0].position.x
    })
    row('Layered layout', null, () => {
      f.layout()
      return f.getNodesBounds().width
    })
    f.dispose()
  }
  assert.ok(Number.isFinite(checksum))
  return results
}
