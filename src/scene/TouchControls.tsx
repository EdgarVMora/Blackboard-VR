import { useFrame } from '@react-three/fiber'
import { useXR, useXRInputSourceState } from '@react-three/xr'
import { useRef, type RefObject } from 'react'
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import { pan, stepZoom } from '../drawing/boardView'
import { sketch } from '../drawing/sketch'
import { changeWidth, cycleTool, holdEraser, isEraserHeld } from '../drawing/toolStore'
import { pulse } from '../lib/haptics'
import { savePlacement } from './placement'
import { toggleFocusMode } from './focusMode'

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
const unitScale = new Vector3(1, 1, 1)
const scratchScale = new Vector3()
const position = new Vector3()
const quaternion = new Quaternion()
const euler = new Euler(0, 0, 0, 'YXZ')

type Grab = { offset: Vector3; rotation: Quaternion }

function stick(state: ControllerState) {
  const { xAxis = 0, yAxis = 0 } = state.gamepad['xr-standard-thumbstick'] ?? {}
  // En WebXR, hacia arriba es negativo; aquí arriba es positivo.
  return { x: xAxis, y: -yAxis }
}

const isPressed = (state: ControllerState | undefined, id: string) =>
  state?.gamepad[id]?.state === 'pressed'

/** Mapa de controles Touch Plus. Está documentado en CLAUDE.md. */
export function TouchControls({
  board,
  handleHovered,
}: {
  board: RefObject<Object3D | null>
  handleHovered: RefObject<boolean>
}) {
  const right = useXRInputSourceState('controller', 'right')
  const left = useXRInputSourceState('controller', 'left')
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

  const readRay = (state: ControllerState, frame: XRFrame) => {
    const pose = referenceSpace && frame.getPose(state.inputSource.targetRaySpace, referenceSpace)
    if (pose) ray.fromArray(pose.transform.matrix)
    return pose != null
  }

  const releaseBoard = (frame: XRFrame) => {
    if (!grab.current) return
    grab.current = null
    const head = referenceSpace && frame.getViewerPose(referenceSpace)
    if (head && board.current) savePlacement(board.current, head)
  }

  const moveBoard = (state: ControllerState, frame: XRFrame, delta: number) => {
    if (!grab.current || !board.current || !readRay(state, frame)) return
    const { offset, rotation } = grab.current
    const push = stick(state).y
    if (Math.abs(push) > STICK_OFF) {
      const length = offset.length() + push * PUSH_SPEED * delta
      offset.setLength(MathUtils.clamp(length, MIN_DISTANCE, MAX_DISTANCE))
    }
    target.compose(offset, rotation, unitScale).premultiply(ray)
    target.decompose(position, quaternion, scratchScale)
    // Sin giro lateral: la pizarra nunca queda torcida.
    euler.setFromQuaternion(quaternion, 'YXZ').z = 0
    quaternion.setFromEuler(euler)
    const amount = 1 - Math.exp(-GRAB_SMOOTHING * delta)
    board.current.position.lerp(position, amount)
    board.current.quaternion.slerp(quaternion, amount)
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
    const active = visible ? right : undefined

    const gripPressed = isPressed(active, 'xr-standard-squeeze')
    if (justPressed('grip', gripPressed) && active) {
      // El trazo del gatillo termina aquí; el del borrador empieza aparte.
      sketch.end()
      if (!handleHovered.current) holdEraser(true)
      else if (board.current && readRay(active, frame)) {
        target.compose(board.current.position, board.current.quaternion, unitScale)
        target.premultiply(ray.invert())
        const offset = new Vector3()
        const rotation = new Quaternion()
        target.decompose(offset, rotation, scratchScale)
        grab.current = { offset, rotation }
        pulse(active.inputSource, 30)
      }
    }
    if (!gripPressed) {
      if (isEraserHeld()) sketch.end()
      holdEraser(false)
      releaseBoard(frame)
    }

    if (justPressed('a', isPressed(active, 'a-button')) && sketch.undo()) {
      pulse(active?.inputSource)
    }
    if (justPressed('b', isPressed(active, 'b-button'))) {
      toggleFocusMode()
      pulse(active?.inputSource)
    }
    if (active) {
      if (grab.current) moveBoard(active, frame, delta)
      else applyStickSteps(active, performance.now())
    }

    const other = visible ? left : undefined
    if (justPressed('y', isPressed(other, 'y-button')) && stepZoom(1)) pulse(other?.inputSource)
    if (justPressed('x', isPressed(other, 'x-button')) && stepZoom(-1)) pulse(other?.inputSource)
    if (other) {
      const { x, y } = stick(other)
      if (Math.hypot(x, y) > STICK_OFF) pan(x * PAN_SPEED * delta, y * PAN_SPEED * delta)
    }
  })

  return null
}
