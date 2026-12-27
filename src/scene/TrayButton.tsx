import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MathUtils, type Group } from 'three'
import { createLabelTexture } from './canvasTextures'
import { BUTTON, COLORS } from './spatialTokens'

type TrayButtonProps = {
  x: number
  label: string
  /** Si se indica, el botón es una muestra de color sin texto. */
  swatch?: string
}

export function TrayButton({ x, label, swatch }: TrayButtonProps) {
  const visual = useRef<Group>(null)
  const progress = useRef(0)
  const [hovered, setHovered] = useState(false)
  const texture = useMemo(() => (swatch ? null : createLabelTexture(label)), [label, swatch])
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
    setHovered(true)
  }

  return (
    <group name={`button-${label}`} position={[x, 0, 0.006]}>
      {/* Zona de contacto fija: si creciera con el hover, parpadearía en el borde. */}
      <mesh onPointerEnter={onPointerEnter} onPointerLeave={() => setHovered(false)}>
        <planeGeometry args={[BUTTON.size, BUTTON.size]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={visual}>
        <mesh raycast={() => null}>
          <planeGeometry args={[BUTTON.size, BUTTON.size]} />
          <meshBasicMaterial color={swatch ?? (hovered ? COLORS.buttonHover : COLORS.button)} />
        </mesh>
        {texture && (
          <mesh position-z={0.001} raycast={() => null}>
            <planeGeometry args={[BUTTON.size, BUTTON.size]} />
            <meshBasicMaterial map={texture} transparent depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  )
}
