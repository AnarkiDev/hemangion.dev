import { Flow } from './flow.js'
import { token } from '../src/tokens.js'
import { cortex } from './cortex.js'

const red = token('color-signal')
const white = token('color-text')
const line = parseFloat(token('shape-line'))
const beat = parseFloat(token('motion-standard'))
const turn = Math.PI * 2
const circle = (path, x, y, r) => {
  path.moveTo(x + r, y)
  path.arc(x, y, r, 0, turn)
}

function layers(nodes, edges) {
  const traces = Array.from({ length: 5 }, () => new Path2D())
  const dots = Array.from({ length: 5 }, () => new Path2D())
  for (const e of edges) {
    const { x, y } = e.a.position,
      { x: u, y: v } = e.b.position
    e.cx = (x + u) / 2 - (v - y) * e.bend
    e.cy = (y + v) / 2 + (u - x) * e.bend
    const path = traces[e.tone]
    path.moveTo(x, y)
    if (e.bend) path.quadraticCurveTo(e.cx, e.cy, u, v)
    else path.lineTo(u, v)
  }
  for (const n of nodes) {
    const { x, y } = n.position
    if (n.layer === 2) {
      circle(dots[4], x, y, n.r * 2.7)
      circle(dots[2], x, y, n.r * 1.35)
    }
    const tone =
      n.layer === 2 || (n.layer === 1 && n.index % 5 === 0)
        ? 3
        : n.layer === -1
          ? 0
          : n.layer === 1 || n.index % 7 === 0
            ? 2
            : 1
    circle(dots[tone], x, y, n.r)
  }
  return (ctx, zoom) => {
    const stroke = line / Math.max(0.45, Math.sqrt(zoom))
    function draw(path, color, opacity, width) {
      ctx.globalAlpha = opacity
      if (width) {
        ctx.strokeStyle = color
        ctx.lineWidth = width * stroke
        ctx.stroke(path)
      } else {
        ctx.fillStyle = color
        ctx.fill(path)
      }
    }
    draw(traces[0], red, 0.15, 0.75)
    draw(traces[4], white, 0.23, 0.85)
    draw(traces[1], white, 0.35, 0.7)
    draw(traces[2], red, 0.62, 1.05)
    draw(traces[3], red, 0.94, 1.55)
    draw(dots[4], red, 0.13)
    draw(dots[0], red, 0.8)
    draw(dots[1], white, 0.62)
    draw(dots[2], red, 1)
    draw(dots[3], white, 1)
  }
}

export function mountBrain(host, module, reduced) {
  const { nodes, edges, hubs } = cortex()
  const flow = new Flow(module, nodes, edges)
  const count = document.getElementById('network-count')
  const pause = document.getElementById('pause')
  const reset = document.getElementById('reset')
  count.textContent =
    nodes.length.toLocaleString('en-US') +
    ' neurons · ' +
    edges.length.toLocaleString('en-US') +
    ' synapses'
  const makeLayer = () => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    host.append(canvas)
    return canvas.getContext('2d')
  }
  host.replaceChildren()
  const base = makeLayer(),
    ctx = makeLayer()
  let drawGraph,
    portrait,
    geometryChanged = true
  let width,
    height,
    dpr,
    view,
    dirty = true,
    visible = false,
    raf = 0
  let paused = false,
    last = 0,
    time = 0,
    next = 0,
    wave,
    selected,
    hover,
    sequence = 0
  const playing = () => !paused && !reduced.matches
  const request = () => {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw)
  }
  function transform(target) {
    const z = dpr * view.zoom
    target.setTransform(1, 0, 0, 1, 0, 0)
    target.clearRect(0, 0, target.canvas.width, target.canvas.height)
    target.setTransform(z, 0, 0, z, view.x * dpr, view.y * dpr)
  }
  function change(v, fitted = false) {
    view = v
    dirty = true
    reset.hidden = fitted
    request()
  }
  function fit() {
    const zoom = Math.min(width / 940, height / 690)
    change({ zoom, x: width / 2 - 500 * zoom, y: height / 2 - 348 * zoom }, true)
  }
  function paintBase() {
    if (geometryChanged) {
      drawGraph = layers(nodes, edges)
      geometryChanged = false
    }
    transform(base)
    drawGraph(base, view.zoom)
    dirty = false
  }
  function resize() {
    if (width === host.clientWidth && height === host.clientHeight && dpr === Math.min(devicePixelRatio, 2))
      return
    width = host.clientWidth
    height = host.clientHeight
    dpr = Math.min(devicePixelRatio, 2)
    if (!width || !height) return
    // Redirect the outer axons above and below the cortex on narrow screens.
    const vertical = height > width
    if (portrait !== vertical) {
      portrait = vertical
      for (const n of nodes) {
        if (!n.rest) continue
        const { x, y } = n.rest
        flow.update(n.id, portrait ? { x: 500 + (y - 335) * 1.26, y: 345 + (x - 500) * 0.64 } : n.rest)
      }
      geometryChanged = true
    }
    for (const { canvas } of [base, ctx]) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    fit()
    if (!visible) paintBase()
  }

  // The graph is static between edits. Only the advancing frontier repaints.
  function fire(source, manual) {
    const arrivals = flow.wave(source.id)
    if (manual) {
      selected = source
      host.setAttribute(
        'aria-label',
        'Neuron ' +
          (source.index + 1) +
          ' · ' +
          (arrivals.length + 1) +
          ' neurons reached. Enter fires again. Escape clears selection. End fits the network.',
      )
    }
    wave = { source, start: time, manual, arrivals, first: 0 }
    next = time + beat * (arrivals.at(-1).hop + 1)
    request()
  }
  function impulses() {
    const elapsed = (time - wave.start) / beat
    const { arrivals, source, manual } = wave
    while (wave.first < arrivals.length && arrivals[wave.first].hop < elapsed - 1) wave.first++
    const sparks = new Path2D(),
      tails = new Path2D(),
      halos = new Path2D()
    if (elapsed < 1) circle(halos, source.position.x, source.position.y, 20 * (1 - elapsed))
    if (manual && elapsed < 3) {
      ctx.globalAlpha = 1 - elapsed / 3
      ctx.strokeStyle = red
      ctx.lineWidth = (line * 2) / view.zoom
      ctx.beginPath()
      circle(ctx, source.position.x, source.position.y, (8 + elapsed * 28) / view.zoom)
      ctx.stroke()
    }
    const size = Math.max(1, 1 / Math.sqrt(view.zoom))
    for (let i = wave.first; i < arrivals.length; i++) {
      const { to, edge, hop } = arrivals[i]
      if (hop > elapsed + 1) break
      const e = edges[edge]
      if (hop > 1 && to % (manual ? 3 : 8) && !e.bend) continue
      const reverse = e.a.index === to
      const a = reverse ? e.b.position : e.a.position,
        b = nodes[to].position
      const t = elapsed + 1 - hop
      if (t >= 1) {
        if (nodes[to].layer === 2) circle(halos, b.x, b.y, 14 * size * (2 - t))
        continue
      }
      const u = 1 - t,
        tail = Math.max(0, t - 0.17),
        v = 1 - tail
      const x = u * u * a.x + 2 * t * u * e.cx + t * t * b.x
      const y = u * u * a.y + 2 * t * u * e.cy + t * t * b.y
      tails.moveTo(
        v * v * a.x + 2 * tail * v * e.cx + tail * tail * b.x,
        v * v * a.y + 2 * tail * v * e.cy + tail * tail * b.y,
      )
      tails.lineTo(x, y)
      circle(sparks, x, y, 1.9 * size)
      circle(halos, x, y, 5 * size)
    }
    ctx.globalAlpha = 0.25
    ctx.fillStyle = red
    ctx.fill(halos)
    ctx.globalAlpha = 1
    ctx.strokeStyle = red
    ctx.lineWidth = 2.2 * size
    ctx.stroke(tails)
    ctx.fillStyle = white
    ctx.fill(sparks)
  }
  function highlight(n) {
    const { x, y } = n.position
    const r = Math.max(n.r + 3, 7 / view.zoom)
    ctx.globalAlpha = 1
    ctx.strokeStyle = white
    ctx.lineWidth = line / view.zoom
    ctx.beginPath()
    for (const e of flow.getConnectedEdges(n)) {
      ctx.moveTo(e.a.position.x, e.a.position.y)
      ctx.quadraticCurveTo(e.cx, e.cy, e.b.position.x, e.b.position.y)
    }
    ctx.stroke()
    ctx.beginPath()
    circle(ctx, x, y, r)
    ctx.fillStyle = red
    ctx.fill()
    ctx.stroke()
  }
  function draw(now) {
    raf = 0
    if (!visible || document.hidden) return
    if (dirty) paintBase()
    transform(ctx)
    if (playing()) {
      if (last) time += Math.min(now - last, 50)
      last = now
      if (time >= next) fire(hubs[(sequence++ * 29) % hubs.length], false)
      impulses()
      request()
    }
    if (selected) highlight(selected)
    if (hover && hover !== selected) highlight(hover)
  }
  function motion() {
    last = 0
    pause.hidden = reduced.matches
    pause.textContent = paused ? 'Resume' : 'Pause'
    request()
  }
  pause.onclick = () => {
    paused = !paused
    motion()
  }
  reduced.addEventListener('change', motion)
  document.addEventListener('visibilitychange', motion)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    last = 0
    request()
  }).observe(host)
  new ResizeObserver(resize).observe(host)
  resize()
  motion()

  const defaultLabel = host.getAttribute('aria-label')
  const point = (e) => {
    const rect = host.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  function nearest(at, range = 13) {
    const { x, y } = flow.screenToFlowPosition(at, view)
    const r = range / view.zoom
    let best,
      distance = r * r
    for (const n of flow.getNodesInside({ x: x - r, y: y - r, width: r * 2, height: r * 2 }, true)) {
      const d = (n.position.x - x) ** 2 + (n.position.y - y) ** 2
      if (d < distance) {
        best = n
        distance = d
      }
    }
    return best
  }
  const center = () => ({ x: width / 2, y: height / 2 })
  const zoom = (at, factor) => change(flow.zoomAt(view, at, factor))
  function pan(dx, dy) {
    change({ ...view, x: view.x + dx, y: view.y + dy })
  }
  function clear() {
    selected = hover = null
    host.setAttribute('aria-label', defaultLabel)
    request()
  }
  function restore() {
    clear()
    fit()
    host.focus({ preventScroll: true })
  }
  reset.onclick = restore
  host.ondblclick = restore
  host.onwheel = (e) => {
    if (!e.ctrlKey && document.activeElement !== host) return
    e.preventDefault()
    zoom(point(e), Math.exp(-Math.max(-1, Math.min(1, e.deltaY * 0.002))))
  }
  host.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const unit = parseFloat(token('space-8'))
    switch (e.key) {
      case 'Enter':
      case ' ':
        fire(selected || hover || nearest(center(), 80) || hubs[0], true)
        break
      case 'ArrowRight':
        pan(-unit, 0)
        break
      case 'ArrowLeft':
        pan(unit, 0)
        break
      case 'ArrowUp':
        pan(0, unit)
        break
      case 'ArrowDown':
        pan(0, -unit)
        break
      case '+':
      case '=':
        zoom(center(), 1.25)
        break
      case '-':
        zoom(center(), 0.8)
        break
      case 'Escape':
        clear()
        break
      case '0':
      case 'End':
        restore()
        break
      default:
        return
    }
    e.preventDefault()
  }
  const pointers = new Map()
  let drag
  function pinch() {
    const [a, b] = pointers.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  host.onpointerdown = (e) => {
    if (e.button !== 0) return
    host.focus({ preventScroll: true })
    host.setPointerCapture(e.pointerId)
    const p = point(e)
    pointers.set(e.pointerId, p)
    hover = null
    const node = e.shiftKey ? nearest(p, 18) : null
    drag = pointers.size === 1 ? { start: p, node, moved: false } : null
  }
  host.onpointermove = (e) => {
    const p = point(e)
    if (!pointers.has(e.pointerId)) {
      const n = nearest(p)
      if (n !== hover) {
        hover = n
        request()
      }
      return
    }
    const previous = pointers.get(e.pointerId)
    const from = pointers.size === 2 && pinch()
    pointers.set(e.pointerId, p)
    if (from) {
      const to = pinch()
      pan(to.x - from.x, to.y - from.y)
      if (from.gap && to.gap) zoom(to, to.gap / from.gap)
    } else if (drag) {
      if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 3) return
      const origin = drag.moved ? previous : drag.start
      drag.moved = true
      if (drag.node) {
        flow.update(drag.node.id, flow.screenToFlowPosition(p, view))
        delete drag.node.rest
        geometryChanged = dirty = true
        request()
      } else pan(p.x - origin.x, p.y - origin.y)
    }
  }
  host.onpointerup = (e) => {
    if (drag && !drag.moved) {
      const source = nearest(point(e), 32)
      if (source) fire(source, true)
      else clear()
    }
    pointers.delete(e.pointerId)
    drag = null
  }
  host.onpointercancel = host.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId)
    drag = null
  }
  host.onpointerleave = () => {
    hover = null
    request()
  }
}
