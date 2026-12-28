import { useEffect, type RefObject } from 'react'
import { Matrix4, Vector3, type Object3D } from 'three'

/** Distancias en metros, medidas desde la superficie hacia quien la usa. */
export const CONTACT = {
  /** Desde aquí la punta sustituye al rayo. */
  hover: 0.05,
  touch: 0.003,
  /** Algo mayor que `touch`: el pulso no corta el trazo. */
  release: 0.008,
  /** Cuánto puede hundirse la mano, porque en el aire nada la frena. */
  margin: 0.04,
  /** Más atrás de esto, la punta ya no tiene que ver con la superficie. */
  behind: 0.15,
} as const

export type ContactSurface = {
  object: RefObject<Object3D | null>
  width: number
  height: number
  /** Altura del plano que se toca, en el espacio de `object`. */
  z?: number
  /** Botones: un toque pulsa una vez, aunque se deslice hacia otro. */
  pressOnce?: boolean
  drawingHandOnly?: boolean
}

const surfaces = new Set<ContactSurface>()

/** Registra un plano que se puede tocar con la punta. `surface` debe ser estable. */
export function useContactSurface(object: ContactSurface['object'], surface: Omit<ContactSurface, 'object'>) {
  useEffect(() => {
    const entry = { ...surface, object }
    surfaces.add(entry)
    return () => {
      surfaces.delete(entry)
    }
  }, [object, surface])
}

export type Contact = {
  phase: 'hover' | 'touch' | 'through'
  surface: ContactSurface
  /** Punta en el espacio de la superficie; `z` negativa es hundida. */
  local: Vector3
}

const inverse = new Matrix4()

/** Lo que se puede tocar va antes que lo ya atravesado. */
function isCloser(a: Contact, b: Contact) {
  const isThrough = a.phase === 'through'
  if (isThrough !== (b.phase === 'through')) return !isThrough
  return Math.abs(a.local.z) < Math.abs(b.local.z)
}

/** Sigue la punta de un control respecto a todas las superficies. */
export function createContactTracker() {
  /**
   * Superficies a las que se llegó por delante. Al pasarse del margen hay que
   * salir por completo para volver a tocar.
   */
  const inFront = new WeakSet<ContactSurface>()
  let previous: Contact | null = null

  return (tip: Vector3, isDrawingHand: boolean): Contact | null => {
    let best: Contact | null = null
    for (const surface of surfaces) {
      const object = surface.object.current
      if (!object || (surface.drawingHandOnly && !isDrawingHand)) continue
      object.updateWorldMatrix(true, false)
      const local = tip.clone().applyMatrix4(inverse.copy(object.matrixWorld).invert())
      local.z -= surface.z ?? 0

      if (local.z > CONTACT.release) inFront.add(surface)
      else if (local.z < -CONTACT.margin) inFront.delete(surface)

      const isInside =
        Math.abs(local.x) <= surface.width / 2 && Math.abs(local.y) <= surface.height / 2
      if (!isInside || local.z > CONTACT.hover || local.z < -CONTACT.behind) continue

      let phase: Contact['phase'] = 'through'
      if (inFront.has(surface)) {
        const last = previous?.surface === surface ? previous.phase : null
        const limit = last === 'touch' ? CONTACT.release : CONTACT.touch
        // La primera vez siempre es `hover`: la librería necesita verla llegar.
        phase = last && last !== 'through' && local.z <= limit ? 'touch' : 'hover'
      }
      if (!best || isCloser({ phase, surface, local }, best)) best = { phase, surface, local }
    }
    previous = best
    return best
  }
}
