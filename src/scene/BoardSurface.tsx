import type { ThreeEvent } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useRef } from 'react'
import type { Group } from 'three'
import type { Point } from '../drawing/pointFilter'
import { sketch } from '../drawing/sketch'
import { getBrush, useToolState } from '../drawing/toolStore'
import { BOARD, COLORS } from './spatialTokens'

const METERS_PER_PX = BOARD.width / BOARD.textureWidth
const RING_THICKNESS = 0.0015

function toCanvasPoint(event: ThreeEvent<PointerEvent>): Point | null {
  if (!event.uv) return null
  return { x: event.uv.x * BOARD.textureWidth, y: (1 - event.uv.y) * BOARD.textureHeight }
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

  // Al abrir el menú del Quest o salir de MR, el trazo en curso se cierra.
  useEffect(() => finish, [visibility])

  const moveReticle = (point: Point) => {
    if (!reticle.current) return
    reticle.current.visible = true
    reticle.current.position.x = point.x * METERS_PER_PX - BOARD.width / 2
    reticle.current.position.y = BOARD.height / 2 - point.y * METERS_PER_PX
  }

  const isOtherPointer = (event: ThreeEvent<PointerEvent>) =>
    drawingPointer.current !== null && drawingPointer.current !== event.pointerId

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    const point = toCanvasPoint(event)
    if (!point || event.button !== 0 || drawingPointer.current !== null) return
    event.stopPropagation()
    drawingPointer.current = event.pointerId
    moveReticle(point)
    sketch.begin(point, getBrush(), performance.now())
  }

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    const point = toCanvasPoint(event)
    if (!point || isOtherPointer(event)) return
    moveReticle(point)
    if (drawingPointer.current !== null) sketch.extend(point, performance.now())
  }

  const onPointerEnd = (event: ThreeEvent<PointerEvent>) => {
    if (!isOtherPointer(event)) finish()
  }

  const onPointerLeave = (event: ThreeEvent<PointerEvent>) => {
    if (isOtherPointer(event)) return
    finish()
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
  const { color, width } = getBrush(useToolState())
  const radius = (width / 2) * METERS_PER_PX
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
