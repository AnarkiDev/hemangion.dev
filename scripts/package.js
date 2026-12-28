import { build } from 'esbuild'
import { mkdir, mkdtemp, copyFile, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const manifest = JSON.parse(await readFile('sdk/package.json', 'utf8'))
const archive = manifest.name + '-' + manifest.version + '.tgz'
await mkdir('.cache', { recursive: true })
const stage = await mkdtemp('.cache/sdk-')
const root = join(stage, 'package')
await mkdir(join(root, 'bindings'), { recursive: true })
await mkdir(join(root, 'editor'))
for (const file of ['package.json', 'README.md', 'index.d.ts'])
  await copyFile('sdk/' + file, join(root, file))
for (const name of ['LICENSE.xyflow', 'LICENSE.lucide']) await copyFile(name, join(root, name))
for (const name of ['host.js', 'react.js', 'vue.js', 'HemangionFlow.svelte'])
  await copyFile('bindings/' + name, join(root, 'bindings', name))
for (const name of [
  'app.js',
  'style.css',
  'flow.js',
  'hemangion.wasm',
  'ui.js',
  'ui.css',
  'forms.css',
  'archivo.woff2',
  'archivo-license.txt',
  'mark.svg',
])
  await copyFile('public/' + name, join(root, 'editor', name))
const editor = (await readFile('public/index.html', 'utf8'))
  .replace('href="/hemangion.html"', 'href="https://hemangion.dev/"')
  .replaceAll('href="/', 'href="./')
  .replaceAll('src="/', 'src="./')
  .replace("href: '/hemangion.wasm'", "href: './hemangion.wasm'")
await writeFile(join(root, 'editor/index.html'), editor)
await build({
  entryPoints: ['sdk/index.js'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  loader: { '.wasm': 'binary' },
  outfile: join(root, 'index.js'),
})
execFileSync('npm', [
  'pack',
  './' + root,
  '--pack-destination',
  stage,
  '--ignore-scripts',
  '--cache',
  '.cache/npm',
  '--silent',
])
await mkdir('releases', { recursive: true })
const result = await readFile(join(stage, archive))
const target = join('releases', archive)
try {
  await writeFile(target, result, { flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  if (!(await readFile(target)).equals(result))
    throw Error(
      'This archive already exists with different contents. Bump the SDK version before releasing changes.',
    )
}
console.log(target, result.length, 'bytes')
