import type { ShapeKind } from './shapes'

const SHAPE_TOOLS = ['line', 'arrow', 'rectangle', 'ellipse'] as const satisfies ShapeKind[]
/** Orden del joystick, igual que en la bandeja. */
export const DRAW_TOOLS = ['pencil', 'pen', 'marker', ...SHAPE_TOOLS, 'text'] as const

export type DrawTool = (typeof DRAW_TOOLS)[number]
export type Tool = DrawTool | 'eraser' | 'move'
/** `width` es el grosor del trazo; en el texto, el tamaño de letra; en Mover, su alcance. */
export type ActiveTool = { tool: Tool; color: string; width: number }

export function isShapeTool(tool: Tool): tool is ShapeKind {
  return (SHAPE_TOOLS as readonly Tool[]).includes(tool)
}
