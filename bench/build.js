import { build } from 'esbuild'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
export const commit = '69efc8ec49fd8521326898377a568ece0870da7b'
const dir = '.reference/xyflow'
if (!existsSync(dir)) {
  execFileSync('git', ['init', '-q', dir])
  execFileSync('git', ['-C', dir, 'fetch', '--depth=1', 'https://github.com/xyflow/xyflow.git', commit])
  execFileSync('git', ['-C', dir, 'checkout', '--detach', 'FETCH_HEAD'])
}
if (execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== commit)
  throw Error('Unexpected upstream commit')
const system = resolve(dir + '/packages/system/src/index.ts')
const options = {
  tsconfigRaw: {},
  bundle: true,
  format: 'esm',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
}
await build({ ...options, entryPoints: [system], outfile: 'bench/upstream.js' })
await build({
  ...options,
  entryPoints: ['bench/baseline.jsx'],
  jsx: 'automatic',
  alias: { '@xyflow/system': system },
  outfile: 'bench/upstream.react.js',
})
writeFileSync(
  'bench/upstream.html',
  '<!doctype html><link rel="stylesheet" href="/upstream.react.css"><style>body{margin:0}#root{height:calc(100vh - 68px);margin-top:68px}</style><div id="root"></div><script type=module src="/upstream.react.js"></script>',
)
import postcss from 'postcss'
import nested from 'postcss-nested'
import imports from 'postcss-import'
import { readFileSync } from 'node:fs'
const from = resolve(dir + '/packages/react/src/styles/style.css')
const css = await postcss([imports, nested]).process(readFileSync(from, 'utf8'), { from })
writeFileSync('bench/upstream.react.css', css.css.replaceAll('.xy-flow', '.react-flow'))
