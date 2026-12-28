import { CanvasTexture, SRGBColorSpace } from 'three'
import { createCanvas, drawPaper } from '../scene/canvasTextures'
import { BOARD } from '../scene/spatialTokens'
import { createPointFilter, type Point } from './pointFilter'

export const MAX_UNDO = 30
/** Movimientos menores (en px) no aportan detalle y solo gastan memoria. */
const MIN_POINT_DISTANCE = 1

/** `color: null` borra: repinta el papel con sus puntos. */
export type Brush = { color: string | null; width: number }
type Stroke = Brush & { points: Point[] }
type Operation = { kind: 'stroke'; stroke: Stroke } | { kind: 'clear' }

const { textureWidth: W, textureHeight: H } = BOARD

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/**
 * Boceto de la pizarra. Guarda los trazos como datos, no como imágenes:
 * `base` contiene lo que ya no se puede deshacer e `history` lo que sí.
 */
function createSketch() {
  const paper = createCanvas(W, H)
  drawPaper(paper.ctx)
  const base = createCanvas(W, H)
  base.ctx.drawImage(paper.canvas, 0, 0)
  const view = createCanvas(W, H)
  view.ctx.drawImage(paper.canvas, 0, 0)

  const paperPattern = view.ctx.createPattern(paper.canvas, 'no-repeat')
  if (!paperPattern) throw new Error('No se pudo preparar el borrador')

  const texture = new CanvasTexture(view.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4

  const history: Operation[] = []
  let active: { stroke: Stroke; filter: ReturnType<typeof createPointFilter> } | null = null

  function applyBrush(ctx: CanvasRenderingContext2D, { color, width }: Brush) {
    const paint = color ?? paperPattern!
    ctx.strokeStyle = paint
    ctx.fillStyle = paint
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  function drawDot(ctx: CanvasRenderingContext2D, stroke: Stroke) {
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

  function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
    const { points } = stroke
    applyBrush(ctx, stroke)
    drawDot(ctx, stroke)
    if (points.length < 2) return
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) traceSegment(ctx, points, i)
    const last = points[points.length - 1]
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
  }

  function drawOperation(ctx: CanvasRenderingContext2D, operation: Operation) {
    if (operation.kind === 'clear') ctx.drawImage(paper.canvas, 0, 0)
    else drawStroke(ctx, operation.stroke)
  }

  function commit(operation: Operation) {
    history.push(operation)
    if (history.length > MAX_UNDO) drawOperation(base.ctx, history.shift()!)
  }

  function begin(point: Point, brush: Brush, now: number) {
    end()
    const stroke: Stroke = { ...brush, points: [point] }
    active = { stroke, filter: createPointFilter(point, now) }
    applyBrush(view.ctx, stroke)
    drawDot(view.ctx, stroke)
    texture.needsUpdate = true
  }

  function extend(raw: Point, now: number) {
    if (!active) return
    const { points } = active.stroke
    const point = active.filter(raw, now)
    const last = points[points.length - 1]
    if (Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE) return

    points.push(point)
    const i = points.length - 1
    const start = i === 1 ? points[0] : midpoint(points[i - 2], points[i - 1])
    const { ctx } = view
    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    traceSegment(ctx, points, i)
    ctx.stroke()
    texture.needsUpdate = true
  }

  function end() {
    if (!active) return
    const { stroke } = active
    active = null
    const { points } = stroke
    if (points.length > 1) {
      const last = points[points.length - 1]
      const start = midpoint(points[points.length - 2], last)
      view.ctx.beginPath()
      view.ctx.moveTo(start.x, start.y)
      view.ctx.lineTo(last.x, last.y)
      view.ctx.stroke()
      texture.needsUpdate = true
    }
    commit({ kind: 'stroke', stroke })
  }

  /** Devuelve `false` si no había nada que deshacer. */
  function undo() {
    end()
    if (!history.pop()) return false
    view.ctx.drawImage(base.canvas, 0, 0)
    for (const operation of history) drawOperation(view.ctx, operation)
    texture.needsUpdate = true
    return true
  }

  /** Limpiar es una operación más del historial: se puede deshacer. */
  function clear() {
    end()
    if (history[history.length - 1]?.kind === 'clear') return
    const operation: Operation = { kind: 'clear' }
    drawOperation(view.ctx, operation)
    commit(operation)
    texture.needsUpdate = true
  }

  const isDrawing = () => active !== null

  return { texture, canvas: view.canvas, isDrawing, begin, extend, end, undo, clear }
}

export const sketch = createSketch()
