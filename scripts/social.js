// Initial HTML only. The distributed editor retains its relative favicon and its consumer's origin.
export const pages = {
  'hemangion.html': { route: '/', key: 'engine', label: 'Flow engine' },
  'docs.html': { route: '/docs/', key: 'docs', label: 'SDK guide' },
  'index.html': { route: '/editor/', key: 'editor', label: 'Flow editor' },
}
export const origin = 'https://hemangion.dev'
export const imagePath = (key) => '/hemangion-' + key + '-v2.png'
export const imageAlt = (label) =>
  'Hemangion ' + label + ' with the split H mark beside a brain made of connected red and white nodes.'

export function preview(file, html) {
  const { route, key, label } = pages[file]
  const url = origin + route
  const image = origin + imagePath(key)
  const alt = imageAlt(label)
  const title = html.match(/<title>([^<]+)<\/title>/)[1]
  const existing = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1]
  const description =
    existing || 'Create workflows, connect nodes and customize your canvas in the Hemangion flow editor.'
  const favicon = '<link rel="icon" href="/mark.svg" />'
  const head = `<link rel="canonical" href="${url}" />
    <meta name="theme-color" content="#0c0c0c" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
    <link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.json" />
    <meta name="thumbnail" content="${origin + imagePath('thumbnail')}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Hemangion" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${alt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${alt}" />`
  return html.replace(
    favicon,
    existing
      ? head
      : `<meta name="description" content="${description}" />
    ${head}`,
  )
}
