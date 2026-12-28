// Theme files are data only. Keep the schema separate from workflow files and
// resolve missing values from the installed kit on the device displaying them.
export const roles = {
  accent: 'Accent',
  canvas: 'Canvas',
  grid: 'Grid',
  node: 'Node fill',
  border: 'Node border',
  edge: 'Connections',
  port: 'Ports',
  guide: 'Snap guides',
  selection: 'Selection',
  label: 'Edge labels',
}
export const patterns = { dots: 'Dots', lines: 'Lines', cross: 'Crosses', none: 'Hidden' }
export const colorValue = (value) => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)
export const themeKey = 'hemangion.themes.v1'
export const modeKey = 'hemangion.theme'
export const scheme = (value, night) => (value === 'system' ? (night ? 'dark' : 'light') : value)
export function makeTheme(name, light = {}, dark = {}, extras = {}) {
  return {
    name,
    light,
    dark,
    pattern: 'dots',
    reduceMotion: false,
    monochrome: false,
    signalTools: false,
    ...extras,
  }
}

function cleanTheme(raw) {
  if (
    !raw ||
    typeof raw.name !== 'string' ||
    !raw.name.trim() ||
    raw.name.length > 64 ||
    !Object.hasOwn(patterns, raw.pattern) ||
    typeof raw.reduceMotion !== 'boolean' ||
    typeof raw.monochrome !== 'boolean' ||
    typeof raw.signalTools !== 'boolean'
  )
    throw Error('Invalid editor theme settings.')
  const result = makeTheme(
    raw.name.trim(),
    {},
    {},
    {
      pattern: raw.pattern,
      reduceMotion: raw.reduceMotion,
      monochrome: raw.monochrome,
      signalTools: raw.signalTools,
    },
  )
  for (const key of ['light', 'dark']) {
    const colors = raw[key]
    if (!colors || typeof colors !== 'object' || Array.isArray(colors)) throw Error('Missing theme colors.')
    for (const [role, value] of Object.entries(colors)) {
      if (!Object.hasOwn(roles, role) || !colorValue(value)) throw Error('Invalid theme color.')
      result[key][role] = value.toLowerCase()
    }
  }
  return result
}
export function encodeTheme(theme) {
  return JSON.stringify({ format: 'hemangion-theme', version: 1, theme: cleanTheme(theme) }, null, 2)
}
export function decodeTheme(text) {
  const file = JSON.parse(text)
  if (file?.format !== 'hemangion-theme' || file.version !== 1) throw Error('Unsupported theme file.')
  return cleanTheme(file.theme)
}

export function readLibrary() {
  const state = { active: 'anarki', custom: {} }
  try {
    const data = JSON.parse(localStorage.getItem(themeKey))
    if (typeof data?.active === 'string') state.active = data.active
    for (const [id, value] of Object.entries(data?.custom || {})) {
      if (!/^user-[a-f0-9-]{36}$/.test(id)) continue
      try {
        state.custom[id] = cleanTheme(value)
      } catch {
        /* An invalid entry cannot hide other themes. */
      }
    }
  } catch {
    /* Private browsing can block storage. */
  }
  return state
}
export function uniqueName(base, items) {
  const taken = new Set(Object.values(items).map((t) => t.name.toLowerCase()))
  let candidate = base.slice(0, 64)
  for (let i = 2; taken.has(candidate.toLowerCase()); i++) {
    const suffix = ' ' + i
    candidate = base.slice(0, 64 - suffix.length) + suffix
  }
  return candidate
}

// Choose readable text for arbitrary user backgrounds in linear sRGB.
export function contrast(a, b) {
  function luminance(hex) {
    const c = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722
  }
  const x = luminance(a),
    y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
