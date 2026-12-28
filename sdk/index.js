import wasm from '../public/hemangion.wasm'
import { loadEngine as compile } from '../public/flow.js'
export { Flow } from '../public/flow.js'
export { mountFlow } from '../bindings/host.js'

let compiled
export function loadEngine(source) {
  if (source !== undefined) return compile(source)
  return (compiled ??= compile(wasm))
}
