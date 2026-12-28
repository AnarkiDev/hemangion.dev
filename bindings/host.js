/** Mount an isolated, same-origin editor with external persistence. */
export function mountFlow(element, { url = '/', onChange, onReady, ...props }) {
  const src = new URL(url, location.href)
  if (src.origin !== location.origin) throw Error('The editor must be served from the same origin.')
  src.searchParams.set('embed', '')
  const frame = document.createElement('iframe')
  frame.title = 'Flow editor'
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0'
  let api, last, listener
  function update(options) {
    props = options
    if (!api) return
    const { name = 'Workflow', nodes = [], edges = [], viewport, vertical = false, settings } = props
    const next = JSON.stringify({ name, nodes, edges, viewport, vertical, settings })
    if (next === last) return
    api.setGraph(JSON.parse(next))
    last = next
  }
  frame.onload = () => {
    api = frame.contentWindow.hemangion
    if (!api) {
      frame.contentWindow.addEventListener('hemangionready', frame.onload, { once: true })
      return
    }
    update(props)
    listener = (e) => {
      const { name, nodes, edges, viewport, vertical = false, settings } = e.detail
      last = JSON.stringify({ name, nodes, edges, viewport, vertical, settings })
      onChange?.(e.detail)
    }
    frame.contentWindow.addEventListener('flowchange', listener)
    onReady?.(api)
  }
  frame.src = src
  element.append(frame)
  return {
    update,
    destroy() {
      if (listener) frame.contentWindow.removeEventListener('flowchange', listener)
      frame.onload = null
      frame.remove()
      api = null
    },
  }
}
