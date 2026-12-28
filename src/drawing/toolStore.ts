import { createStore } from '../lib/createStore'
import { DRAW_TOOLS, isShapeTool, type ActiveTool, type DrawTool, type Tool } from './tools'

export const INK_COLORS = {
  Negro: '#1F2328',
  Azul: '#1D6FE0',
  Naranja: '#D97706',
  Rojo: '#D93A32',
} as const

const WIDTH_STEP = 5
const MIN_WIDTH = 5
/** Una letra más pequeña no se lee en el visor. */
const MIN_TEXT_SIZE = 25
const MAX_WIDTH = 100

/** Las figuras comparten grosor, para que combinen entre sí. */
type WidthKey = 'pencil' | 'pen' | 'marker' | 'eraser' | 'shape' | 'text'

type ToolState = {
  tool: Tool
  lastDrawTool: DrawTool
  color: string
  /** En píxeles del lienzo (1 px = 0.625 mm sin zoom). */
  widths: Record<WidthKey, number>
  /** Grip presionado: borrador temporal sin perder la herramienta elegida. */
  eraserHeld: boolean
}

const store = createStore<ToolState>({
  tool: 'pen',
  lastDrawTool: 'pen',
  color: INK_COLORS.Negro,
  widths: { pencil: 5, pen: 10, marker: 20, eraser: 65, shape: 10, text: 40 },
  eraserHeld: false,
})

const widthKey = (tool: Tool): WidthKey => (isShapeTool(tool) ? 'shape' : tool)

export function selectTool(tool: Tool) {
  store.set(tool === 'eraser' ? { tool } : { tool, lastDrawTool: tool })
}

/** Elegir un color con el borrador activo vuelve a la última herramienta. */
export function selectColor(color: string) {
  store.set({ color, tool: store.get().lastDrawTool })
}

export function holdEraser(eraserHeld: boolean) {
  if (store.get().eraserHeld !== eraserHeld) store.set({ eraserHeld })
}

export function isEraserHeld() {
  return store.get().eraserHeld
}

/** Recorre las herramientas en orden. Desde el borrador vuelve a la última usada. */
export function cycleTool(direction: 1 | -1) {
  const { tool, lastDrawTool } = store.get()
  if (tool === 'eraser') return selectTool(lastDrawTool)
  const next = (DRAW_TOOLS.indexOf(tool) + direction + DRAW_TOOLS.length) % DRAW_TOOLS.length
  selectTool(DRAW_TOOLS[next])
}

/** Sube o baja 5 px. Devuelve `false` si ya estaba en el límite. */
export function changeWidth(direction: 1 | -1) {
  const { widths } = store.get()
  const key = widthKey(getActiveTool().tool)
  const min = key === 'text' ? MIN_TEXT_SIZE : MIN_WIDTH
  const width = Math.min(MAX_WIDTH, Math.max(min, widths[key] + direction * WIDTH_STEP))
  if (width === widths[key]) return false
  store.set({ widths: { ...widths, [key]: width } })
  return true
}

function resolve({ tool, eraserHeld, color, widths }: ToolState): ActiveTool {
  const active: Tool = eraserHeld ? 'eraser' : tool
  return { tool: active, color, width: widths[widthKey(active)] }
}

export function getActiveTool() {
  return resolve(store.get())
}

export function useActiveTool() {
  return resolve(store.use())
}
