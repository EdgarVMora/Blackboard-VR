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

/** Los tres puntos de la punta de la flecha, de un lado al otro. */
function arrowHead({ from, to, width }: Shape): Point[] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const length = Math.min(headLength(width), Math.hypot(to.x - from.x, to.y - from.y))
  const side = (turn: number) => ({
    x: to.x - length * Math.cos(angle + turn),
    y: to.y - length * Math.sin(angle + turn),
  })
  return [side(Math.PI / 6), to, side(-Math.PI / 6)]
}

const OUTLINE_STEP = 8

/** Puntos repartidos a lo largo de la línea de la figura, para saber si se toca. */
export function outlinePoints(shape: Shape): Point[] {
  const { kind, from, to } = shape
  if (kind === 'ellipse') {
    const [radiusX, radiusY] = [(to.x - from.x) / 2, (to.y - from.y) / 2]
    const count = Math.ceil((2 * Math.PI * Math.hypot(radiusX, radiusY)) / OUTLINE_STEP)
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2
      return {
        x: from.x + radiusX * (1 + Math.cos(angle)),
        y: from.y + radiusY * (1 + Math.sin(angle)),
      }
    })
  }
  const paths = [[from, to]]
  if (kind === 'rectangle') {
    paths[0] = [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }, from]
  } else if (kind === 'arrow') paths.push(arrowHead(shape))
  return paths.flatMap((path) =>
    path.slice(1).flatMap((end, i) => {
      const start = path[i]
      const count = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / OUTLINE_STEP))
      return Array.from({ length: count + 1 }, (_, step) => ({
        x: start.x + ((end.x - start.x) * step) / count,
        y: start.y + ((end.y - start.y) * step) / count,
      }))
    }),
  )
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
    if (kind === 'arrow') {
      const [left, tip, right] = arrowHead(shape)
      ctx.moveTo(left.x, left.y)
      ctx.lineTo(tip.x, tip.y)
      ctx.lineTo(right.x, right.y)
    }
  }
  ctx.stroke()
}
