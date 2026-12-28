import type { ThreeEvent } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useRef } from 'react'
import type { Group } from 'three'
import type { Point } from '../drawing/pointFilter'
import { sketch } from '../drawing/sketch'
import { setZoomFocus, stepZoom, toSketchUv, useZoom } from '../drawing/boardView'
import { getBrush, isEraserHeld, useActiveTool } from '../drawing/toolStore'
import { getInputSource } from '../lib/haptics'
import { BOARD, COLORS } from './spatialTokens'

const METERS_PER_PX = BOARD.width / BOARD.textureWidth
const RING_THICKNESS = 0.0015

function toCanvasPoint(event: ThreeEvent<PointerEvent>): Point | null {
  if (!event.uv) return null
  const { x, y } = toSketchUv(event.uv)
  return { x: x * BOARD.textureWidth, y: (1 - y) * BOARD.textureHeight }
}

export function BoardSurface() {
  const reticle = useRef<Group>(null)
  /** Puntero que está dibujando; el otro control no interfiere. */
  const drawingPointer = useRef<number | null>(null)
  const visibility = useXR((state) => state.visibilityState)

  const finish = () => {
    drawingPointer.current = null
    sketch.end()
  }

  // Cierra el trazo en curso al abrir el menú del Quest o salir de MR.
  useEffect(() => finish, [visibility])

  const moveReticle = ({ uv }: ThreeEvent<PointerEvent>) => {
    if (!reticle.current || !uv) return
    setZoomFocus(uv)
    reticle.current.visible = true
    reticle.current.position.x = (uv.x - 0.5) * BOARD.width
    reticle.current.position.y = (uv.y - 0.5) * BOARD.height
  }

  const begin = (event: ThreeEvent<PointerEvent>, point: Point) => {
    drawingPointer.current = event.pointerId
    sketch.begin(point, getBrush(), performance.now())
  }

  /** Los controles también pueden cerrar el trazo (grip, deshacer, mover la pizarra). */
  const getOwner = () => (sketch.isDrawing() ? drawingPointer.current : null)

  const isOtherPointer = (event: ThreeEvent<PointerEvent>) => {
    const owner = getOwner()
    return owner !== null && owner !== event.pointerId
  }

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    const point = toCanvasPoint(event)
    if (!point || event.button !== 0 || getOwner() !== null) return
    event.stopPropagation()
    moveReticle(event)
    // Con el grip apretado borra `onPointerMove`; el gatillo no interviene.
    if (!isEraserHeld()) begin(event, point)
  }

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const point = toCanvasPoint(event)
    if (!point || isOtherPointer(event)) return
    moveReticle(event)
    if (getOwner() !== null) sketch.extend(point, performance.now())
    else if (isEraserHeld() && getInputSource(event)?.handedness === 'right') begin(event, point)
  }

  const onPointerEnd = (event: ThreeEvent<PointerEvent>) => {
    if (!isOtherPointer(event) && !isEraserHeld()) finish()
  }

  const onPointerLeave = (event: ThreeEvent<PointerEvent>) => {
    if (isOtherPointer(event)) return
    finish()
    setZoomFocus(null)
    if (reticle.current) reticle.current.visible = false
  }

  return (
    <>
      <mesh
        name="board-surface"
        // El agarre cercano (grip) no debe dibujar: solo el rayo y el mouse.
        pointerEventsType={{ deny: 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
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

/** Círculo con el color y el grosor real del próximo trazo. */
function Reticle() {
  const { color, width } = getBrush(useActiveTool())
  const radius = (width / 2) * METERS_PER_PX * useZoom()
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
