import { useFrame } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { createBoardTexture } from './canvasTextures'
import { BOARD, COLORS, HANDLE } from './spatialTokens'
import { ToolTray } from './ToolTray'

const FRAME_MARGIN = 0.02

export function Whiteboard() {
  const root = useRef<Group>(null)
  const needsPlacement = useRef(false)
  const session = useXR((state) => state.session)
  const referenceSpace = useXR((state) => state.originReferenceSpace)
  const texture = useMemo(() => createBoardTexture(), [])
  useEffect(() => () => texture.dispose(), [texture])

  useEffect(() => {
    needsPlacement.current = session != null
    if (!session) root.current?.position.setY(BOARD.defaultHeight)
  }, [session])

  // Al entrar a MR ajusta la altura a los ojos: sirve igual de pie que sentado.
  useFrame((_, __, frame?: XRFrame) => {
    if (!needsPlacement.current || !root.current || !frame || !referenceSpace) return
    const pose = frame.getViewerPose(referenceSpace)
    if (!pose) return
    root.current.position.setY(pose.transform.position.y - BOARD.belowEyes)
    needsPlacement.current = false
  })

  return (
    <group ref={root} name="whiteboard" position={[0, BOARD.defaultHeight, -BOARD.distance]}>
      <mesh position-z={-0.004}>
        <planeGeometry args={[BOARD.width + FRAME_MARGIN, BOARD.height + FRAME_MARGIN]} />
        <meshBasicMaterial color={COLORS.frame} />
      </mesh>
      <mesh name="board-surface">
        <planeGeometry args={[BOARD.width, BOARD.height]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      <mesh name="grab-handle" position={[0, HANDLE.y, 0]}>
        <boxGeometry args={[HANDLE.width, HANDLE.height, 0.015]} />
        <meshBasicMaterial color={COLORS.handle} />
      </mesh>
      <ToolTray />
    </group>
  )
}
