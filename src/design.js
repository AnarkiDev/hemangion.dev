import { token } from './tokens.js'

export const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const paths = { bezier: 'Bézier', straight: 'Straight', step: 'Elbow', smoothstep: 'Rounded elbow' }
export const patterns = { solid: 'Solid', dashed: 'Dashed', dotted: 'Dotted', dashdot: 'Dash & dot' }
export const markers = {
  none: 'None',
  arrow: 'Arrow',
  diamond: 'Diamond',
  dot: 'Circle',
  both: 'Both arrows',
}
export const motions = {
  none: 'Still',
  flow: 'Marching dashes',
  packets: 'Particles',
  pulse: 'Pulse',
  trace: 'Draw & repeat',
  comet: 'Comet',
  data: 'Data stream',
}
export const formats = {
  plain: 'Plain text',
  rich: 'Formatted text',
  checklist: 'Checklist',
  code: 'Code block',
  meter: 'Progress',
  chart: 'Sparkline',
  image: 'Local image',
}
export const defaults = {
  snapNodes: true,
  equal: false,
  guides: true,
  distances: false,
  snap: false,
  grid: 20,
  tolerance: 5,
  dots: true,
  fitContent: false,
  maxWidth: 360,
  radius: parseFloat(token('shape-medium')),
  gap: 126,
  spacing: 84,
  direction: 'auto',
  route: 'bezier',
  pattern: 'solid',
  marker: 'none',
  ink: 'auto',
  color: token('color-signal'),
  weight: 2.2,
  bend: 14,
  animation: 'none',
  speed: 1,
  reverse: false,
  scale: 100,
  stream: 'edge',
  motion: true,
  quickConnect: true,
}
const enumKeys = {
  route: paths,
  pattern: patterns,
  marker: markers,
  ink: { auto: 1, source: 1, custom: 1 },
  animation: motions,
  stream: { edge: 1, source: 1, target: 1 },
  direction: { auto: 1, horizontal: 1, vertical: 1 },
}
export const limits = {
  grid: [2, 160],
  tolerance: [1, 20],
  maxWidth: [168, 1000],
  radius: [0, 48],
  gap: [0, 600],
  spacing: [0, 600],
  weight: [1, 10],
  bend: [0, 120],
  speed: [0.1, 8],
  scale: [1, 1000000],
}
export const colorOK = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
export const signalValue = (v) => (Number.isFinite(v) ? Math.max(-1e9, Math.min(1e9, v)) : 0)
export function normalize(raw, base = defaults) {
  const settings = { ...base }
  if (!raw) return settings
  for (const key of Object.keys(defaults)) {
    const v = raw[key]
    if (typeof v !== typeof defaults[key]) continue
    if (enumKeys[key] && !Object.hasOwn(enumKeys[key], v)) continue
    if (limits[key] && !(v >= limits[key][0] && v <= limits[key][1])) continue
    if (key === 'color' && !colorOK(v)) continue
    settings[key] = v
  }
  return settings
}
export function activity(data) {
  if (data.format === 'checklist') {
    const rows = data.description.split('\n').filter((t) => t.trim())
    return rows.length ? (100 * rows.filter((t) => /^\[x\]/i.test(t)).length) / rows.length : 0
  }
  return signalValue(data.value)
}
export function contentMarkup(n, flow) {
  const { description: text, format, value, series } = n.data
  if (format === 'rich')
    return (
      '<small>' +
      esc(text)
        .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
        .replace(/\x60([^\x60\n]+)\x60/g, '<code>$1</code>')
        .replace(/\*([^*\n]+)\*/g, '<i>$1</i>') +
      '</small>'
    )
  if (format === 'checklist')
    return (
      '<div class="tasks">' +
      text
        .split('\n')
        .map((line, i) => {
          const done = /^\[x\]/i.test(line)
          return line.trim()
            ? `<label class="a-choice"><input type="checkbox" data-task="${i}" ${done ? 'checked' : ''}><span>${esc(line.replace(/^\[[x ]\]\s*/i, ''))}</span></label>`
            : ''
        })
        .join('') +
      '</div>'
    )
  if (format === 'code') return '<pre>' + esc(text) + '</pre>'
  let body = '<small>' + esc(text) + '</small>'
  if (format === 'image') {
    const img = n.data.image
    if (
      img &&
      typeof img.src === 'string' &&
      img.src.length <= 800000 &&
      /^data:image\/(?:webp|png|jpeg);base64,[a-zA-Z0-9+\/=]+$/.test(img.src) &&
      Number.isInteger(img.width) &&
      Number.isInteger(img.height) &&
      img.width > 0 &&
      img.width <= 1024 &&
      img.height > 0 &&
      img.height <= 1024
    )
      body +=
        '<img class="illustration" draggable="false" alt="" width="' +
        img.width +
        '" height="' +
        img.height +
        '" src="' +
        img.src +
        '">'
  }
  if (format === 'meter') {
    const v = Math.max(0, Math.min(100, signalValue(value)))
    body += '<div class="meter"><progress max="100" value="' + v + '"></progress>' + v + '%</div>'
  }
  if (format === 'chart') {
    const a = String(series ?? '')
      .split(/[\s,]+/)
      .filter(Boolean)
      .slice(0, 128)
      .map((v) => signalValue(+v))
    const heights = flow.trend(a)
    if (a.length >= 2)
      body +=
        '<svg aria-label="Trend" class="spark" viewBox="0 0 200 44" preserveAspectRatio="none"><polyline points="' +
        a.map((v, i) => (200 * i) / (a.length - 1) + ',' + heights[i]).join(' ') +
        '"/></svg>'
  }
  return body
}

export function paintLine(flow, line, prefs, source, target, edge, allow = true) {
  const s = edge.design ? normalize(edge.design, prefs) : prefs
  const path = line.path
  const color =
    s.ink === 'custom'
      ? s.color
      : s.ink === 'source'
        ? colorOK(source.data.accent)
          ? source.data.accent
          : 'var(--editor-accent, var(--color-signal))'
        : ''
  const animation = allow && s.motion ? s.animation : 'none'
  let duration = 1.6 / s.speed,
    weight = s.weight,
    reverse = s.reverse,
    packet = 5
  if (animation === 'data') {
    const v =
      s.stream === 'edge'
        ? signalValue(edge.data?.value ?? 50)
        : activity(s.stream === 'source' ? source.data : target.data)
    const result = flow.signal(v, s.scale, s.speed, weight)
    duration = result[0]
    weight = result[1]
    packet = result[2]
    if (result[3] < 0) reverse = !reverse
  }
  const motion = duration ? animation : 'none'
  const signature = [color, weight, s.marker, s.pattern, motion, duration, reverse, packet].join('|')
  if (line.signature !== signature) {
    line.signature = signature
    path.style.cssText =
      (color ? '--ink:' + color + ';' : '') +
      '--weight:' +
      weight +
      ';--duration:' +
      duration +
      's;--direction:' +
      (reverse ? 'reverse' : 'normal') +
      ';--packet:' +
      packet
    path.dataset.pattern = s.pattern
    path.dataset.motion = motion
    const end = s.marker === 'both' ? 'arrow' : s.marker
    if (end === 'none') path.removeAttribute('marker-end')
    else path.setAttribute('marker-end', 'url(#tip-' + end + ')')
    if (s.marker === 'both') path.setAttribute('marker-start', 'url(#tip-arrow)')
    else path.removeAttribute('marker-start')
    if (motion === 'trace' || motion === 'comet') path.setAttribute('pathLength', '100')
    else path.removeAttribute('pathLength')
  }
  line.route = Object.hasOwn(paths, edge.type) ? edge.type : s.route
  line.bend = s.bend
  return animation !== 'none'
}

// Each axis owns its own guide. Animate opacity only, so the position stays
// exactly on the snapped edge and the line never slides across the canvas.
export class Rulers {
  constructor(view) {
    this.view = view
    this.layer = document.querySelector('#rulers')
    this.lines = new Map()
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)')
    this.frame = 0
  }
  clear() {
    if (!this.lines.size) return
    this.begin()
    this.end()
  }
  begin() {
    ++this.frame
    this.dpr = window.devicePixelRatio || 1
  }
  discard(key, line) {
    line.fade?.cancel()
    line.el.remove()
    this.lines.delete(key)
  }
  end() {
    for (const [key, line] of this.lines) {
      if (line.frame === this.frame || line.leaving) continue
      if (!line.fade || this.view.reduceMotion || this.reduced.matches) {
        this.discard(key, line)
      } else {
        line.leaving = true
        line.fade.reverse()
      }
    }
  }
  draw(role, x, y, x2, y2, label) {
    const v = this.view.v
    const px = this.dpr
    const left = Math.round((v.x + Math.min(x, x2) * v.zoom) * px) / px
    const top = Math.round((v.y + Math.min(y, y2) * v.zoom) * px) / px
    const width = Math.max(1, Math.round(Math.abs(x2 - x) * v.zoom * px) / px)
    const height = Math.max(1, Math.round(Math.abs(y2 - y) * v.zoom * px) / px)
    // Cross-fade different alignments. Keep a single element while the
    // endpoints extend, or when a fading alignment is reacquired.
    const key = label ? role : role + ':' + (role === 'x' ? left : top)
    let line = this.lines.get(key)
    if (!line) {
      const el = document.createElement('div')
      el.className = label ? 'measure' : 'guide'
      el.dataset.role = role
      this.layer.appendChild(el)
      line = { el }
      this.lines.set(key, line)
      if (!this.view.reduceMotion && !this.reduced.matches) {
        const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: parseFloat(token('motion-fast')),
          easing: token('motion-ease'),
          fill: 'both',
        })
        line.fade = fade
        fade.onfinish = () => {
          if (line.leaving && this.lines.get(key) === line) this.discard(key, line)
        }
      }
    } else if (line.leaving) {
      line.leaving = false
      line.fade.reverse()
    }
    line.frame = this.frame
    const el = line.el
    if (line.left !== left || line.top !== top || line.width !== width || line.height !== height) {
      line.left = left
      line.top = top
      line.width = width
      line.height = height
      const position = 'translate3d(' + left + 'px,' + top + 'px,0)'
      if (!label) {
        el.style.transform = position + ' scale(' + width + ',' + height + ')'
      } else {
        el.style.transform = position
        el.style.width = width + 'px'
        el.style.height = height + 'px'
      }
    }
    if (label && el.dataset.label !== label) {
      el.dataset.label = label
      el.textContent = label
    }
  }
  pair(a, b) {
    const [x, y, r, d] = this.view.flow.distance(a, b)
    this.begin()
    if (x !== r) this.draw('pair-x', x, y, r, y, String(Math.round(Math.abs(r - x))))
    if (y !== d) this.draw('pair-y', r, y, r, d, String(Math.round(Math.abs(d - y))))
    if (x === r && y === d) this.draw('overlap', x, y, x, y, '0')
    this.end()
  }
  show(out, guides, measure, resize) {
    this.begin()
    const [x, y, w, h] = out
    for (let i = 0; guides && i < 2; i++) {
      const n = this.view.flow.nodes[out[5 + 2 * i]],
        mark = out[4 + 2 * i]
      if (!n) continue
      if (i === 0)
        this.draw(
          'x',
          mark,
          Math.min(n.position.y, y) - 10,
          mark,
          Math.max(n.position.y + n.height, y + h) + 10,
        )
      else
        this.draw(
          'y',
          Math.min(n.position.x, x) - 10,
          mark,
          Math.max(n.position.x + n.width, x + w) + 10,
          mark,
        )
    }
    for (let i = 8; i < 20; i += 3) {
      if (!measure && !(out[24] & (i < 14 ? 1 : 2))) continue
      const start = out[i],
        end = out[i + 1],
        pos = out[i + 2]
      if (start === end) continue
      const label = String(Math.round(end - start))
      if (i < 14) this.draw(i, start, pos, end, pos, label)
      else this.draw(i, pos, start, pos, end, label)
    }
    if (resize)
      this.draw(
        'size',
        x + w / 2,
        y + h + 16 / this.view.v.zoom,
        x + w / 2,
        y + h + 16 / this.view.v.zoom,
        Math.round(w) + ' × ' + Math.round(h),
      )
    this.end()
  }
}
