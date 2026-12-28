// Only the hosted routes get canonical URLs. The SDK's editor is served on the consumer's origin.
const pages = {
  'hemangion.html': ['/', 'Hemangion — A node-based flow engine built with Blood'],
  'docs.html': ['/docs/', 'Hemangion — Developer guide'],
  'index.html': ['/editor/', 'Hemangion — Flow editor'],
}

export function preview(file, html) {
  const [route, title] = pages[file]
  const url = 'https://hemangion.dev' + route
  const image = 'https://hemangion.dev/hemangion-share.png'
  const alt = 'Hemangion wordmark above a brain formed from red and white nodes and their connections.'
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1]
    ?? 'Create workflows, connect nodes and customize your canvas in the Hemangion flow editor.'
  return html.replace('</title>', `</title>
    <link rel="canonical" href="${url}" />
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
    <meta name="twitter:image:alt" content="${alt}" />`)
}
