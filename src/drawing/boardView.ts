import { MathUtils } from 'three'
import { createStore } from '../lib/createStore'
import { sketch } from './sketch'

/** Coordenadas 0–1 con el origen abajo a la izquierda, como las UV de Three.js. */
type Uv = { x: number; y: number }

const ZOOM_LEVELS = [1, 1.5, 2, 3]

/**
 * Zoom del lienzo: solo cambia qué parte de la textura se ve. No redibuja ni
 * vuelve a subir la imagen, así que no cuesta rendimiento.
 */
const store = createStore({ zoom: 1 })
/** Esquina inferior izquierda de la zona visible. */
const origin: Uv = { x: 0, y: 0 }
let focus: Uv | null = null

function moveOrigin(x: number, y: number, zoom: number) {
  const max = 1 - 1 / zoom
  origin.x = MathUtils.clamp(x, 0, max)
  origin.y = MathUtils.clamp(y, 0, max)
  sketch.texture.repeat.set(1 / zoom, 1 / zoom)
  sketch.texture.offset.set(origin.x, origin.y)
}

export function useZoom() {
  return store.use().zoom
}

/** Punto de la pizarra al que se apunta: el zoom se acerca hacia él. */
export function setZoomFocus(uv: Uv | null) {
  focus = uv && { x: uv.x, y: uv.y }
}

/** De la superficie visible a la posición real en el boceto. */
export function toSketchUv(uv: Uv): Uv {
  const { zoom } = store.get()
  return { x: origin.x + uv.x / zoom, y: origin.y + uv.y / zoom }
}

/** Inversa de `toSketchUv`. */
export function toSurfaceUv(uv: Uv): Uv {
  const { zoom } = store.get()
  return { x: (uv.x - origin.x) * zoom, y: (uv.y - origin.y) * zoom }
}

/** Cambia un nivel. Devuelve `false` si no hay más zoom o se está dibujando. */
export function stepZoom(direction: 1 | -1) {
  const next = ZOOM_LEVELS[ZOOM_LEVELS.indexOf(store.get().zoom) + direction]
  if (!next || sketch.isDrawing()) return false
  const anchor = focus ?? { x: 0.5, y: 0.5 }
  const fixed = toSketchUv(anchor)
  moveOrigin(fixed.x - anchor.x / next, fixed.y - anchor.y / next, next)
  store.set({ zoom: next })
  return true
}

/** Desplaza la zona visible; dx y dy son fracciones de lo que se ve. */
export function pan(dx: number, dy: number) {
  const { zoom } = store.get()
  if (zoom === 1 || sketch.isDrawing()) return
  moveOrigin(origin.x + dx / zoom, origin.y + dy / zoom, zoom)
}
