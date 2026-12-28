import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'

const kit = path.resolve(
  path.dirname(createRequire(import.meta.url).resolve('@anarkidev/design/package.json')),
  'kit/public',
)
const metrics = (page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    return ['.mast', 'h1', '.toc', '.codebox', '.a-segments', '.chapter h2', '.a-details', '.base'].map(
      (selector) => {
        const css = getComputedStyle(document.querySelector(selector))
        return [
          'fontFamily',
          'fontSize',
          'fontWeight',
          'color',
          'backgroundColor',
          'paddingLeft',
          'paddingTop',
          'gap',
          'minHeight',
          'borderRadius',
        ].map((prop) => css[prop])
      },
    )
  })
for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1440, 900],
]) {
  test('developer guide, quickstart and responsive layout at ' + width, async ({ page, context }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.route('http://reference.test/**', async (route) => {
      const file = path.resolve(kit, '.' + new URL(route.request().url()).pathname)
      if (!file.startsWith(kit + path.sep)) return route.abort()
      await route.fulfill({ path: file })
    })
    await page.goto('http://reference.test/docs.html')
    const reference = await metrics(page)
    await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin: 'http://127.0.0.1:5173' })
    await page.goto('/hemangion.html')
    const install = page.getByRole('link', { name: 'Install via npm' })
    await expect(install).toHaveAttribute('href', '/docs/#quickstart')
    await install.focus()
    await expect(install).toHaveCSS('outline-style', 'solid')
    const agent = page.locator('#agent')
    await agent.focus()
    await expect(agent).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('Enter')
    await expect(agent).toHaveText('Copied')
    await expect(agent.locator('svg')).toBeVisible()
    await expect(page.locator('#copy-status')).toHaveText('Agent instructions copied')
    expect((await page.evaluate(() => navigator.clipboard.readText())).split('\n')).toContain(
      'npm install https://hemangion.dev',
    )
    await page.getByRole('link', { name: 'Docs', exact: true }).click()
    await expect(page).toHaveURL(/\/docs\/$/)
    expect(await metrics(page)).toEqual(reference)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: 'artifacts/docs-' + width + '.png', fullPage: true })
    const snippet = page.locator('.codebox pre')
    await expect(snippet).toHaveText('npm install https://hemangion.dev')
    await page.getByRole('button', { name: 'Copy', exact: true }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await snippet.textContent())
    const js = page.getByRole('button', { name: 'JavaScript' })
    await js.focus()
    await page.keyboard.press('Space')
    await expect(js).toHaveAttribute('aria-pressed', 'true')
    await expect(snippet).toContainText('flow.layout()')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await snippet.textContent())
    const error = page.getByText('Cycle detected', { exact: true })
    await error.press('Enter')
    await expect(page.getByText(/Remove the loop/)).toBeVisible()
    await error.press('Space')
    await expect(page.getByText(/Remove the loop/)).toBeHidden()
    const download = page.getByRole('link', { name: /Package v0.1.0/ })
    await expect(download).toHaveAttribute('download', '')
    const archive = await page.request.get(await download.getAttribute('href'))
    expect(await archive.body()).toEqual(await readFile('releases/hemangion-0.1.0.tgz'))
    await page
      .locator('header')
      .getByRole('link', { name: /Open editor/ })
      .click()
    await expect(page.locator('.node')).toHaveCount(6)
    expect(errors).toEqual([])
  })
}
