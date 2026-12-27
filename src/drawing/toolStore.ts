import { useSyncExternalStore } from 'react'
import type { Brush } from './sketch'

export const INK_COLORS = {
  Negro: '#1F2328',
  Azul: '#1D6FE0',
  Naranja: '#D97706',
  Rojo: '#D93A32',
} as const

export type InkTool = 'pencil' | 'pen' | 'marker'
export type Tool = InkTool | 'eraser'

/** Grosor en píxeles del lienzo (1 px = 0.625 mm en el espacio). */
const WIDTHS: Record<Tool, number> = { pencil: 4, pen: 8, marker: 20, eraser: 64 }

type ToolState = { tool: Tool; lastInkTool: InkTool; color: string }

let state: ToolState = { tool: 'pen', lastInkTool: 'pen', color: INK_COLORS.Negro }
const listeners = new Set<() => void>()

function setState(next: Partial<ToolState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function selectTool(tool: Tool) {
  setState(tool === 'eraser' ? { tool } : { tool, lastInkTool: tool })
}

/** Elegir un color con el borrador activo vuelve a la última herramienta de tinta. */
export function selectColor(color: string) {
  setState({ color, tool: state.lastInkTool })
}

export function useToolState() {
  return useSyncExternalStore(subscribe, () => state)
}

export function getBrush({ tool, color }: ToolState = state): Brush {
  return { color: tool === 'eraser' ? null : color, width: WIDTHS[tool] }
}
