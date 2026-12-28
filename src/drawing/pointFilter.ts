export type Point = { x: number; y: number }

/** Por debajo de esta frecuencia (Hz) se considera temblor de la mano. */
const MIN_CUTOFF = 2.5
/** Cuánto se relaja el filtro con la velocidad, para que no se sienta retraso. */
const SPEED_FACTOR = 0.02
const DERIVATIVE_CUTOFF = 1

function smoothing(cutoff: number, dt: number) {
  const tau = 1 / (2 * Math.PI * cutoff)
  return 1 / (1 + tau / dt)
}

/**
 * Filtro One Euro: suaviza mucho al ir despacio (donde se nota el temblor del
 * rayo) y casi nada al ir rápido (donde se notaría el retraso).
 */
export function createPointFilter(start: Point, startTime: number, minCutoff = MIN_CUTOFF) {
  let previous = start
  let time = startTime
  let velocity = { x: 0, y: 0 }

  return (raw: Point, now: number): Point => {
    const dt = Math.max((now - time) / 1000, 0.001)
    time = now
    const d = smoothing(DERIVATIVE_CUTOFF, dt)
    velocity = {
      x: velocity.x + d * ((raw.x - previous.x) / dt - velocity.x),
      y: velocity.y + d * ((raw.y - previous.y) / dt - velocity.y),
    }
    const speed = Math.hypot(velocity.x, velocity.y)
    const a = smoothing(minCutoff + SPEED_FACTOR * speed, dt)
    previous = {
      x: previous.x + a * (raw.x - previous.x),
      y: previous.y + a * (raw.y - previous.y),
    }
    return previous
  }
}
