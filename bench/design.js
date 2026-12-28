import { readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { strict as assert } from 'node:assert'
import { Flow, loadEngine } from '../public/flow.js'
import { grid } from './fixture.js'

const read = (name) => JSON.parse(readFileSync('bench/' + name + '.json'))
const [before, studio, effects] = ['studio-before', 'studio', 'effects'].map(read)
assert.equal(before.chromium, studio.chromium)
assert.equal(studio.chromium, effects.chromium)
const timings = []
const module = await loadEngine(readFileSync('public/hemangion.wasm'))
let sink = 0
for (const n of [10000, 100000]) {
  const { nodes, edges } = grid(n)
  const f = new Flow(module, nodes, edges)
  const boxes = Array.from({ length: 4096 }, (_, i) => f.prepareDesign([nodes[(997 * i + 13) % n]]))
  const xy = f.design(boxes[0], 4, 2, 0, 0, false, 0, 5, 720, true, true)
  assert.equal(xy[0], boxes[0].x)
  assert.equal(xy[1], boxes[0].y)
  const ops = [
    ['Snap to nodes', (i) => f.design(boxes[i % 4096], i % 95, i % 53, 0, 0, false, 0, 5, 720, false)[0]],
    [
      'Snap, equal gaps and distances',
      (i) => f.design(boxes[i % 4096], i % 95, i % 53, 0, 0, false, 0, 5, 720, true, true)[11],
    ],
    [
      'Proportional resize with guides',
      (i) => f.design(boxes[i % 4096], i % 95, i % 53, 1, 1, true, 0, 5, 720, false)[3],
    ],
    ['Measure a pair', (i) => f.distance(nodes[i % n].id, nodes[(i + 997) % n].id)[2]],
    ['Data stream parameters', (i) => f.signal((i % 200) - 100, 100, 1, 2.2)[0]],
    [
      'Rounded path string',
      (i) => f.path(nodes[i % n].position, nodes[(i + 997) % n].position, 'smoothstep').length,
    ],
  ]
  for (const [name, op] of ops) {
    const times = []
    const count = 8192
    for (let j = 0; j < 15; j++) {
      let sum = 0
      const start = performance.now()
      for (let i = 0; i < count; i++) sum += op(i)
      const us = ((performance.now() - start) * 1000) / count
      sink += sum
      if (j >= 4) times.push(us)
    }
    timings.push({ n, name, count, times, median: times.toSorted((a, b) => a - b)[5] })
  }
  f.dispose()
}
assert.ok(Number.isFinite(sink) && sink > 0)
const cpu = cpus()[0].model
writeFileSync('bench/design.json', JSON.stringify({ cpu, node: process.version, timings }, null, 2) + '\n')
let report = `# Canvas tools and animation performance

Measured on ${cpu} with headless Chromium ${studio.chromium}. The table shows milliseconds of main-thread task time accumulated during each gesture, reported by Chromium's Performance domain. Lower is better. These counters exclude idle and GPU time. See the [upstream report](REPORT.md) for wall time and frame pacing.

## Browser interaction

Each cell is the median of five trials. Old and new builds alternate in the default comparison. The effects run is separate. All runs use the same 1280 × 800 viewport, embedded editor, grid and input events. Drag and pan have 30 steps. Zoom uses ten wheel events. Overview panning starts after fitting the graph. The script waits two frames for settling. Drag includes emitting a cloned graph to the embedding host. It excludes local storage.

The previous build had no snap guides. Current defaults snap to centers and edges. The pointer travels 90 px horizontally and 70 px vertically. The right edge snaps back 2 px on the new build. The effects trial enables distance labels, source colors, rounded paths, arrowheads and 40 simultaneous data streams at drag start. Motion pauses during pan, wheel zoom and drags with more than 24 motion slots in use and resumes after 120 ms without input. The static overview uses the same bounded raster strategy in both modes.

| Nodes | Gesture | Previous ms | Default ms | With effects ms |
|---:|:---|---:|---:|---:|
`
for (const row of studio.medians) {
  const cells = [before, studio, effects].map((data) =>
    data.medians.find((m) => m.n === row.n && m.action === row.action).TaskDuration.toFixed(2),
  )
  report += '| ' + [row.n, row.action, ...cells].join(' | ') + ' |\n'
}
report += `
[Previous trials](studio-before.json) · [Default trials](studio.json) · [Effects trials](effects.json) · [Browser harness](interaction.js)

## Blood via WebAssembly

The engine tests use Node ${process.version}. Numbers include the JavaScript wrapper, with no DOM, rasterization, history or graph serialization. Each row has eleven batches of 8,192 operations after four warmup batches. The drag origin cycles through 4,096 precomputed boxes in row-major grids. Reach is 720 graph units at 100% zoom with a 5 px snap range. Results depend on overlap, input order and zoom. This test does not measure large simultaneous selections or random layouts.

| Nodes | Operation | Median µs |
|---:|:---|---:|
`
for (const { n, name, median } of timings) report += '| ' + [n, name, median.toFixed(3)].join(' | ') + ' |\n'
report += '\n[All engine batches](design.json) · [Engine harness](design.js)\n'
writeFileSync('bench/DESIGN.md', report)
