import { chromium } from 'playwright'
import { serve } from '../scripts/serve.js'
import { grid } from './fixture.js'
import { once } from 'node:events'
import assert from 'node:assert/strict'

async function trial(browser, base, n, hemangion) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const selector = hemangion ? '.node' : '.react-flow__node'
  const edges = hemangion ? '.edge' : '.react-flow__edge'
  await page.addInitScript(
    ({ data, selector, edges }) => {
      window.hemangionInitial = data
      function ready() {
        if (!document.querySelector(selector) || !document.querySelector(edges))
          return requestAnimationFrame(ready)
        requestAnimationFrame(() => (window.readyTime = performance.now()))
      }
      requestAnimationFrame(ready)
    },
    { data: { ...grid(n), name: 'Grid', viewport: { x: 0, y: 0, zoom: 1 } }, selector, edges },
  )
  try {
    await page.goto(base + (hemangion ? '/?embed' : '/upstream.html?' + n))
    await page.waitForFunction(() => window.readyTime, null, { timeout: 10000 })
    const stats = await page.evaluate(
      ([sel, edges]) => ({
        readyMs: window.readyTime,
        nodes: document.querySelectorAll(sel).length,
        edges: document.querySelectorAll(edges).length,
      }),
      [selector, edges],
    )
    const target = page.locator(selector + '[data-id="1"]')
    const b = await target.boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    await page.mouse.move(x, y)
    await page.evaluate(() => {
      window.frameTimes = []
      let last = performance.now()
      const frame = () => {
        const t = performance.now()
        window.frameTimes.push(t - last)
        last = t
        window.raf = requestAnimationFrame(frame)
      }
      window.raf = requestAnimationFrame(frame)
    })
    const start = performance.now()
    await page.mouse.down()
    await page.mouse.move(x + 90, y + 70, { steps: 30 })
    await page.mouse.up()
    stats.dragMs = performance.now() - start
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(window.raf)
      return window.frameTimes.slice(1)
    })
    stats.p95FrameMs = frames.sort((a, b) => a - b)[Math.floor(0.95 * frames.length)]
    assert.ok((await target.boundingBox()).x - b.x > 75, 'node must move')
    assert.deepEqual(errors, [])
    return stats
  } catch (e) {
    console.error(
      errors,
      await page
        .locator('body')
        .innerText()
        .then((s) => s.slice(0, 100)),
    )
    throw e
  } finally {
    await page.close()
  }
}
export async function browserBench(repeats = 5) {
  const server = serve(0, true)
  await once(server, 'listening')
  const browser = await chromium.launch()
  const results = []
  try {
    for (const n of [100, 1000, 10000]) {
      const row = { n, hemangion: [], react: [] }
      for (let i = 0; i < repeats; i++) {
        for (const impl of i % 2 ? ['react', 'hemangion'] : ['hemangion', 'react']) {
          const t = await trial(browser, 'http://127.0.0.1:' + server.address().port, n, impl === 'hemangion')
          console.log(n, impl, t)
          row[impl].push(t)
        }
      }
      for (const trial of [...row.hemangion, ...row.react]) {
        assert.equal(trial.nodes, 20, 'equal visible nodes')
        assert.equal(trial.edges, 40, 'equal mounted edges')
      }
      results.push(row)
    }
    return { chromium: browser.version(), results }
  } finally {
    await browser.close()
    server.close()
  }
}
