import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useState, type RefObject } from 'react'
import type { Object3D } from 'three'
import { getDrawingHand } from '../lib/handedness'
import { getInputSource, pulse } from '../lib/haptics'
import { COLORS, HANDLE } from './spatialTokens'

/** Objeto cuya barra se está apuntando: es el que se mueve al apretar el grip. */
export type GrabTarget = RefObject<Object3D | null>

/** Barra para mover la pizarra o el teclado con el grip de la mano que dibuja. */
export function GrabHandle({
  y,
  target,
  grabTargetRef,
}: {
  y: number
  target: RefObject<Object3D | null>
  grabTargetRef: GrabTarget
}) {
  const [hovered, setHovered] = useState(false)

  const setHover = (event: ThreeEvent<PointerEvent>, value: boolean) => {
    const source = getInputSource(event)
    if (source?.handedness !== getDrawingHand()) return
    grabTargetRef.current = value ? target.current : null
    setHovered(value)
    if (value) pulse(source)
  }

  // Si la barra desaparece mientras se apunta, no debe quedar seleccionada.
  useEffect(
    () => () => {
      grabTargetRef.current = null
    },
    [grabTargetRef],
  )

  return (
    <group name="grab-handle" position={[0, y, 0]}>
      {/* La zona sensible es más alta que la barra: 3 cm son difíciles de apuntar. */}
      <mesh
        pointerEventsType={{ deny: 'grab' }}
        onPointerEnter={(event) => setHover(event, true)}
        onPointerLeave={(event) => setHover(event, false)}
      >
        <planeGeometry args={[HANDLE.width + 0.04, HANDLE.hitHeight]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh raycast={() => null} scale={hovered ? 1.08 : 1}>
        <boxGeometry args={[HANDLE.width, HANDLE.height, 0.015]} />
        <meshBasicMaterial color={hovered ? COLORS.selected : COLORS.handle} />
      </mesh>
    </group>
  )
}
