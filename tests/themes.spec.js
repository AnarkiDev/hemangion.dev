import { test, expect } from '@playwright/test'
import { readFile, mkdir } from 'node:fs/promises'
import { choose } from './select.js'

const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('hemangion.themes.v1')))
const graph = (p) => p.evaluate(() => localStorage.getItem('hemangion.flow.v1'))
const action = (p, name) => p.locator('#menu').getByRole('button', { name, exact: true })
const color = (p, name) => p.locator('[name="' + name + 'Hex"]')
const name = (p) => p.locator('[name=themeName]')
const save = (p) => p.locator('#menu [type=submit]').click()
test.beforeEach(async ({ page }) => {
  page.errors = []
  page.on('pageerror', (err) => page.errors.push(err.message))
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(page.locator('.node')).toHaveCount(6)
})
test.afterEach(async ({ page }) => expect(page.errors).toEqual([]))

test('dual palettes follow appearance, sync to other tabs, and never write the workflow or website', async ({
  page,
  context,
}) => {
  const before = await graph(page)
  const other = await context.newPage()
  await other.goto('/')
  await page.keyboard.press('t')
  await expect(page.getByRole('combobox', { name: 'Theme', exact: true })).toBeFocused()
  await name(page).fill('My theme')
  await color(page, 'canvas').fill('#fcefe4')
  await page.locator('summary').filter({ hasText: 'Nodes' }).click()
  await page.locator('[name=node]').fill('#242038')
  await expect(page.locator('.node').first()).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.locator('summary').filter({ hasText: 'Connections' }).click()
  await color(page, 'edge').fill('1937af')
  await expect(page.locator('.edge').first()).toHaveCSS('stroke', 'rgb(25, 55, 175)')
  await action(page, 'Dark').click()
  await color(page, 'canvas').fill('#131523')
  await action(page, 'System').click()
  await save(page)
  await expect(other.locator('#canvas')).toHaveCSS('background-color', 'rgb(252, 239, 228)')
  await other.close()
  await expect(page.locator('#undo')).toBeDisabled()
  expect(await graph(page)).toEqual(before)
  await page.reload()
  await expect(page.locator('#canvas')).toHaveCSS('background-color', 'rgb(252, 239, 228)')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('#canvas')).toHaveCSS('background-color', 'rgb(19, 21, 35)')
  await page.click('#theme')
  await expect(page.locator('#canvas')).toHaveCSS('background-color', 'rgb(252, 239, 228)')
  await page.click('header .a-link.home')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(12, 12, 12)')
  expect(
    await page.locator('body').evaluate((el) => getComputedStyle(el).getPropertyValue('--editor-canvas')),
  ).toBe('')
})

test('reset and Escape cancel pending changes, presets stay immutable, and reduced motion wins', async ({
  page,
}) => {
  await page.click('#settings')
  await action(page, 'Themes').click()
  await choose(page, '#themePreset', 'signal')
  await expect(page.locator('body > header')).toHaveCSS('background-color', 'rgb(255, 61, 31)')
  await action(page, 'Reset').click()
  await expect(name(page)).toHaveValue('Anarki')
  await choose(page, '#themePreset', 'contrast')
  await expect(page.locator('body')).toHaveAttribute('data-quiet', '')
  await page.keyboard.press('Escape')
  expect(await state(page)).toBeNull()
  await expect(page.locator('#themes')).toBeFocused()
  await expect(page.locator('body')).not.toHaveAttribute('data-quiet', '')
  await page.click('#themes')
  await choose(page, '#themePreset', 'mono')
  await save(page)
  await page.reload()
  await expect(page.locator('#canvas')).toHaveCSS('background-image', 'none')
  await page.click('#themes')
  await action(page, 'New theme').click()
  await expect(name(page)).toHaveValue('Monochrome copy')
  await choose(page, '#pattern', 'cross')
  await save(page)
  expect(Object.keys((await state(page)).custom)).toHaveLength(1)
  await page.click('#themes')
  await action(page, 'Delete theme').click()
  await action(page, 'Confirm delete').click()
  expect(await state(page)).toEqual({ active: 'anarki', custom: {} })
})

test('theme export, import, HTML-safe names and corrupt files', async ({ page }) => {
  await page.click('#themes')
  await name(page).fill('<svg onload=alert(1)>')
  await color(page, 'canvas').fill('#zzzzzz')
  await save(page)
  await expect(color(page, 'canvas')).toHaveAttribute('aria-invalid', 'true')
  await color(page, 'canvas').fill('#aa1199')
  const download = page.waitForEvent('download')
  await action(page, 'Export JSON').click()
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(file.theme.light.canvas).toBe('#aa1199')
  const upload = (data) =>
    page.locator('[name=themeFile]').setInputFiles({
      name: 'theme.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload({ ...file, theme: { ...file.theme, light: { canvas: 'url(external)' } } })
  await expect(page.locator('#menu [role=status]')).toContainText('Invalid theme')
  expect(await state(page)).toBeNull()
  await upload(file)
  await expect(page.locator('#menu [role=status]')).toContainText('Imported preview')
  await save(page)
  await page.click('#themes')
  await expect(page.locator('#themePreset').locator('..').getByRole('combobox')).toHaveText(file.theme.name)
  await expect(page.locator('svg[onload]')).toHaveCount(0)
  await name(page).fill('Renamed')
  await save(page)
  expect(Object.values((await state(page)).custom)[0].name).toBe('Renamed')
})

for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1440, 900],
]) {
  test('theme controls at ' + width, async ({ page }) => {
    await mkdir('artifacts', { recursive: true })
    await page.evaluate(() => localStorage.removeItem('hemangion.flow.v1'))
    await page.setViewportSize({ width, height })
    await page.reload()
    await page.click('#themes')
    await choose(page, '#themePreset', 'graphite')
    await action(page, 'Dark').click()
    await page.locator('#menu .a-select-trigger').first().focus()
    await page.keyboard.press('Tab')
    await expect(action(page, 'System')).toBeFocused()
    await expect(action(page, 'System')).toHaveCSS('outline-style', 'solid')
    await expect(page.locator('#menu [type=submit]')).toBeInViewport()
    const layout = await page.locator('#theme-form').evaluate((el) => [el.scrollWidth, el.clientWidth])
    expect(layout[0]).toBe(layout[1])
    await expect(page.locator('[name=canvas]')).toHaveCSS('height', '48px')
    await expect(page.locator('[name=canvasHex]')).toHaveCSS('font-family', 'Archivo, Arial, sans-serif')
    await page.screenshot({ path: 'artifacts/themes-' + width + '.png' })
    await save(page)
    await page.screenshot({ path: 'artifacts/graphite-' + width + '.png' })
    const zoom = await page.locator('.zoom').boundingBox()
    expect(zoom.x + zoom.width).toBeLessThan((await page.locator('#help').boundingBox()).x)
  })
}
