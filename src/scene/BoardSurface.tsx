import type { ThreeEvent } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useRef } from 'react'
import type { Group, Mesh } from 'three'
import type { Point } from '../drawing/pointFilter'
import { sketch } from '../drawing/sketch'
import { setZoomFocus, stepZoom, toSketchUv, toSurfaceUv, useZoom } from '../drawing/boardView'
import { snapToGrid } from '../drawing/shapes'
import { isShapeTool } from '../drawing/tools'
import { getActiveTool, isEraserHeld, useActiveTool } from '../drawing/toolStore'
import { getDrawingHand } from '../lib/handedness'
import { getInputSource, pulse } from '../lib/haptics'
import { CONTACT_POINTER } from './ContactPointer'
import { useContactSurface } from './contactSurfaces'
import { BOARD, COLORS } from './spatialTokens'

const METERS_PER_PX = BOARD.width / BOARD.textureWidth
const RING_THICKNESS = 0.0015
/** Al tocar, el pulso no se amplifica con la distancia: hace falta menos suavizado. */
const CONTACT_MIN_CUTOFF = 8
const CONTACT_AREA = { width: BOARD.width, height: BOARD.height, drawingHandOnly: true }

const isContact = (event: ThreeEvent<PointerEvent>) => (event.pointerType as string) === CONTACT_POINTER

function toCanvasPoint(event: ThreeEvent<PointerEvent>): Point | null {
  if (!event.uv) return null
  const { x, y } = toSketchUv(event.uv)
  return { x: x * BOARD.textureWidth, y: (1 - y) * BOARD.textureHeight }
}

/** Con las figuras, la retícula marca el punto de la cuadrícula donde caerán. */
function reticleUv(event: ThreeEvent<PointerEvent>) {
  const point = toCanvasPoint(event)
  if (!point || !isShapeTool(getActiveTool().tool)) return event.uv
  const { x, y } = snapToGrid(point)
  return toSurfaceUv({ x: x / BOARD.textureWidth, y: 1 - y / BOARD.textureHeight })
}

export function BoardSurface() {
  const reticle = useRef<Group>(null)
  /** Puntero que está dibujando; el otro control no interfiere. */
  const drawingPointer = useRef<number | null>(null)
  /** La punta está apoyada en la pizarra. */
  const isTouching = useRef(false)
  const surface = useRef<Mesh>(null)
  useContactSurface(surface, CONTACT_AREA)
  const visibility = useXR((state) => state.visibilityState)

  const finish = () => {
    drawingPointer.current = null
    sketch.end()
  }

  // Cierra el trazo en curso al abrir el menú del Quest o salir de MR.
  useEffect(() => finish, [visibility])

  // Al salir de MR no queda una nota a medio escribir.
  const inSession = useXR((state) => state.session != null)
  useEffect(() => sketch.endNote, [inSession])

  const moveReticle = (event: ThreeEvent<PointerEvent>) => {
    const uv = reticleUv(event)
    if (!reticle.current || !uv || !event.uv) return
    setZoomFocus(event.uv)
    reticle.current.visible = true
    reticle.current.position.x = (uv.x - 0.5) * BOARD.width
    reticle.current.position.y = (uv.y - 0.5) * BOARD.height
  }

  const begin = (event: ThreeEvent<PointerEvent>, point: Point) => {
    drawingPointer.current = event.pointerId
    const cutoff = isContact(event) ? CONTACT_MIN_CUTOFF : undefined
    const tool = getActiveTool()
    sketch.begin(point, tool, performance.now(), cutoff)
    // Confirma con la mano que la figura o la nota quedó tomada.
    if (tool.tool === 'move' && sketch.isHolding()) pulse(getInputSource(event), 30)
  }

  /** Los controles también pueden cerrar el trazo (grip, deshacer, mover la pizarra). */
  const getOwner = () => (sketch.isDrawing() ? drawingPointer.current : null)

  const isOtherPointer = (event: ThreeEvent<PointerEvent>) => {
    const owner = getOwner()
    return owner !== null && owner !== event.pointerId
  }

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (isContact(event)) isTouching.current = true
    const point = toCanvasPoint(event)
    if (!point || event.button !== 0 || getOwner() !== null) return
    event.stopPropagation()
    moveReticle(event)
    // Mientras se escribe, tocar la pizarra solo termina la nota.
    if (sketch.isWriting()) return sketch.endNote()
    // De lejos, con el grip apretado borra `onPointerMove`; el gatillo no interviene.
    if (isContact(event) || !isEraserHeld()) begin(event, point)
  }

  /** El grip borra lo que se apunta de lejos, pero de cerca hay que tocar. */
  const canErase = (event: ThreeEvent<PointerEvent>) =>
    isEraserHeld() &&
    getInputSource(event)?.handedness === getDrawingHand() &&
    (!isContact(event) || isTouching.current)

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const point = toCanvasPoint(event)
    if (!point || isOtherPointer(event)) return
    moveReticle(event)
    if (getOwner() !== null) sketch.extend(point, performance.now())
    else if (canErase(event)) begin(event, point)
  }

  const onPointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (isContact(event)) isTouching.current = false
    else if (isEraserHeld()) return
    if (isOtherPointer(event)) return
    drawingPointer.current = null
    sketch.release()
  }

  const onPointerCancel = (event: ThreeEvent<PointerEvent>) => {
    if (!isOtherPointer(event) && !isEraserHeld()) finish()
  }

  const onPointerLeave = (event: ThreeEvent<PointerEvent>) => {
    if (isContact(event)) isTouching.current = false
    if (isOtherPointer(event)) return
    finish()
    setZoomFocus(null)
    if (reticle.current) reticle.current.visible = false
  }

  return (
    <>
      <mesh
        ref={surface}
        name="board-surface"
        // El agarre cercano (grip) no debe dibujar: solo el rayo y el mouse.
        pointerEventsType={{ deny: 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        onWheel={(event) => stepZoom(event.deltaY < 0 ? 1 : -1)}
      >
        <planeGeometry args={[BOARD.width, BOARD.height]} />
        <meshBasicMaterial map={sketch.texture} />
      </mesh>
      <group ref={reticle} name="reticle" position-z={0.002} visible={false}>
        <Reticle />
      </group>
    </>
  )
}

/** Color y tamaño real del próximo trazo; con el texto, la altura de la letra; con Mover, su alcance. */
function Reticle() {
  const { tool, color: ink, width } = useActiveTool()
  const radius = (width / 2) * METERS_PER_PX * useZoom()
  if (tool === 'text') {
    return (
      <mesh raycast={() => null}>
        <planeGeometry args={[RING_THICKNESS * 2, radius * 2]} />
        <meshBasicMaterial color={ink} />
      </mesh>
    )
  }
  const color = tool === 'eraser' || tool === 'move' ? null : ink
  return (
    <>
      {color && (
        <mesh raycast={() => null}>
          <circleGeometry args={[radius, 24]} />
          <meshBasicMaterial color={color} />
        </mesh>
      )}
      <mesh raycast={() => null}>
        <ringGeometry args={[radius + RING_THICKNESS, radius + RING_THICKNESS * 2, 32]} />
        <meshBasicMaterial color={color ?? COLORS.handle} />
      </mesh>
    </>
  )
}
