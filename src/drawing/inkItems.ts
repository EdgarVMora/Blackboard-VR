import type { Point } from './pointFilter'
import { boundsOf, contains, intersects, type Rect } from './rect'
import { outlinePoints, shapeBounds, type Shape } from './shapes'
import { strokeCovers, type Stroke } from './strokes'

/** `cuts` son las borradas que ya tenía la figura al moverla: viajan con ella. */
export type ShapeItem = { kind: 'shape'; shape: Shape; cuts: Stroke[]; bounds: Rect }
/** Lo que compone la tinta, en el orden en que se pinta. */
export type InkItem =
  | { kind: 'stroke'; stroke: Stroke; bounds: Rect }
  | ShapeItem
  | { kind: 'clear'; bounds: Rect }

export const strokeItem = (stroke: Stroke): InkItem => ({
  kind: 'stroke',
  stroke,
  bounds: boundsOf(stroke.points, stroke.width / 2 + 2),
})

export const shapeItem = (shape: Shape, cuts: Stroke[] = []): ShapeItem => ({
  kind: 'shape',
  shape,
  cuts,
  bounds: shapeBounds(shape),
})

/** La figura con todo lo que se le ha borrado, lista para separarla de la tinta. */
export function liftShape(items: InkItem[], item: ShapeItem): ShapeItem {
  const cuts = items.slice(items.indexOf(item) + 1).flatMap((later) => {
    const erases = later.kind === 'stroke' && later.stroke.color === null
    return erases && intersects(later.bounds, item.bounds) ? [later.stroke] : []
  })
  return { ...item, cuts: [...item.cuts, ...cuts] }
}

export function moveShape({ shape, cuts }: ShapeItem, offset: Point): ShapeItem {
  const move = ({ x, y }: Point) => ({ x: x + offset.x, y: y + offset.y })
  return shapeItem(
    { ...shape, from: move(shape.from), to: move(shape.to) },
    cuts.map((cut) => ({ ...cut, points: cut.points.map(move) })),
  )
}

/**
 * Figura que se toma desde un punto: la de más arriba cuya línea esté cerca o,
 * si no hay, el rectángulo o círculo más pequeño que lo rodee. Lo borrado no cuenta.
 */
export function findShape(items: InkItem[], point: Point, radius: number): ShapeItem | null {
  let around: ShapeItem | null = null
  const area = ({ bounds }: ShapeItem) => bounds.width * bounds.height
  const reach: Rect = { x: point.x - radius, y: point.y - radius, width: radius * 2, height: radius * 2 }
  for (const item of [...items].reverse()) {
    if (item.kind !== 'shape' || !intersects(item.bounds, reach)) continue
    const { cuts } = liftShape(items, item)
    const visible = outlinePoints(item.shape).filter((p) => !cuts.some((cut) => strokeCovers(cut, p)))
    if (visible.some(({ x, y }) => Math.hypot(x - point.x, y - point.y) <= radius)) return item
    const isClosed = item.shape.kind === 'rectangle' || item.shape.kind === 'ellipse'
    if (!isClosed || visible.length === 0 || !contains(item.bounds, point)) continue
    if (!around || area(item) < area(around)) around = item
  }
  return around
}
