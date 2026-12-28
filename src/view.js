import { types } from './catalog.js'
import { glyph, icon } from './icons.js'
export const $ = (s) => document.querySelector(s)
import { defaults, colorOK, paintLine, contentMarkup, esc } from './design.js'
export { esc }
const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
  .map(
    (dir) =>
      '<span class="handle ' + dir + (dir === 'se' ? ' grip' : '') + '" data-side="' + dir + '"></span>',
  )
  .join('')
export function tile(type, symbol) {
  const [name] = types[type]
  return `<span class="tile">${glyph(name, symbol)}</span>`
}
const pos = (x, y) => `left:${x}px;top:${y}px`
export function port(n, output, label, vertical = false) {
  const offset =
    n.type === 'condition' && output ? (label === 'Yes' ? -0.18 : label === 'No' ? 0.18 : 0) : 0
  if (vertical)
    return { x: n.position.x + n.width * (0.5 + offset), y: n.position.y + (output ? n.height : 0) }
  return { x: n.position.x + (output ? n.width : 0), y: n.position.y + n.height * (0.5 + offset) }
}

export class View {
  demo = document.documentElement.hasAttribute('data-demo')
  prefs = defaults
  selected = new Set()
  cards = new Map()
  edge = null
  lines = new Map()
  miniLayer = document.createElement('canvas')
  miniDirty = true
  resize() {
    const canvas = $('#canvas')
    this.width = canvas.clientWidth
    this.height = canvas.clientHeight
    this.top = canvas.getBoundingClientRect().top
  }
  v = { x: 0, y: 0, zoom: 1 }
  constructor(flow) {
    this.flow = flow
    this.resize()
    this.miniLayer.width = 400
    this.miniLayer.height = 232
  }
  fit() {
    this.resize()
    const { width, height } = this
    if (this.demo && this.flow.nodes.length) {
      this.v = this.flow.fitView(width, height, 16, 0.025, 1.15)
      this.transform()
      return
    }
    const small = width <= 680
    const inset = small ? 0 : 64
    this.v = this.flow.nodes.length
      ? this.flow.fitView(width - inset, height - (small ? 110 : 80), small ? 18 : 54, 0.025, 1.15)
      : { x: width / 2, y: height / 2, zoom: 1 }
    this.v.x += inset
    this.v.y += small ? 55 : 40
    this.transform()
  }
  throttleMotion() {
    if (!this.animating) return
    if (!this.resume) $('#connections').classList.add('paused')
    clearTimeout(this.resume)
    this.resume = setTimeout(() => {
      this.resume = null
      $('#connections').classList.remove('paused')
    }, 120)
  }
  transform() {
    const { x, y, zoom } = this.v
    $('#world').style.transform = `translate(${x}px,${y}px) scale(${zoom})`
    const percent = Math.round(zoom * 100) + '%'
    if ($('#percent').textContent !== percent) $('#percent').textContent = percent
    let gap = this.prefs.grid * zoom
    while (gap < 12) gap *= 2
    $('#canvas').style.backgroundSize = `${gap}px ${gap}px`
    $('#canvas').style.backgroundPosition = `${x - gap / 2}px ${y - gap / 2}px`
    if (this.flow.nodes.length > 60) this.draw(true)
    else this.minimap()
  }
  zoom(factor, center = { x: $('#canvas').clientWidth / 2, y: $('#canvas').clientHeight / 2 }) {
    this.v = this.flow.zoomAt(this.v, center, factor)
    this.transform()
  }
  minimap() {
    if ($('#mini').hidden || innerWidth <= 680) return
    const { x, y, zoom } = this.v,
      b = this.flow.getNodesBounds()
    const width = this.width / zoom,
      height = this.height / zoom
    const tx = -x / zoom,
      ty = -y / zoom
    const left = Math.min(tx, b.x),
      top = Math.min(ty, b.y)
    const w = Math.max(tx + width, b.x + b.width) - left,
      h = Math.max(ty + height, b.y + b.height) - top
    const s = Math.min(180 / w, 96 / h),
      dx = 100 - (left + w / 2) * s,
      dy = 58 - (top + h / 2) * s
    this.mini = { x: dx, y: dy, zoom: s }
    const c = $('#mini canvas').getContext('2d')
    c.setTransform(2, 0, 0, 2, 0, 0)
    c.clearRect(0, 0, 200, 116)
    c.fillStyle = this.colors.bg
    c.strokeStyle = this.colors.line
    c.beginPath()
    c.roundRect(tx * s + dx, ty * s + dy, width * s, height * s, 2)
    c.fill()
    c.stroke()
    // Cache the graph bitmap in graph-relative coordinates. Pan and zoom
    // change the viewport outline and destination rectangle only.
    const nodes = this.flow.nodes
    if (!nodes.length) return
    const scale = Math.min(180 / b.width, 96 / b.height)
    if (this.miniDirty || this.miniScale !== scale || this.miniNight !== this.dark) {
      this.miniScale = scale
      this.miniNight = this.dark
      this.miniDirty = false
      const layer = this.miniLayer.getContext('2d')
      layer.setTransform(2, 0, 0, 2, 0, 0)
      layer.clearRect(0, 0, 200, 116)
      layer.globalAlpha = this.dark ? 0.88 : 0.55
      let lastType
      for (const n of nodes) {
        if (n.type !== lastType) {
          layer.fillStyle = n.type === 'trigger' ? this.colors.signal : this.colors.fg
          lastType = n.type
        }
        const x = (n.position.x - b.x) * scale,
          y = (n.position.y - b.y) * scale
        if (nodes.length < 100) {
          layer.beginPath()
          layer.roundRect(x, y, n.width * scale, n.height * scale, 2)
          layer.fill()
        } else layer.fillRect(x, y, Math.max(1, n.width * scale), Math.max(1, n.height * scale))
      }
    }
    c.drawImage(this.miniLayer, dx + b.x * s, dy + b.y * s, (200 * s) / scale, (116 * s) / scale)
  }
  overview(viewportOnly) {
    // At low zoom, rasterize once with a margin for panning. A bounded
    // backing store avoids a canvas the size of the graph at full resolution.
    const bitmap = $('#overview')
    const { x, y, zoom } = this.v
    const bounds = this.flow.getNodesBounds()
    const l = Math.max(bounds.x, -x / zoom),
      t = Math.max(bounds.y, -y / zoom)
    const r = Math.min(bounds.x + bounds.width, (this.width - x) / zoom)
    const b = Math.min(bounds.y + bounds.height, (this.height - y) / zoom)
    let cached = this.raster
    if (
      !viewportOnly ||
      !cached ||
      cached.nodes !== this.flow.nodes ||
      l < cached.l ||
      t < cached.t ||
      r > cached.r ||
      b > cached.b ||
      zoom > cached.zoom * 1.35 ||
      zoom < cached.zoom * 0.65
    ) {
      const marginX = (this.width * 0.4) / zoom,
        marginY = (this.height * 0.4) / zoom
      const left = Math.max(l - marginX, bounds.x),
        top = Math.max(t - marginY, bounds.y)
      const right = Math.min(r + marginX, bounds.x + bounds.width)
      const bottom = Math.min(b + marginY, bounds.y + bounds.height)
      const scale = Math.min(
        zoom * Math.min(2, devicePixelRatio),
        4096 / (right - left),
        3072 / (bottom - top),
      )
      bitmap.width = Math.ceil((right - left) * scale)
      bitmap.height = Math.ceil((bottom - top) * scale)
      const c = bitmap.getContext('2d')
      c.setTransform(scale, 0, 0, scale, -left * scale, -top * scale)
      c.strokeStyle = this.colors.line
      c.lineWidth = 1 / zoom
      c.beginPath()
      for (const e of this.flow.edges) {
        const a = port(this.byId(e.source), true, e.sourceHandle, this.vertical)
        const dest = port(this.byId(e.target), false, null, this.vertical)
        if (
          (a.x < left && dest.x < left) ||
          (a.x > right && dest.x > right) ||
          (a.y < top && dest.y < top) ||
          (a.y > bottom && dest.y > bottom)
        )
          continue
        c.moveTo(a.x, a.y)
        c.lineTo(dest.x, dest.y)
      }
      c.stroke()
      let last
      for (const n of this.flow.nodes) {
        if (
          n.position.x > right ||
          n.position.y > bottom ||
          n.position.x + n.width < left ||
          n.position.y + n.height < top
        )
          continue
        const color = this.selected.has(n.id)
          ? this.colors.selection
          : n.type === 'trigger'
            ? this.colors.signal
            : this.colors.fg
        if (last !== color) {
          last = color
          c.fillStyle = color
        }
        c.fillRect(n.position.x, n.position.y, n.width, n.height)
      }
      this.raster = cached = { nodes: this.flow.nodes, l: left, t: top, r: right, b: bottom, zoom, scale }
    }
    bitmap.style.transform = `translate(${x + cached.l * zoom}px,${y + cached.t * zoom}px) scale(${zoom / cached.scale})`
    this.minimap()
  }
  byId(id) {
    return this.flow.nodes[this.flow.ids.get(id)]
  }
  handles(el, selected) {
    if (selected && !el.hasHandles) {
      el.insertAdjacentHTML('beforeend', handles)
      el.hasHandles = true
    }
  }
  syncSelection() {
    for (const [id, el] of this.cards) {
      const active = this.selected.has(id)
      el.classList.toggle('selected', active)
      this.handles(el, active)
    }
    for (const [id, line] of this.lines) line.path.classList.toggle('chosen', id === this.edge)
  }
  syncLine(edge, large, moving = false) {
    const a = port(this.byId(edge.source), true, edge.sourceHandle || edge.label, this.vertical)
    const b = port(this.byId(edge.target), false, null, this.vertical)
    let line = this.lines.get(edge.id)
    if (!line) {
      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      const path = hit.cloneNode()
      hit.setAttribute('class', 'hit')
      hit.dataset.edge = edge.id
      path.setAttribute('class', 'edge')
      $('#connections g').append(hit, path)
      line = { hit, path }
      this.lines.set(edge.id, line)
    }
    if (!moving) {
      line.allowed = this.animating < 120
      if (this.customLines || edge.design) {
        if (
          paintLine(
            this.flow,
            line,
            this.prefs,
            this.byId(edge.source),
            this.byId(edge.target),
            edge,
            this.animating < 120,
          )
        )
          this.animating++
      } else if (line.signature) {
        paintLine(this.flow, line, defaults, this.byId(edge.source), this.byId(edge.target), edge, false)
        line.signature = null
      }
    }
    const path = this.flow.path(a, b, line.signature ? line.route : edge.type, this.vertical, line.bend)
    if (line.d !== path) {
      line.d = path
      line.hit.setAttribute('d', path)
      line.path.setAttribute('d', path)
    }
    line.path.classList.toggle('chosen', this.edge === edge.id)
    const insert = !large && (this.vertical ? b.y - a.y : b.x - a.x) > 52
    if (!edge.label && !insert) {
      line.button?.remove()
      line.button = null
      return
    }
    if (!line.button || line.label !== edge.label) {
      const previous = line.button
      const btn = document.createElement('button')
      line.button = btn
      line.label = edge.label
      if (edge.label) {
        btn.className =
          'a-button secondary badge ' + (edge.label === 'Yes' ? 'yes' : edge.label === 'No' ? 'no' : '')
        btn.dataset.edit = edge.id
        btn.textContent = edge.label
      } else {
        btn.className = 'a-button secondary insert'
        btn.dataset.insert = edge.id
        btn.setAttribute('aria-label', 'Insert node')
        btn.innerHTML = icon('Plus', 14)
      }
      if (previous) previous.replaceWith(btn)
      else $('#labels').append(btn)
    }
    const place = pos((a.x + b.x) / 2, (a.y + b.y) / 2)
    if (line.button.place !== place) {
      line.button.place = place
      line.button.style.cssText = place
    }
  }
  // The pointer is captured on the card, so keep it mounted until release.
  moveCards(origins, edges) {
    for (const { id } of origins) {
      const n = this.byId(id),
        el = this.cards.get(id)
      if (el) this.position(el, n)
    }
    for (const e of edges) this.syncLine(e, this.flow.nodes.length > 60, true)
    this.miniDirty = true
    if (this.flow.nodes.length <= 60) this.minimap()
  }
  position(el, n) {
    if (el.left !== n.position.x || el.top !== n.position.y) {
      el.left = n.position.x
      el.top = n.position.y
      el.style.transform = 'translate(' + el.left + 'px,' + el.top + 'px)'
    }
    if (el.w !== n.width || el.h !== n.height) {
      el.w = n.width
      el.h = n.height
      el.style.width = n.width + 'px'
      el.style.height = n.height + 'px'
    }
  }
  renderCard(el, n, measuring = false) {
    const { label, description, format, value, series, accent, compact } = n.data
    const hash = JSON.stringify([
      label,
      description,
      n.type,
      this.vertical,
      format,
      value,
      series,
      accent,
      compact,
      n.data.symbol,
      n.data.preview,
    ])
    if (hash === el.key && n.data.image === el.image) return
    el.image = n.data.image
    el.key = hash
    el.style.setProperty('--card-ink', colorOK(accent) ? accent : '')
    el.toggleAttribute('data-tint', colorOK(accent))
    el.toggleAttribute('data-custom', (!!format && format !== 'plain') || n.type === 'custom')
    el.toggleAttribute('data-compact', !!compact)
    const handle = (out, branch = '') =>
      `<button class="a-button secondary port ${out ? 'out' : 'in'}" aria-label="${branch || (out ? 'Output' : 'Input')}" data-branch="${branch}" style="${this.vertical ? 'left' : 'top'}:${branch === 'Yes' ? 32 : branch === 'No' ? 68 : 50}%"></button>`
    const ports =
      n.type === 'note'
        ? ''
        : (n.type === 'trigger' ? '' : handle(false)) +
          (n.type === 'condition' ? handle(true, 'Yes') + handle(true, 'No') : handle(true))
    const inner =
      (n.type !== 'note' && !compact ? tile(n.type, this.demo && n.data.symbol) : '') +
      '<strong>' +
      esc(label) +
      '</strong>' +
      contentMarkup(n, this.flow)
    el.innerHTML =
      '<div class="body">' +
      inner +
      '</div>' +
      (measuring
        ? ''
        : '<button class="a-button ghost more" aria-label="Node menu">' +
          icon('Ellipsis', 19) +
          '</button>' +
          ports)
    if (this.demo && n.data.preview && !measuring && (!format || format === 'plain'))
      window.frameElement?.preview?.(el.firstElementChild, n.data.preview)
    el.hasHandles = false
  }
  fitContent(nodes, widthOnly = false) {
    // Batch the two intrinsic layout passes, even for multiple selected cards.
    const host = document.createElement('div')
    host.className = 'probe'
    for (const n of nodes) {
      const el = host.appendChild(document.createElement('article'))
      el.className = 'node a-card ' + n.type
      this.renderCard(el, n, true)
    }
    document.body.append(host)
    const size = this.flow.wasm.px_content
    const widths = nodes.map((n, i) =>
      widthOnly ? n.width : size(host.children[i].getBoundingClientRect().width, this.prefs.maxWidth, 168),
    )
    widths.forEach((w, i) => (host.children[i].style.width = w + 'px'))
    const heights = nodes.map((n, i) => size(host.children[i].getBoundingClientRect().height, 1000000, 110))
    host.remove()
    nodes.forEach((n, i) => this.flow.update(n.id, n.position, widths[i], heights[i]))
  }
  draw(viewportOnly = false) {
    const { flow } = this,
      { x, y, zoom } = this.v
    const large = flow.nodes.length > 60
    const nodes = large
      ? flow.getNodesInside(
          { x: -x / zoom, y: -y / zoom, width: this.width / zoom, height: this.height / zoom },
          true,
          zoom < 0.4 ? 451 : undefined,
        )
      : flow.nodes
    const overview = nodes.length > 450 && zoom < 0.4
    $('#overview').hidden = !overview
    $('#world').hidden = overview
    if (overview) {
      this.invalidated = true
      this.overview(viewportOnly)
      return
    }
    if (this.raster) {
      this.raster = null
      $('#overview').width = 0
    }
    if (
      viewportOnly &&
      !this.invalidated &&
      nodes.length === this.cards.size &&
      nodes.every((n) => this.cards.has(n.id))
    ) {
      this.minimap()
      return
    }
    this.invalidated = false
    const keep = new Set(nodes.map((n) => n.id))
    for (const [id, card] of this.cards)
      if (!keep.has(id)) {
        card.remove()
        this.cards.delete(id)
      }
    const visibleEdges = large ? new Set() : flow.edges
    for (const n of nodes) {
      if (large) for (const edge of flow.getConnectedEdges(n)) visibleEdges.add(edge)
      let el = this.cards.get(n.id)
      if (!el) {
        el = document.createElement('article')
        el.tabIndex = 0
        el.dataset.id = n.id
        $('#cards').append(el)
        this.cards.set(n.id, el)
      }
      const classes = 'node a-card ' + n.type + (this.selected.has(n.id) ? ' selected' : '')
      if (el.className !== classes) el.className = classes
      this.position(el, n)
      this.renderCard(el, n)
      this.handles(el, this.selected.has(n.id))
    }
    this.animating = 0
    const s = this.prefs
    this.customLines =
      s.route !== 'bezier' ||
      s.marker !== 'none' ||
      s.ink !== 'auto' ||
      s.pattern !== 'solid' ||
      s.weight !== 2.2 ||
      s.animation !== 'none' ||
      s.bend !== 14
    const visibleIds = new Set()
    for (const edge of visibleEdges) {
      visibleIds.add(edge.id)
      this.syncLine(edge, large)
    }
    for (const [id, line] of this.lines) {
      if (visibleIds.has(id)) continue
      line.path.remove()
      line.hit.remove()
      line.button?.remove()
      this.lines.delete(id)
    }
    this.minimap()
  }
}
