import { chromium } from 'playwright'
import { once } from 'node:events'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { serve } from '../scripts/serve.js'
import { grid } from './fixture.js'

// Use the same input sequence for every run. Measure renderer work separately
// from wall time, which includes Chromium's input pacing.
const server = serve(0)
await once(server, 'listening')
const browser = await chromium.launch()
const runs = []
const url = 'http://127.0.0.1:' + server.address().port
const studio = process.argv.includes('--studio')
const rich = process.argv.includes('--effects')
const compare = process.argv.includes('--compare')
const before = []
try {
  for (const n of [1000, 10000]) {
    for (let i = 0; i < 5; i++)
      for (const previous of compare ? [i % 2 === 0, i % 2 !== 0] : [false]) {
        const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
        await p.route('**/*', (r) => {
          const name = new URL(r.request().url()).pathname.slice(1) || 'index.html'
          return r.fulfill({
            path: (previous ? (studio ? '.cache/pre-studio/' : '.cache/previous/') : 'public/') + name,
          })
        })
        await p.addInitScript(
          (data) => {
            window.hemangionInitial = window.plexusInitial = data
          },
          {
            ...grid(n),
            name: 'Grid',
            settings: rich
              ? { animation: 'data', distances: true, route: 'smoothstep', marker: 'arrow', ink: 'source' }
              : undefined,
            viewport: { x: 0, y: 0, zoom: 1 },
          },
        )
        await p.goto(url + '/?embed')
        await p.waitForSelector('.node')
        const session = await p.context().newCDPSession(p)
        await session.send('Performance.enable')
        async function metrics() {
          const { metrics } = await session.send('Performance.getMetrics')
          return Object.fromEntries(metrics.map((m) => [m.name, m.value]))
        }
        const settle = () =>
          p.evaluate(
            () =>
              new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
          )
        async function measure(action, fn) {
          await settle()
          const start = await metrics()
          await fn()
          await settle()
          const end = await metrics()
          const row = { n, action }
          for (const k of [
            'ScriptDuration',
            'TaskDuration',
            'LayoutDuration',
            'RecalcStyleDuration',
            'LayoutCount',
          ]) {
            row[k] = (end[k] - start[k]) * (k.endsWith('Duration') ? 1000 : 1)
          }
          const samples = previous ? before : runs
          samples.push(row)
        }
        await p.mouse.move(400, 130)
        await measure('drag', async () => {
          await p.mouse.down()
          await p.mouse.move(490, 200, { steps: 30 })
          await p.mouse.up()
        })
        // The last pointer position places the right edge 2 px past the next column.
        // Old builds follow the pointer, current builds snap back to that edge.
        assert.equal(
          await p.evaluate(() => (window.hemangion ?? window.plexus).getGraph().nodes[1].position.x),
          previous ? 400 : 398,
        )
        if (rich) assert.equal(await p.locator('#connections [data-motion=data]').count(), 40)
        await p.click('#hand')
        await p.mouse.move(800, 390)
        await measure('pan', async () => {
          await p.mouse.down()
          await p.mouse.move(300, 220, { steps: 30 })
          await p.mouse.up()
        })
        assert.equal(await p.evaluate(() => (window.hemangion ?? window.plexus).getViewport().x), -500)
        await measure('zoom', async () => {
          for (let j = 0; j < 10; j++) await p.mouse.wheel(0, j < 5 ? 50 : -50)
        })
        if (n === 10000) {
          await p.click('#fit')
          await p.locator('#overview').waitFor({ state: 'visible' })
          const x = await p.evaluate(() => (window.hemangion ?? window.plexus).getViewport().x)
          await p.mouse.move(640, 420)
          await measure('overview', async () => {
            await p.mouse.down()
            await p.mouse.move(790, 480, { steps: 30 })
            await p.mouse.up()
          })
          assert.ok(
            Math.abs(
              (await p.evaluate(() => (window.hemangion ?? window.plexus).getViewport().x)) - x - 150,
            ) < 1e-8,
          )
        }
        await p.close()
      }
  }
  for (const previous of compare ? [true, false] : [false]) {
    const samples = previous ? before : runs
    const medians = []
    for (const n of [1000, 10000])
      for (const action of n === 10000 ? ['drag', 'pan', 'zoom', 'overview'] : ['drag', 'pan', 'zoom']) {
        const group = samples.filter((r) => r.n === n && r.action === action)
        const result = { n, action }
        for (const k of Object.keys(group[0]).slice(2))
          result[k] = group.map((r) => r[k]).sort((a, b) => a - b)[2]
        medians.push(result)
      }
    console.table(medians)
    writeFileSync(
      (process.argv.includes('--anarki') ? 'artifacts/' : 'bench/') +
        (rich
          ? 'effects'
          : studio
            ? previous
              ? 'studio-before'
              : 'studio'
            : previous
              ? 'interaction-before'
              : 'interaction') +
        '.json',
      JSON.stringify({ chromium: browser.version(), medians, runs: samples }, null, 2) + '\n',
    )
  }
} finally {
  await browser.close()
  server.close()
}
