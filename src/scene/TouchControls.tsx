import { useFrame } from '@react-three/fiber'
import { useXR, useXRInputSourceState } from '@react-three/xr'
import { useRef, type RefObject } from 'react'
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import { pan, stepZoom } from '../drawing/boardView'
import { eraseLetter } from '../drawing/noteWriter'
import { sketch } from '../drawing/sketch'
import { changeWidth, cycleTool, holdEraser, isEraserHeld } from '../drawing/toolStore'
import { useDrawingHand } from '../lib/handedness'
import { pulse } from '../lib/haptics'
import { toggleFocusMode } from './focusMode'
import type { GrabTarget } from './GrabHandle'
import { saveKeyboardPlacement } from './keyboardPlacement'
import { savePlacement } from './placement'

type ControllerState = NonNullable<ReturnType<typeof useXRInputSourceState<'controller'>>>

const STICK_ON = 0.6
const STICK_OFF = 0.3
const REPEAT_MS = 250
const PAN_SPEED = 0.8
const PUSH_SPEED = 1.2
const MIN_DISTANCE = 0.4
const MAX_DISTANCE = 3
/** Suaviza el arrastre: el temblor de la mano se amplifica con la distancia. */
const GRAB_SMOOTHING = 18

const ray = new Matrix4()
const target = new Matrix4()
const parentInverse = new Matrix4()
const unitScale = new Vector3(1, 1, 1)
const scratchScale = new Vector3()
const position = new Vector3()
const quaternion = new Quaternion()
const euler = new Euler(0, 0, 0, 'YXZ')

type Grab = { object: Object3D; offset: Vector3; rotation: Quaternion }

function stick(state: ControllerState) {
  const { xAxis = 0, yAxis = 0 } = state.gamepad['xr-standard-thumbstick'] ?? {}
  // En WebXR, hacia arriba es negativo; aquí arriba es positivo.
  return { x: xAxis, y: -yAxis }
}

const isPressed = (state: ControllerState | undefined, id: string) =>
  state?.gamepad[id]?.state === 'pressed'

/** En cada control, el botón de abajo es A o X y el de arriba es B o Y. */
const BUTTONS = {
  right: { lower: 'a-button', upper: 'b-button' },
  left: { lower: 'x-button', upper: 'y-button' },
} as const

/** Mapa de controles Touch Plus. Está documentado en CLAUDE.md. */
export function TouchControls({
  board,
  grabTargetRef,
}: {
  board: RefObject<Object3D | null>
  grabTargetRef: GrabTarget
}) {
  const hand = useDrawingHand()
  const otherHand = hand === 'left' ? 'right' : 'left'
  const drawing = useXRInputSourceState('controller', hand)
  const helper = useXRInputSourceState('controller', otherHand)
  const referenceSpace = useXR((state) => state.originReferenceSpace)
  const visible = useXR((state) => state.visibilityState === 'visible')

  const held = useRef<Record<string, boolean>>({})
  const grab = useRef<Grab | null>(null)
  const stickAxis = useRef<'x' | 'y' | null>(null)
  const nextRepeat = useRef(0)

  /** Avisa solo en el instante en que el botón pasa de suelto a presionado. */
  const justPressed = (id: string, pressed: boolean) => {
    const before = held.current[id] ?? false
    held.current[id] = pressed
    return pressed && !before
  }

  /** Rayo del control en el espacio del objeto que contiene a `object`. */
  const readRay = (state: ControllerState, frame: XRFrame, object: Object3D) => {
    const pose = referenceSpace && frame.getPose(state.inputSource.targetRaySpace, referenceSpace)
    if (!pose) return false
    ray.fromArray(pose.transform.matrix)
    // El teclado cuelga de la pizarra; la pizarra, de la habitación.
    if (object.parent) ray.premultiply(parentInverse.copy(object.parent.matrixWorld).invert())
    return true
  }

  const releaseGrab = (frame: XRFrame) => {
    if (!grab.current) return
    const { object } = grab.current
    grab.current = null
    if (object !== board.current) return saveKeyboardPlacement(object)
    const head = referenceSpace && frame.getViewerPose(referenceSpace)
    if (head) savePlacement(object, head)
  }

  const moveGrabbed = (state: ControllerState, frame: XRFrame, delta: number) => {
    if (!grab.current || !readRay(state, frame, grab.current.object)) return
    const { object, offset, rotation } = grab.current
    const push = stick(state).y
    if (Math.abs(push) > STICK_OFF) {
      const length = offset.length() + push * PUSH_SPEED * delta
      offset.setLength(MathUtils.clamp(length, Math.min(MIN_DISTANCE, offset.length()), MAX_DISTANCE))
    }
    target.compose(offset, rotation, unitScale).premultiply(ray)
    target.decompose(position, quaternion, scratchScale)
    // Sin giro lateral: nunca queda torcido.
    euler.setFromQuaternion(quaternion, 'YXZ').z = 0
    quaternion.setFromEuler(euler)
    const amount = 1 - Math.exp(-GRAB_SMOOTHING * delta)
    object.position.lerp(position, amount)
    object.quaternion.slerp(quaternion, amount)
  }

  const applyStickSteps = (state: ControllerState, now: number) => {
    const { x, y } = stick(state)
    const strength = Math.max(Math.abs(x), Math.abs(y))
    if (strength < STICK_OFF) stickAxis.current = null
    if (strength < STICK_ON || now < nextRepeat.current) return

    // El eje queda fijo hasta soltar: ajustar el grosor no cambia de herramienta.
    const isNew = stickAxis.current === null
    stickAxis.current ??= Math.abs(x) > Math.abs(y) ? 'x' : 'y'
    nextRepeat.current = now + REPEAT_MS
    if (stickAxis.current === 'y') {
      if (changeWidth(y > 0 ? 1 : -1)) pulse(state.inputSource)
    } else if (isNew) {
      cycleTool(x > 0 ? 1 : -1)
      pulse(state.inputSource)
    }
  }

  useFrame((_, delta, frame?: XRFrame) => {
    if (!frame) return
    const active = visible ? drawing : undefined

    const gripPressed = isPressed(active, 'xr-standard-squeeze')
    if (justPressed('grip', gripPressed) && active) {
      // El trazo del gatillo termina aquí; el del borrador empieza aparte.
      sketch.end()
      const object = grabTargetRef.current
      if (!object) {
        // Al escribir, el grip fuera de la barra no debe cerrar la nota.
        if (!sketch.isWriting()) holdEraser(true)
      } else if (readRay(active, frame, object)) {
        target.compose(object.position, object.quaternion, unitScale)
        target.premultiply(ray.invert())
        const offset = new Vector3()
        const rotation = new Quaternion()
        target.decompose(offset, rotation, scratchScale)
        grab.current = { object, offset, rotation }
        pulse(active.inputSource, 30)
      }
    }
    if (!gripPressed) {
      if (isEraserHeld()) sketch.end()
      holdEraser(false)
      releaseGrab(frame)
    }

    if (justPressed('undo', isPressed(active, BUTTONS[hand].lower))) {
      // Al escribir quita la última letra: deshacer borraría la nota entera.
      if (sketch.isWriting()) eraseLetter()
      else if (sketch.undo()) pulse(active?.inputSource)
    }
    if (justPressed('focus', isPressed(active, BUTTONS[hand].upper))) {
      toggleFocusMode()
      pulse(active?.inputSource)
    }
    if (active) {
      if (grab.current) moveGrabbed(active, frame, delta)
      else if (!sketch.isWriting()) applyStickSteps(active, performance.now())
    }

    const other = visible ? helper : undefined
    const { lower, upper } = BUTTONS[otherHand]
    if (justPressed('in', isPressed(other, upper)) && stepZoom(1)) pulse(other?.inputSource)
    if (justPressed('out', isPressed(other, lower)) && stepZoom(-1)) pulse(other?.inputSource)
    if (other) {
      const { x, y } = stick(other)
      if (Math.hypot(x, y) > STICK_OFF) pan(x * PAN_SPEED * delta, y * PAN_SPEED * delta)
    }
  })

  return null
}
