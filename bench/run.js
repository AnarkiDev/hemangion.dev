import { commit } from './build.js'
import { browserBench } from './browser.js'
import { cpus, platform, arch, release } from 'node:os'
import { writeFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const { engine } = await import('./engine.js')
const system = await engine()
const browser = await browserBench()
const info = {
  cpu: cpus()[0].model,
  platform: platform() + ' ' + arch() + ' ' + release(),
  node: process.version,
  blood: execFileSync('blood', ['--version'], { encoding: 'utf8' }).trim(),
  wasmBytes: statSync('public/hemangion.wasm').size,
  commit,
}
writeFileSync('bench/results.json', JSON.stringify({ info, system, browser }, null, 2) + '\n')
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
const format = (x) => x.toLocaleString('en-US', { maximumSignificantDigits: 4 })
let report = `# HEMANGION benchmarks

Measured on ${info.cpu}, ${info.platform}, Node ${info.node}, Chromium ${browser.chromium} and ${info.blood}. The compiled Wasm module is ${info.wasmBytes} bytes. The baseline uses [xyflow commit ${commit.slice(0, 8)}](https://github.com/xyflow/xyflow/tree/${commit}), system 1.0.2 and React Flow 13.1.0.

## Browser

Median of five fresh headless Chromium pages per size and implementation, alternating order. Times in milliseconds. Both pages receive the same prebuilt grid, 1280 × 800 viewport, 1280 × 732 drawing area, identity transform, 20 mounted nodes, 40 mounted edges, background and minimap. Ready measures from navigation to the frame after the first mounted node and edge. It does not wait for all asynchronous work to settle. Drag measures 30 Playwright mouse steps moving the pointer by 90 × 70 px, including input scheduling. Node snapping on HEMANGION moves the node by 88 × 70 px. The last row per size reports the median of per-trial p95 frame intervals during drag. The harness verifies that the node moved. Frame pacing limits both drag results. Cards, connectors, minimap implementation and surrounding chrome differ. See results.json for exact mounted counts.

| Nodes | Metric | React Flow ms | HEMANGION ms | Ratio |
|---:|:---|---:|---:|---:|
`
for (const r of browser.results) {
  for (const [metric, label] of Object.entries({
    readyMs: 'Ready',
    dragMs: 'Drag',
    p95FrameMs: 'Frame p95',
  })) {
    const a = median(r.react.map((t) => t[metric])),
      b = median(r.hemangion.map((t) => t[metric]))
    report += `| ${r.n} | ${label} | ${format(a)} | ${format(b)} | ${format(a / b)}× |\n`
  }
}
report += `
## Engine

Each ratio is upstream median divided by HEMANGION median. Above 1 favors HEMANGION. The 100× goal applies only to rows reaching that threshold. For example, a cached root rectangle has a different cost from a fresh scan. Ratios do not measure a language advantage or the entire editor.

Node runs the production upstream TypeScript bundle and the same Blood WebAssembly module and JavaScript API as the editor. Each row uses eleven timed batches after adaptive warmup. Values are median microseconds per operation. The harness consumes results and verifies neighbor, edge, visible-node, bounds and fit equality before timing. Raw batch sizes and p90 values are in results.json. Sub-microsecond times are amortized and sensitive to JIT optimizations.

Nodes are 222 × 122 on a row-major grid with links to the right and down. Queries rotate through nodes using a stride of 997. Visible queries use a 1240 × 800 rectangle. Performance depends on ordering, degree, overlap and the result size. HEMANGION pays upfront to build indexes. Topology changes rebuild them. Position changes update a single leaf and its ancestors. Sparse repeated reads benefit most. Rebuild uses an existing instance with enough capacity and unchanged node order, which allows the verified ID map and endpoint scratch buffer to be reused. Standalone rows have no directly equivalent upstream operation. In-place movement excludes history, DOM and storage. The path benchmark consumes the SVG string from each API. Upstream also returns label geometry.

| Nodes | Operation | xyflow µs | HEMANGION µs | Ratio |
|---:|:---|---:|---:|---:|
`
for (const r of system)
  report += `| ${r.nodes} | ${r.name} | ${r.xyflow ? format(r.xyflow.medianUs) : '—'} | ${format(r.blood.medianUs)} | ${r.ratio ? format(r.ratio) + '×' : '—'} |\n`
writeFileSync('bench/REPORT.md', report)
