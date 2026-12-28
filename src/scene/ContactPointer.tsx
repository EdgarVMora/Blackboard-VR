import { useFrame } from '@react-three/fiber'
import { useTouchPointer, useXRInputSourceStateContext, XRSpace } from '@react-three/xr'
import { useMemo, useRef, type ReactNode } from 'react'
import { Matrix4, Vector3, type Group } from 'three'
import { useDrawingHand } from '../lib/handedness'
import { pulse } from '../lib/haptics'
import { createContactTracker, type Contact } from './contactSurfaces'

/** Distancia del control a la punta de la herramienta. */
export const TIP_DISTANCE = 0.08
export const CONTACT_POINTER = 'contact'

const TOUCH_PULSE_MS = 20
/** La sonda se pega a la superficie al tocar y se separa al no hacerlo. */
const PROBE = { touching: 0.001, hovering: 0.01 }
const POINTER_OPTIONS = {
  hoverRadius: 0.06,
  /** Mayor que medio hueco entre botones: tocar entre dos pulsa el más cercano. */
  downRadius: 0.0065,
}

const world = new Matrix4()
const inverse = new Matrix4()
const tip = new Vector3()
const point = new Vector3()

/**
 * Puntero de cerca: al tocar una superficie con la punta equivale al gatillo.
 *
 * El puntero táctil de la librería mide distancias sin signo y no distingue
 * delante de detrás. Por eso no sigue a la punta sino a una sonda, que se
 * coloca sobre la superficie según lo que decide `createContactTracker`.
 */
export function ContactPointer({
  onThroughChange,
  nearOnly = false,
  children,
}: {
  /** La punta se pasó del margen, o regresó. */
  onThroughChange: (through: boolean) => void
  /** Muestra la punta solo cerca de algo que pueda tocar. */
  nearOnly?: boolean
  /** Lo que se ve en la mano, con la punta en el origen. */
  children: ReactNode
}) {
  const state = useXRInputSourceStateContext('controller')
  const { inputSource } = state
  const isDrawingHand = inputSource.handedness === useDrawingHand()
  const tipRef = useRef<Group>(null)
  const visualRef = useRef<Group>(null)
  const probe = useRef<Group>(null)
  const contact = useRef<Contact | null>(null)
  const pressed = useRef(false)
  const track = useMemo(() => createContactTracker(), [])
  useTouchPointer(probe, state, POINTER_OPTIONS, CONTACT_POINTER)

  // Después de leer los controles (-100) y antes de mover los punteros (-50).
  useFrame(() => {
    const target = probe.current as (Group & { transformReady?: boolean }) | null
    if (!tipRef.current || !visualRef.current || !target?.parent) return
    const isTracked = tipRef.current.parent?.visible ?? false
    tipRef.current.updateWorldMatrix(true, false)
    tip.setFromMatrixPosition(tipRef.current.matrixWorld)

    const before = contact.current?.phase
    const current = isTracked ? track(tip, isDrawingHand) : null
    contact.current = current
    const phase = current?.phase
    if ((before === 'through') !== (phase === 'through')) onThroughChange(phase === 'through')

    target.transformReady = phase === 'hover' || phase === 'touch'
    visualRef.current.visible = !nearOnly || current !== null
    visualRef.current.position.set(0, 0, 0)
    const surface = current?.surface.object.current
    if (!current || !surface || !target.transformReady) {
      pressed.current = false
      return
    }

    const { x, y, z } = current.local
    const plane = current.surface.z ?? 0
    const isTouching = phase === 'touch'
    if (isTouching && before !== 'touch') pulse(inputSource, TOUCH_PULSE_MS, 0.5)
    const isPressing = isTouching && !(current.surface.pressOnce && pressed.current)
    pressed.current = isTouching

    const height = isPressing ? PROBE.touching : Math.max(z, PROBE.hovering)
    target.matrix
      .makeTranslation(x, y, plane + height)
      .premultiply(surface.matrixWorld)
      .premultiply(inverse.copy(target.parent.matrixWorld).invert())

    // La mano puede hundirse un poco, pero la herramienta se queda en la superficie.
    if (z < 0) {
      point.set(x, y, plane).applyMatrix4(surface.matrixWorld)
      visualRef.current.position.copy(point.applyMatrix4(world.copy(tipRef.current.matrixWorld).invert()))
    }
  }, -75)

  return (
    <>
      <XRSpace space="target-ray-space">
        <group ref={tipRef} position-z={-TIP_DISTANCE}>
          <group ref={visualRef}>{children}</group>
        </group>
      </XRSpace>
      <group ref={probe} matrixAutoUpdate={false} />
    </>
  )
}
