import { Flow, loadEngine } from './flow.js'
import { View, $, esc, port, tile } from './view.js'
import { types, node, sample } from './catalog.js'
import { icon } from './icons.js'
import { initTheme } from './theme.js'
import { themePanel } from './theme-panel.js'
import { normalize, defaults, Rulers, signalValue, paintLine } from './design.js'
import {
  selectField,
  settingsPanel,
  nodeFields,
  wireNode,
  edgeFields,
  wireEdge,
  readStyle,
} from './settings.js'

// The website shares only the compiled module. Each canvas owns its Wasm memory.
const demo = document.documentElement.hasAttribute('data-demo')
const flow = new Flow((demo && window.frameElement?.engine) || (await loadEngine()))
if (!demo) {
  // Keep the canvas and overlays aligned with the kit's responsive header.
  const header = $('body > header')
  const syncHeader = () =>
    document.body.style.setProperty('--header', header.getBoundingClientRect().height + 'px')
  syncHeader()
  new ResizeObserver(syncHeader).observe(header)
}
const view = new View(flow),
  canvas = $('#canvas'),
  menu = $('#menu'),
  dialog = $('dialog')
if (demo) {
  $('#mini').hidden = true
  canvas.tabIndex = 0
  new IntersectionObserver(([entry]) => {
    $('#connections').classList.toggle('offscreen', !entry.isIntersecting)
  }).observe(canvas)
  canvas.setAttribute(
    'aria-label',
    'Demo workflow. Drag nodes or the background. Enter edits a focused node. Plus and minus zoom. End fits the graph.',
  )
}
const themes = initTheme(view)
let dismissThemes
const rulers = new Rulers(view)
const syncSettings = () => {
  const s = (view.prefs = normalize(graph.settings))
  if (demoRoute) {
    graph.settings ??= {}
    s.route = graph.settings.route = demoRoute
  }
  canvas.classList.toggle('dots', s.dots)
  canvas.style.setProperty('--round', s.radius + 'px')
}
const selected = view.selected,
  key = 'hemangion.flow.v1'
const embedded = demo || new URLSearchParams(location.search).has('embed')
const past = [],
  future = []
let demoRoute
let graph,
  tool = 'select',
  hoverId,
  space = false,
  gesture,
  timer,
  runToken = 0,
  running = false
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
function toast(message) {
  clearTimeout(timer)
  $('#toast').textContent = message
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), 2800)
}
function validate(obj) {
  if (typeof obj.name !== 'string' || !Array.isArray(obj.nodes) || !Array.isArray(obj.edges))
    throw Error('Invalid workflow')
  for (const n of obj.nodes) {
    n.type ??= 'code'
    if (typeof n.type !== 'string' || !Object.hasOwn(types, n.type)) n.type = 'code'
    n.width = Math.max(168, n.width ?? 222)
    n.height = Math.max(110, n.height ?? 122)
    if (typeof n.id !== 'string' || typeof n.data?.label !== 'string') throw Error('Invalid node')
    if (typeof n.data.description !== 'string') n.data.description = ''
    delete n.measured
  }
  const ids = new Set()
  for (const e of obj.edges) {
    if (typeof e.id !== 'string' || !e.id || ids.has(e.id)) throw Error('Duplicate or missing edge ID')
    ids.add(e.id)
    if (e.label != null && typeof e.label !== 'string') throw Error('Invalid edge label')
    if (!e.sourceHandle && ['Yes', 'No'].includes(e.label)) e.sourceHandle = e.label
  }
  flow.setGraph(obj.nodes, obj.edges)
  graph = obj
  view.edgeIndex = null
  syncSettings()
  rulers.clear()
  view.miniDirty = true
  view.invalidated = true
  view.vertical = !!obj.vertical
  canvas.classList.toggle('vertical', view.vertical)
}
function snapshot() {
  return JSON.stringify(graph)
}
function save(serialized, initial = false) {
  $('#undo').disabled = !past.length
  $('#redo').disabled = !future.length
  $('#project strong').textContent = graph.name
  document.title = graph.name + ' · HEMANGION'
  if (embedded) {
    $('#saved').hidden = true
    if (!initial) window.dispatchEvent(new CustomEvent('flowchange', { detail: structuredClone(graph) }))
    return
  }
  try {
    localStorage.setItem(key, serialized ?? snapshot())
    $('#saved span:last-child').textContent = 'Saved'
  } catch {
    $('#saved span:last-child').textContent = 'Unsaved'
    toast('Storage full. Export to keep changes.')
  }
}
function clear() {
  selected.clear()
  view.edge = null
}
function remember(before, serialized) {
  past.push(before)
  if (past.length > 60) past.shift()
  future.length = 0
  save(serialized)
}
function commit(before, reindex = true) {
  stop()
  if (reindex) validate(graph)
  const after = snapshot()
  if (before !== after) remember(before, after)
  view.miniDirty = true
  view.draw()
}
// A geometry edit owns just the prior rectangles. Updating the same entry in
// reverse also produces a redo operation without serializing an entire graph.
function geometry(id) {
  const { position, width, height } = view.byId(id)
  return { id, position, width, height }
}
function applyGeometry(entries) {
  for (const { id, position, width, height } of entries) flow.update(id, position, width, height)
  view.miniDirty = true
}
function commitGeometry(before) {
  if (
    before.some(({ id, position, width, height }) => {
      const n = view.byId(id)
      return (
        position.x !== n.position.x ||
        position.y !== n.position.y ||
        width !== n.width ||
        height !== n.height
      )
    })
  ) {
    remember(before)
    view.miniDirty = true
    view.draw()
  }
}
function restore(from, to) {
  if (!from.length) return
  stop()
  const entry = from.pop()
  if (entry.kind === 'settings') {
    to.push({ kind: 'settings', value: graph.settings })
    graph.settings = entry.value
    syncSettings()
    view.transform()
  } else if (typeof entry === 'string') {
    to.push(snapshot())
    validate(JSON.parse(entry))
  } else {
    to.push(entry.map(({ id }) => geometry(id)))
    applyGeometry(entry)
  }
  closeMenu()
  clear()
  save()
  view.draw()
}
function replace(next) {
  const before = snapshot()
  validate(next)
  clear()
  commit(before, false)
  view.fit()
}
function example() {
  const initial = sample()
  if (innerWidth <= 680) {
    initial.vertical = true
    flow.setGraph(initial.nodes, initial.edges)
    flow.layout(true, 76, 32)
  }
  return initial
}
try {
  validate(
    embedded
      ? window.hemangionInitial || window.plexusInitial || { name: 'Workflow', nodes: [], edges: [] }
      : JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('plexus.flow.v1')) || example(),
  )
} catch {
  validate(sample())
  toast('Could not read the previous workflow.')
}
function showGraph(viewport) {
  if (
    viewport &&
    [viewport.x, viewport.y, viewport.zoom].every(Number.isFinite) &&
    viewport.zoom >= 0.025 &&
    viewport.zoom <= 3
  ) {
    view.v = { ...viewport }
    view.transform()
  } else view.fit()
  if (graph.nodes.length <= 60) view.draw()
}
save(undefined, true)
showGraph(graph.viewport)
if (embedded)
  window.hemangion = {
    getGraph: () => structuredClone(graph),
    setSignal(id, value) {
      if (!Number.isFinite(value)) throw Error('Signal must be finite')
      const e = (view.edgeIndex ??= new Map(graph.edges.map((e) => [e.id, e])))
      const item = e.get(id)
      if (!item) throw Error('Unknown connection')
      item.data = { ...item.data, value: signalValue(value) }
      const line = view.lines.get(id)
      if (line)
        paintLine(
          flow,
          line,
          view.prefs,
          view.byId(item.source),
          view.byId(item.target),
          item,
          line.allowed,
        )
    },
    setGraph(next, layout) {
      finish()
      closeMenu()
      if (dialog.open) dialog.close()
      stop()
      validate(structuredClone(next))
      if (demo && layout) flow.layout(view.vertical, layout.gap, layout.spacing)
      clear()
      past.length = 0
      future.length = 0
      $('#undo').disabled = $('#redo').disabled = true
      $('#project strong').textContent = graph.name
      showGraph(graph.viewport)
    },
    fitView: () => view.fit(),
    getViewport: () => ({ ...view.v }),
  }
if (demo) {
  window.hemangion.setRoute = (route) => {
    demoRoute = route
    syncSettings()
    view.draw()
  }
}
$('#undo').onclick = () => restore(past, future)
$('#redo').onclick = () => restore(future, past)
$('#fit').onclick = () => view.fit()
$('#percent').onclick = () => view.zoom(1 / view.v.zoom)
$('#plus').onclick = () => view.zoom(1.2)
$('#minus').onclick = () => view.zoom(1 / 1.2)
$('#map').onclick = () => {
  $('#mini').hidden = !$('#mini').hidden
  view.minimap()
}
window.onresize = () => view.fit()

function closeMenu() {
  if (menu.classList.contains('studio') && menu.contains(document.activeElement))
    $(dismissThemes && $('#themes').offsetWidth ? '#themes' : '#settings').focus()
  dismissThemes?.()
  dismissThemes = undefined
  $('#project').setAttribute('aria-expanded', 'false')
  $('#themes').setAttribute('aria-expanded', 'false')
  $('#settings').setAttribute('aria-expanded', 'false')
  if (menu.contains(document.activeElement)) document.activeElement.blur()
  menu.hidden = true
  menu.className = 'float'
  menu.replaceChildren()
}
function pop(x, y, html) {
  closeMenu()
  menu.innerHTML = html
  menu.hidden = false
  menu.style.left = Math.max(10, Math.min(x, innerWidth - menu.offsetWidth - 10)) + 'px'
  menu.style.top = Math.max(10, Math.min(y, innerHeight - menu.offsetHeight - 10)) + 'px'
}
function options(x, y, items) {
  pop(
    x,
    y,
    items
      .map(
        ([name, image]) =>
          `<button type="button" class="a-button ghost">${icon(image, 16)}${name}</button>`,
      )
      .join(''),
  )
  menu.querySelectorAll('button').forEach(
    (b, i) =>
      (b.onclick = () => {
        closeMenu()
        items[i][2]()
      }),
  )
}
document.addEventListener('pointerdown', (e) => {
  if (!menu.hidden && !menu.contains(e.target) && !e.target.closest('#settings, #themes')) closeMenu()
})
dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.replaceChildren()
})
function modal(title, body, action, submit) {
  closeMenu()
  dialog.innerHTML = `<form><button class="a-button ghost a-dismiss" type="button" aria-label="Close">${icon('X')}</button><h2 id="dialog-title">${title}</h2>${body}<div class="actions">${submit ? '<button type="button" class="a-button ghost cancel">Cancel</button><button type="submit" class="a-button primary">' + action + '</button>' : '<button type="submit" class="a-button secondary" autofocus>Done</button>'}</div></form>`
  dialog.querySelector('.a-dismiss').onclick = () => dialog.close()
  window.mountSelects()
  const cancel = dialog.querySelector('.cancel')
  if (cancel) cancel.onclick = () => dialog.close()
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    dialog.close()
    submit?.(Object.fromEntries(new FormData(e.target)), e.target)
  }
  dialog.showModal()
  dialog.querySelector('input')?.select()
}
const field = (key, label, value, optional = false) =>
  `<label class="a-field" for="field-${key}">${label}<input autocomplete="off" id="field-${key}" name="${key}" value="${esc(value)}" maxlength="80" ${optional ? '' : 'required pattern=".*\\S.*"'}></label>`
function edit(n) {
  modal(
    'Edit ' + (n.type === 'note' ? 'note' : 'node'),
    field('label', 'Title', n.data.label) + nodeFields(n),
    'Save changes',
    (values, form) => {
      const before = snapshot()
      if (values.format === 'image') n.data.image = form.imageData()
      else delete n.data.image
      Object.assign(n.data, {
        label: values.label,
        description: values.description,
        format: values.format,
        value: +values.value,
        compact: !!values.compact,
        series: values.series,
        sizing: values.sizing,
      })
      if (values.tint) n.data.accent = values.accent
      else delete n.data.accent
      let sizing = values.sizing
      if (sizing === 'inherit')
        sizing = view.prefs.fitContent || values.format !== 'plain' || n.type === 'custom' ? 'fit' : 'fixed'
      if (sizing !== 'fixed') view.fitContent([n], sizing === 'height')
      commit(before, false)
    },
  )
  wireNode(dialog, n)
}
function editEdge(edge) {
  const choices = (id, exclude) =>
    graph.nodes
      .filter((n) => n.type !== 'note' && n.type !== exclude)
      .map(
        (n) =>
          `<option value="${esc(n.id)}" ${n.id === id ? 'selected' : ''}>${esc(n.data.label)}</option>`,
      )
      .join('')
  modal(
    'Edit connection',
    field('label', 'Label', edge.label, true) +
      selectField('source', 'Source', choices(edge.source)) +
      selectField('target', 'Target', choices(edge.target, 'trigger')) +
      edgeFields(edge, view.prefs),
    'Save changes',
    (values, form) => {
      if (!canLink(values.source, values.target, edge.sourceHandle, edge.id)) return
      const before = snapshot()
      const reroute = edge.source !== values.source || edge.target !== values.target
      Object.assign(edge, {
        label: values.label,
        source: values.source,
        target: values.target,
        data: { ...edge.data, value: +values.value },
      })
      if (values.type) edge.type = values.type
      else delete edge.type
      if (values.override) {
        const full = readStyle(form, view.prefs)
        edge.design = Object.fromEntries(
          [
            'bend',
            'pattern',
            'weight',
            'marker',
            'ink',
            'color',
            'animation',
            'speed',
            'reverse',
            'stream',
            'scale',
          ].map((k) => [k, full[k]]),
        )
      } else delete edge.design
      commit(before, reroute)
    },
  )
  wireEdge(dialog, view, edge)
}
function remove() {
  const before = snapshot()
  graph.nodes = graph.nodes.filter((n) => !selected.has(n.id))
  graph.edges = graph.edges.filter(
    (e) => e.id !== view.edge && !selected.has(e.source) && !selected.has(e.target),
  )
  clear()
  commit(before)
}
function duplicate() {
  const before = snapshot(),
    ids = new Map()
  for (const n of graph.nodes.slice())
    if (selected.has(n.id)) {
      const copy = structuredClone(n)
      copy.id = crypto.randomUUID()
      copy.position.x += 32
      copy.position.y += 40
      ids.set(n.id, copy.id)
      graph.nodes.push(copy)
    }
  for (const e of graph.edges.slice())
    if (ids.has(e.source) && ids.has(e.target))
      graph.edges.push({
        ...e,
        id: crypto.randomUUID(),
        source: ids.get(e.source),
        target: ids.get(e.target),
      })
  clear()
  ids.forEach((id) => selected.add(id))
  commit(before)
}
function add(type, point, edge, wire) {
  const before = snapshot()
  const p =
    point ||
    view.flow.screenToFlowPosition({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }, view.v)
  const n = node(type, p.x - 111, p.y - 61)
  if (edge) {
    const a = view.byId(edge.source),
      b = view.byId(edge.target)
    const axis = view.vertical ? 'y' : 'x',
      dist = view.vertical ? 198 : 314
    const offset = Math.max(0, dist * 2 - (b.position[axis] - a.position[axis]))
    const threshold = b.position[axis]
    for (const v of graph.nodes) if (v.position[axis] >= threshold && v !== a) v.position[axis] += offset
    n.position = { ...b.position, [axis]: a.position[axis] + dist }
    graph.edges.push({ source: n.id, target: edge.target, id: crypto.randomUUID() })
    edge.target = n.id
  } else {
    if (wire) {
      n.position = flow.place(point.x, point.y, n.width, n.height)
      graph.edges.push({
        id: crypto.randomUUID(),
        source: wire.node.id,
        target: n.id,
        label: wire.branch,
        sourceHandle: wire.branch,
      })
    } else if (!point) n.position = flow.place(n.position.x, n.position.y, n.width, n.height)
  }
  graph.nodes.push(n)
  clear()
  selected.add(n.id)
  commit(before)
  if (edge) view.fit()
  if (type === 'custom') edit(n)
}
function palette(x = 86, y = innerHeight / 2 - 180, p, edge, wire) {
  const keys = Object.keys(types).filter((t) => !(wire || edge) || !['trigger', 'note'].includes(t))
  pop(
    x,
    y,
    '<label class="a-field">Search nodes<input type="search" name="query" placeholder="Search nodes…"></label>' +
      keys
        .map((t) => `<button type="button" class="a-button ghost">${tile(t)}${types[t][1]}</button>`)
        .join(''),
  )
  const buttons = menu.querySelectorAll('button')
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        closeMenu()
        add(keys[i], p, edge, wire)
      }),
  )
  const search = menu.querySelector('input')
  search.oninput = () =>
    buttons.forEach((b) => (b.hidden = !b.textContent.toLowerCase().includes(search.value.toLowerCase())))
  search.onkeydown = (e) => {
    if (e.key === 'Enter') menu.querySelector('button:not([hidden])')?.click()
  }
  search.focus()
}
$('#add').onclick = () => palette()
$('#note').onclick = () => add('note')
$('#project').onclick = (e) => {
  const { left, bottom } = e.currentTarget.getBoundingClientRect()
  options(left, bottom, [
    [
      'Rename',
      'Pencil',
      () =>
        modal('Rename workflow', field('name', 'Name', graph.name), 'Rename', ({ name }) => {
          const before = snapshot()
          graph.name = name
          commit(before, false)
        }),
    ],
    [
      'New workflow',
      'FilePlus',
      () =>
        modal(
          'New workflow',
          field('name', 'Name', 'Untitled workflow') +
            '<p>This replaces the current canvas. You can undo this change.</p>',
          'Create',
          ({ name }) => replace({ name, nodes: [], edges: [] }),
        ),
    ],
    ['Import JSON', 'Upload', () => $('#import').click()],
    [
      'Restore example',
      'RotateCcw',
      () =>
        modal(
          'Restore example',
          '<p>Replace this canvas with the lead routing example?</p>',
          'Restore',
          () => replace(example()),
        ),
    ],
  ])
  e.currentTarget.setAttribute('aria-expanded', 'true')
  if (!e.detail) menu.querySelector('button').focus()
}
$('#export').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ ...graph, viewport: view.v }, null, 2)], { type: 'application/json' }),
  )
  a.download = graph.name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('#import').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const { name, nodes, edges, viewport, vertical, settings } = JSON.parse(await file.text())
    replace({ name: name || file.name, nodes, edges, vertical, settings })
    if (
      viewport &&
      [viewport.x, viewport.y, viewport.zoom].every(Number.isFinite) &&
      viewport.zoom >= 0.025 &&
      viewport.zoom <= 3
    ) {
      view.v = { ...viewport }
      view.transform()
    }
  } catch {
    toast('Invalid workflow. Check node IDs, positions and connections.')
  }
}
function change(k, value) {
  stop()
  const before = graph.settings
  graph.settings = k === 'reset' ? undefined : { ...normalize(before), [k]: value }
  syncSettings()
  remember({ kind: 'settings', value: before })
  if (k === 'grid' || k === 'reset') view.transform()
  if (
    ![
      'snap',
      'dots',
      'grid',
      'snapNodes',
      'equal',
      'quickConnect',
      'tolerance',
      'distances',
      'guides',
      'fitContent',
      'maxWidth',
      'gap',
      'spacing',
      'direction',
      'radius',
    ].includes(k)
  )
    view.draw()
}
function adjust(k, n, value) {
  if (k === 'reset') {
    change('reset')
    return true
  }
  if (k === 'focus') {
    const box = flow.prepareDesign(Array.from(selected, geometry))
    view.v = flow.fitView(view.width, view.height, 80, 0.025, 2, box)
    view.transform()
    closeMenu()
    return
  }
  if (k === 'custom') {
    closeMenu()
    add('custom')
    return
  }
  if (k === 'edit') {
    edit(n)
    return
  }
  if (k === 'edge') {
    editEdge(graph.edges.find((e) => e.id === view.edge))
    return
  }
  if (k === 'layout') {
    $('#arrange').click()
    return true
  }
  if (k === 'clearStyles') {
    const before = snapshot()
    for (const e of graph.edges) {
      delete e.type
      delete e.design
    }
    commit(before, false)
    return true
  }
  stop()
  const before = Array.from(selected, geometry)
  if (k === 'fit' || k === 'height') {
    const nodes = Array.from(selected, (id) => view.byId(id))
    for (let i = 0; i < nodes.length; i += 100) view.fitContent(nodes.slice(i, i + 100), k === 'height')
  } else if (k[0] === 'p') {
    flow.update(
      n.id,
      { x: k === 'px' ? value : n.position.x, y: k === 'py' ? value : n.position.y },
      k === 'pw' ? value : n.width,
      k === 'ph' ? value : n.height,
    )
  } else flow.align(selected, k[0], +k[1], view.prefs.spacing)
  commitGeometry(before)
  return true
}
function showSettings(tab = 0) {
  closeMenu()
  settingsPanel(
    { menu, view, setTheme: themes.apply, showThemes, change, go: adjust, close: closeMenu },
    tab,
  )
  $('#settings').setAttribute('aria-expanded', 'true')
  menu.querySelector('[aria-pressed=true]').focus()
}
function showThemes() {
  closeMenu()
  $('#themes').setAttribute('aria-expanded', 'true')
  dismissThemes = themePanel(menu, themes, closeMenu, toast)
}
$('#themes').onclick = () => (dismissThemes ? closeMenu() : showThemes())
$('#settings').onclick = () =>
  menu.classList.contains('studio') && !dismissThemes ? closeMenu() : showSettings()
$('#help').onclick = () =>
  modal(
    'Keyboard shortcuts',
    Object.entries({
      'Add node': 'A',
      Note: 'N',
      'Select / Pan': 'V / H',
      'Pan canvas': 'Drag empty space',
      'Pan over nodes': 'Space + drag',
      'Measure to node': 'Alt + hover',
      'Bypass snapping': 'Alt + drag',
      'Lock axis': 'Shift + drag node',
      'Keep aspect ratio': 'Shift + resize',
      'Zoom to selection': 'Shift + 2',
      'Node settings': 'Shift + S',
      'Editor themes': 'T',
      'Fit selection content': 'Shift + F',
      'Multi-select': 'Shift + click',
      'Select area': 'Shift + drag canvas',
      'Select all': '⌘ A',
      Duplicate: '⌘ D',
      Delete: 'Backspace',
      'Undo / Redo': '⌘ Z / ⌘ ⇧ Z',
      'Fit / Reset zoom': 'F / 1',
      'Edit node or edge': 'Double-click',
      Cancel: 'Esc',
    })
      .map(([label, keys]) => `<div class="line">${label}<kbd>${keys}</kbd></div>`)
      .join(''),
    'Close',
  )
$('#arrange').onclick = () => {
  try {
    const before = snapshot(),
      s = view.prefs,
      vertical = s.direction === 'auto' ? innerWidth <= 680 : s.direction === 'vertical'
    const mobile = vertical && s.direction === 'auto'
    flow.layout(
      vertical,
      mobile && s.gap === defaults.gap ? 76 : s.gap,
      mobile && s.spacing === defaults.spacing ? 32 : s.spacing,
    )
    graph.vertical = vertical
    view.vertical = vertical
    canvas.classList.toggle('vertical', vertical)
    commit(before, false)
    view.fit()
  } catch (e) {
    toast(e.message)
  }
}

// Handle pointer movement in screen space, then commit a single history entry.
function mode(name) {
  tool = name
  for (const id of ['select', 'hand']) $('#' + id).setAttribute('aria-pressed', String(name === id))
  canvas.classList.toggle('pan', name === 'hand')
}
$('#hand').onclick = () => mode('hand')
$('#select').onclick = () => mode('select')
const screen = (e) => ({ x: e.clientX, y: e.clientY - view.top })
const point = (e) => flow.screenToFlowPosition(screen(e), view.v)
function pick(n) {
  clear()
  selected.add(n.id)
  view.syncSelection()
}
function canLink(source, target, branch, except) {
  if (
    source === target ||
    flow
      .getConnectedEdges(source)
      .some(
        (e) =>
          e.id !== except &&
          e.source === source &&
          e.target === target &&
          (e.sourceHandle || '') === (branch || ''),
      )
  ) {
    toast('Choose a different connection.')
    return false
  }
  return true
}
function context(e) {
  const card = e.target.closest('.node'),
    edge = e.target.dataset.edge
  if (card) {
    const n = view.byId(card.dataset.id)
    if (!selected.has(n.id)) pick(n)
    options(e.clientX, e.clientY, [
      ['Edit', 'Pencil', () => edit(n)],
      ...(demo ? [] : [['Node settings', 'SlidersHorizontal', () => showSettings(1)]]),
      ['Fit content', 'Scan', () => adjust('fit')],
      ['Duplicate', 'Copy', duplicate],
      ['Delete', 'Trash2', remove],
    ])
  } else if (edge) {
    clear()
    view.edge = edge
    view.draw()
    options(e.clientX, e.clientY, [
      ['Edit connection', 'Pencil', () => editEdge(graph.edges.find((v) => v.id === edge))],
      ['Delete', 'Trash2', remove],
    ])
  } else palette(e.clientX, e.clientY, point(e))
}
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  context(e)
}
canvas.ondblclick = (e) => {
  const card = e.target.closest('.node')
  if (!$('#overview').hidden) {
    view.zoom(0.65 / view.v.zoom, screen(e))
    return
  }
  if (e.target.closest('[data-task],.handle')) return
  if (card) edit(view.byId(card.dataset.id))
  else if (e.target.dataset.edge) editEdge(graph.edges.find((v) => v.id === e.target.dataset.edge))
  else if (e.target === canvas) demo ? view.fit() : palette(e.clientX, e.clientY, point(e))
}
canvas.onclick = (e) => {
  const btn = e.target.closest('button, input[data-task]')
  if (!btn) return
  if (btn.dataset.task !== undefined) {
    const n = view.byId(btn.closest('.node').dataset.id)
    const before = snapshot()
    const rows = n.data.description.split('\n')
    const index = +btn.dataset.task
    const text = rows[index]
    rows[index] = (/^\[x\]/i.test(text) ? '[ ] ' : '[x] ') + text.replace(/^\[[x ]\]\s*/i, '')
    n.data.description = rows.join('\n')
    commit(before, false)
  }
  if (btn.classList.contains('more')) context(e)
  if (btn.dataset.edit) editEdge(graph.edges.find((v) => v.id === btn.dataset.edit))
  if (btn.dataset.insert)
    palette(
      e.clientX,
      e.clientY,
      null,
      graph.edges.find((v) => v.id === btn.dataset.insert),
    )
}
canvas.onwheel = (e) => {
  if (demo && !e.ctrlKey && !document.hasFocus() && !window.frameElement?.closest('.large')) return
  e.preventDefault()
  if (gesture) return
  rulers.clear()
  view.throttleMotion()
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
    view.v.x -= e.deltaX || e.deltaY
    view.v.y -= e.deltaX ? e.deltaY : 0
    view.transform()
  } else view.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0015)), screen(e))
}
// Two fingers take over from a drag, even when the first contact was on a card.
const touches = new Map()
function pinch() {
  const [a, b] = touches.values()
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) }
}
canvas.onpointerdown = (e) => {
  if (demo && e.pointerType === 'touch') {
    touches.set(e.pointerId, screen(e))
    if (touches.size > 1) {
      finish()
      canvas.setPointerCapture(e.pointerId)
      return
    }
  }
  if (e.button === 2 || gesture || e.target.closest('.a-choice')) return
  rulers.clear()
  hoverId = null
  stop()
  const p = point(e),
    card = e.target.closest('.node'),
    button = e.target.closest('button')
  const g = { pointer: e.pointerId, p, start: screen(e), v: { ...view.v } }
  if (space || tool === 'hand' || e.button === 1 || !$('#overview').hidden) {
    g.kind = 'pan'
    canvas.classList.add('moving')
  } else if (button?.classList.contains('port')) {
    g.kind = 'wire'
    g.node = view.byId(card.dataset.id)
    g.output = button.classList.contains('out')
    g.branch = button.dataset.branch
  } else if (button) return
  else if (card) {
    const id = card.dataset.id
    view.edge = null
    const side = e.target.dataset.side
    if (!side && (e.shiftKey || e.metaKey || e.ctrlKey)) {
      if (selected.has(id)) {
        selected.delete(id)
        view.draw()
        return
      }
      selected.add(id)
    } else if (!selected.has(id)) pick(view.byId(id))
    g.kind = side ? 'resize' : 'drag'
    g.sx = side?.includes('w') ? -1 : side?.includes('e') ? 1 : 0
    g.sy = side?.includes('n') ? -1 : side?.includes('s') ? 1 : 0
    g.n = view.byId(id)
    g.origins = g.kind === 'resize' ? [geometry(id)] : Array.from(selected, geometry)
    g.edges = new Set()
    for (const { id } of g.origins) {
      for (const edge of flow.getConnectedEdges(id)) {
        if (view.lines.has(edge.id)) g.edges.add(edge)
      }
    }
    g.box = flow.prepareDesign(g.origins, true)
    view.syncSelection()
  } else if (e.target.dataset.edge) {
    clear()
    view.edge = e.target.dataset.edge
    $('#connections g')
      .querySelectorAll('path.hit')
      .forEach((el) => el.nextElementSibling.classList.toggle('chosen', el === e.target))
    view.cards.forEach((el) => el.classList.remove('selected'))
    return
  } else if (e.shiftKey) {
    g.kind = 'select'
    g.base = [...selected]
  } else {
    // Wait for a drag before panning. A click clears the selection on release.
    g.kind = 'blank'
  }
  gesture = g
  // Capture on the node itself to preserve native double click activation.
  ;(g.kind === 'pan' ? canvas : card || canvas).setPointerCapture(e.pointerId)
}
function hitPort(e) {
  return document.elementFromPoint(e.clientX, e.clientY)?.closest('.port')
}
canvas.onpointermove = (e) => {
  if (touches.has(e.pointerId)) {
    const from = touches.size === 2 && pinch()
    touches.set(e.pointerId, screen(e))
    if (from) {
      const to = pinch()
      view.throttleMotion()
      view.v.x += to.x - from.x
      view.v.y += to.y - from.y
      view.zoom(from.gap && to.gap ? to.gap / from.gap : 1, to)
      return
    }
  }
  const g = gesture
  if (!g) {
    if (e.altKey && selected.size === 1) {
      const hovered = e.target.closest('.node')?.dataset.id
      if (hovered !== hoverId) {
        hoverId = hovered
        if (hovered && !selected.has(hovered)) rulers.pair(selected.values().next().value, hovered)
        else rulers.clear()
      }
    }
    return
  }
  if (e.pointerId !== g.pointer) return
  const s = screen(e)
  if (g.kind === 'blank') {
    if (Math.hypot(s.x - g.start.x, s.y - g.start.y) < 3) return
    g.kind = 'pan'
    canvas.classList.add('moving')
  }
  if (g.kind === 'pan') {
    view.throttleMotion()
    view.v.x = g.v.x + s.x - g.start.x
    view.v.y = g.v.y + s.y - g.start.y
    view.transform()
    return
  }
  const p = flow.screenToFlowPosition(s, view.v),
    dx = p.x - g.p.x,
    dy = p.y - g.p.y
  if (g.origins) {
    const s = view.prefs,
      z = view.v.zoom,
      measure = s.distances || e.altKey
    if (view.animating > 24) view.throttleMotion()
    const resize = g.kind === 'resize'
    const out = flow.design(
      g.box,
      dx,
      dy,
      g.sx,
      g.sy,
      e.shiftKey,
      s.snap && !e.altKey ? s.grid : 0,
      s.snapNodes && !e.altKey ? s.tolerance / z : -1,
      720 / z,
      measure,
      s.equal,
    )
    if (resize) flow.update(g.n.id, { x: out[0], y: out[1] }, out[2], out[3])
    else {
      const mx = out[0] - g.box.x,
        my = out[1] - g.box.y
      for (const { id, position } of g.origins) flow.update(id, { x: position.x + mx, y: position.y + my })
    }
    rulers.show(out, s.guides, measure, resize)
    view.moveCards(g.origins, g.edges)
  } else if (g.kind === 'wire') {
    const a = port(g.node, g.output, g.branch, view.vertical)
    $('#wire').setAttribute(
      'd',
      g.output ? flow.path(a, p, undefined, view.vertical) : flow.path(p, a, undefined, view.vertical),
    )
    $('.target')?.classList.remove('target')
    hitPort(e)?.classList.add('target')
  } else {
    const box = $('#marquee')
    box.hidden = false
    box.style.cssText = `left:${Math.min(g.start.x, s.x)}px;top:${Math.min(g.start.y, s.y)}px;width:${Math.abs(s.x - g.start.x)}px;height:${Math.abs(s.y - g.start.y)}px`
    selected.clear()
    g.base.forEach((id) => selected.add(id))
    for (const n of flow.getNodesInside(
      { x: Math.min(g.p.x, p.x), y: Math.min(g.p.y, p.y), width: Math.abs(dx), height: Math.abs(dy) },
      true,
    ))
      selected.add(n.id)
    view.syncSelection()
  }
}
function finish(e) {
  const g = gesture
  if (!g) return
  gesture = null
  rulers.clear()
  canvas.classList.remove('moving')
  $('#marquee').hidden = true
  $('#wire').removeAttribute('d')
  $('.target')?.classList.remove('target')
  if (g.kind === 'blank' && e) {
    clear()
    view.syncSelection()
  }
  if (g.origins) {
    if (!e) {
      applyGeometry(g.origins)
      view.draw()
    } else commitGeometry(g.origins)
  }
  if (g.kind !== 'wire' || !e) return
  const target = hitPort(e)
  if (
    !target &&
    g.output &&
    view.prefs.quickConnect &&
    document.elementFromPoint(e.clientX, e.clientY) === canvas
  ) {
    const p = point(e)
    if (view.vertical) p.x -= 111
    else p.y -= 61
    palette(e.clientX, e.clientY, p, null, g)
    return
  }
  if (!target || target.classList.contains('out') === g.output) return
  const other = target.closest('.node').dataset.id
  const source = g.output ? g.node.id : other,
    dest = g.output ? other : g.node.id
  const label = g.output ? g.branch : target.dataset.branch
  if (!canLink(source, dest, label)) return
  const before = snapshot()
  graph.edges.push({ source, target: dest, id: crypto.randomUUID(), label, sourceHandle: label })
  commit(before)
}
canvas.onpointerup = (e) => {
  touches.delete(e.pointerId)
  if (gesture?.pointer === e.pointerId) finish(e)
}
canvas.onpointercancel = (e) => {
  touches.delete(e.pointerId)
  finish()
}
$('#mini').onpointerdown = (e) => {
  const svg = $('#mini canvas'),
    r = svg.getBoundingClientRect(),
    v = view.mini
  function move(e) {
    const p = flow.screenToFlowPosition(
      { x: ((e.clientX - r.left) * 200) / r.width, y: ((e.clientY - r.top) * 116) / r.height },
      v,
    )
    view.v.x = canvas.clientWidth / 2 - p.x * view.v.zoom
    view.v.y = canvas.clientHeight / 2 - p.y * view.v.zoom
    view.transform()
  }
  svg.setPointerCapture(e.pointerId)
  svg.onpointermove = move
  svg.onlostpointercapture = () => (svg.onpointermove = null)
  move(e)
}
window.onkeydown = (e) => {
  if (dialog.open) return
  if (e.key === 'Alt' && !gesture && selected.size === 1) {
    const id = canvas.querySelector('.node:hover')?.dataset.id
    if (id && !selected.has(id)) {
      hoverId = id
      rulers.pair(selected.values().next().value, id)
    }
  }
  if (e.key === 'Escape' && $('#project').getAttribute('aria-expanded') === 'true') {
    closeMenu()
    $('#project').focus()
    return
  }
  if (e.key === 'Escape' && menu.classList.contains('studio')) {
    closeMenu()
    return
  }
  if (e.key === 'Escape') {
    if (demo && menu.hidden && !gesture) window.frameElement?.dispatchEvent(new Event('demoescape'))
    finish()
    clear()
    closeMenu()
    stop()
    view.draw()
    return
  }
  if (e.target.matches('input,textarea,select,[role=combobox]') || gesture) return
  const k = e.key.toLowerCase(),
    cmd = e.ctrlKey || e.metaKey
  if (demo && !cmd) {
    if (['t', 'h', 'v', '?'].includes(k) || (e.shiftKey && k === 's')) return
    if (k === 'end' || k === '0') {
      e.preventDefault()
      view.fit()
      return
    }
    if (k.startsWith('arrow') && !selected.size) {
      e.preventDefault()
      view.v.x += 32 * ((k === 'arrowleft') - (k === 'arrowright'))
      view.v.y += 32 * ((k === 'arrowup') - (k === 'arrowdown'))
      view.transform()
      return
    }
  }
  if (!cmd && e.shiftKey && e.code === 'Digit2' && selected.size) {
    adjust('focus')
    e.preventDefault()
    return
  }
  if (!cmd && e.shiftKey && k === 's') {
    showSettings(1)
    e.preventDefault()
    return
  }
  if (!cmd && e.shiftKey && k === 'f' && selected.size) {
    adjust('fit')
    e.preventDefault()
    return
  }
  if (cmd) {
    if (k === 'z') $(e.shiftKey ? '#redo' : '#undo').click()
    else if (k === 'a') {
      clear()
      graph.nodes.forEach((n) => selected.add(n.id))
      view.draw()
    } else if (k === 'd') duplicate()
    else return
  } else if (k === 'delete' || k === 'backspace') remove()
  else if (k === ' ' && !e.target.closest('button')) {
    space = true
    canvas.classList.add('pan')
  } else if (k === 'enter' && e.target.matches('.node')) edit(view.byId(e.target.dataset.id))
  else if (k.startsWith('arrow') && selected.size) {
    stop()
    const before = Array.from(selected, geometry)
    for (const id of selected) {
      const { x, y } = view.byId(id).position,
        step = e.shiftKey ? 20 : 1
      flow.update(id, {
        x: x + step * ((k === 'arrowright') - (k === 'arrowleft')),
        y: y + step * ((k === 'arrowdown') - (k === 'arrowup')),
      })
    }
    commitGeometry(before)
  } else {
    const id = {
      t: 'themes',
      a: 'add',
      n: 'note',
      v: 'select',
      h: 'hand',
      f: 'fit',
      '?': 'help',
      1: 'percent',
      '=': 'plus',
      '+': 'plus',
      '-': 'minus',
    }[k]
    if (!id) return
    $('#' + id).click()
  }
  e.preventDefault()
}
canvas.onpointerleave = () => {
  if (!gesture) {
    rulers.clear()
    hoverId = null
  }
}
window.onkeyup = (e) => {
  if (e.key === 'Alt' && !gesture) {
    rulers.clear()
    hoverId = null
  }
  if (e.key === ' ') {
    space = false
    mode(tool)
  }
}
window.onblur = () => {
  touches.clear()
  rulers.clear()
  hoverId = null
  space = false
  mode(tool)
  finish()
}

function stop() {
  if (!running) return
  running = false
  runToken++
  setRunButton('Play', 'Run flow')
  view.draw()
}
function setRunButton(image, label) {
  const button = $('#run')
  button.title = label
  button.setAttribute('aria-label', label)
  button.innerHTML = icon(image) + '<span class="a-wide">' + label + '</span>'
}
$('#run').onclick = async () => {
  if (running) {
    stop()
    return
  }
  let order
  try {
    order = flow.order().filter((v) => v.node.type !== 'note')
  } catch (e) {
    toast(e.message)
    return
  }
  if (!order.length) {
    toast('Add a node to preview the flow.')
    return
  }
  const token = ++runToken
  running = true
  setRunButton('Square', 'Stop')
  toast('Previewing all paths locally')
  const levels = Map.groupBy(order, (v) => v.depth)
  for (const level of levels.values()) {
    for (const { node } of level) view.cards.get(node.id)?.classList.add('playing')
    await new Promise((resolve) => setTimeout(resolve, 480))
    if (runToken !== token) return
    for (const { node } of level) {
      const el = view.cards.get(node.id)
      el?.classList.remove('playing')
      el?.classList.add('done')
    }
  }
  toast('Preview complete · ' + order.length + ' nodes')
  await new Promise((resolve) => setTimeout(resolve, 1100))
  if (runToken === token) stop()
}
if (embedded) {
  // Existing same-origin integrations can migrate independently of the editor.
  window.plexus = window.hemangion
  window.dispatchEvent(new Event('hemangionready'))
  window.dispatchEvent(new Event('plexusready'))
}
