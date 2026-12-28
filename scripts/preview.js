import { chromium } from 'playwright'
const b = await chromium.launch()
const p = await b.newPage()
p.on('pageerror', console.error)
p.on('console', (m) => console.log(m.text()))
for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  await p.setViewportSize({ width, height })
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForTimeout(500)
  await p.screenshot({ path: '.cache/' + width + '.png' })
}
await b.close()
