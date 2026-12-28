import { createElement, useEffect, useRef } from 'react'
import { mountFlow } from './host.js'

export function HemangionFlow({ style, className, url, onChange, onReady, ...graph }) {
  const root = useRef(null),
    host = useRef(null),
    callbacks = useRef({})
  useEffect(() => {
    callbacks.current = { onChange, onReady }
  })
  useEffect(() => {
    host.current = mountFlow(root.current, {
      url,
      ...graph,
      onChange: (g) => callbacks.current.onChange?.(g),
      onReady: (api) => callbacks.current.onReady?.(api),
    })
    return () => host.current.destroy()
  }, [url])
  useEffect(() => host.current.update(graph))
  return createElement('div', { ref: root, className, style: { height: '100%', ...style } })
}

// Compatibility for existing imports.
export { HemangionFlow as PlexusFlow }
