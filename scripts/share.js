// Anarki kit/identity.py composition, using Hemangion's mark and static public graph.
// Render only the synthetic cortex in a clean browser context. Never read a saved graph.
import { chromium } from 'playwright'
import { once } from 'node:events'
import { readFile, writeFile } from 'node:fs/promises'
import { pages, imagePath } from './social.js'
import { serve } from './serve.js'

const mark = (await readFile('public/mark.svg', 'utf8')).match(/ d="([^"]+)"/)[1]
const server = serve(0)
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 1080 }, reducedMotion: 'reduce' })
  await page.goto('http://127.0.0.1:' + server.address().port + '/hemangion.html')
  await page.waitForSelector('#stage canvas')
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#stage canvas')
    return canvas.getContext('2d').getImageData(400, 0, 400, 150).data.some(Boolean)
  })
  const { signal, images } = await page.evaluate(
    async ({ mark, cards }) => {
      await document.fonts.ready
      if (!Array.from(document.fonts).some((f) => f.family === 'Archivo' && f.status === 'loaded'))
        throw Error('Missing Archivo')
      const css = getComputedStyle(document.documentElement)
      const color = (key) => css.getPropertyValue('--color-' + key).trim()
      const signal = color('signal')
      const images = {}
      function surface(width, height, transparent = false) {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!transparent) {
          ctx.fillStyle = color('canvas')
          ctx.fillRect(0, 0, width, height)
        }
        return ctx
      }
      function logo(ctx, x, y, width) {
        ctx.save()
        ctx.translate(x, y + (width * (129 - 116)) / 258)
        ctx.scale(width / 129, width / 129)
        ctx.fillStyle = signal
        ctx.fill(new Path2D(mark))
        ctx.restore()
      }
      for (const [file, size] of [
        ['favicon-16', 16],
        ['favicon-32', 32],
        ['apple-touch-icon', 180],
        ['icon-192', 192],
        ['icon-512', 512],
        ['maskable', 512],
      ]) {
        const ctx = surface(size, size, size < 100)
        const width = size * (size < 100 ? 0.96 : file === 'maskable' ? 0.54 : 0.72)
        logo(ctx, (size - width) / 2, (size - width) / 2, width)
        images['/' + file + '.png'] = ctx.canvas.toDataURL()
      }
      const brain = document.querySelector('#stage canvas')
      for (const { path, label, square } of cards) {
        const ctx = square ? surface(1080, 1080) : surface(1200, 630)
        const width = square ? 1080 : 920
        ctx.drawImage(
          brain,
          square ? 0 : 434,
          square ? 555 : -16,
          width,
          (width * brain.height) / brain.width,
        )
        logo(ctx, 74, 72, 56)
        function text(value, x, y, size, weight, tracking) {
          ctx.font = weight + ' ' + size + 'px Archivo'
          ctx.letterSpacing = tracking + 'px'
          ctx.fillStyle = color('text')
          ctx.fillText(value, x, y)
        }
        text('Hemangion', 144, 122, 59, 820, -2.8)
        label
          .split(' ')
          .forEach((word, i) =>
            text(
              word,
              64,
              square ? 365 + i * 144 : 346 + i * 119,
              square ? 164 : 135,
              800,
              square ? -8 : -6.5,
            ),
          )
        images[path] = ctx.canvas.toDataURL()
      }
      return { signal, images }
    },
    {
      mark,
      cards: [
        ...Object.values(pages).map(({ key, label }) => ({ path: imagePath(key), label })),
        { path: imagePath('thumbnail'), label: pages['hemangion.html'].label, square: true },
      ],
    },
  )
  await writeFile(
    'public/favicon.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2.6875 -9.1875 134.375 134.375"><path fill="${signal}" d="${mark}"/></svg>\n`,
  )
  for (const [path, url] of Object.entries(images))
    await writeFile('public' + path, Buffer.from(url.split(',')[1], 'base64'))
} finally {
  await browser?.close()
  server.close()
}
