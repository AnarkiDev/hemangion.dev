import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const previous = read('previous.json'),
  current = read('pre-studio.json')
const before = read('interaction-before.json'),
  after = read('interaction.json')
assert.equal(previous.info.commit, current.info.commit)
assert.equal(before.chromium, after.chromium)
const fmt = (x) => x.toLocaleString('en-US', { maximumSignificantDigits: 4 })
const pair = (a, b) => `${fmt(a)} | ${fmt(b)} | ${fmt(a / b)}×`
const median = (a) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)]
let report = `# HEMANGION performance changes

For the latest editor features, see [Canvas tools and animation performance](DESIGN.md). These historical measurements compare the previous HEMANGION build with the theme and performance update on ${current.info.cpu}. A ratio above 1 favors this update. For comparisons against xyflow, see the [upstream report](REPORT.md).

## Interactive work

The paired trials alternated builds in Chromium ${after.chromium}. Each row is the median of five runs per build on the same grid at 1280 × 800. Each page ran in embedded mode. The script tests a 30-step node drag, a 30-step canvas pan, ten wheel zooms and a 30-step pan of the fitted overview. An overview pan starts after fit, so initial bitmap creation is excluded.

Task time measures the renderer's main-thread work during the action, including scripting, style and layout. The script column reports the scripting portion separately. These are CDP Performance counters in milliseconds accumulated across each gesture. They exclude idle time and GPU work. They do not measure how long a user waits. Both builds receive the same input sequence and settle for two frames before and after each measurement.

| Nodes | Gesture | Previous task ms | Current task ms | Ratio | Previous script ms | Current script ms | Ratio |
|---:|:---|---:|---:|---:|---:|---:|---:|
`
for (const now of after.medians) {
  const old = before.medians.find((m) => m.n === now.n && m.action === now.action)
  report += `| ${now.n} | ${now.action} | ${pair(old.TaskDuration, now.TaskDuration)} | ${pair(old.ScriptDuration, now.ScriptDuration)} |\n`
}
report += `
The detailed view keeps SVG elements mounted, updates incident connections during drags, and caches minimap pixels. The minimap on graphs over 60 nodes updates when the drag ends. Overview panning reuses a bounded bitmap and redraws when moving beyond its margin or changing scale substantially. Geometry history stores previous rectangles. Topology changes still use full snapshots. [Previous interaction samples](interaction-before.json) · [Current interaction samples](interaction.json)

## Paired engine runs

The [paired samples](paired.json) alternate the old and new WebAssembly modules within one Node process. Each graph starts with identical data. Timings are median microseconds per operation from 12 batches per build after four warm-up batches. Rebuilding with unchanged node order allows reuse of the verified ID map. Visibility uses a shared set of precomputed rectangles. These samples help control for differences in system load between separate runs.

| Nodes | Operation | Previous µs | Current µs | Ratio |
|---:|:---|---:|---:|---:|
`
for (const item of read('paired.json').pairs)
  report += `| ${item.n} | ${item.name} | ${pair(item.before, item.after)} |\n`
report += `
## Browser wall time

Here the two builds were measured in separate runs against the same pinned upstream revision. The timing includes input pacing and can be affected by system load. The [methodology](REPORT.md) and raw timings cover all five trials per row. Small differences near 1× may be noise.

| Nodes | Measure | Previous ms | Current ms | Ratio |
|---:|:---|---:|---:|---:|
`
for (const row of current.browser.results) {
  const old = previous.browser.results.find((r) => r.n === row.n)
  for (const k of ['readyMs', 'dragMs', 'p95FrameMs'])
    report += `| ${row.n} | ${k} | ${pair(median((old.hemangion ?? old.plexus).map((t) => t[k])), median((row.hemangion ?? row.plexus).map((t) => t[k])))} |\n`
}
report += `
## Separate engine runs from the upstream comparison

The previous and current observations in this table were collected in separate sessions. Prefer the paired measurements above for changes covered by both tables. The runs used the same grid fixtures and 11 batches per operation in Node. Times are median microseconds. The layout now writes all leaves and merges bounds once. Ordering uses the dense queue directly. Single-node movement stops updating ancestors when a parent rectangle remains unchanged. Iterative visibility queries skip disjoint subtrees. Index construction skips unnecessary neighbor sorting. [Previous raw data](previous.json) · [Optimization pass raw data](pre-studio.json)

| Nodes | Measure | Previous µs | Current µs | Ratio |
|---:|:---|---:|---:|---:|
`
for (const now of current.system.filter((r) => r.nodes >= 10000)) {
  const old = previous.system.find((r) => r.nodes === now.nodes && r.name === now.name)
  report += `| ${now.nodes} | ${now.name} | ${pair(old.blood.medianUs, now.blood.medianUs)} |\n`
}
report += `
## Native Blood

The [native benchmark](native.txt) records seven kernels with preallocated buffers at 10,000 nodes, including median, p95 and peak resident memory. The stride movement test revisits identical coordinates after 10,000 updates. Use the boundary movement test to measure an actual change that propagates all the way to the root. The [earlier measurements](native-before.txt) did not include that test or native layout.
`
writeFileSync(new URL('PERFORMANCE.md', import.meta.url), report)
