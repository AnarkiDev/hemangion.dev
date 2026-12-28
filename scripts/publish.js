// The repository includes the verified Blood release binary and immutable SDK archives.
import { preview } from './social.js'
import { mkdir, copyFile, readFile, writeFile, readdir } from 'node:fs/promises'

for (const dir of ['dist', 'dist/editor', 'dist/docs']) await mkdir(dir, { recursive: true })
for (const file of await readdir('public')) {
  if (file === 'index.html' || file === 'inter.woff2') continue
  if (file.endsWith('.html')) {
    await writeFile('dist/' + file, preview(file, await readFile('public/' + file, 'utf8')))
  } else await copyFile('public/' + file, 'dist/' + file)
}
for (const file of await readdir('releases')) {
  if (/^hemangion-[0-9.]+\.tgz$/.test(file)) await copyFile('releases/' + file, 'dist/' + file)
}
// Promote only the release named by the SDK manifest. A missing archive must fail the build.
const sdk = JSON.parse(await readFile('sdk/package.json', 'utf8'))
if (sdk.name !== 'hemangion' || !/^\d+\.\d+\.\d+$/.test(sdk.version)) throw Error('Expected a stable Hemangion release')
await copyFile('releases/hemangion-' + sdk.version + '.tgz', 'dist/latest.tgz')
const editor = preview('index.html', await readFile('public/index.html', 'utf8'))
await writeFile('dist/editor/index.html', editor.replace('href="/hemangion.html"', 'href="/"'))
await copyFile('dist/docs.html', 'dist/docs/index.html')
await copyFile('dist/hemangion.html', 'dist/index.html')
for (const name of ['LICENSE.lucide', 'LICENSE.xyflow']) await copyFile(name, 'dist/' + name + '.txt')

// Expose only the public revision so a deployment can be verified without dashboard access.
const revision = process.env.RENDER_GIT_COMMIT
await writeFile('dist/revision.txt', (/^[a-f0-9]{40}$/.test(revision) ? revision : 'local') + '\n')
