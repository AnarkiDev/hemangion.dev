# HEMANGION performance changes

For the latest editor features, see [Canvas tools and animation performance](DESIGN.md). These historical measurements compare the previous HEMANGION build with the theme and performance update on Apple M5 Pro. A ratio above 1 favors this update. For comparisons against xyflow, see the [upstream report](REPORT.md).

## Interactive work

The paired trials alternated builds in Chromium 161.0.8219.4. Each row is the median of five runs per build on the same grid at 1280 × 800. Each page ran in embedded mode. The script tests a 30-step node drag, a 30-step canvas pan, ten wheel zooms and a 30-step pan of the fitted overview. An overview pan starts after fit, so initial bitmap creation is excluded.

Task time measures the renderer's main-thread work during the action, including scripting, style and layout. The script column reports the scripting portion separately. These are CDP Performance counters in milliseconds accumulated across each gesture. They exclude idle time and GPU work. They do not measure how long a user waits. Both builds receive the same input sequence and settle for two frames before and after each measurement.

| Nodes | Gesture | Previous task ms | Current task ms | Ratio | Previous script ms | Current script ms | Ratio |
|---:|:---|---:|---:|---:|---:|---:|---:|
| 1000 | drag | 74.21 | 58.23 | 1.274× | 14.81 | 5.368 | 2.759× |
| 1000 | pan | 64.86 | 35.36 | 1.835× | 13.86 | 5.077 | 2.73× |
| 1000 | zoom | 24.51 | 19.6 | 1.251× | 5.422 | 3.685 | 1.471× |
| 10000 | drag | 180.1 | 45.17 | 3.987× | 50.64 | 16.57 | 3.057× |
| 10000 | pan | 125.9 | 37.69 | 3.34× | 32.37 | 4.741 | 6.828× |
| 10000 | zoom | 45.72 | 21.21 | 2.156× | 11.39 | 3.382 | 3.368× |
| 10000 | overview | 209.9 | 28.87 | 7.27× | 59.84 | 3.609 | 16.58× |

The detailed view keeps SVG elements mounted, updates incident connections during drags, and caches minimap pixels. The minimap on graphs over 60 nodes updates when the drag ends. Overview panning reuses a bounded bitmap and redraws when moving beyond its margin or changing scale substantially. Geometry history stores previous rectangles. Topology changes still use full snapshots. [Previous interaction samples](interaction-before.json) · [Current interaction samples](interaction.json)

## Paired engine runs

The [paired samples](paired.json) alternate the old and new WebAssembly modules within one Node process. Each graph starts with identical data. Timings are median microseconds per operation from 12 batches per build after four warm-up batches. Rebuilding with unchanged node order allows reuse of the verified ID map. Visibility uses a shared set of precomputed rectangles. These samples help control for differences in system load between separate runs.

| Nodes | Operation | Previous µs | Current µs | Ratio |
|---:|:---|---:|---:|---:|
| 10000 | Rebuild indexes | 1,396 | 586.9 | 2.379× |
| 10000 | Outgoers | 0.08363 | 0.03862 | 2.165× |
| 10000 | Visible nodes | 0.4628 | 0.4228 | 1.094× |
| 10000 | Topological order | 220.6 | 57.91 | 3.809× |
| 10000 | Move one node | 0.08196 | 0.03583 | 2.287× |
| 10000 | Layered layout | 1,236 | 188.1 | 6.572× |
| 100000 | Rebuild indexes | 16,540 | 8,884 | 1.862× |
| 100000 | Outgoers | 0.5427 | 0.3059 | 1.774× |
| 100000 | Visible nodes | 0.9298 | 0.8188 | 1.136× |
| 100000 | Topological order | 6,312 | 1,730 | 3.649× |
| 100000 | Move one node | 0.1108 | 0.06766 | 1.637× |
| 100000 | Layered layout | 20,080 | 3,606 | 5.568× |

## Browser wall time

Here the two builds were measured in separate runs against the same pinned upstream revision. The timing includes input pacing and can be affected by system load. The [methodology](REPORT.md) and raw timings cover all five trials per row. Small differences near 1× may be noise.

| Nodes | Measure | Previous ms | Current ms | Ratio |
|---:|:---|---:|---:|---:|
| 100 | readyMs | 40.1 | 36 | 1.114× |
| 100 | dragMs | 518.9 | 518.5 | 1.001× |
| 100 | p95FrameMs | 17.4 | 17.4 | 1× |
| 1000 | readyMs | 43.5 | 46.5 | 0.9355× |
| 1000 | dragMs | 520 | 518.9 | 1.002× |
| 1000 | p95FrameMs | 17.4 | 17.4 | 1× |
| 10000 | readyMs | 192.4 | 159.8 | 1.204× |
| 10000 | dragMs | 552.4 | 532.4 | 1.038× |
| 10000 | p95FrameMs | 17.6 | 17.5 | 1.006× |

## Separate engine runs from the upstream comparison

The previous and current observations in this table were collected in separate sessions. Prefer the paired measurements above for changes covered by both tables. The runs used the same grid fixtures and 11 batches per operation in Node. Times are median microseconds. The layout now writes all leaves and merges bounds once. Ordering uses the dense queue directly. Single-node movement stops updating ancestors when a parent rectangle remains unchanged. Iterative visibility queries skip disjoint subtrees. Index construction skips unnecessary neighbor sorting. [Previous raw data](previous.json) · [Optimization pass raw data](pre-studio.json)

| Nodes | Measure | Previous µs | Current µs | Ratio |
|---:|:---|---:|---:|---:|
| 10000 | Rebuild indexes | 1,628 | 966.4 | 1.685× |
| 10000 | Outgoers | 0.1578 | 0.1038 | 1.52× |
| 10000 | Incomers | 0.1916 | 0.07874 | 2.433× |
| 10000 | Incident edges | 0.3773 | 0.09752 | 3.869× |
| 10000 | Bounds | 0.01608 | 0.01354 | 1.187× |
| 10000 | Visible nodes | 1.206 | 0.7688 | 1.569× |
| 10000 | Fit incl. bounds | 0.03045 | 0.02999 | 1.015× |
| 10000 | Fit known bounds | 0.02316 | 0.02702 | 0.857× |
| 10000 | Project | 0.02125 | 0.02322 | 0.9154× |
| 10000 | Bézier path | 0.08967 | 0.08366 | 1.072× |
| 10000 | Topological order | 355.1 | 84.63 | 4.196× |
| 10000 | Move one node in place | 0.1357 | 0.06079 | 2.232× |
| 10000 | Layered layout | 1,676 | 266.4 | 6.291× |
| 100000 | Rebuild indexes | 24,490 | 12,240 | 2.001× |
| 100000 | Outgoers | 0.6112 | 0.4876 | 1.253× |
| 100000 | Incomers | 0.4133 | 0.2948 | 1.402× |
| 100000 | Incident edges | 0.622 | 0.6477 | 0.9603× |
| 100000 | Bounds | 0.0114 | 0.01139 | 1.001× |
| 100000 | Visible nodes | 1.322 | 1.408 | 0.9389× |
| 100000 | Fit incl. bounds | 0.02905 | 0.02883 | 1.008× |
| 100000 | Fit known bounds | 0.02398 | 0.02215 | 1.083× |
| 100000 | Project | 0.02132 | 0.02251 | 0.9471× |
| 100000 | Bézier path | 0.08317 | 0.08183 | 1.016× |
| 100000 | Topological order | 5,553 | 1,040 | 5.338× |
| 100000 | Move one node in place | 0.1718 | 0.08513 | 2.018× |
| 100000 | Layered layout | 23,870 | 4,651 | 5.132× |

## Native Blood

The [native benchmark](native.txt) records seven kernels with preallocated buffers at 10,000 nodes, including median, p95 and peak resident memory. The stride movement test revisits identical coordinates after 10,000 updates. Use the boundary movement test to measure an actual change that propagates all the way to the root. The [earlier measurements](native-before.txt) did not include that test or native layout.
