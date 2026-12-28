import { chromium } from 'playwright'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { serve } from '../scripts/serve.js'
import assert from 'node:assert/strict'

const server = serve(0)
await once(server, 'listening')
const browser = await chromium.launch()
const runs = []
try {
  for (const [width, height] of [
    [375, 812],
    [852, 854],
    [1440, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' })
    await page.goto('http://127.0.0.1:' + server.address().port + '/hemangion.html#engine')
    const stage = page.locator('#stage')
    await stage.click()
    assert.match(await stage.getAttribute('aria-label'), /4096 neurons reached/)
    for (const mode of ['signals', 'pan']) {
      const stats = await stage.evaluate(async (host, mode) => {
        // Count actual animation-frame opportunities, including dropped frames.
        const frames = []
        let last
        for (let i = 0; i <= 130; i++) {
          await new Promise(requestAnimationFrame)
          const now = performance.now()
          if (i > 10) frames.push(now - last)
          last = now
          if (mode === 'pan')
            host.dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 'ArrowLeft' : 'ArrowRight' }))
        }
        frames.sort((a, b) => a - b)
        return {
          meanFps: (1000 * frames.length) / frames.reduce((a, b) => a + b),
          medianMs: frames[59],
          p95Ms: frames[113],
          samples: frames.length,
        }
      }, mode)
      runs.push({ width, height, mode, ...stats })
    }
    await page.close()
  }
  console.table(runs)
  await writeFile(
    'artifacts/brain-profile.json',
    JSON.stringify({ chromium: browser.version(), runs }, null, 2) + '\n',
  )
} finally {
  await browser.close()
  server.close()
}
