const code = document.querySelector('.codebox pre')
const copy = document.querySelector('.codebox .ghost')
const shell = code.textContent
const example = `import { Flow, loadEngine } from 'hemangion'

const nodes = ['ask', 'search', 'reply'].map(id => ({
  id, position: { x: 0, y: 0 }, data: { label: id }
}))
const edges = [
  { id: 'a', source: 'ask', target: 'search' },
  { id: 'b', source: 'search', target: 'reply' }
]
const flow = new Flow(await loadEngine(), nodes, edges)
flow.layout()
console.log(flow.order().map(({ node }) => node.id).join(' → '))
flow.dispose()`

document.querySelector('.codebox').addEventListener('selection', (event) => {
  code.textContent = event.detail === 'Shell' ? shell : example
  copy.textContent = 'Copy'
})
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(code.textContent)
    copy.textContent = 'Copied'
  } catch {
    getSelection().selectAllChildren(code)
    copy.textContent = 'Text selected'
  }
}
