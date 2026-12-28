import results from '../bench/results.json'
import { mountBrain } from './brain.js'
import { examples } from './examples.js'
import { gallery, mountEditor } from './graph.js'
import { loadEngine } from './flow.js'
const $ = (id) => document.getElementById(id)
const agent = document.querySelector('[data-copy-agent]')
const prompt = $('agent-prompt')
prompt.textContent = `Read https://hemangion.dev/docs/ and inspect the app's workflow data and editor.
In the package that renders the flow, run:
npm install https://hemangion.dev
For a pinned dependency, use the versioned package URL from the guide instead. Import { Flow, loadEngine } from 'hemangion'. Preserve existing node and edge IDs, data, custom content, routes and saved layouts. Use flow.update for moves and flow.setGraph for topology edits. Only run flow.layout on acyclic graphs without a saved layout. If embedding the editor, serve the package's editor folder on the same origin. Verify keyboard interaction, links, pan, zoom and persistence.`
const status = $('copy-status')
const label = agent.querySelector('.a-wide')
let restoreAgent
agent.onclick = async () => {
  try {
    await navigator.clipboard.writeText(prompt.textContent)
  } catch {
    $('copy-dialog').showModal()
    window.getSelection().selectAllChildren(prompt)
    return
  }
  clearTimeout(restoreAgent)
  label.textContent = 'Copied'
  const notice = document.createElement('span')
  notice.className = 'a-notice'
  notice.textContent = 'Agent instructions copied'
  status.replaceChildren(notice)
  restoreAgent = setTimeout(() => {
    label.textContent = 'Agent instructions'
    status.replaceChildren()
  }, 2000)
}

// Hemograph composition and reveal motion, ported from the installed template.
function fit() {
  const h = document.querySelector('h1')
  if (!h?.offsetWidth) return
  h.style.transform =
    'scaleX(' +
    (h.parentNode.clientWidth - 2 * parseFloat(getComputedStyle(h.parentNode).paddingLeft)) /
      (h.offsetWidth * 1.014) +
    ')'
}
document.fonts.ready.then(fit)
window.addEventListener('resize', fit)
fit()
function group(id, names, select, icons = [], initial = 0) {
  const buttons = names.map((name, i) => {
    const b = document.createElement('button')
    b.textContent = name
    b.setAttribute('aria-pressed', 'false')
    if (icons[i])
      b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 22 22" aria-hidden="true">' + icons[i] + '</svg>')
    b.onclick = () => {
      buttons.forEach((el) => el.setAttribute('aria-pressed', el === b))
      select(i)
    }
    $(id).append(b)
    return b
  })
  buttons[initial].setAttribute('aria-pressed', 'true')
}
$('expand').onclick = () => {
  const full = $('charts').classList.toggle('large')
  for (const other of document.querySelectorAll('header, .hero, #engine, #benchmarks, footer'))
    other.inert = full
  $('expand').focus({ preventScroll: true })
  $('expand').setAttribute('aria-expanded', String(full))
  $('expand').setAttribute('aria-label', full ? 'Close expanded graph' : 'Expand graph')
  $('expand')
    .querySelector('path')
    .setAttribute('d', full ? 'M3 3l14 14M3 17L17 3' : 'M2 8V2h6m4 0h6v6m0 4v6h-6m-4 0H2v-6')
}
document.addEventListener('pointerdown', (e) => {
  if (!$('performance').contains(e.target)) $('performance').open = false
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('performance').open) {
    $('performance').open = false
    return
  }
  if (e.key === 'Escape' && $('charts').classList.contains('large')) $('expand').click()
})
const scores = $('scores')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let inView = false,
  animationFrame
const decimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function burst(origin, kind = 'number') {
  const finale = kind === 'finale'
  const impact = kind === 'bar'
  const count = finale ? (innerWidth < 600 ? 90 : 180) : impact ? 22 : innerWidth < 600 ? 32 : 70
  const radius = finale
    ? Math.min(innerWidth * 0.42, 590)
    : impact
      ? Math.min(innerWidth * 0.1, 125)
      : Math.min(innerWidth * 0.21, 390)
  const fragment = document.createDocumentFragment()
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('i')
    // Keep the big hit visible even at the right edge of the chart.
    const angle = finale && i % 4 ? Math.PI * (0.5 + Math.random()) : Math.random() * Math.PI * 2
    const reach = radius * (0.36 + 0.7 * Math.random())
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach * 0.61 - 0.0714 * x
    const size = 2 + Math.random() * radius * 0.022
    dot.style.width = size + 'px'
    const flight = dot.animate(
      [
        { transform: 'translate(0,0) scale(.5)', opacity: 0 },
        { opacity: 1, offset: 0.06 },
        {
          transform: 'translate(' + x * 0.82 + 'px,' + y * 0.82 + 'px)',
          opacity: 0.95,
          offset: 0.48,
        },
        {
          transform: 'translate(' + x + 'px,' + (y + radius * 0.12) + 'px) scale(.15)',
          opacity: 0,
        },
      ],
      {
        duration: finale
          ? 780 + Math.random() * 690
          : impact
            ? 320 + Math.random() * 300
            : 720 + Math.random() * 540,
        easing: 'cubic-bezier(.16,.5,.38,1)',
      },
    )
    flight.onfinish = () => dot.remove()
    fragment.append(dot)
  }
  origin.append(fragment)
}

function reveal(quick = false) {
  cancelAnimationFrame(animationFrame)
  if (reduced.matches) return
  const stats = [...scores.querySelectorAll('.metric')]
  const duration = quick ? 700 : 1750
  const start = performance.now()
  let delay = quick ? 0 : 280
  const counters = []
  const bars = scores.querySelectorAll('.track div')
  bars.forEach((bar, i) => {
    bar.getAnimations().forEach((animation) => animation.cancel())
    bar.replaceChildren()
    const finale = bar.parentElement.classList.contains('primary')
    const travel = (quick ? [240, 350, 550] : [550, 810, 1240])[i]
    const recoil = finale ? 420 : quick ? 160 : 290
    const counter = bar.parentElement.previousElementSibling.querySelector('[data-duration-us]')
    if (!counter) return
    const durationUs = Number(counter.dataset.durationUs)
    // Accelerate into the exact timing endpoint, then absorb the hit vertically.
    const run = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: travel,
      delay,
      fill: 'both',
      easing: 'cubic-bezier(.42,.12,.76,.48)',
    })
    delay += travel + recoil
    // Read the same eased progress that drives scaleX, including the stagger.
    counters.push(() => {
      const progress = run.effect.getComputedTiming().progress ?? 0
      const text = decimal.format(durationUs * progress)
      if (counter.textContent !== text) counter.textContent = text
      if (progress < 1) return true
      run.cancel()
      impact()
      return false
    })
    function impact() {
      if (!bar.isConnected || reduced.matches || !inView) return
      bar.animate(
        [
          { transform: finale ? 'scaleY(2.6)' : 'scaleY(1.6)', offset: 0 },
          { transform: 'scaleY(.75)', offset: 0.28 },
          { transform: 'scaleY(1.14)', offset: 0.58 },
          { transform: 'scaleY(1)' },
        ],
        { duration: recoil, easing: 'ease-out' },
      )
      const tip = document.createElement('span')
      tip.className = 'impact'
      tip.setAttribute('aria-hidden', 'true')
      bar.append(tip)
      burst(tip, finale ? 'finale' : 'bar')
      setTimeout(() => tip.remove(), finale ? 1550 : 700)
    }
  })
  const targets = stats.map((stat) => stat.querySelector('[data-ratio]'))
  const fired = new Set()
  function tick(now) {
    const t = (now - start) / duration
    targets.forEach((target, i) => {
      if (!target) return
      const p = Math.max(0, Math.min(1, t - i * 0.12))
      const label = decimal.format(Number(target.dataset.ratio) * (1 - (1 - p) ** 2))
      if (target.textContent !== label) target.textContent = label
      if (!quick && p >= 0.72 && !fired.has(i)) {
        fired.add(i)
        burst(stats[i].querySelector('.impact'))
      }
    })
    for (let i = counters.length - 1; i >= 0; i--) {
      if (!counters[i]()) counters.splice(i, 1)
    }
    if (t < 1.12 || counters.length) animationFrame = requestAnimationFrame(tick)
  }
  tick(start)
}

const workloads = [...new Set(results.system.map((row) => row.nodes))]
const actions = [
  'Visible nodes',
  'Outgoers',
  'Incomers',
  'Incident edges',
  'Project',
  'Bézier path',
  'Layered layout',
]
let workload = workloads.indexOf(10000),
  action = 0
$('machine').textContent = results.info.cpu + ', Node ' + results.info.node
$('download').href = URL.createObjectURL(
  new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' }),
)

function compare() {
  const size = workloads[workload]
  const row = results.system.find((r) => r.name === actions[action] && r.nodes === size)
  $('configuration').textContent =
    'Recorded · ' +
    size.toLocaleString('en-US') +
    ' nodes · ' +
    (row?.edges?.toLocaleString('en-US') ?? '—') +
    ' edges · ' +
    actions[action] +
    ' · Lower times are better'
  cancelAnimationFrame(animationFrame)
  $('ratios').innerHTML = [
    ['medianUs', 'Median'],
    ['p90Us', '90th percentile'],
  ]
    .map(([key, title]) => {
      const ratio = row?.xyflow?.[key] / row?.blood?.[key]
      const ok = Number.isFinite(ratio) && ratio > 0
      const label = title + ' · xyflow time / Hemangion time'
      const value = ok ? decimal.format(ratio) + '×' : 'No result'
      const digits = ok ? '<span data-ratio="' + ratio + '">' + decimal.format(ratio) + '</span>×' : 'N/A'
      return `<div class="metric" role="img" aria-label="${label}: ${value}">
      <strong class="${ratio >= 1000 ? 'wide' : ''}">${digits}<span class="impact"></span></strong>
      <span>${label}</span></div>`
    })
    .join('')
  const rows = [
    ['xyflow', row?.xyflow?.medianUs],
    ['Hemangion', row?.blood?.medianUs],
  ]
  const max = Math.max(...rows.map(([, time]) => time ?? 0)) || 1
  $('bars').innerHTML = rows
    .map(
      ([name, time], i) =>
        `<div class="row"><b>${name}</b><span>${time == null ? 'No recorded result' : `<span data-fps data-duration-us="${time}">${decimal.format(time)}</span> µs`}</span></div>
      <div class="track ${i ? 'primary' : ''}"><div style="width:${(100 * (time ?? 0)) / max}%"></div></div>`,
    )
    .join('')
  if (inView) reveal(true)
}
new IntersectionObserver(
  ([entry]) => {
    if (entry.intersectionRatio >= 0.18 && !inView) {
      inView = true
      reveal()
    } else if (!entry.isIntersecting && inView) {
      inView = false
      compare()
    }
  },
  { threshold: [0, 0.18] },
).observe(scores)
reduced.addEventListener('change', compare)
group(
  'load',
  workloads.map((n) => (n < 1000 ? String(n) : n / 1000 + 'k')),
  (i) => {
    workload = i
    compare()
  },
  [],
  workload,
)
group('action', actions, (i) => {
  action = i
  compare()
})
compare()

async function start() {
  const hosts = [$('plot'), $('stage')]
  for (const host of hosts) host.textContent = 'Loading flow engine…'
  function failure(host) {
    host.textContent = 'Could not load the Blood engine. '
    const retry = document.createElement('a')
    retry.href = location.href
    retry.textContent = 'Reload to retry'
    host.append(retry)
  }
  let module
  try {
    module = await loadEngine()
  } catch {
    hosts.forEach(failure)
    return
  }
  mountEditor($('plot'), module, 'Interactive Hemangion workflow', setupEditor, failure)
  const startBrain = () => {
    try {
      mountBrain($('stage'), module, reduced)
    } catch (error) {
      console.error(error)
      failure($('stage'))
    }
  }
  if (location.hash === '#engine' || !window.requestIdleCallback) startBrain()
  else window.requestIdleCallback(startBrain, { timeout: 500 })
  function setupEditor(editor, win, frame) {
    const show = gallery(editor, win, frame, reduced)
    let selected = examples[0]
    const counts = [0, 9, 25, 61, 121, 241]
    group(
      'ranges',
      counts.map((n) => (n ? String(n) : 'Demo')),
      (i) => show(selected, counts[i]),
    )
    group(
      'types',
      examples.map((example) => example.name),
      (i) => {
        selected = examples[i]
        const ranges = $('ranges').children
        ranges[0].hidden = selected.steps.length === 9
        ranges[ranges[0].hidden ? 1 : 0].click()
      },
      [
        '<path d="M10 2l2.4 6.6L19 11l-6.6 2.4L10 20l-2.4-6.6L1 11l6.6-2.4Z M18 1v6m-3-3h6"/>',
        '<path d="M8 2h6v5H8zM1 15h6v5H1zM15 15h6v5h-6zM11 7v4M4 15v-4h14v4"/>',
        '<rect x="2" y="4" width="18" height="14" rx="2"/><path d="M9 8l5 3-5 3z"/>',
        '<path d="M2 4h18l-7 8v6l-4 2v-8z"/>',
      ],
    )
    show(selected, 0)
  }
}
start()
