import { createStore } from '../lib/createStore'
import type { Brush } from './sketch'

export const INK_COLORS = {
  Negro: '#1F2328',
  Azul: '#1D6FE0',
  Naranja: '#D97706',
  Rojo: '#D93A32',
} as const

const INK_TOOLS = ['pencil', 'pen', 'marker'] as const
export type InkTool = (typeof INK_TOOLS)[number]
export type Tool = InkTool | 'eraser'

const WIDTH_STEP = 5
const MIN_WIDTH = 5
const MAX_WIDTH = 100

type ToolState = {
  tool: Tool
  lastInkTool: InkTool
  color: string
  /** Grosor por herramienta, en píxeles del lienzo (1 px = 0.625 mm sin zoom). */
  widths: Record<Tool, number>
  /** Grip presionado: borrador temporal sin perder la herramienta elegida. */
  eraserHeld: boolean
}

const store = createStore<ToolState>({
  tool: 'pen',
  lastInkTool: 'pen',
  color: INK_COLORS.Negro,
  widths: { pencil: 5, pen: 10, marker: 20, eraser: 65 },
  eraserHeld: false,
})

export function selectTool(tool: Tool) {
  store.set(tool === 'eraser' ? { tool } : { tool, lastInkTool: tool })
}

/** Elegir un color con el borrador activo vuelve a la última herramienta de tinta. */
export function selectColor(color: string) {
  store.set({ color, tool: store.get().lastInkTool })
}

export function holdEraser(eraserHeld: boolean) {
  if (store.get().eraserHeld !== eraserHeld) store.set({ eraserHeld })
}

export function isEraserHeld() {
  return store.get().eraserHeld
}

/** Lápiz → pluma → plumón. Desde el borrador vuelve a la última tinta. */
export function cycleTool(direction: 1 | -1) {
  const { tool, lastInkTool } = store.get()
  if (tool === 'eraser') return selectTool(lastInkTool)
  const next = (INK_TOOLS.indexOf(tool) + direction + INK_TOOLS.length) % INK_TOOLS.length
  selectTool(INK_TOOLS[next])
}

/** Sube o baja 5 px. Devuelve `false` si ya estaba en el límite. */
export function changeWidth(direction: 1 | -1) {
  const { widths } = store.get()
  const { tool } = getActiveTool()
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, widths[tool] + direction * WIDTH_STEP))
  if (width === widths[tool]) return false
  store.set({ widths: { ...widths, [tool]: width } })
  return true
}

function resolve({ tool, eraserHeld, color, widths }: ToolState) {
  const active: Tool = eraserHeld ? 'eraser' : tool
  return { tool: active, color, width: widths[active] }
}

export function getActiveTool() {
  return resolve(store.get())
}

export function useActiveTool() {
  return resolve(store.use())
}

export function getBrush({ tool, color, width } = getActiveTool()): Brush {
  return { color: tool === 'eraser' ? null : color, width }
}
