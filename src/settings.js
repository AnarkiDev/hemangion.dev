import { icon } from './icons.js'
import {
  esc,
  paths,
  patterns,
  markers,
  motions,
  formats,
  normalize,
  limits,
  colorOK,
  defaults,
  paintLine,
} from './design.js'
import { mode } from './theme.js'

const options = (items, v) =>
  Object.entries(items)
    .map(([k, label]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${label}</option>`)
    .join('')
export const selectField = (k, label, options) =>
  `<label class="a-field"><span class="a-select-label">${label}</span><span class="a-select"><select name="${k}" id="${k}">${options}</select></span></label>`
export const choose = (k, label, v, items) => selectField(k, label, options(items, v))
export const toggle = (k, label, v) =>
  `<label class="a-choice"><input role="switch" id="${k}" name="${k}" type="checkbox" ${v ? 'checked' : ''}>${label}</label>`
const number = (k, label, v, [min, max] = limits[k], step = 1) =>
  `<label class="a-field"><span>${label}</span><input type="number" id="${k}" name="${k}" min="${min}" max="${max}" step="${step}" required value="${v}"></label>`
export const ink = (k, label, v) =>
  `<label class="a-field"><span>${label}</span><input name="${k}" type="color" value="${colorOK(v) ? v : defaults.color}"></label>`
const hint = (s) => '<p class="hint">' + s + '</p>'
export const action = (k, title, disabled = false) =>
  '<button type="button" class="a-button secondary" data-do="' +
  k +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  title +
  '</button>'
const sample =
  '<svg class="line-preview" viewBox="0 0 260 58"><circle cx="14" cy="40" r="5"/><circle cx="246" cy="18" r="5"/><path class="edge"/></svg>'
const lineFields = (s, local = false) =>
  (local ? '' : choose('route', 'Routing', s.route, paths)) +
  number('bend', 'Corner radius', s.bend) +
  choose('pattern', 'Stroke', s.pattern, patterns) +
  number('weight', 'Width', s.weight, limits.weight, 0.1) +
  choose('marker', 'Endpoint', s.marker, markers) +
  choose('ink', 'Color', s.ink, { auto: 'Automatic', source: 'From source', custom: 'Custom' }) +
  ink('color', 'Custom color', s.color)
const motionFields = (s) =>
  choose('animation', 'Animation', s.animation, motions) +
  number('speed', 'Speed ×', s.speed, limits.speed, 0.1) +
  toggle('reverse', 'Reverse', s.reverse) +
  '<div class="stream">' +
  choose('stream', 'Value from', s.stream, {
    edge: 'Connection',
    source: 'Source node',
    target: 'Target node',
  }) +
  number('scale', 'Full scale', s.scale) +
  hint(
    'Larger values move faster. Negative values reverse the stream. Zero pauses it. Checklists use percent complete.',
  ) +
  '</div>'
function preview(root, flow, s, edge, source, target) {
  const show = (k, enabled) => {
    const label = root.querySelector('[name="' + k + '"]')?.closest('label')
    if (label) label.hidden = !enabled
  }
  show('bend', s.route === 'smoothstep')
  show('color', s.ink === 'custom')
  const stream = root.querySelector('.stream')
  if (stream) stream.hidden = s.animation !== 'data'
  const path = root.querySelector('.line-preview path')
  if (!path) return
  const demo = { type: 'condition', data: { value: 60 } }
  const line = { path }
  paintLine(flow, line, s, source || demo, target || demo, { data: edge?.data })
  path.setAttribute('d', flow.path({ x: 19, y: 40 }, { x: 241, y: 18 }, s.route, false, s.bend))
}
const fieldValue = (el) =>
  el.type === 'checkbox' ? el.checked : el.type === 'number' ? el.valueAsNumber : el.value
export function nodeFields(n) {
  const d = n.data
  return (
    choose('format', 'Content', d.format || 'plain', formats) +
    '<p class="hint" id="formatTip"></p>' +
    '<label class="a-field" for="desc">Description<textarea id="desc" name="description" rows="4" maxlength="8000">' +
    esc(d.description) +
    '</textarea></label>' +
    '<label class="a-field photo">Choose a local image<input type="file" accept="image/png,image/webp,image/jpeg" name="image"></label>' +
    '<label class="a-field series">Trend values<input name="series" maxlength="1600" placeholder="12, 14, 21, 17, 26" value="' +
    esc(d.series ?? '') +
    '"></label>' +
    number('value', 'Signal value', Number.isFinite(d.value) ? d.value : 50, [-1e9, 1e9], 'any') +
    '<details class="a-details"><summary>Card appearance</summary>' +
    toggle('compact', 'Hide icon', d.compact) +
    toggle('tint', 'Tint card', colorOK(d.accent)) +
    ink('accent', 'Accent', d.accent) +
    choose('sizing', 'On edit', d.sizing || 'inherit', {
      inherit: 'Use settings',
      fit: 'Fit content',
      height: 'Grow height',
      fixed: 'Fixed size',
    }) +
    '</details>'
  )
}
export function wireNode(dialog, n) {
  const form = dialog.querySelector('form')
  const format = form.elements.format
  let image = n.data.image
  const file = form.elements.image
  file.onchange = async () => {
    const src = file.files[0]
    if (!src) return
    const save = form.querySelector('.primary')
    save.disabled = true
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(src.type) || src.size > 8 * 1024 * 1024)
        throw Error()
      const bitmap = await createImageBitmap(src)
      const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const data = canvas.toDataURL('image/webp', 0.84)
      if (data.length > 800000) throw Error()
      image = { src: data, width: canvas.width, height: canvas.height }
      file.setCustomValidity('')
    } catch {
      file.setCustomValidity('Choose a smaller JPEG, PNG or WebP file up to 8 MB.')
      file.reportValidity()
    } finally {
      save.disabled = false
    }
  }
  form.imageData = () => image
  const tips = {
    image: 'JPEG, PNG or WebP up to 8 MB. A resized copy stays inside this workflow.',
    plain: '',
    rich: 'Use **bold**, *italic* and `inline code`.',
    code: 'Code displays as text and never runs.',
    checklist: 'One task per line. Start with [x] for a completed task.',
    meter: 'Signal value sets the percentage from 0 to 100.',
    chart: 'Enter comma-separated values for the trend.',
  }
  format.onchange = () => {
    dialog.querySelector('#formatTip').textContent = tips[format.value]
    dialog.querySelector('.photo').hidden = format.value !== 'image'
    file.disabled = format.value !== 'image'
    file.required = !image
    dialog.querySelector('.series').hidden = format.value !== 'chart'
    if (format.value === 'chart' && !form.elements.series.value)
      form.elements.series.value = '12, 14, 21, 17, 26'
  }
  format.onchange()
}
export function edgeFields(edge, prefs) {
  const s = normalize(edge.design, prefs)
  return (
    choose('type', 'Path', edge.type || '', { '': 'Use settings', ...paths }) +
    number(
      'value',
      'Signal value',
      Number.isFinite(edge.data?.value) ? edge.data.value : 50,
      [-1e9, 1e9],
      'any',
    ) +
    toggle('override', 'Override line settings', !!edge.design) +
    '<div class="override">' +
    sample +
    lineFields(s, true) +
    motionFields(s) +
    '</div>'
  )
}
export function wireEdge(dialog, view, edge) {
  const form = dialog.querySelector('form')
  const update = () => {
    dialog.querySelector('.override').hidden = !form.elements.override.checked
    const opts = readStyle(form, view.prefs)
    opts.route = form.elements.type.value || view.prefs.route
    preview(
      dialog,
      view.flow,
      opts,
      { data: { value: form.elements.value.valueAsNumber } },
      view.byId(form.elements.source.value),
      view.byId(form.elements.target.value),
    )
  }
  form.oninput = update
  update()
}
export function readStyle(form, prefs) {
  const out = {}
  for (const input of form.elements)
    if (Object.hasOwn(defaults, input.name)) out[input.name] = fieldValue(input)
  return normalize(out, prefs)
}

function arrange(selected) {
  const group = (title, axis, labels) =>
    '<h4>' +
    title +
    '</h4><div class="split">' +
    labels.map((text, i) => action(axis + i, text, selected.size < 2)).join('') +
    '</div>'
  return (
    group('Horizontal', 'x', ['Left', 'Center', 'Right']) +
    group('Vertical', 'y', ['Top', 'Middle', 'Bottom']) +
    '<h4>Equal spacing</h4><div class="split">' +
    action('x3', 'Horizontal', selected.size < 3) +
    action('y3', 'Vertical', selected.size < 3) +
    '</div>' +
    '<div class="split">' +
    action('x4', 'Pack X', selected.size < 2) +
    action('y4', 'Pack Y', selected.size < 2) +
    '</div>'
  )
}
const tabs = ['Canvas', 'Nodes', 'Lines', 'Motion']
export function settingsPanel(api, tab = 0) {
  const { menu, view, change, go, setTheme, close } = api
  const s = view.prefs,
    selected = view.selected
  const n = selected.size === 1 ? view.byId(selected.values().next().value) : null
  const selection = selected.size
    ? '<h4>' +
      selected.size +
      ' selected</h4>' +
      (n
        ? action('edit', 'Edit content & appearance') +
          '<div class="split">' +
          number('px', 'X', +n.position.x.toFixed(2), [-1e12, 1e12], 'any') +
          number('py', 'Y', +n.position.y.toFixed(2), [-1e12, 1e12], 'any') +
          '</div>' +
          '<div class="split">' +
          number('pw', 'W', +n.width.toFixed(2), [168, 1e9], 'any') +
          number('ph', 'H', +n.height.toFixed(2), [110, 1e9], 'any') +
          '</div>'
        : '') +
      '<div class="split">' +
      action('fit', 'Fit content') +
      action('height', 'Fit height') +
      '</div>' +
      action('focus', 'Zoom to selection') +
      (selected.size > 1 ? arrange(selected) : '')
    : ''
  const connection = view.edge ? action('edge', 'Edit selected connection') : ''
  const body = [
    () =>
      choose('appearance', 'Appearance', mode(), { system: 'System', light: 'Light', dark: 'Dark' }) +
      toggle('dots', 'Dot grid', s.dots) +
      number('grid', 'Grid size', s.grid) +
      '<h4>Snapping & measurement</h4>' +
      toggle('snap', 'Snap to grid', s.snap) +
      toggle('snapNodes', 'Snap to nodes', s.snapNodes) +
      toggle('equal', 'Snap to equal gaps', s.equal) +
      number('tolerance', 'Snap range (px)', s.tolerance) +
      toggle('guides', 'Alignment guides', s.guides) +
      toggle('distances', 'Show distances', s.distances) +
      hint(
        'Shift locks an axis. Alt bypasses snapping and shows gaps. Select a node, then Alt-hover another to measure it.',
      ) +
      action('reset', 'Reset canvas settings'),
    () =>
      selection +
      (!selected.size
        ? hint(
            'Select one node to edit content and size. Select several to align, pack or distribute them.',
          ) + action('custom', 'Add custom content')
        : '') +
      '<h4>Cards</h4>' +
      toggle('fitContent', 'Fit content on edit', s.fitContent) +
      toggle('quickConnect', 'Add on wire drop', s.quickConnect) +
      number('maxWidth', 'Max fit width', s.maxWidth) +
      number('radius', 'Corner radius', s.radius) +
      '<h4>Layout</h4>' +
      choose('direction', 'Flow direction', s.direction, {
        auto: 'Automatic',
        horizontal: 'Right',
        vertical: 'Down',
      }) +
      number('gap', 'Layer gap', s.gap) +
      number('spacing', 'Node / pack gap', s.spacing) +
      action('layout', 'Auto layout') +
      hint('Drag a handle to resize. Hold Shift to maintain proportions.'),
    () =>
      connection +
      sample +
      lineFields(s) +
      hint('Applies to connections without individual overrides. Double-click a line to customize it.') +
      action('clearStyles', 'Use defaults on every line'),
    () =>
      connection +
      sample +
      toggle('motion', 'Enable animations', s.motion) +
      motionFields(s) +
      hint('Edit a node or connection to set its signal value. System reduced motion is respected.'),
  ][tab]()
  menu.className = 'float studio'
  menu.hidden = false
  menu.style.left = menu.style.top = ''
  menu.innerHTML =
    '<header><b>Canvas settings</b><button type="button" class="a-button ghost" data-do="themes">Themes</button><button type="button" class="a-button ghost" aria-label="Close settings" data-do="close">' +
    icon('X', 16) +
    '</button></header>' +
    '<div class="a-segments" role="group" aria-label="Canvas settings">' +
    tabs
      .map(
        (t, i) =>
          '<button type="button" data-tab="' +
          i +
          '" aria-pressed="' +
          (i === tab) +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div><form class="sheet">' +
    body +
    '</form>'
  menu.querySelector('form').onsubmit = (e) => e.preventDefault()
  window.mountSelects()
  preview(menu, view.flow, s)
  for (const btn of menu.querySelectorAll('[data-tab]'))
    btn.onclick = () => {
      const index = +btn.dataset.tab
      settingsPanel(api, index)
      menu.querySelectorAll('[data-tab]')[index].focus()
    }
  for (const btn of menu.querySelectorAll('[data-do]'))
    btn.onclick = () => {
      const k = btn.dataset.do
      if (k === 'close') return close()
      if (k === 'themes') return api.showThemes()
      const offset = menu.querySelector('.sheet').scrollTop
      if (go(k, n)) {
        settingsPanel(api, tab)
        menu.querySelector('[data-do="' + k + '"]')?.focus({ preventScroll: true })
        menu.querySelector('.sheet').scrollTop = offset
      }
    }
  for (const field of menu.querySelectorAll('input,select')) {
    field.onchange = () => {
      const k = field.name
      if (k === 'appearance') return setTheme(field.value)
      if (!field.checkValidity()) {
        field.reportValidity()
        return
      }
      if (['px', 'py', 'pw', 'ph'].includes(k)) return go(k, n, fieldValue(field))
      change(k, fieldValue(field))
      preview(menu, view.flow, view.prefs)
    }
  }
}
