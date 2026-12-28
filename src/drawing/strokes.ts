import type { Point } from './pointFilter'
import { boundsOf } from './rect'

/** `color: null` borra: repinta el papel con sus puntos. */
export type Brush = { color: string | null; width: number }
export type Stroke = Brush & { points: Point[] }

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function applyBrush(
  ctx: CanvasRenderingContext2D,
  { color, width }: Brush,
  paper: CanvasPattern,
) {
  const paint = color ?? paper
  ctx.strokeStyle = paint
  ctx.fillStyle = paint
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}

export function drawDot(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const [{ x, y }] = stroke.points
  ctx.beginPath()
  ctx.arc(x, y, stroke.width / 2, 0, Math.PI * 2)
  ctx.fill()
}

/** Añade al trazado el tramo que aporta el punto `i`, curvado por los puntos medios. */
function traceSegment(ctx: CanvasRenderingContext2D, points: Point[], i: number) {
  const end = midpoint(points[i - 1], points[i])
  if (i === 1) ctx.lineTo(end.x, end.y)
  else ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, end.x, end.y)
}

/** Dibuja solo el tramo más reciente de un trazo en curso. */
export function drawLastSegment(ctx: CanvasRenderingContext2D, { points }: Stroke) {
  const i = points.length - 1
  const start = i === 1 ? points[0] : midpoint(points[i - 2], points[i - 1])
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  traceSegment(ctx, points, i)
  ctx.stroke()
}

/** Une el último punto medio con el punto final. */
export function drawTail(ctx: CanvasRenderingContext2D, { points }: Stroke) {
  const last = points[points.length - 1]
  const start = midpoint(points[points.length - 2], last)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, paper: CanvasPattern) {
  const { points } = stroke
  applyBrush(ctx, stroke, paper)
  drawDot(ctx, stroke)
  if (points.length < 2) return
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) traceSegment(ctx, points, i)
  const last = points[points.length - 1]
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
}

/** Zona que pudo cambiar con el tramo más reciente. */
export function lastSegmentBounds({ points, width }: Stroke) {
  return boundsOf(points.slice(-3), width / 2 + 2)
}
