import { readFileSync, writeFileSync } from 'node:fs'
import { grid } from './fixture.js'
import { strict as assert } from 'node:assert'
const builds = await Promise.all(
  ['.cache/previous', 'public'].map(async (dir) => {
    const { Flow, loadEngine } = await import('../' + dir + '/flow.js')
    const module = await loadEngine(
      readFileSync(dir + (dir === 'public' ? '/hemangion.wasm' : '/plexus.wasm')),
    )
    return ({ nodes, edges }) => new Flow(module, nodes, edges)
  }),
)
const pairs = []
let sink = 0
for (const n of [10000, 100000]) {
  const flows = builds.map((create) => create(grid(n)))
  const queries = ({ nodes }) =>
    Array.from({ length: 4096 }, (_, i) => ({
      ...nodes[(i * 997 + 13) % n].position,
      width: 1240,
      height: 800,
    }))
  const rects = queries(flows[0])
  for (const [name, count, op] of [
    ['Rebuild indexes', n === 10000 ? 6 : 1, (f) => f.setGraph(f.nodes, f.edges).size],
    ['Outgoers', 65536, (f, i) => f.getOutgoers(f.nodes[(997 * i + 13) % n]).length],
    ['Visible nodes', 8192, (f, i) => f.getNodesInside(rects[i % 4096], true).length],
    ['Topological order', n === 10000 ? 40 : 3, (f) => f.order().length],
    [
      'Move one node',
      65536,
      (f, i) => {
        f.update('0', { x: i % 100, y: 1 })
        return f.nodes[0].position.x
      },
    ],
    [
      'Layered layout',
      n === 10000 ? 8 : 1,
      (f) => {
        f.layout()
        return f.getNodesBounds().width
      },
    ],
  ]) {
    const samples = [[], []]
    for (let k = 0; k < 16; k++) {
      const values = []
      for (const b of k % 2 ? [1, 0] : [0, 1]) {
        let total = 0
        const start = performance.now()
        for (let i = 0; i < count; i++) total += op(flows[b], i)
        const micros = ((performance.now() - start) * 1000) / count
        if (k >= 4) samples[b].push(micros)
        values.push(total)
        sink += total
      }
      assert.equal(values[0], values[1])
    }
    const [before, after] = samples.map((v) => {
      const s = v.toSorted((a, b) => a - b)
      return (s[5] + s[6]) / 2
    })
    console.log(n, name, before, after, before / after)
    pairs.push({ n, name, count, before, after, ratio: before / after, samples })
  }
  for (const f of flows) f.dispose()
}
assert.ok(sink > 0)
writeFileSync('bench/paired.json', JSON.stringify({ node: process.version, pairs }, null, 2) + '\n')
