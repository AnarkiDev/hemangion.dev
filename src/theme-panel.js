import { action, choose, toggle, ink } from './settings.js'
import { esc } from './design.js'
import { icon } from './icons.js'
import { mode, variant } from './theme.js'
import { roles, patterns, uniqueName, colorValue, encodeTheme, decodeTheme } from './theme-library.js'

const options = { system: 'System', light: 'Light', dark: 'Dark' }
const nextId = () => 'user-' + crypto.randomUUID()
// Anarki workspace preview, using the same node / path colors as the live view.
const sample = `<svg class="line-preview" viewBox="0 0 320 76" aria-hidden="true">
  <path class="edge" d="M92 38 C154 38 162 19 222 19 M92 38 C154 38 162 57 222 57"/>
  <rect x="14" y="17" width="78" height="42" rx="6"/>
  <rect x="222" y="5" width="84" height="28" rx="6"/>
  <rect x="222" y="43" width="84" height="28" rx="6"/>
  <path class="preview-text" d="M42 38h34 M235 19h53 M235 57h35"/>
  <circle cx="92" cy="38" r="4"/><circle cx="222" cy="19" r="4"/><circle cx="222" cy="57" r="4"/>
  <circle class="preview-accent" cx="30" cy="38" r="6"/>
</svg>`
const groups = [
  ['Canvas', ['canvas', 'grid', 'guide', 'selection']],
  ['Nodes', ['node', 'border', 'port', 'accent']],
  ['Connections', ['edge', 'label']],
]

// A transaction lives only while the panel is open. Previewing a preset,
// changing scheme or importing a file never touches a saved flow.
export function themePanel(menu, themes, close, toast) {
  let selected = themes.active(),
    choice = mode(),
    draft = structuredClone(themes.all()[selected])
  let frame = 0,
    generation = 0,
    copy = false,
    confirming = false
  const get = (selector) => menu.querySelector(selector)
  const field = (name) => get('[name="' + name + '"]')
  const custom = () => themes.isCustom(selected)
  const variantName = () => variant(choice)
  const preview = () => themes.preview(draft, choice)
  const colorField = (role, value) => `<div class="theme-color">
    ${ink(role, roles[role], value)}
    <label class="a-field"><span>Hex</span><input aria-label="${roles[role]} hex" name="${role}Hex" maxlength="7" spellcheck="false" autocomplete="off" value="${value}" required pattern="#[a-fA-F0-9]{6}"></label>
  </div>`
  function status(message) {
    const notice = get('[role=status]')
    notice.hidden = !message
    notice.textContent = message
  }
  function updateButtons() {
    const save = get('[type=submit]')
    save.textContent = copy ? 'Save theme' : custom() ? 'Save changes' : 'Apply theme'
    get('[data-do=duplicate]').hidden = copy
    get('[data-do=duplicate]').textContent = custom() ? 'Duplicate' : 'New theme'
    get('[data-do=delete]').hidden = copy || !custom()
    get('[data-do=delete]').textContent = confirming ? 'Confirm delete' : 'Delete theme'
  }
  function makeCopy(name) {
    if (copy) return
    copy = true
    confirming = false
    draft.name = uniqueName(name ?? draft.name + ' copy', themes.all())
    field('themeName').value = draft.name
    updateButtons()
  }
  function changed(repaint = true) {
    confirming = false
    if (!custom() && !copy) makeCopy()
    updateButtons()
    status('')
    if (repaint && !frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        preview()
      })
  }
  function render(focus) {
    const open = Array.from(menu.querySelectorAll('details'), (el) => el.open)
    generation++
    confirming = false
    const values = preview()
    const palettes = Object.fromEntries(Object.entries(themes.all()).map(([id, t]) => [id, esc(t.name)]))
    const title = variantName() === 'light' ? 'Light' : 'Dark'
    menu.className = 'float studio theme-panel'
    menu.style.top = menu.style.left = ''
    menu.hidden = false
    menu.innerHTML = `
      <header><b>Editor themes</b><button type="button" class="a-button ghost" data-do="duplicate">New theme</button><button type="button" class="a-button ghost" data-do="close" aria-label="Close themes">${icon('X')}</button></header>
      ${sample}
      <form class="sheet" id="theme-form">
        ${choose('themePreset', 'Theme', selected, palettes)}
        <div class="a-segments" role="group" aria-label="Appearance">${Object.entries(options)
          .map(
            ([k, label]) =>
              `<button type="button" data-mode="${k}" aria-pressed="${choice === k}">${label}</button>`,
          )
          .join('')}</div>
        <p class="hint">${title} palette · Both palettes save in this browser.</p>
        <label class="a-field">Theme name<input name="themeName" autocomplete="off" value="${esc(draft.name)}" maxlength="64" required></label>
        <div class="a-accordion">
          ${groups
            .map(
              (
                [title, keys],
                i,
              ) => `<details class="a-details" ${i === 0 ? 'open' : ''}><summary>${title}</summary><div class="theme-fields">
            ${i === 0 ? choose('pattern', 'Grid pattern', draft.pattern, patterns) : ''}
            ${keys.map((k) => colorField(k, values[k])).join('')}
          </div></details>`,
            )
            .join('')}
          <details class="a-details"><summary>Display preferences</summary>
            ${toggle('signalTools', 'Signal toolbars', draft.signalTools)}
            ${toggle('monochrome', 'Monochrome icons', draft.monochrome)}
            ${toggle('reduceMotion', 'Reduce motion', draft.reduceMotion)}
            <p class="hint">System reduced motion always takes priority. The workflow grid switch controls visibility.</p>
          </details>
        </div>
        ${action('resetPalette', 'Reset ' + title.toLowerCase() + ' palette')}
        ${action('delete', 'Delete theme')}
        <div class="split">${action('import', 'Import JSON')}${action('export', 'Export JSON')}</div>
        <label class="a-field" hidden>Import theme<input type="file" name="themeFile" accept=".json,application/json"></label>
      </form>
      <div class="a-notice" role="status" hidden></div>
      <div class="split">
        <button type="button" class="a-button ghost" data-do="reset">Reset</button>
        <button type="submit" class="a-button primary" form="theme-form">Apply theme</button>
      </div>`
    if (open.length) menu.querySelectorAll('details').forEach((el, i) => (el.open = open[i]))
    window.mountSelects()
    updateButtons()
    const form = get('form')
    function valid() {
      const name = draft.name.trim()
      if (
        !name ||
        Object.entries(themes.all()).some(
          ([id, t]) => (id !== selected || copy) && t.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        status('Choose a unique theme name.')
        field('themeName').focus()
        return false
      }
      return form.reportValidity()
    }
    form.oninput = (e) => {
      const { name, value, checked } = e.target
      if (name === 'themePreset' || name === 'themeFile') return
      if (name === 'themeName') {
        if (!custom()) makeCopy(value)
        draft.name = value
        field(name).value = value
      } else if (name === 'pattern') draft.pattern = value
      else if (name === 'monochrome' || name === 'reduceMotion' || name === 'signalTools')
        draft[name] = checked
      else {
        const role = name.replace(/Hex$/, '')
        if (!Object.hasOwn(roles, role)) return
        const hex = field(role + 'Hex')
        const normalized = value.startsWith('#') ? value : '#' + value
        if (!colorValue(normalized)) {
          hex.setAttribute('aria-invalid', 'true')
          return
        }
        hex.removeAttribute('aria-invalid')
        hex.value = normalized
        field(role).value = normalized
        draft[variantName()][role] = normalized.toLowerCase()
      }
      changed(name !== 'themeName')
    }
    form.addEventListener(
      'invalid',
      (e) => {
        const details = e.target.closest('details')
        if (details) details.open = true
        status(
          e.target.name.endsWith('Hex')
            ? 'Use six hexadecimal digits for the color.'
            : 'Enter a theme name.',
        )
      },
      true,
    )
    field('themePreset').onchange = (e) => {
      selected = e.target.value
      copy = false
      draft = structuredClone(themes.all()[selected])
      render('.a-select-trigger')
    }
    for (const button of menu.querySelectorAll('[data-mode]'))
      button.onclick = () => {
        choice = button.dataset.mode
        render('[data-mode="' + choice + '"]')
      }
    form.onsubmit = (e) => {
      e.preventDefault()
      if (!valid()) return
      try {
        draft.name = draft.name.trim()
        themes.save(copy ? nextId() : selected, draft, choice)
      } catch {
        status('Could not save in this browser. Export the theme to keep it.')
        return
      }
      close()
      toast('Theme applied · ' + draft.name)
    }
    field('themeFile').onchange = async (e) => {
      const file = e.target.files[0],
        opening = generation
      if (!file) return
      e.target.value = ''
      try {
        if (file.size > 65536) throw Error()
        const incoming = decodeTheme(await file.text())
        if (generation !== opening) return
        draft = incoming
        copy = true
        draft.name = uniqueName(draft.name, themes.all())
        render('[name=themeName]')
        status('Imported preview. Save theme to keep it.')
      } catch {
        if (generation === opening) status('Invalid theme file. Choose an exported Hemangion theme.')
      }
    }
    for (const button of menu.querySelectorAll('[data-do]'))
      button.onclick = () => {
        const k = button.dataset.do
        if (k === 'close') return close()
        if (k === 'reset') {
          copy = false
          selected = themes.active()
          choice = mode()
          draft = structuredClone(themes.all()[selected])
          render('.a-select-trigger')
        } else if (k === 'resetPalette') {
          draft[variantName()] = {}
          changed(false)
          render('.a-select-trigger')
        } else if (k === 'duplicate') {
          makeCopy()
          field('themeName').focus()
          field('themeName').select()
        } else if (k === 'delete') {
          if (!confirming) {
            confirming = true
            updateButtons()
            status('Delete “' + themes.all()[selected].name + '” from this browser?')
            return
          }
          try {
            themes.remove(selected)
          } catch {
            status('Could not update saved themes.')
            return
          }
          close()
          toast('Theme deleted')
        } else if (k === 'import') field('themeFile').click()
        else if (k === 'export' && valid()) {
          const link = document.createElement('a')
          link.href = URL.createObjectURL(new Blob([encodeTheme(draft)], { type: 'application/json' }))
          link.download = draft.name.replace(/[^\p{L}\p{N} _-]/gu, '_') + '.theme.json'
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        }
      }
    ;(get(focus) || field('themePreset')).focus({ preventScroll: true })
  }
  const systemChanged = () => render('[data-mode=system]')
  document.addEventListener('editor-scheme-change', systemChanged)
  render('.a-select-trigger')
  return () => {
    generation++
    document.removeEventListener('editor-scheme-change', systemChanged)
    cancelAnimationFrame(frame)
    themes.cancel()
  }
}
