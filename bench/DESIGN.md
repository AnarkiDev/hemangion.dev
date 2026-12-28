# Canvas tools and animation performance

Measured on Apple M5 Pro with headless Chromium 161.0.8219.4. The table shows milliseconds of main-thread task time accumulated during each gesture, reported by Chromium's Performance domain. Lower is better. These counters exclude idle and GPU time. See the [upstream report](REPORT.md) for wall time and frame pacing.

## Browser interaction

Each cell is the median of five trials. Old and new builds alternate in the default comparison. The effects run is separate. All runs use the same 1280 × 800 viewport, embedded editor, grid and input events. Drag and pan have 30 steps. Zoom uses ten wheel events. Overview panning starts after fitting the graph. The script waits two frames for settling. Drag includes emitting a cloned graph to the embedding host. It excludes local storage.

The previous build had no snap guides. Current defaults snap to centers and edges. The pointer travels 90 px horizontally and 70 px vertically. The right edge snaps back 2 px on the new build. The effects trial enables distance labels, source colors, rounded paths, arrowheads and 40 simultaneous data streams at drag start. Motion pauses during pan, wheel zoom and drags with more than 24 motion slots in use and resumes after 120 ms without input. The static overview uses the same bounded raster strategy in both modes.

| Nodes | Gesture | Previous ms | Default ms | With effects ms |
|---:|:---|---:|---:|---:|
| 1000 | drag | 52.62 | 50.86 | 80.65 |
| 1000 | pan | 35.46 | 37.78 | 43.76 |
| 1000 | zoom | 20.76 | 20.33 | 27.95 |
| 10000 | drag | 60.93 | 51.25 | 87.76 |
| 10000 | pan | 46.54 | 43.21 | 45.85 |
| 10000 | zoom | 21.70 | 24.36 | 27.73 |
| 10000 | overview | 29.29 | 35.02 | 31.21 |

[Previous trials](studio-before.json) · [Default trials](studio.json) · [Effects trials](effects.json) · [Browser harness](interaction.js)

## Blood via WebAssembly

The engine tests use Node v26.8.1. Numbers include the JavaScript wrapper, with no DOM, rasterization, history or graph serialization. Each row has eleven batches of 8,192 operations after four warmup batches. The drag origin cycles through 4,096 precomputed boxes in row-major grids. Reach is 720 graph units at 100% zoom with a 5 px snap range. Results depend on overlap, input order and zoom. This test does not measure large simultaneous selections or random layouts.

| Nodes | Operation | Median µs |
|---:|:---|---:|
| 10000 | Snap to nodes | 2.577 |
| 10000 | Snap, equal gaps and distances | 4.517 |
| 10000 | Proportional resize with guides | 2.161 |
| 10000 | Measure a pair | 0.120 |
| 10000 | Data stream parameters | 0.023 |
| 10000 | Rounded path string | 0.199 |
| 100000 | Snap to nodes | 3.411 |
| 100000 | Snap, equal gaps and distances | 5.952 |
| 100000 | Proportional resize with guides | 3.787 |
| 100000 | Measure a pair | 0.161 |
| 100000 | Data stream parameters | 0.020 |
| 100000 | Rounded path string | 0.138 |

[All engine batches](design.json) · [Engine harness](design.js)
