import { chromium } from 'playwright'
import { build } from 'esbuild'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const run = promisify(execFile)
const sdk = JSON.parse(await readFile('sdk/package.json', 'utf8'))
const archive = 'hemangion-' + sdk.version + '.tgz'
const live = process.argv.includes('--live')
await mkdir('.cache', { recursive: true })
const cwd = await mkdtemp(path.resolve('.cache/consumer-'))
const editor = path.join(cwd, 'node_modules/hemangion/editor')
const types = {
  js: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
  svg: 'image/svg+xml',
  png: 'image/png',
  tgz: 'application/octet-stream',
}
const server = createServer(async (req, res) => {
  let file = new URL(req.url, 'http://localhost').pathname
  // Mirror the production Cloudflare redirect in the local release test.
  if (file === '/' && ['GET', 'HEAD'].includes(req.method) &&
      (req.headers['user-agent']?.startsWith('npm/') || req.headers['pacote-req-type'] === 'tarball')) {
    return res.writeHead(302, { location: '/latest.tgz' }).end()
  }
  const root = file.startsWith('/flow/') ? editor : file.startsWith('/consumer/') ? cwd : 'dist'
  file = file.replace(/^\/(flow\/|consumer\/)?/, '')
  if (file.endsWith('/') || !file) file += 'index.html'
  try {
    if (!/^([a-z]+\/)?[a-zA-Z0-9._-]+$/.test(file)) throw Error()
    const bytes = await readFile(path.join(root, file))
    res.writeHead(200, { 'content-type': types[path.extname(file).slice(1)] || 'text/plain' }).end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const local = 'http://127.0.0.1:' + server.address().port
const origin = live ? 'https://hemangion.dev' : local
const browser = await chromium.launch()
// Hemangion and Hemogrid's CDN can losslessly recompress a PNG after the first request.
async function samePreview(actual, expected) {
  if (actual.equals(expected)) return true
  const decoder = await browser.newPage()
  try {
    return await decoder.evaluate(async (images) => {
      const pixels = await Promise.all(images.map(async (base64) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + base64
        await image.decode()
        if (image.naturalWidth !== 1200 || image.naturalHeight !== 630) throw Error('Wrong preview size')
        const context = new OffscreenCanvas(1200, 630).getContext('2d')
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, 1200, 630).data
      }))
      return pixels[0].every((channel, index) => channel === pixels[1][index])
    }, [actual, expected].map(bytes => bytes.toString('base64')))
  } finally {
    await decoder.close()
  }
}
try {
  // Preview crawlers read the initial HTML without running the site JavaScript.
  const image = '/hemangion-share.png'
  const expected = await readFile('public' + image)
  for (const userAgent of ['Twitterbot/1.0', 'Slackbot-LinkExpanding 1.0', 'facebookexternalhit/1.1']) {
    const crawler = await browser.newPage({ javaScriptEnabled: false, userAgent })
    for (const route of ['/', '/docs/', '/editor/']) {
      const response = await crawler.goto(origin + route, { waitUntil: 'domcontentloaded' })
      assert.equal(response.status(), 200)
      const meta = (key) => crawler.locator(`meta[property="${key}"],meta[name="${key}"]`).getAttribute('content')
      assert.equal(await meta('og:url'), 'https://hemangion.dev' + route)
      assert.equal(await meta('twitter:card'), 'summary_large_image')
      assert.equal(await meta('og:image:width'), '1200')
      assert.equal(await meta('og:image:height'), '630')
      for (const key of ['og', 'twitter']) {
        assert.ok(await meta(key + ':title'))
        assert.ok(await meta(key + ':description'))
        assert.ok(await meta(key + ':image:alt'))
        assert.equal(await meta(key + ':image'), 'https://hemangion.dev' + image)
      }
    }
    const png = await crawler.request.get(origin + image)
    assert.equal(png.status(), 200)
    assert.match(png.headers()['content-type'], /^image\/png/)
    assert.ok(await samePreview(await png.body(), expected), 'Unexpected preview for ' + userAgent)
    await crawler.close()
  }
  assert.equal(expected.readUInt32BE(16), 1200)
  assert.equal(expected.readUInt32BE(20), 630)
  console.log('Verified 1200 × 630 preview for home, docs and editor with three crawler user agents')
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  const visit = async (url) => {
    const response = await page.goto(url)
    assert.ok(response.ok(), url)
  }
  await visit(origin + '/')
  await page.locator('#stage canvas').first().waitFor()
  await page.frameLocator('#plot iframe').locator('.node').first().waitFor()
  await page.getByRole('link', { name: 'Install via npm' }).click()
  assert.equal(page.url(), origin + '/docs/#quickstart')
  assert.equal(await page.locator('a[download]').getAttribute('href'), '/' + archive)
  await visit(origin + '/editor/')
  await page.locator('.node').first().waitFor()
  await visit(origin + '/docs/')
  const code = page.locator('.codebox pre')
  assert.equal(await code.textContent(), 'npm install https://hemangion.dev')
  assert.equal(await page.locator('#quickstart a').getAttribute('href'), '/' + archive)
  await page.getByRole('button', { name: 'JavaScript' }).click()
  const sample = await code.textContent()
  const embed = await page.locator('#embed pre').last().textContent()
  const release = await readFile('releases/' + archive)
  const redirect = await fetch(origin, { headers: { 'User-Agent': 'npm/11' }, redirect: 'manual' })
  assert.equal(redirect.status, 302)
  assert.equal(new URL(redirect.headers.get('location'), origin).href, origin + '/latest.tgz')
  for (const name of [archive, 'latest.tgz']) {
    const bytes = await fetch(origin + '/' + name)
    assert.ok(bytes.ok)
    assert.ok(Buffer.from(await bytes.arrayBuffer()).equals(release), name)
  }
  await writeFile(path.join(cwd, 'package.json'), '{"name":"consumer","private":true,"type":"module"}')
  await run(
    'npm',
    [
      'install',
      origin,
      '--ignore-scripts',
      '--no-fund',
      '--no-audit',
      '--fetch-retries=1',
      '--cache',
      path.join(cwd, 'cache'),
    ],
    { cwd },
  )
  await writeFile(path.join(cwd, 'example.js'), sample)
  const pkg = JSON.parse(await readFile(path.join(editor, '../package.json'), 'utf8'))
  assert.equal(pkg.name + '-' + pkg.version + '.tgz', archive)
  const lock = JSON.parse(await readFile(path.join(cwd, 'package-lock.json'), 'utf8'))
  assert.equal(lock.packages['node_modules/hemangion'].resolved, origin)
  assert.equal((await run(process.execPath, ['example.js'], { cwd })).stdout.trim(), 'ask → search → reply')
  await writeFile(path.join(cwd, 'example.js'), sample + '\n' + embed)
  await writeFile(path.join(cwd, 'index.html'), '<script type="module" src="./app.js"></script>')
  await build({
    absWorkingDir: cwd,
    entryPoints: ['example.js'],
    bundle: true,
    format: 'esm',
    outfile: 'app.js',
  })
  await visit(local + '/consumer/')
  const frame = page.frameLocator('iframe')
  await frame.locator('.node').first().waitFor()
  assert.equal(await frame.locator('.node').count(), 3)
  assert.equal(await frame.locator('path.edge').count(), 2)
  await frame.locator('.node').first().dblclick()
  await frame.locator('#field-label').fill('Edited in the consumer')
  await frame.getByRole('button', { name: 'Save changes' }).click()
  await frame.getByText('Edited in the consumer').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Verified',
    origin,
    'homepage, gallery, editor, docs, archive bytes, npm install, Node.js quickstart and browser embed',
  )
} finally {
  await browser.close()
  server.close()
}
