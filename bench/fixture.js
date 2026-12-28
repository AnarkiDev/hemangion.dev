export function grid(n) {
  const columns = Math.ceil(Math.sqrt(n)),
    edges = []
  const nodes = Array.from({ length: n }, (_, i) => {
    const id = String(i)
    if (i % columns) edges.push({ id: 'h' + i, source: String(i - 1), target: id })
    if (i >= columns) edges.push({ id: 'v' + i, source: String(i - columns), target: id })
    return {
      id,
      position: { x: (i % columns) * 310, y: Math.floor(i / columns) * 190 },
      width: 222,
      height: 122,
      data: { label: 'Node ' + i },
    }
  })
  return { nodes, edges }
}
