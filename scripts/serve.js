import { preview } from './social.js'
import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

export function serve(port = 5173, benchmark = false) {
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
    '.wasm': 'application/wasm',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
    '.webm': 'video/webm',
    '.txt': 'text/plain',
    '.tgz': 'application/octet-stream',
  }
  const server = http.createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const file = ['/', '/editor', '/editor/'].includes(path)
      ? 'index.html'
      : ['/docs', '/docs/'].includes(path)
        ? 'docs.html'
        : path.slice(1)
    const folder =
      benchmark && file.startsWith('upstream.') ? 'bench' : file.endsWith('.tgz') ? 'releases' : 'public'
    try {
      if (!/^[a-zA-Z0-9._-]+$/.test(file) || !types[extname(file)]) throw Error()
      const bytes = await readFile(new URL('../' + folder + '/' + file, import.meta.url))
      const data = file.endsWith('.html') && folder === 'public' ? Buffer.from(preview(file, bytes.toString())) : bytes
      const media = /\.(jpg|webm)$/.test(file)
      const headers = {
        'content-type': types[extname(file)],
        'cache-control': media ? 'private, max-age=3600' : 'no-store',
      }
      if (media) {
        headers['accept-ranges'] = 'bytes'
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
        if (range) {
          const start = Number(range[1])
          const end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1)
          if (start > end) return res.writeHead(416, { 'content-range': 'bytes */' + data.length }).end()
          return res
            .writeHead(206, {
              ...headers,
              'content-range': `bytes ${start}-${end}/${data.length}`,
              'content-length': end - start + 1,
            })
            .end(data.subarray(start, end + 1))
        }
      }
      res.writeHead(200, { ...headers, 'content-length': data.length })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  return server.listen(port, '127.0.0.1')
}
if (import.meta.main) {
  const server = serve(Number(process.env.PORT || 5173))
  server.on('listening', () => console.log('HEMANGION • http://127.0.0.1:' + server.address().port))
}
