import { copyFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const kit = new URL(
  './kit/public/',
  pathToFileURL(createRequire(import.meta.url).resolve('@anarkidev/design/package.json')),
)
for (const name of [
  'ui.css',
  'forms.css',
  'templates.css',
  'ui.js',
  'archivo.woff2',
  'archivo-license.txt',
  'hemograph/product.css',
]) {
  await copyFile(new URL(name, kit), 'public/' + name.split('/').pop())
}
await build({
  entryPoints: ['website/product.js'],
  bundle: true,
  format: 'esm',
  external: ['./flow.js'],
  outfile: 'public/website.js',
})
