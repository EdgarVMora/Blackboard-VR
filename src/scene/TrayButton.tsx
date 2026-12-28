import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils, type Group } from 'three'
import type { ShapeKind } from '../drawing/shapes'
import { getInputSource, pulse } from '../lib/haptics'
import { createLabelTexture } from './canvasTextures'
import { BUTTON, COLORS } from './spatialTokens'

/** Los botones sobresalen un poco de la bandeja. */
export const BUTTON_Z = 0.006

type TrayButtonProps = {
  x: number
  y: number
  label: string
  /** Si se indica, el botón es una muestra de color sin texto. */
  swatch?: string
  icon?: ShapeKind
  selected: boolean
  onPress?: () => void
}

export function TrayButton({ x, y, label, swatch, icon, selected, onPress }: TrayButtonProps) {
  const visual = useRef<Group>(null)
  const progress = useRef(0)
  const [hovered, setHovered] = useState(false)
  const texture = useMemo(() => (swatch ? null : createLabelTexture(label, icon)), [label, swatch, icon])
  useEffect(() => () => texture?.dispose(), [texture])

  useFrame((_, delta) => {
    const target = hovered ? 1 : 0
    if (!visual.current || progress.current === target) return
    const step = delta / BUTTON.hoverSeconds
    progress.current = MathUtils.clamp(progress.current + (hovered ? step : -step), 0, 1)
    const eased = MathUtils.smoothstep(progress.current, 0, 1)
    visual.current.scale.setScalar(1 + (BUTTON.hoverScale - 1) * eased)
  })

  const onPointerEnter = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    if (!onPress) return
    setHovered(true)
    pulse(getInputSource(event))
  }

  // Responde al presionar, no al soltar: el clic de la librería ignora
  // las pulsaciones de más de 300 ms, comunes al empezar en VR.
  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    if (event.button === 0) onPress?.()
  }

  return (
    <group name={`button-${label}`} position={[x, y, BUTTON_Z]}>
      {/* Zona de contacto fija: si creciera con el hover, parpadearía en el borde. */}
      <mesh
        pointerEventsType={{ deny: 'grab' }}
        onPointerEnter={onPointerEnter}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={onPointerDown}
      >
        <planeGeometry args={[BUTTON.size, BUTTON.size]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={visual}>
        {selected && (
          <>
            <mesh position-z={-0.002} raycast={() => null}>
              <planeGeometry args={[BUTTON.size + 0.01, BUTTON.size + 0.01]} />
              <meshBasicMaterial color={COLORS.selected} />
            </mesh>
            <mesh position-z={-0.001} raycast={() => null}>
              <planeGeometry args={[BUTTON.size + 0.005, BUTTON.size + 0.005]} />
              <meshBasicMaterial color={COLORS.button} />
            </mesh>
          </>
        )}
        <mesh raycast={() => null}>
          <planeGeometry args={[BUTTON.size, BUTTON.size]} />
          <meshBasicMaterial color={swatch ?? (hovered ? COLORS.buttonHover : COLORS.button)} />
        </mesh>
        {texture && (
          <mesh position-z={0.001} raycast={() => null}>
            <planeGeometry args={[BUTTON.size, BUTTON.size]} />
            <meshBasicMaterial
              map={texture}
              transparent
              opacity={onPress ? 1 : 0.35}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    </group>
  )
}
