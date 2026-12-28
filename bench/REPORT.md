# HEMANGION benchmarks

Measured on Apple M5 Pro, darwin arm64 25.6.0, Node v26.8.1, Chromium 161.0.8219.4 and blood 0.0.24 (store vintage #e480e909). The compiled Wasm module is 51486 bytes. The baseline uses [xyflow commit 69efc8ec](https://github.com/xyflow/xyflow/tree/69efc8ec49fd8521326898377a568ece0870da7b), system 1.0.2 and React Flow 13.1.0.

## Browser

Median of five fresh headless Chromium pages per size and implementation, alternating order. Times in milliseconds. Both pages receive the same prebuilt grid, 1280 × 800 viewport, 1280 × 732 drawing area, identity transform, 20 mounted nodes, 40 mounted edges, background and minimap. Ready measures from navigation to the frame after the first mounted node and edge. It does not wait for all asynchronous work to settle. Drag measures 30 Playwright mouse steps moving the pointer by 90 × 70 px, including input scheduling. Node snapping on HEMANGION moves the node by 88 × 70 px. The last row per size reports the median of per-trial p95 frame intervals during drag. The harness verifies that the node moved. Frame pacing limits both drag results. Cards, connectors, minimap implementation and surrounding chrome differ. See results.json for exact mounted counts.

| Nodes | Metric | React Flow ms | HEMANGION ms | Ratio |
|---:|:---|---:|---:|---:|
| 100 | Ready | 74.9 | 39.9 | 1.877× |
| 100 | Drag | 519.4 | 518.1 | 1.003× |
| 100 | Frame p95 | 17 | 16.9 | 1.006× |
| 1000 | Ready | 103.4 | 38.2 | 2.707× |
| 1000 | Drag | 518.5 | 519.2 | 0.9986× |
| 1000 | Frame p95 | 17.5 | 17.3 | 1.012× |
| 10000 | Ready | 1,010 | 129.7 | 7.789× |
| 10000 | Drag | 523.9 | 530.6 | 0.9875× |
| 10000 | Frame p95 | 17.8 | 17.6 | 1.011× |

## Engine

Each ratio is upstream median divided by HEMANGION median. Above 1 favors HEMANGION. The 100× goal applies only to rows reaching that threshold. For example, a cached root rectangle has a different cost from a fresh scan. Ratios do not measure a language advantage or the entire editor.

Node runs the production upstream TypeScript bundle and the same Blood WebAssembly module and JavaScript API as the editor. Each row uses eleven timed batches after adaptive warmup. Values are median microseconds per operation. The harness consumes results and verifies neighbor, edge, visible-node, bounds and fit equality before timing. Raw batch sizes and p90 values are in results.json. Sub-microsecond times are amortized and sensitive to JIT optimizations.

Nodes are 222 × 122 on a row-major grid with links to the right and down. Queries rotate through nodes using a stride of 997. Visible queries use a 1240 × 800 rectangle. Performance depends on ordering, degree, overlap and the result size. HEMANGION pays upfront to build indexes. Topology changes rebuild them. Position changes update a single leaf and its ancestors. Sparse repeated reads benefit most. Rebuild uses an existing instance with enough capacity and unchanged node order, which allows the verified ID map and endpoint scratch buffer to be reused. Standalone rows have no directly equivalent upstream operation. In-place movement excludes history, DOM and storage. The path benchmark consumes the SVG string from each API. Upstream also returns label geometry.

| Nodes | Operation | xyflow µs | HEMANGION µs | Ratio |
|---:|:---|---:|---:|---:|
| 100 | Rebuild indexes | — | 4.538 | — |
| 100 | Outgoers | 0.5648 | 0.0145 | 38.94× |
| 100 | Incomers | 0.5714 | 0.01551 | 36.84× |
| 100 | Incident edges | 2.182 | 0.01772 | 123.1× |
| 100 | Bounds | 1.293 | 0.007728 | 167.3× |
| 100 | Visible nodes | 0.5862 | 0.1202 | 4.878× |
| 100 | Fit incl. bounds | 1.365 | 0.0166 | 82.2× |
| 100 | Fit known bounds | 0.02265 | 0.0139 | 1.63× |
| 100 | Project | 0.01042 | 0.01004 | 1.039× |
| 100 | Bézier path | 0.1101 | 0.0939 | 1.173× |
| 100 | Topological order | — | 0.6963 | — |
| 100 | Move one node in place | — | 0.03562 | — |
| 100 | Layered layout | — | 2.391 | — |
| 1000 | Rebuild indexes | — | 54.95 | — |
| 1000 | Outgoers | 16.31 | 0.03788 | 430.4× |
| 1000 | Incomers | 13.22 | 0.0436 | 303.3× |
| 1000 | Incident edges | 18.79 | 0.04177 | 449.8× |
| 1000 | Bounds | 14.39 | 0.009279 | 1,551× |
| 1000 | Visible nodes | 5.923 | 0.1942 | 30.5× |
| 1000 | Fit incl. bounds | 12.59 | 0.02149 | 585.9× |
| 1000 | Fit known bounds | 0.02313 | 0.01849 | 1.251× |
| 1000 | Project | 0.008731 | 0.01679 | 0.5199× |
| 1000 | Bézier path | 0.07253 | 0.06946 | 1.044× |
| 1000 | Topological order | — | 5.789 | — |
| 1000 | Move one node in place | — | 0.03928 | — |
| 1000 | Layered layout | — | 15.99 | — |
| 10000 | Rebuild indexes | — | 727.3 | — |
| 10000 | Outgoers | 127.2 | 0.05309 | 2,396× |
| 10000 | Incomers | 133.3 | 0.04859 | 2,743× |
| 10000 | Incident edges | 183.6 | 0.05277 | 3,479× |
| 10000 | Bounds | 131.3 | 0.008692 | 15,110× |
| 10000 | Visible nodes | 63.4 | 0.4176 | 151.8× |
| 10000 | Fit incl. bounds | 126.5 | 0.02115 | 5,982× |
| 10000 | Fit known bounds | 0.02096 | 0.01914 | 1.095× |
| 10000 | Project | 0.009202 | 0.0177 | 0.52× |
| 10000 | Bézier path | 0.07936 | 0.06961 | 1.14× |
| 10000 | Topological order | — | 54.99 | — |
| 10000 | Move one node in place | — | 0.04121 | — |
| 10000 | Layered layout | — | 183.4 | — |
| 100000 | Rebuild indexes | — | 8,187 | — |
| 100000 | Outgoers | 1,735 | 0.2548 | 6,811× |
| 100000 | Incomers | 1,751 | 0.2511 | 6,971× |
| 100000 | Incident edges | 2,642 | 0.3406 | 7,755× |
| 100000 | Bounds | 1,265 | 0.008793 | 143,800× |
| 100000 | Visible nodes | 1,085 | 0.9077 | 1,195× |
| 100000 | Fit incl. bounds | 1,274 | 0.02168 | 58,790× |
| 100000 | Fit known bounds | 0.02276 | 0.01925 | 1.182× |
| 100000 | Project | 0.00882 | 0.01666 | 0.5295× |
| 100000 | Bézier path | 0.06984 | 0.06499 | 1.075× |
| 100000 | Topological order | — | 793.8 | — |
| 100000 | Move one node in place | — | 0.07373 | — |
| 100000 | Layered layout | — | 2,818 | — |
