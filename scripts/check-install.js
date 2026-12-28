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
const archive = 'hemangion-0.1.0.tgz'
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
  tgz: 'application/octet-stream',
}
const server = createServer(async (req, res) => {
  let file = new URL(req.url, 'http://localhost').pathname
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
try {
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
  await visit(origin + '/editor/')
  await page.locator('.node').first().waitFor()
  await visit(origin + '/docs/')
  const code = page.locator('.codebox pre')
  assert.equal(await code.textContent(), 'npm install https://hemangion.dev/' + archive)
  await page.getByRole('button', { name: 'JavaScript' }).click()
  const sample = await code.textContent()
  const embed = await page.locator('#embed pre').last().textContent()
  const bytes = await fetch(origin + '/' + archive)
  assert.ok(bytes.ok)
  assert.ok(Buffer.from(await bytes.arrayBuffer()).equals(await readFile('releases/' + archive)))
  await writeFile(path.join(cwd, 'package.json'), '{"name":"consumer","private":true,"type":"module"}')
  await run(
    'npm',
    [
      'install',
      origin + '/' + archive,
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
