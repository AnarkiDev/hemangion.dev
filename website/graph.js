import { setupPreviews } from './previews.js'
import { node } from '../src/catalog.js'

// Each column is a layer. Join every node to its nearest neighbour in
// the adjacent layer, then add a second route through the denser layers.
function topology(columns, create) {
  const nodes = [],
    edges = []
  const branching = columns.length > 5 || columns[0] === 3
  let previous = []
  for (const size of columns) {
    const layer = Array.from({ length: size }, () => {
      const id = String(nodes.length)
      nodes.push(create(id))
      return id
    })
    if (previous.length) {
      const n = Math.max(size, previous.length)
      for (let j = 0; j < n; j++) {
        const a = Math.floor(((j + 0.5) * previous.length) / n)
        const b = Math.floor(((j + 0.5) * size) / n)
        const link = (k) => edges.push({ id: String(edges.length), source: previous[a], target: layer[k] })
        link(b)
        if (branching && size >= previous.length && previous.length >= 3 && j % 2 && b + 2 < size) link(b + 2)
        if (branching && size < previous.length && size >= 3 && j % 2 && b > 0) link(b - 1)
      }
    }
    previous = layer
  }
  return { nodes, edges }
}

// Limit the height of dense presets for full-size cards while retaining
// the original node and connection totals.
const sizes = {
  9: [1, 2, 3, 2, 1],
  25: [1, 3, 5, 7, 5, 3, 1],
  61: [1, 4, 8, 6, 9, 5, 9, 6, 8, 4, 1],
  121: [1, 5, 7, 10, 12, 9, 12, 9, 12, 9, 12, 10, 7, 5, 1],
  241: [1, 3, 9, 8, 12, 8, 12, 18, 14, 18, 13, 9, 13, 18, 14, 18, 12, 8, 12, 8, 9, 3, 1],
}

function layoutMode(host) {
  const width = host.clientWidth
  if (width <= 560) return 'phone'
  if (host.clientHeight >= width) return 'portrait'
  return width < 1000 ? 'narrow' : 'wide'
}

function workflow(example, size, mode) {
  const vertical = mode === 'portrait' || mode === 'phone'
  const narrow = mode !== 'wide'
  const { name, steps, animation, route } = example
  const media = steps.some((step) => step[4]?.preview)
  function makeCard(id) {
    const i = Number(id)
    const index = i % steps.length
    const [type, label, description, , content] = steps[index]
    const card = node(size && i && type === 'trigger' ? 'request' : type, 0, 0, id)
    card.width = narrow ? 190 : 222
    if (media && !vertical && !size && i > 0) card.width = narrow ? 256 : 310
    card.height = description.includes('\n') || size > 9 ? 144 : 120
    card.data = {
      label: i < steps.length ? label : label + ' ' + (1 + Math.floor(i / steps.length)),
      description,
    }
    if (content && (!size || !content.preview || i < steps.length)) {
      Object.assign(card.data, content)
      if (content.preview) {
        card.width = vertical ? 226 : narrow ? 256 : 310
        card.height = vertical ? 222 : narrow ? 242 : 278
      } else if (content.format) {
        card.height = media && vertical ? 208 : content.format === 'meter' ? 152 : 176
      }
    }
    return card
  }
  // Use the same sequential edge slots as the numeric presets so the
  // renderer can reuse paths and hit targets when the example changes.
  let graph
  if (size && size !== steps.length) graph = topology(sizes[size], makeCard)
  else {
    const edges = []
    const nodes = steps.map(([, , , inputs = []], index) => {
      const target = String(index)
      for (const source of inputs) edges.push({ id: String(edges.length), source: String(source), target })
      return makeCard(target)
    })
    graph = { nodes, edges }
  }
  if (animation === 'data') {
    graph.edges.forEach((edge, i) => {
      edge.data = { value: 20 + ((i * 43) % 80) }
    })
  }
  const gap = vertical ? (mode === 'phone' && !size ? 88 : 56) : narrow ? 48 : 72
  const spacing = !size && !vertical ? 48 : 24
  const weight = size >= 241 ? 6 : size >= 121 ? 4 : size >= 61 ? 3 : 2.2
  return {
    ...graph,
    name,
    vertical,
    settings: { dots: false, ink: 'source', route, animation, speed: 0.85, weight, gap, spacing },
  }
}

// Reuse the editor in its own document so its canvas and shortcuts stay scoped.
export function mountEditor(host, module, title, ready, fail) {
  const frame = document.createElement('iframe')
  frame.title = title
  frame.engine = module
  frame.src = '/editor/?embed&demo'
  frame.onload = () => {
    const win = frame.contentWindow
    if (!win.hemangion) return fail(host)
    win.document.addEventListener('pointerdown', () => {
      document.getElementById('performance').open = false
    })
    // A card can be visible while the lower half of its edit dialog is offscreen.
    win.document.querySelector('dialog').addEventListener('beforetoggle', (event) => {
      if (event.newState === 'open') frame.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    })
    ready(win.hemangion, win, frame)
  }
  host.replaceChildren(frame)
}

// Size changes retain edits for this page visit only.
export function gallery(editor, win, frame, reduced) {
  const host = frame.parentElement
  const drafts = new Map()
  const previews = setupPreviews(frame, reduced)
  let size, example, key
  const report = (graph) => {
    previews(graph)
    document.getElementById('actual').textContent = graph.nodes.length
    document.getElementById('capacity').textContent = graph.edges.length
  }
  let mode = layoutMode(host)
  function load() {
    const graph = drafts.get(key) ?? workflow(example, size, mode)
    editor.setGraph(graph, drafts.has(key) ? null : graph.settings)
    report(graph)
  }
  win.addEventListener('resize', () => {
    const next = layoutMode(host)
    if (next === mode) return
    mode = next
    // Only reflow untouched examples. Keep user positions and open editors.
    if (
      key &&
      !drafts.has(key) &&
      !win.document.querySelector('dialog[open], .selected, #menu:not([hidden])')
    )
      load()
  })
  win.addEventListener('flowchange', (event) => {
    drafts.set(key, event.detail)
    report(event.detail)
  })
  frame.addEventListener('demoescape', () => {
    if (host.closest('.large')) document.getElementById('expand').click()
  })
  return (next, count) => {
    if (next === example && count === size) return editor.fitView()
    example = next
    size = count
    key = example.name + '/' + size
    load()
  }
}
