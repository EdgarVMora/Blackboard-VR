import type { Point } from './pointFilter'

export type Rect = { x: number; y: number; width: number; height: number }

export function contains(rect: Rect, { x, y }: Point) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height
}

export function intersects(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  )
}

/** Rectángulo que envuelve los puntos, con margen. */
export function boundsOf(points: Point[], margin: number): Rect {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { x, y } of points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return {
    x: left - margin,
    y: top - margin,
    width: right - left + margin * 2,
    height: bottom - top + margin * 2,
  }
}

/** Ajusta a píxeles enteros dentro del lienzo, o `null` si queda fuera. */
export function clipToCanvas(rect: Rect, width: number, height: number): Rect | null {
  const x = Math.max(0, Math.floor(rect.x))
  const y = Math.max(0, Math.floor(rect.y))
  const right = Math.min(width, Math.ceil(rect.x + rect.width))
  const bottom = Math.min(height, Math.ceil(rect.y + rect.height))
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}
