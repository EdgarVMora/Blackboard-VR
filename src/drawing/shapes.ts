import type { Point } from './pointFilter'
import type { Rect } from './rect'

export type ShapeKind = 'line' | 'arrow' | 'rectangle' | 'ellipse'
export type Shape = { kind: ShapeKind; from: Point; to: Point; color: string; width: number }

/** Media celda de la cuadrícula: los puntos del papel y sus puntos medios. */
export const GRID_PX = 24
/** El extremo no cambia de casilla hasta alejarse claramente, para que no tiemble. */
const HOLD = 0.65

function snapAxis(value: number, previous?: number) {
  if (previous !== undefined && Math.abs(value - previous) < GRID_PX * HOLD) return previous
  return Math.round(value / GRID_PX) * GRID_PX
}

/** Lleva el punto a la cuadrícula: así las líneas salen rectas y las figuras encajan. */
export function snapToGrid({ x, y }: Point, previous?: Point): Point {
  return { x: snapAxis(x, previous?.x), y: snapAxis(y, previous?.y) }
}

export const isEmptyShape = ({ from, to }: Shape) => from.x === to.x && from.y === to.y

const headLength = (width: number) => Math.max(36, width * 3.5)

export function shapeBounds({ kind, from, to, width }: Shape): Rect {
  const margin = (kind === 'arrow' ? headLength(width) : 0) + width / 2 + 2
  return {
    x: Math.min(from.x, to.x) - margin,
    y: Math.min(from.y, to.y) - margin,
    width: Math.abs(to.x - from.x) + margin * 2,
    height: Math.abs(to.y - from.y) + margin * 2,
  }
}

function traceArrowHead(ctx: CanvasRenderingContext2D, { from, to, width }: Shape) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const length = Math.min(headLength(width), Math.hypot(to.x - from.x, to.y - from.y))
  const side = (turn: number) =>
    [to.x - length * Math.cos(angle + turn), to.y - length * Math.sin(angle + turn)] as const
  ctx.moveTo(...side(Math.PI / 6))
  ctx.lineTo(to.x, to.y)
  ctx.lineTo(...side(-Math.PI / 6))
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape) {
  const { kind, from, to, color, width } = shape
  if (isEmptyShape(shape)) return
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (kind === 'rectangle') {
    ctx.rect(from.x, from.y, to.x - from.x, to.y - from.y)
  } else if (kind === 'ellipse') {
    const radiusX = Math.abs(to.x - from.x) / 2
    const radiusY = Math.abs(to.y - from.y) / 2
    ctx.ellipse((from.x + to.x) / 2, (from.y + to.y) / 2, radiusX, radiusY, 0, 0, Math.PI * 2)
  } else {
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    if (kind === 'arrow') traceArrowHead(ctx, shape)
  }
  ctx.stroke()
}
