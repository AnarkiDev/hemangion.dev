// Reproduce Hemogrid's 1200 × 630 social composition with the real Hemangion canvas.
// The crop is only applied to this screenshot, never to the product or SDK.
import { chromium } from 'playwright'
import { once } from 'node:events'
import { serve } from './serve.js'

const server = serve(0)
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  await page.goto('http://127.0.0.1:' + server.address().port + '/hemangion.html')
  await page.waitForSelector('#stage canvas')
  await page.addStyleTag({ content: `
    .hg { overflow: hidden }
    header, footer, #charts, .jump, #engine > :not(#stage), #benchmarks > * { display: none }
    .hero { padding: calc(2 * var(--space-16)) calc(2 * var(--space-12)) 0 }
    .intro { position: absolute; inset: 294px 0 auto; justify-content: center; margin: 0 }
    .intro p { font: var(--type-metric); transform: scale(.71); transform-origin: top }
    #engine { position: absolute; inset: 355px 0 auto; padding-block: 0 }
    #stage { height: 860px }
    #benchmarks { position: absolute; inset: auto 0 0; height: 126px; margin: 0; padding: 0;
      clip-path: polygon(0 var(--shape-slope), 100% 0, 100% 100%, 0 100%) }
  ` })
  await page.evaluate(async () => {
    await document.fonts.ready
    if (!Array.from(document.fonts).some(f => f.family === 'Archivo' && f.status === 'loaded'))
      throw Error('Missing Archivo')
    window.dispatchEvent(new Event('resize'))
  })
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#stage canvas')
    return canvas.height === 860 && canvas.getContext('2d').getImageData(400, 0, 400, 150).data.some(Boolean)
  })
  await page.screenshot({ path: 'public/hemangion-share.png' })
} finally {
  await browser?.close()
  server.close()
}
