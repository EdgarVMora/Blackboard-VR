import { createStore } from '../lib/createStore'
import { DRAW_TOOLS, isShapeTool, type ActiveTool, type DrawTool, type Tool } from './tools'

export const INK_COLORS = {
  Negro: '#1F2328',
  Azul: '#1D6FE0',
  Naranja: '#D97706',
  Rojo: '#D93A32',
  Verde: '#15803D',
  Morado: '#7C3AED',
  Rosa: '#DB2C93',
  Café: '#7A4A21',
} as const

const WIDTH_STEP = 5
const MIN_WIDTH = 5
/** Una letra más pequeña no se lee en el visor. */
const MIN_TEXT_SIZE = 25
const MAX_WIDTH = 100
/** Con Mover, a esta distancia (en px) de la línea ya se toma la figura. */
export const GRAB_RADIUS = 24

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

type SizedTool = Exclude<Tool, 'move'>
const widthKey = (tool: SizedTool): WidthKey => (isShapeTool(tool) ? 'shape' : tool)
const isDrawTool = (tool: Tool): tool is DrawTool => tool !== 'eraser' && tool !== 'move'

export function selectTool(tool: Tool) {
  store.set(isDrawTool(tool) ? { tool, lastDrawTool: tool } : { tool })
}

/** Elegir un color con el borrador o Mover vuelve a la última herramienta. */
export function selectColor(color: string) {
  store.set({ color, tool: store.get().lastDrawTool })
}

export function holdEraser(eraserHeld: boolean) {
  if (store.get().eraserHeld !== eraserHeld) store.set({ eraserHeld })
}

export function isEraserHeld() {
  return store.get().eraserHeld
}

/** Recorre las herramientas en orden. Desde el borrador o Mover vuelve a la última usada. */
export function cycleTool(direction: 1 | -1) {
  const { tool, lastDrawTool } = store.get()
  if (!isDrawTool(tool)) return selectTool(lastDrawTool)
  const next = (DRAW_TOOLS.indexOf(tool) + direction + DRAW_TOOLS.length) % DRAW_TOOLS.length
  selectTool(DRAW_TOOLS[next])
}

/** Sube o baja 5 px. Devuelve `false` si ya estaba en el límite o no hay grosor. */
export function changeWidth(direction: 1 | -1) {
  const { widths } = store.get()
  const { tool } = getActiveTool()
  if (tool === 'move') return false
  const key = widthKey(tool)
  const min = key === 'text' ? MIN_TEXT_SIZE : MIN_WIDTH
  const width = Math.min(MAX_WIDTH, Math.max(min, widths[key] + direction * WIDTH_STEP))
  if (width === widths[key]) return false
  store.set({ widths: { ...widths, [key]: width } })
  return true
}

function resolve({ tool, eraserHeld, color, widths }: ToolState): ActiveTool {
  const active: Tool = eraserHeld ? 'eraser' : tool
  const width = active === 'move' ? GRAB_RADIUS * 2 : widths[widthKey(active)]
  return { tool: active, color, width }
}

export function getActiveTool() {
  return resolve(store.get())
}

export function useActiveTool() {
  return resolve(store.use())
}
