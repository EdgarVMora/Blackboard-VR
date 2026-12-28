import type { ThreeEvent } from '@react-three/fiber'
import { useState, type RefObject } from 'react'
import { getInputSource, pulse } from '../lib/haptics'
import { COLORS, HANDLE } from './spatialTokens'

/** Barra para mover la pizarra con el grip derecho. */
export function GrabHandle({ hoveredRef }: { hoveredRef: RefObject<boolean> }) {
  const [hovered, setHovered] = useState(false)

  const setHover = (event: ThreeEvent<PointerEvent>, value: boolean) => {
    const source = getInputSource(event)
    if (source?.handedness !== 'right') return
    hoveredRef.current = value
    setHovered(value)
    if (value) pulse(source)
  }

  return (
    <group name="grab-handle" position={[0, HANDLE.y, 0]}>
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
