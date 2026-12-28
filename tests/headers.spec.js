import { test, expect } from '@playwright/test'

const layout = async (page) => {
  const header = page.locator('body > header.a-header')
  await page.evaluate(() => document.fonts.ready)
  await expect(header.locator(':scope > a.a-link.home')).toHaveAccessibleName('Hemangion home')
  await expect(header.locator(':scope > nav.a-nav')).toHaveAccessibleName(/\S+/)
  await expect(header.locator('.a-button.secondary')).toHaveCount(1)
  await expect(header.locator('.primary')).toHaveCount(0)
  const measurements = await header.evaluate((h) => {
    const controls = [...h.querySelectorAll('a,button')].filter((el) => el.offsetWidth)
    const rects = controls.map((el) => el.getBoundingClientRect())
    return {
      overflow: h.scrollWidth - h.clientWidth,
      rows: new Set(rects.map((r) => Math.round(r.y + r.height / 2))).size,
      overlaps: rects.some((r, i) => i && r.left < rects[i - 1].right),
      height: Math.min(...rects.map((r) => r.height)),
      buttons: controls.filter((el) => el.matches('button')).map((el) => el.offsetWidth),
    }
  })
  expect(measurements.overflow).toBe(0)
  expect(measurements.rows).toBe(1)
  expect(measurements.overlaps).toBe(false)
  expect(measurements.height).toBeGreaterThanOrEqual(44)
  expect(Math.min(...measurements.buttons)).toBeGreaterThanOrEqual(44)
}

for (const width of [320, 375, 768, 1440]) {
  test('keyboard, routes, denied clipboard and header controls at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
    const header = page.locator('body > header')
    const tab = async (name) => {
      await page.keyboard.press('Tab')
      const target = header.locator(':focus')
      await expect(target).toHaveAccessibleName(name)
      await expect(target).toHaveCSS('outline-style', 'solid')
    }
    await page.goto('/hemangion.html')
    await layout(page)
    await tab('Hemangion home')
    await expect(header.locator('.home')).toHaveAttribute('aria-current', 'page')
    await tab('Docs')
    await tab('Open editor')
    await tab('Copy agent instructions')
    if (width <= 375) await expect(header.locator('#agent')).toHaveCSS('width', '44px')
    await page.keyboard.press('Enter')
    const fallback = page.getByRole('dialog', { name: 'Copy manually' })
    await expect(fallback).toBeVisible()
    expect(await page.evaluate(() => getSelection().toString())).toContain('npm install https://hemangion.dev')
    await page.keyboard.press('Escape')
    await expect(header.locator('#agent')).toBeFocused()
    await header.getByRole('link', { name: 'Docs' }).press('Enter')
    await expect(page).toHaveURL(/\/docs\/$/)
    await layout(page)
    await tab('Hemangion home')
    await tab('Docs')
    await expect(header.locator('[aria-current=page]')).toHaveCSS('text-decoration-line', 'underline')
    await tab('Benchmarks')
    await tab('Gallery')
    await tab('Open editor')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/editor\/$/)
    await expect(page.locator('.node')).toHaveCount(6)
    await layout(page)
    await tab('Hemangion home')
    await tab('Workflow menu')
    await page.keyboard.press('Enter')
    await expect(page.locator('#menu button').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(header.locator('#project')).toBeFocused()
    await expect(header.locator('#project')).toHaveAttribute('aria-expanded', 'false')
    await tab('Export')
    await tab('Run flow')
    await page.keyboard.press('Enter')
    await expect(header.locator('#run')).toHaveAccessibleName('Stop')
    await page.keyboard.press('Enter')
    await expect(header.locator('#run')).toHaveAccessibleName('Run flow')
    await header.locator('.home').press('Enter')
    await expect(page).toHaveURL(/\/hemangion.html$/)
  })
}

test('compact headers in a narrow container on desktop', async ({ page }) => {
  for (const route of ['/hemangion.html', '/docs/', '/editor/']) {
    await page.goto(route)
    const header = page.locator('body > header')
    // Keep a desktop viewport and constrain only the component's content box.
    for (const width of [320, 530, 531]) {
      await header.evaluate((el, width) => {
        el.style.boxSizing = 'content-box'
        el.style.width = width + 'px'
      }, width)
      await layout(page)
    }
  }
})

test('links reach both sections below the sticky navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 812 })
    for (const [name, id] of [['Benchmarks', 'benchmarks'], ['Gallery', 'charts']]) {
      await page.goto('/docs/')
      await page.locator('header').getByRole('link', { name }).press('Enter')
      await expect(page).toHaveURL(new RegExp('#' + id + '$'))
      await expect.poll(() => page.evaluate((id) => {
        const h = document.querySelector('header').getBoundingClientRect()
        const top = document.getElementById(id).getBoundingClientRect().top
        return h.top === 0 && top >= h.bottom - 1 && top < innerHeight
      }, id)).toBe(true)
    }
  }
})
