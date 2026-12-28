import { test, expect } from '@playwright/test'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'

const kit = path.join(
  path.dirname(createRequire(import.meta.url).resolve('@anarkidev/design/package.json')),
  'kit/public',
)
const site = '/hemangion.html'
const demo = (page) => page.frameLocator('#plot iframe')
// Sample visible pixels so interaction checks also catch blank layers.
const pixels = (layer) =>
  layer.evaluate((canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let sum = 0
    for (let i = 3; i < data.length; i += 4) sum = (Math.imul(sum, 31) + data[i]) >>> 0
    return sum
  })
const fonts = (page) =>
  page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Archivo')))
const visual = async (page, selectors) =>
  page.evaluate(
    (selectors) =>
      Object.fromEntries(
        Object.entries(selectors).map(([key, selector]) => {
          const css = getComputedStyle(document.querySelector(selector))
          const props = [
            'fontFamily',
            'fontSize',
            'fontWeight',
            'lineHeight',
            'color',
            'backgroundColor',
            'paddingLeft',
            'paddingRight',
            'gap',
            'borderRadius',
            'minHeight',
          ]
          if (key === 'plot' || key === 'stage' || key === 'header') props.push('width', 'height')
          return [key, Object.fromEntries(props.map((prop) => [prop, css[prop]]))]
        }),
      ),
    selectors,
  )
const website = {
  header: 'header',
  wordmark: 'h1',
  intro: '.intro',
  hero: '.hero',
  plot: '#plot',
  panel: '#benchmarks',
  heading: '#bench-title',
  stage: '#stage',
  footer: 'footer',
}
const editor = {
  action: '#run',
  select: '.a-select-trigger',
  field: 'input[type=number]',
  choice: '.a-choice',
  segments: '.a-segments',
}
const settings = {
  select: '.a-select-trigger',
  field: '#workspace input',
  choice: '.a-choice',
  segments: '.a-segments',
}

test.beforeEach(async ({ page }) => {
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
})
test.afterEach(async ({ page }) => expect(page.errors).toEqual([]))

for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1440, 900],
]) {
  test('Anarki reference, website, editor and controls at ' + width, async ({ page }) => {
    await mkdir('artifacts', { recursive: true })
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
    await page.setViewportSize({ width, height })
    const shot = async (name) => {
      await expect.poll(() => fonts(page)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.screenshot({ path: 'artifacts/' + name + '-' + width + '.png', fullPage: true })
    }
    // Render package templates under a test-only origin with their own assets.
    await page.route('http://reference.test/**', async (route) => {
      const file = path.resolve(kit, '.' + new URL(route.request().url()).pathname)
      if (!file.startsWith(kit + path.sep)) return route.abort()
      await route.fulfill({ path: file })
    })
    await page.goto('http://reference.test/hemograph.html')
    await fonts(page)
    const reference = await visual(page, website)
    await page.goto('http://reference.test/settings.html')
    await page.locator('.a-select-trigger').waitFor()
    await fonts(page)
    const controls = await visual(page, settings)
    // Render the kit's compact agent action with the template styles. The guide
    // site's own stylesheet overrides all button gaps for its documentation UI.
    const guide = await readFile(path.join(kit, 'index.html'), 'utf8')
    await page.locator('header').evaluate((header, html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      header.replaceWith(doc.querySelector('#copy-agent').closest('header'))
    }, guide)
    controls.action = (await visual(page, { action: '#copy-agent' })).action
    await page.goto(site)
    await expect(page.locator('#stage canvas')).toHaveCount(2)
    await expect(page.locator('#network-count')).toHaveText(/4,096 neurons · 1[0-9],[0-9]{3} synapses/)
    await expect(page.locator('#stage iframe, #stage .node, #markets')).toHaveCount(0)
    expect(await pixels(page.locator('#stage canvas').first())).not.toBe(0)
    await expect(demo(page).locator('.node')).toHaveCount(13)
    await expect(page.locator('#actual')).toHaveText('13')
    await expect(demo(page).locator('.node').first()).toBeVisible()
    await demo(page)
      .locator('body')
      .evaluate(() => document.fonts.ready.then(() => true))
    await shot('website')
    const rendered = await visual(page, website)
    // The full-bleed mesh and taller gallery are intentional geometry changes.
    const expected = structuredClone(reference)
    expected.stage.width = width + 'px'
    const stageHeight = Math.max(340, Math.min(height * 0.88, width * 0.74))
    const plotHeight =
      width < height ? height * 0.72 : Math.min(height * 0.84, Math.max(height * 0.6, width * 0.6))
    for (const [region, target] of [
      ['stage', stageHeight],
      ['plot', plotHeight],
    ]) {
      expect(Math.abs(parseFloat(rendered[region].height) - target)).toBeLessThan(0.1)
      expected[region].height = rendered[region].height
    }
    expect(rendered).toEqual(expected)
    const gap = await page.evaluate(
      () =>
        document.querySelector('.engineTools').getBoundingClientRect().top -
        document.querySelector('.intro').getBoundingClientRect().bottom,
    )
    expect(gap).toBe(16)
    await expect(page.getByRole('heading', { name: 'Workflow gallery' })).toBeVisible()
    await expect(page.locator('#gallery-title')).toHaveCSS('font-size', reference.heading.fontSize)
    await page.getByRole('button', { name: 'AI media' }).click()
    await demo(page)
      .locator('img.illustration')
      .evaluateAll((imgs) => Promise.all(imgs.map((el) => el.decode())))
    await expect(demo(page).locator('video')).toHaveCount(2)
    await page.locator('#charts').screenshot({ path: 'artifacts/media-' + width + '.png' })
    for (const tab of await page.locator('#types button').all()) {
      await tab.click()
      const clipped = await demo(page)
        .locator('.node .body')
        .evaluateAll((bodies) =>
          bodies
            .filter((b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1)
            .map((b) => b.textContent),
        )
      expect(clipped).toEqual([])
    }
    for (const selector of ['h1', '.intro', '#charts .tools', '#engine', '.caption', '.metrics strong']) {
      for (const rect of await page
        .locator(selector)
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right)))
        expect(rect).toBeLessThanOrEqual(width + 1)
    }
    await page.getByRole('link', { name: 'Open editor' }).click()
    await expect(page.locator('.node')).toHaveCount(6)
    await shot('editor')
    await page.click('#theme')
    await shot('dark')
    await page.click('#settings')
    await shot('settings')
    const actual = await visual(page, editor)
    expect(actual).toEqual(controls)
    const menu = page.locator('#menu')
    expect(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await writeFile(
      'artifacts/metrics-' + width + '.json',
      JSON.stringify({ width, height, reference, rendered, controls, actual }, null, 2),
    )
  })
}
test('expand, keyboard navigation, Escape, motion and graph reset', async ({ page }) => {
  await page.goto(site)
  await page.getByRole('button', { name: 'Sales' }).click()
  const range = page.getByRole('button', { name: '121', exact: true })
  await range.focus()
  await page.keyboard.press('Space')
  await expect(page.locator('#actual')).toHaveText('121')
  const expand = page.locator('#expand')
  await expand.focus()
  await page.keyboard.press('Enter')
  await expect(expand).toHaveAttribute('aria-expanded', 'true')
  await expect(expand).toHaveCSS('outline-style', 'solid')
  await page.locator('#performance summary').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#performance')).not.toHaveAttribute('open', '')
  await expect(expand).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(expand).toBeFocused()
  await expect(expand).toHaveAttribute('aria-expanded', 'false')
  await expect(range).toHaveAttribute('aria-pressed', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto')
  const stage = page.locator('#stage')
  const base = stage.locator('canvas').first()
  await stage.scrollIntoViewIfNeeded()
  await stage.focus()
  const before = await pixels(base)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('=')
  await expect(page.locator('#reset')).toBeVisible()
  await expect.poll(() => pixels(base)).not.toBe(before)
  await page.click('#reset')
  await expect(stage).toBeFocused()
  await expect(page.locator('#reset')).toBeHidden()
  await expect.poll(() => pixels(base)).toBe(before)
})
test('real recorded values, unavailable comparisons, source download and inverse focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(site)
  const data = JSON.parse(await readFile('bench/results.json', 'utf8'))
  await page.getByRole('link', { name: 'See benchmarks' }).click()
  const project = page.getByRole('button', { name: 'Project', exact: true })
  await project.focus()
  await page.keyboard.press('Enter')
  await expect(project).toHaveCSS('outline-color', 'rgb(12, 12, 12)')
  const row = data.system.find((r) => r.nodes === 10000 && r.name === 'Project')
  await expect(page.locator('#ratios strong').first()).toHaveText(row.ratio.toFixed(2) + '×')
  await page.getByRole('button', { name: 'Layered layout' }).click()
  await expect(page.locator('#bars')).toContainText('No recorded result')
  await expect(page.locator('#ratios strong').first()).toHaveText('N/A')
  await page.getByRole('button', { name: '100k', exact: true }).click()
  await expect(page.locator('#configuration')).toContainText('100,000 nodes')
  await page.locator('.method summary').click()
  const download = page.waitForEvent('download')
  await page.click('#download')
  expect(JSON.parse(await readFile(await (await download).path(), 'utf8'))).toEqual(data)
})
test('editor switches, disabled controls, dropdown keys, focus return and persistence', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#undo')).toBeDisabled()
  const run = page.locator('#run')
  await run.hover()
  await expect(run).toHaveCSS('background-color', 'rgb(53, 53, 53)')
  await page.locator('#settings').focus()
  await page.keyboard.press('Enter')
  const combo = page.getByRole('combobox', { name: 'Appearance' })
  for (const name of ['Canvas', 'Nodes', 'Lines', 'Motion']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
  }
  await expect(combo).toBeFocused()
  await expect(combo).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('ArrowDown')
  await expect(combo).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(combo).toHaveText('System')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(combo).toHaveText('Light')
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await expect(combo).toHaveAttribute('aria-expanded', 'false')
  const grid = page.getByRole('switch', { name: 'Dot grid' })
  await expect(grid).toBeFocused()
  await page.keyboard.press('Space')
  await expect(grid).not.toBeChecked()
  await page.getByRole('button', { name: 'Reset canvas settings' }).click()
  await expect(grid).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(page.locator('#settings')).toBeFocused()
  await page.click('#note')
  await page.locator('header .a-link.home').click()
  await page.getByRole('link', { name: 'Open editor' }).click()
  await expect(page.locator('.node')).toHaveCount(7)
})
test('engine load error leaves a retry and working results', async ({ page }) => {
  await page.route('**/hemangion.wasm', (route) => route.abort())
  await page.goto(site)
  await expect(page.locator('#plot')).toContainText('Could not load')
  await expect(page.locator('#ratios')).toContainText('Median')
  await page.unroute('**/hemangion.wasm')
  await page.locator('#plot a').click()
  await expect(demo(page).locator('.node')).toHaveCount(13)
})

test('all workloads, largest ratios, motion stop and responsive zoom', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(site)
  await page.locator('#load button').last().click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const action of await page.locator('#action button').all()) {
    await action.click()
    await expect(action).toHaveAttribute('aria-pressed', 'true')
    expect(
      await page.locator('#ratios').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1)
    expect(await page.locator('#scores').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  }
  for (const [size, edges] of [
    [9, 10],
    [25, 37],
    [61, 102],
    [121, 198],
    [241, 409],
  ]) {
    await page
      .locator('#ranges')
      .getByRole('button', { name: String(size), exact: true })
      .click()
    await expect(page.locator('#actual')).toHaveText(String(size))
    await expect(demo(page).locator('.node')).toHaveCount(size)
    await expect(page.locator('#capacity')).toHaveText(String(edges))
    await expect(demo(page).locator('path.edge')).toHaveCount(edges)
  }
  const plot = demo(page).locator('#canvas')
  await plot.click({ position: { x: 8, y: 8 } })
  const image = () => plot.evaluate(() => window.hemangion.getViewport().zoom)
  const start = await image()
  await page.mouse.wheel(0, -120)
  await expect.poll(async () => (await image()) !== start).toBe(true)
  await page.keyboard.press('End')
  await expect.poll(async () => (await image()) === start).toBe(true)
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(page.locator('#expand')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('long workflow names, navigation and modal keyboard dismissal on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.click('#project')
  await page.getByRole('button', { name: 'Rename' }).click()
  await page.locator('dialog input').fill('Long workflow name '.repeat(4))
  await page.keyboard.press('Enter')
  await expect(page.locator('#project strong')).toHaveText('Long workflow name '.repeat(4).trim())
  expect(await page.locator('body > header').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await page.locator('#help').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Keyboard shortcuts')
  await expect(page.getByRole('button', { name: 'Done' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#help')).toBeFocused()
  await page.locator('.node').first().dblclick()
  await expect(page.locator('#field-label')).toBeFocused()
  await page.getByRole('combobox', { name: 'Content', exact: true }).click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('live workflow edits, links and drafts stay inside the website demo', async ({ page }) => {
  await page.goto('/')
  await page.click('#theme')
  const saved = () => page.evaluate(() => JSON.stringify(localStorage))
  const before = await saved()
  await page.goto(site)
  const sales = page.getByRole('button', { name: 'Sales', exact: true })
  await sales.click()
  const frame = demo(page)
  const card = frame.locator('.node').first()
  const edge = frame.locator('path.edge').first()
  await expect(card).toContainText('New lead')
  await expect(page.locator('#capacity')).toHaveText('10')
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(frame.locator('body > header')).toBeHidden()
  await expect(edge).toHaveCSS('animation-name', 'flow')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(edge).toHaveCSS('animation-name', 'none')
  const path = await edge.getAttribute('d')
  await card.scrollIntoViewIfNeeded()
  const a = await card.boundingBox()
  await page.keyboard.down('Alt')
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 25, a.y + a.height / 2 + 46, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  await expect(card).toHaveClass(/selected/)
  await expect(edge).not.toHaveAttribute('d', path)
  const moved = await card.boundingBox()
  expect(moved.y - a.y).toBeCloseTo(46, 0)
  const curve = await edge.getAttribute('d')
  await page.locator('#types button').nth(1).click()
  await expect(edge).not.toHaveAttribute('d', curve)
  await expect(card).toContainText('Web client')
  await sales.click()
  await expect(card).toContainText('New lead')
  await expect(edge).toHaveAttribute('d', curve)
  await card.dblclick()
  await expect(frame.locator('#field-label')).toBeFocused()
  await frame.locator('#field-label').fill('Website lead')
  await frame.getByRole('button', { name: 'Save changes' }).click()
  await expect(card).toContainText('Website lead')
  await page.getByRole('button', { name: '25', exact: true }).click()
  await expect(frame.locator('.node')).toHaveCount(25)
  await page.getByRole('button', { name: '9', exact: true }).click()
  await expect(card).toContainText('Website lead')
  await card.locator('.out').dragTo(frame.locator('.slack .in'))
  await expect(page.locator('#capacity')).toHaveText('11')
  await card.click()
  await page.keyboard.press('Delete')
  await expect(page.locator('#actual')).toHaveText('8')
  await expect(page.locator('#capacity')).toHaveText('8')
  await page.keyboard.press('Control+z')
  await expect(page.locator('#actual')).toHaveText('9')
  await expect(page.locator('#capacity')).toHaveText('11')
  expect(await saved()).toEqual(before)
  await page.reload()
  await sales.click()
  await expect(card).toContainText('New lead')
  await expect(page.locator('#capacity')).toHaveText('10')
})

test('expanded demo keeps keyboard focus and Escape closes the dialog first', async ({ page }) => {
  await page.goto(site)
  const frame = demo(page)
  const expand = page.locator('#expand')
  await expect(frame.locator('.node')).toHaveCount(13)
  await expand.click()
  await page.keyboard.press('Tab')
  await expect(frame.locator('#canvas')).toBeFocused()
  await expect(frame.locator('#canvas')).toHaveCSS('outline-style', 'solid')
  const transform = () => frame.locator('#world').evaluate((el) => el.style.transform)
  const before = await transform()
  await page.keyboard.press('ArrowRight')
  expect(await transform()).not.toBe(before)
  await page.keyboard.press('End')
  expect(await transform()).toBe(before)
  const card = frame.locator('.node').first()
  await card.focus()
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(frame.getByRole('dialog')).toBeHidden()
  await expect(expand).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(expand).toHaveAttribute('aria-expanded', 'false')
  await expect(expand).toBeFocused()
})

async function pinch(page, canvas) {
  const { x, y, width, height } = await canvas.boundingBox()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, gap) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: gap ? [-gap, gap].map((dx) => ({ x: x + width / 2 + dx, y: y + height / 2 })) : [],
    })
  await touch('touchStart', 22)
  await touch('touchMove', 48)
  await touch('touchMove', 78)
  await touch('touchEnd')
}

test('touch zoom on the workflow preserves card positions', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(site)
  const frame = demo(page)
  await expect(frame.locator('.node')).toHaveCount(13)
  const canvas = frame.locator('#canvas')
  await canvas.scrollIntoViewIfNeeded()
  const state = () =>
    canvas.evaluate(() => ({
      zoom: window.hemangion.getViewport().zoom,
      nodes: window.hemangion.getGraph().nodes,
    }))
  const initial = await state()
  await pinch(page, canvas)
  const result = await state()
  expect(result.zoom).toBeGreaterThan(initial.zoom * 2)
  expect(result.nodes).toEqual(initial.nodes)
})

test('one connected brain responds to firing, pause, keyboard and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 854 })
  await page.goto(site + '#engine')
  const stage = page.locator('#stage'),
    light = stage.locator('canvas').last()
  const pause = page.locator('#pause')
  await stage.scrollIntoViewIfNeeded()
  await expect(page.locator('#engine button:visible')).toHaveCount(1)
  await expect.poll(() => pixels(light)).not.toBe(0)
  await page.locator('#engine').screenshot({ path: 'artifacts/brain-852.png' })
  await stage.click()
  await expect(stage).toHaveAttribute('aria-label', /Neuron \d+ · 4096 neurons reached/)
  const first = await pixels(light)
  await expect.poll(() => pixels(light)).not.toBe(first)
  await pause.click()
  await expect(pause).toHaveText('Resume')
  await stage.focus()
  await page.keyboard.press('Escape')
  await expect.poll(() => pixels(light)).toBe(0)
  await page.keyboard.press('Enter')
  await expect(stage).toHaveAttribute('aria-label', /4096 neurons reached/)
  await expect.poll(() => pixels(light)).not.toBe(0)
  await pause.click()
  await expect(pause).toHaveText('Pause')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(pause).toBeHidden()
  await stage.press('Escape')
  await expect.poll(() => pixels(light)).toBe(0)
  await stage.press('Enter')
  await expect.poll(() => pixels(light)).not.toBe(0)
  await expect(demo(page).locator('.node')).toHaveCount(13)
})

test('drag pans the brain, shift-drag moves a neuron, and reset preserves the move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(site + '#engine')
  const stage = page.locator('#stage')
  const base = stage.locator('canvas').first()
  await stage.scrollIntoViewIfNeeded()
  await expect(base).toBeVisible()
  const before = await pixels(base)
  const { x, y, width, height } = await stage.boundingBox()
  async function drag() {
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2 + 68, y + height / 2 - 30, { steps: 5 })
    await page.mouse.up()
  }
  await drag()
  await expect.poll(() => pixels(base)).not.toBe(before)
  await page.click('#reset')
  await expect.poll(() => pixels(base)).toBe(before)
  await page.keyboard.down('Shift')
  await drag()
  await page.keyboard.up('Shift')
  await expect.poll(() => pixels(base)).not.toBe(before)
  await expect(page.locator('#reset')).toBeHidden()
  const moved = await pixels(base)
  await page.mouse.wheel(0, -120)
  await expect(page.locator('#reset')).toBeVisible()
  await expect.poll(() => pixels(base)).not.toBe(moved)
  await stage.press('End')
  await expect.poll(() => pixels(base)).toBe(moved)
})

test('the mobile mesh supports pinch, reset and firing through touch', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(site + '#engine')
  const stage = page.locator('#stage')
  await stage.scrollIntoViewIfNeeded()
  const base = stage.locator('canvas').first()
  const before = await pixels(base)
  await pinch(page, stage)
  await expect(page.locator('#reset')).toBeVisible()
  await expect.poll(() => pixels(base)).not.toBe(before)
  await page.click('#reset')
  await expect.poll(() => pixels(base)).toBe(before)
  const { x, y, width, height } = await stage.boundingBox()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(stage).toHaveAttribute('aria-label', /4096 neurons reached/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('use cases load local manga only on demand and stop playback off screen', async ({ page }) => {
  const requests = []
  page.on('request', (request) => {
    if (request.url().includes('/manga-')) requests.push(request.url())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(site)
  const frame = demo(page)
  const cards = frame.locator('.node')
  await expect(cards.first()).toContainText('Ask a question')
  await expect(cards).toHaveCount(13)
  await page.getByRole('button', { name: 'App network' }).click()
  await expect(cards).toHaveCount(15)
  await expect(frame.locator('path.edge[data-motion="data"]')).toHaveCount(16)
  expect(requests).toEqual([])
  const media = page.getByRole('button', { name: 'AI media' })
  await media.focus()
  await page.keyboard.press('Enter')
  await expect(media).toHaveAttribute('aria-pressed', 'true')
  await expect(media).toHaveCSS('outline-style', 'solid')
  await expect(cards).toHaveCount(11)
  const images = frame.locator('img.illustration')
  await expect(images).toHaveCount(4)
  await images.evaluateAll((nodes) => Promise.all(nodes.map((el) => el.decode())))
  const clips = frame.locator('video')
  const paused = () => clips.evaluateAll((nodes) => nodes.length === 2 && nodes.every((el) => el.paused))
  const playing = () =>
    clips.evaluateAll(
      (nodes) =>
        nodes.length === 2 && nodes.every((el) => !el.paused && el.videoWidth > 0 && el.currentTime > 0),
    )
  await page.locator('#plot').scrollIntoViewIfNeeded()
  await expect.poll(paused).toBe(true)
  expect(requests.some((url) => url.endsWith('.webm'))).toBe(false)
  const button = page.locator('#clips')
  await button.focus()
  await page.keyboard.press('Space')
  await expect.poll(playing).toBe(true)
  await expect(button).toHaveText('Pause videos')
  await page.keyboard.press('Enter')
  await expect.poll(paused).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(playing).toBe(true)
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(paused).toBe(true)
  await page.locator('#plot').scrollIntoViewIfNeeded()
  await expect.poll(playing).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(paused).toBe(true)
  await page.getByRole('button', { name: 'AI agents' }).click()
  await expect(clips).toHaveCount(0)
  await expect(button).toBeHidden()
})
