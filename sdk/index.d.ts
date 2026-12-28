export type Point = { x: number; y: number }
export type Rect = Point & { width: number; height: number }
export type Viewport = Point & { zoom: number }
export interface Node {
  id: string
  position: Point
  width?: number
  height?: number
  measured?: { width: number; height: number }
  type?: string
  data?: Record<string, unknown>
}
export interface Edge {
  id: string
  source: string
  target: string
  label?: string
  data?: Record<string, unknown>
}
export function loadEngine(source?: URL | WebAssembly.Module | BufferSource): Promise<WebAssembly.Module>
export class Flow<N extends Node = Node, E extends Edge = Edge> {
  constructor(module: WebAssembly.Module, nodes?: N[], edges?: E[])
  readonly nodes: N[]
  readonly edges: E[]
  setGraph(nodes: N[], edges: E[]): this
  getIncomers(node: N | string): N[]
  getOutgoers(node: N | string): N[]
  getConnectedEdges(node: N | string): E[]
  getNodesInside(bounds: Rect, partial?: boolean, limit?: number): N[]
  wave(id: string): { to: number; hop: number; edge: number }[]
  getNodesBounds(): Rect
  update(id: string, position: Point, width?: number, height?: number): void
  order(): { node: N; depth: number }[]
  layout(vertical?: boolean, gap?: number, spacing?: number): void
  zoomAt(view: Viewport, center: Point, factor: number): Viewport
  fitView(
    width: number,
    height: number,
    padding?: number,
    min?: number,
    max?: number,
    bounds?: Rect,
  ): Viewport
  screenToFlowPosition(point: Point, view: Viewport, grid?: number): Point
  flowToScreenPosition(point: Point, view: Viewport): Point
  place(x: number, y: number, w: number, h: number, margin?: number): Point
  trend(samples: number[]): Float64Array
  distance(a: string, b: string): Float64Array
  align(ids: Iterable<string>, axis: 'x' | 'y', mode: number, gap?: number): void
  signal(value: number, scale: number, speed: number, width: number): Float64Array
  path(
    a: Point,
    b: Point,
    type?: 'bezier' | 'straight' | 'step' | 'smoothstep',
    vertical?: boolean,
    radius?: number,
  ): string
  dispose(): void
}
export interface Graph {
  nodes: (Node & { data: { label: string; [key: string]: unknown } })[]
  edges: Edge[]
  name?: string
  vertical?: boolean
  viewport?: Viewport
  settings?: Record<string, unknown>
}
export interface Editor {
  getGraph(): Graph
  setSignal(id: string, value: number): void
  setGraph(graph: Graph): void
  getViewport(): Viewport
  fitView(): void
}
export function mountFlow(
  element: HTMLElement,
  options: Graph & {
    url: string
    onReady?: (editor: Editor) => void
    onChange?: (graph: Graph) => void
  },
): { update(graph: Graph): void; destroy(): void }
