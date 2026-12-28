import { token } from './tokens.js'
import { icon } from './icons.js'
import { contrast, makeTheme, modeKey, themeKey, scheme, readLibrary, roles } from './theme-library.js'

const preference = matchMedia('(prefers-color-scheme: dark)')
const root = document.documentElement
export const mode = () => root.dataset.theme || 'system'
export const variant = (value) => scheme(value, preference.matches)
const ink = token('color-ink'),
  paper = token('color-text'),
  signal = token('color-signal')
const gray = token('color-control')
function foreground(color) {
  return contrast(color, ink) > contrast(color, paper) ? ink : paper
}

const builtins = {
  anarki: makeTheme('Anarki'),
  graphite: makeTheme(
    'Graphite',
    { canvas: token('color-muted'), grid: gray, border: ink, edge: ink },
    { canvas: token('color-surface'), node: token('color-raised'), border: gray },
    { pattern: 'cross' },
  ),
  signal: makeTheme(
    'Signal',
    { edge: signal, port: signal, border: ink },
    { edge: signal, port: signal, border: paper },
    { pattern: 'lines', signalTools: true },
  ),
  mono: makeTheme(
    'Monochrome',
    ...[ink, paper].map((fg) => ({
      accent: fg,
      border: fg,
      guide: fg,
      edge: fg,
      selection: fg,
      port: fg,
    })),
    { pattern: 'none', monochrome: true },
  ),
  contrast: makeTheme(
    'High contrast',
    { border: ink, edge: ink, port: ink, selection: ink },
    { border: paper, edge: paper, port: paper, selection: paper },
    { pattern: 'none', reduceMotion: true },
  ),
}

const texture = document.createElement('canvas')
texture.width = texture.height = parseFloat(token('space-5')) * 2
const ctx = texture.getContext('2d', { willReadFrequently: true })
const gridColors = {}
function defaultGrid(night) {
  // forms.css uses color-mix on light surfaces. Resolve it once per scheme.
  if (!gridColors[night]) {
    ctx.fillStyle = token('color-line', document.body)
    ctx.fillRect(0, 0, 1, 1)
    gridColors[night] =
      '#' +
      Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('')
  }
  return gridColors[night]
}
function gridImage(pattern, color) {
  if (pattern === 'none') return 'none'
  const center = texture.width / 2
  const arm = pattern === 'lines' ? center : parseFloat(token('space-1')) * 2
  ctx.clearRect(0, 0, texture.width, texture.height)
  ctx.fillStyle = color
  ctx.beginPath()
  if (pattern === 'dots') {
    ctx.arc(center, center, parseFloat(token('shape-focus')), 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.strokeStyle = color
    ctx.lineWidth = parseFloat(token('shape-focus'))
    ctx.moveTo(center - arm, center)
    ctx.lineTo(center + arm, center)
    ctx.moveTo(center, center - arm)
    ctx.lineTo(center, center + arm)
    ctx.stroke()
  }
  return 'url(' + texture.toDataURL() + ')'
}

export function initTheme(view) {
  const button = document.querySelector('#theme')
  const body = document.body
  const toolbars = document.querySelectorAll('body > header,.tools,.zoom')
  let library = view.demo ? { active: 'anarki', custom: {} } : readLibrary(),
    preview = null,
    lastGrid,
    lastBitmap
  const all = () => ({ ...builtins, ...library.custom })
  const active = () => (Object.hasOwn(all(), library.active) ? library.active : 'anarki')
  const current = () => all()[active()]
  const setMode = (value) => {
    if (value === 'dark' || value === 'light') root.dataset.theme = value
    else delete root.dataset.theme
  }
  function refresh() {
    const profile = preview?.theme ?? current()
    const which = variant(preview?.mode ?? mode())
    const night = which === 'dark'
    body.classList.toggle('a-form-black', night)
    body.classList.toggle('a-form-white', !night)
    const canvas = night ? ink : paper,
      fg = night ? paper : ink,
      grid = defaultGrid(night)
    const base = {
      canvas,
      grid,
      node: canvas,
      border: grid,
      edge: gray,
      port: gray,
      selection: signal,
      guide: signal,
      accent: signal,
      label: fg,
    }
    const palette = profile[which]
    const c = { ...base, ...palette }
    const set = (name, value) => body.style.setProperty('--editor-' + name, value ?? '')
    for (const role of Object.keys(roles)) set(role, palette[role])
    for (const name of ['node', 'label', 'accent', 'guide', 'canvas'])
      set(name + '-text', palette[name] ? foreground(c[name]) : null)
    for (const toolbar of toolbars) toolbar.classList.toggle('a-form-red', profile.signalTools)
    body.toggleAttribute('data-monochrome', profile.monochrome)
    body.toggleAttribute('data-quiet', profile.reduceMotion)
    view.reduceMotion = profile.reduceMotion
    const signature = profile.pattern + c.grid
    if (signature !== lastGrid) {
      body.style.setProperty('--grid-image', gridImage(profile.pattern, c.grid))
      lastGrid = signature
    }
    if (view.dark !== night || !button.firstChild) {
      button.innerHTML = icon(night ? 'Sun' : 'Moon')
      button.title = night ? 'Switch to light mode' : 'Switch to dark mode'
      button.setAttribute('aria-label', button.title)
    }
    const select = document.querySelector('#appearance')
    if (select) {
      select.value = mode()
      select.refreshChoice?.()
    }
    const bitmapKey = [night, c.canvas, c.edge, c.selection, c.accent].join()
    if (lastBitmap === bitmapKey) return c
    lastBitmap = bitmapKey
    view.colors = {
      bg: c.canvas,
      fg: foreground(c.canvas),
      line: c.edge,
      signal: c.accent,
      selection: c.selection,
    }
    view.dark = night
    view.miniDirty = true
    // CSS recolors the mounted graph. Only cached bitmaps need a new draw.
    if (view.flow.nodes.length) {
      if (!document.querySelector('#overview').hidden) view.overview(false)
      else view.minimap()
    }
    return c
  }
  if (view.demo) {
    refresh()
    return
  }
  function apply(value) {
    setMode(value)
    try {
      if (mode() === 'system' && localStorage.getItem('plexus.theme') === null)
        localStorage.removeItem(modeKey)
      else localStorage.setItem(modeKey, mode())
    } catch {
      /* Appearance still works for the current page. */
    }
    refresh()
  }
  preference.addEventListener('change', () => {
    if ((preview?.mode ?? mode()) === 'system') {
      refresh()
      if (preview) document.dispatchEvent(new Event('editor-scheme-change'))
    }
  })
  window.addEventListener('storage', (e) => {
    if (e.key !== modeKey && e.key !== themeKey && e.key !== null) return
    if (e.key === modeKey || e.key === null) setMode(e.newValue)
    if (e.key === themeKey || e.key === null) library = readLibrary()
    if (!preview) refresh()
  })
  button.onclick = () => apply(variant(mode()) === 'dark' ? 'light' : 'dark')
  refresh()
  function commit(next, value) {
    localStorage.setItem(themeKey, JSON.stringify(next))
    library = next
    preview = null
    apply(value)
  }
  return {
    apply,
    all,
    active,
    isCustom: (id) => Object.hasOwn(library.custom, id),
    preview(theme, value) {
      preview = { theme, mode: value }
      return refresh()
    },
    cancel() {
      if (preview) {
        preview = null
        refresh()
      }
    },
    save(id, theme, value) {
      const custom = { ...library.custom }
      if (!Object.hasOwn(builtins, id)) custom[id] = theme
      commit({ active: id, custom }, value)
    },
    remove(id) {
      const custom = { ...library.custom }
      delete custom[id]
      commit({ active: id === active() ? 'anarki' : active(), custom }, mode())
    },
  }
}
