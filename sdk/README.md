# Hemangion

Build a graph with the Blood WebAssembly engine in a browser or Node.js. The module includes the compiled engine. No compiler, separate network fetch or install script is required.

```sh
npm install https://hemangion.dev/hemangion-0.1.0.tgz
```

```js
import { Flow, loadEngine } from 'hemangion'

const nodes = ['ask', 'search', 'reply'].map(id => ({
  id, position: { x: 0, y: 0 }, data: { label: id }
}))
const edges = [
  { id: 'a', source: 'ask', target: 'search' },
  { id: 'b', source: 'search', target: 'reply' }
]
const flow = new Flow(await loadEngine(), nodes, edges)
flow.layout()
console.log(flow.getOutgoers('ask').map(n => n.id))
flow.dispose()
```

For a visual editor, copy the contents of `node_modules/hemangion/editor/` to a directory such as `public/flow/` on your origin. Use a container with a nonzero height and pass its location explicitly.

```js
import { mountFlow } from 'hemangion'
const editor = mountFlow(document.querySelector('#canvas'), {
  url: '/flow/index.html', nodes, edges, onChange: graph => console.log(graph)
})
// Call editor.destroy() on unmount.
```

The optional React and Vue adapters export `HemangionFlow` from `hemangion/react` and `hemangion/vue`. Svelte 5 uses the default export of `hemangion/svelte`. Pass the same URL, nodes and edges. Bundle with the corresponding framework in your project.

[Guide and API](https://hemangion.dev/docs/) · [Open the editor](https://hemangion.dev/editor/)
