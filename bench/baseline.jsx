import React from 'react'
import { createRoot } from 'react-dom/client'
import { ReactFlow, Background, MiniMap } from '../.reference/xyflow/packages/react/src/index.ts'
const { nodes, edges } = window.hemangionInitial
createRoot(document.querySelector('#root')).render(
  <ReactFlow defaultNodes={nodes} defaultEdges={edges} onlyRenderVisibleElements minZoom={0.025} maxZoom={3}>
    <Background />
    <MiniMap />
  </ReactFlow>,
)
