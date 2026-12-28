# HEMANGION

A local flow editor and a Blood graph library inspired by [xyflow](https://github.com/xyflow/xyflow). The same Blood kernels run natively and in the browser through a WebAssembly build. JavaScript owns DOM, input events, application data, history, file operations and framework bindings.

[Canvas tool performance](bench/DESIGN.md) · [Earlier optimization pass](bench/PERFORMANCE.md) · [Upstream benchmark](bench/REPORT.md) · [Raw timings](bench/results.json) · [Native measurements](bench/native.txt) · [Blood API](engine/flow.blood) · [Browser API](public/flow.js)

## Install Hemangion

[Website](https://hemangion.dev/) · [Developer guide](https://hemangion.dev/docs/) · [Flow editor](https://hemangion.dev/editor/)

```sh
npm install https://hemangion.dev
```

```js
import { Flow, loadEngine } from 'hemangion'

const nodes = ['ask', 'search', 'reply'].map(id => ({
  id, position: { x: 0, y: 0 }, data: { label: id }
}))
const edges = [
  { id: 'a', source: 'ask', target: 'search' },
  { id: 'b', source: 'search', target: 'reply' }
]
const flow = new Flow(await loadEngine(), nodes, edges)
flow.layout()
console.log(flow.order().map(({ node }) => node.id).join(' → '))
flow.dispose()
```

Run this command again to update to the latest SDK. No npm account is required. Import it as `hemangion`. Save the example as `flow.mjs` and run `node flow.mjs` to print `ask → search → reply`.

For reproducible installs, use `npm install https://hemangion.dev/hemangion-0.1.0.tgz`. npm records a checksum for URL dependencies. A clean `npm ci` with an older lockfile can fail when the latest archive changes. Pin the versioned URL or rerun the update command and commit the refreshed lockfile.

The [package](https://hemangion.dev/hemangion-0.1.0.tgz) includes an ES module with embedded WebAssembly, TypeScript definitions, the standalone editor and optional React, Svelte and Vue bindings. See the [package guide](sdk/README.md) for embedding instructions.

## Release workflow

Run `npm run share` to regenerate the 1200 × 630 link preview from the homepage after changing the wordmark or brain.

Render automatically builds the static site on pushes to `main` with `npm run release:site` and publishes `dist`. The build uses the checked-in WebAssembly binary. Recompile it with `npm run build` after changing the engine. Run `npm test` before publishing. For a new SDK release, bump the version in `sdk/package.json`, update the documented URLs and tests, then run `npm run package`. Keep previous archives intact for consumers with lockfiles.

Each deployment copies the release named by `sdk/package.json` to `/latest.tgz`. Cloudflare proxies the apex with its extra cache bypassed. For GET and HEAD requests to `/` with an `npm/` user agent prefix or a `pacote-req-type: tarball` header, a 302 redirect sends npm to `https://hemangion.dev/latest.tgz`. Browsers and preview crawlers receive the homepage. If a custom client strips both headers, use the direct archive URL.

Run `npm run release:site && npm run check-install` to validate the production paths, archive bytes, npm install, Node example and embedded editor in a fresh project. Use `npm run check-install -- --live` after deployment.

## Run locally

Use Node 24.2+ and npm. The existing Wasm build is included, so the browser editor can run without a compiler.

```sh
npm ci
npm run dev
```

Open the [HEMANGION website](http://127.0.0.1:5173/hemangion.html) or the [flow editor](http://127.0.0.1:5173/). Set `PORT` to change the loopback port. The dev command bundles the UI once at startup. Run `npm run bundle` after UI edits and reload. The editor and website serve Archivo and the shared Anarki assets locally.

The website mounts a separate editor canvas inside the Hemograph viewport. Drag or resize a node, double-click it to edit, or drag between ports to connect nodes. Drag the background to pan. Click before scrolling to zoom, pinch on touchscreens or use the plus and minus keys. Press End to fit the graph. The [workflow gallery](http://127.0.0.1:5173/hemangion.html#charts) opens with a 13-node AI research team. Switch to an app network, a manga production pipeline or sales routing. Each use case and size keeps its own edits until reload. The AI media sample uses four original illustrations and two locally rendered, silent WebM clips. Play or pause them below the canvas. Reduced motion starts them paused. Demo actions use simulated data and do not contact external services or change your saved workflow or theme.

[The brain](http://127.0.0.1:5173/hemangion.html#engine) shows one interactive network of 4,096 circular neurons. Click or tap a neuron to fire it. Drag to pan, Shift-drag to reposition a neuron and pinch or scroll after focusing to zoom. Enter fires a signal, Escape clears the selection and End resets the view. With reduced motion, activation highlights the source and its connections without animation.

The browser samples the brain silhouette and draws two canvas layers. Blood computes the activation order and hop count for each reachable neuron using the incident-edge index, including links in both directions. The visualization is a graph demonstration with simulated signals. Run `npm run profile:brain` for the [Chromium animation and pan measurements](artifacts/brain-profile.json).

The benchmark panel reads the recorded engine data from `bench/results.json` at bundle time. Rebuild with `npm run site` after recording new results.

`npm run build` includes `npm run design:check`. The normal `npm test` run also renders the installed references in Chromium and saves [screenshots and comparison data](artifacts/ANARKI.md). See the [project skill](.agents/skills/anarki-design/SKILL.md) before UI edits.

To build or test, install [Blood v0.0.24](https://github.com/anomalyco/blood/releases/tag/v0.0.24), follow the [Blood skill](https://github.com/anomalyco/blood/blob/v0.0.24/skills/blood/SKILL.md), and put Blood on PATH. Use a Clang with wasm32 support and wasm-ld. The build script also checks for the linker bundled with Rust. Override `BLOOD_CC` or `BLOOD_WASM_LD` when needed. The default local store is in the system temporary directory.

```sh
blood --version
npm run build
npx playwright install chromium --only-shell
npm test
npm run bench
npm run profile
(cd engine && blood bench --samples 11)
```

The npm test and benchmark commands rebuild the release module. The separate native benchmark reports median, p95 and peak resident memory for seven 10,000-node kernels with preallocated input and output buffers. Its timings exclude the browser and the JavaScript wrapper. The profile records default and effects-enabled main-thread work in Chromium, then measures the editing operations in Node and updates the canvas tool report. It uses captured pre-update browser trials. For a live paired comparison place the previous public directory contents in `.cache/pre-studio/`, run `node bench/interaction.js --studio --compare` followed by `node bench/interaction.js --effects` and `node bench/design.js`. The benchmark checks out the pinned upstream commit in `.reference/xyflow` when absent. It builds upstream system and React Flow from source and runs them locally. Normal application use has no dependency on upstream. Run `blood check` and `blood lint` from `engine/` for the compiler gates.

## Using the editor

- Switch themes with the moon or sun in the lower-left toolbar. **Canvas options → Appearance** offers System, Light and Dark. System follows device changes. An explicit choice persists across reloads and syncs across tabs on this origin.
- Drag a node to move it. Select it to reveal resize handles. Drag between compatible handles to connect. Double-click a node or connection to edit it. Select a line and press Delete to disconnect.
- Use the plus in the editing toolbar or A for a searchable palette. The plus on a line inserts a step. Shift-drag on empty canvas to box-select or Shift-click to toggle individual nodes. Duplicate with Ctrl/Command+D and undo with Ctrl/Command+Z.
- Drag empty space to pan with a mouse or finger. A click on empty space clears the selection. Hold Space or use H to pan over nodes too. Press V to return to select. Wheel to zoom and press F to fit, or use the minimap. Press ? for shortcuts.
- The standalone editor stores one graph in local storage and keeps up to 60 undo entries in memory. Move and resize operations store changed rectangles. Structural edits use full snapshots. Export a JSON file to keep separate projects. Use the workflow title menu to rename, import or restore the example. There is no remote storage.
- Run flow previews all dependency levels locally. It checks for cycles and highlights both branches. It never evaluates user code, sends email or calls services.
- At small scales with more than 450 visible nodes, a canvas overview replaces the cards. Double-click to zoom in. For graphs over 60 nodes the detailed renderer mounts visible nodes and their incident edges, so a long edge with both endpoints offscreen can disappear. The overview draws straight segments.

## Editor themes

Press **T**, choose the palette icon beside the light/dark switch, or open **Canvas options → Themes**. The editor and its embeds share these appearance preferences on this origin. The website has a separate presentation.

- Pick Anarki, Graphite, Signal, Monochrome or High contrast. Choose **Apply theme** to keep a preset. Press Escape or close the panel to discard a preview.
- Choose **New theme** to start from a preset, or **Duplicate** to copy a saved theme. Give it a unique name. The first edit to a built-in theme also creates a draft copy.
- Switch between Light and Dark to edit both palettes. System uses the current device appearance. Each palette stores canvas, grid, guides, selection, node fill, borders, ports, accent, connections and edge-label colors. Explicit node tints and custom connection colors still take priority.
- Pick dots, crosses, lines or a hidden grid. The workflow grid switch must be on for the grid to appear. In Display preferences, choose signal-red toolbars, monochrome icons or reduced motion. The operating system's reduced-motion setting always takes priority.
- **Reset** reverts pending edits. **Reset light palette** and **Reset dark palette** restore just those colors. Save to persist changes. Import and export use versioned theme JSON files, separate from workflow files. Imported themes open as drafts. Delete requires confirmation.

## Canvas settings

The sliders button opens four tabs. Workflow settings are undoable and travel with JSON export and import. The theme remains a local preference.

- **Canvas** controls the grid, snap range, guides, distances and equal gaps. Edge and center snapping are on by default. Optional equal gaps use the nearest overlapping neighbors on each side. Snap range stays in screen pixels as you zoom. Each axis holds its target until the pointer moves beyond 1.6 times the capture range (5 px in, 8 px out by default). Guides fade over 120 ms and respect reduced motion. The search extends 720 screen pixels beyond the moving rectangle. Hold Shift to drag along one axis. Hold Alt or Option to bypass snapping and show nearest distances. Select a node and Alt-hover any other to see edge-to-edge gaps on both axes, including diagonal separations. Labels use graph units rounded to the nearest pixel.
- **Nodes** shows exact X, Y, width and height for a single selection. Drag any of the eight square handles, with Shift to preserve proportions. Minimum card size is 168 × 110. Fit content wraps at the configured maximum width. Fit height keeps the current width. Fit on edit applies to ordinary text, and custom formats fit automatically unless overridden under Card appearance. Measurement uses browser text metrics and a Blood sizing policy. Fitting preserves the top-left corner and may overlap a neighbor. Use Auto layout to reorganize a graph. Select several nodes to align edges or centers, distribute free space, or pack with the configured gap. Shift+S opens node settings, Shift+F fits content and Shift+2 zooms to selection.
- **Lines** controls Bézier, straight, elbow and rounded elbow routing, corner radius, stroke pattern, width, endpoints and color. Choose automatic, source-based or custom color. Double-click a line to set its own path, style and signal. The reset action in Lines clears individual path and style overrides. It preserves labels and data.
- **Motion** offers still, marching dashes, particles, pulse, trace, comet and data stream. A moving dash pattern replaces the static pattern for that effect. Set speed, direction and data source. Zero pauses a stream. Negative values reverse it. Magnitude increases speed, line width and packet size up to full scale. Node values default to zero until set. Connections without a value use 50. Checklists supply percent complete. Reduced motion disables movement. A maximum of 120 mounted connections receive motion slots. Pan, wheel zoom and drags with more than 24 animation slots in use suspend motion until 120 ms after input. The large-graph overview stays static.

Add **Custom content** from the palette, or double-click any node. Formats include plain or formatted text, checklist, inert code, progress, sparkline and local image. Formatted text supports bold, italic and inline code. Enter one task per line, then check it on the canvas. Sparkline displays up to 128 numbers. Local JPEG, PNG and WebP files up to 8 MB are resized to at most 768 pixels on the long side. A copy is stored in the graph and included in exports. Large files can exhaust local storage. Watch the Saved indicator and export a copy if needed. No user markup or code runs.

Release an output on empty canvas to choose a connected node. Cancel with Escape or turn off **Add on wire drop** under Nodes. New nodes from the toolbar use a Blood spatial search for a clear location. A click at an explicit canvas position preserves your placement.

## Native Blood library

Use the `engine/` package in a Blood workspace with a path dependency named `hemangion`. The library exposes numeric IDs. Payloads stay with the caller. Construct a new flow after topology changes. Use `put` for geometry-only edits.

```blood
let flow = hemangion.Flow.new(
    [hemangion.Node { id: 1, x: 0.0, y: 0.0 }, hemangion.Node { id: 2, x: 320.0, y: 0.0 }],
    [hemangion.Edge { id: 10, source: 1, target: 2 }]
)?
let next = flow.outgoers(1)
flow.arrange(false, 80.0, 40.0)?
let bounds = flow.bounds()
```

The example requires a function that propagates `hemangion.Error`. See [native tests](engine/flow_tests.blood). The packed tables use outgoing, incoming and incident rows. Adjacency queries return unique node IDs in input order. Parallel links stay distinct in incident results. Bounding rectangles occupy a binary tree with a cached root. Moving a node updates one leaf and stops when the enclosing rectangle is unchanged. Bulk layout rebuilds the tree once. The minimap reuses a bitmap during navigation and refreshes on release for large drags. Query pruning is strongest when nearby nodes occur together in the input. Layered layout uses topological depth, with a choice of left-to-right or top-to-bottom.

## Browser API and framework bindings

```js
import { Flow, loadEngine } from '/flow.js'
const flow = new Flow(await loadEngine(), [
  { id: 'a', position: { x: 0, y: 0 }, width: 222, height: 122 },
  { id: 'b', position: { x: 330, y: 0 }, width: 222, height: 122 }
], [{ id: 'ab', source: 'a', target: 'b' }])
flow.getOutgoers('a')
flow.update('b', { x: 380, y: 40 })
flow.fitView(1280, 800)
flow.dispose()
```

Use unique nonempty string IDs. Call `setGraph(nodes, edges)` for new topology. The browser API retains supplied arrays and mutates node positions during updates and layout. Avoid editing indexed fields directly. `loadEngine` also accepts Wasm bytes in Node. An instance owns its memory and should be discarded after disposal.

[React](bindings/react.js), [Svelte](bindings/HemangionFlow.svelte) and [Vue](bindings/vue.js) each expose a HemangionFlow component. Supply a container with a height and serve the editor from the same origin. Pass the editor route in `url` when the parent occupies the root path. The default editor page uses assets at the site root. The host mounts the complete editor in an isolated iframe with local persistence disabled.

Supply `name`, `nodes`, `edges`, and optionally `viewport`, `vertical` and `settings`. Use a string `data.label` and optional `data.description`. React and Svelte expose `onChange(graph)` and `onReady(api)`. Vue emits `change` and `ready`. The ready API provides `getGraph`, `setGraph`, `fitView`, `getViewport` and `setSignal(edgeId, signedNumber)`. The [adapter tests](tests/adapters.spec.js) exercise each framework.

For live data, pass `settings={{animation: "data", stream: "edge", scale: 100}}` in React, then call `api.setSignal("ab", -75)` in the ready callback or in a local data listener. The first update indexes edges by ID. Following updates write one edge and refresh just its mounted line. The value is visible through `getGraph()`. Live signals intentionally skip history and change events. The next `setGraph` replaces them. See [settings and formats](src/design.js) and [Blood design operations](engine/design.blood).

## Compatibility and measurement limits

This is an independent implementation of a subset of xyflow. The bindings have their own API. Upstream hooks, store contracts, nested node groups, arbitrary framework-rendered node templates, custom handle geometry and the full upstream example/test matrix are outside the current implementation. Unknown editor node types use the code card. The benchmark covers 13 engine workloads and Chromium readiness, drag time and frame intervals. It does not establish a universal 100× improvement. Read the report for the costs of index creation and comparisons on small graphs.

[xyflow license](LICENSE.xyflow) · [Archivo license](public/archivo-license.txt) · [Lucide license](LICENSE.lucide)
