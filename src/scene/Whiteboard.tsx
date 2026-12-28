import { useFrame } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useRef } from 'react'
import type { Group, Object3D } from 'three'
import { sketch } from '../drawing/sketch'
import { BoardSurface } from './BoardSurface'
import { GrabHandle } from './GrabHandle'
import { NoteKeyboard } from './NoteKeyboard'
import { placeBoard } from './placement'
import { BOARD, COLORS, HANDLE } from './spatialTokens'
import { StatusLabel } from './StatusLabel'
import { ToolTray } from './ToolTray'
import { TouchControls } from './TouchControls'

const FRAME_MARGIN = 0.02

export function Whiteboard() {
  const root = useRef<Group>(null)
  const grabTargetRef = useRef<Object3D>(null)
  const needsPlacement = useRef(false)
  const referenceSpace = useXR((state) => state.originReferenceSpace)
  const inSession = useXR((state) => state.session != null)

  const isWriting = sketch.useIsWriting()

  useEffect(() => {
    if (inSession) return
    root.current?.position.set(0, BOARD.defaultHeight, -BOARD.distance)
    root.current?.rotation.set(0, 0, 0)
  }, [inSession])

  // Coloca la pizarra al entrar a MR y cada vez que se recentra la vista
  // (mantener el botón Meta), que también sirve para recuperarla si se pierde.
  useEffect(() => {
    if (!referenceSpace) return
    const requestPlacement = () => {
      needsPlacement.current = true
    }
    requestPlacement()
    referenceSpace.addEventListener('reset', requestPlacement)
    return () => referenceSpace.removeEventListener('reset', requestPlacement)
  }, [referenceSpace])

  useFrame((_, __, frame?: XRFrame) => {
    if (!needsPlacement.current || !root.current || !frame || !referenceSpace) return
    const pose = frame.getViewerPose(referenceSpace)
    if (!pose) return
    placeBoard(root.current, pose)
    needsPlacement.current = false
  })

  return (
    <>
      <TouchControls board={root} grabTargetRef={grabTargetRef} />
      <group ref={root} name="whiteboard" position={[0, BOARD.defaultHeight, -BOARD.distance]}>
        <mesh position-z={-0.004}>
          <planeGeometry args={[BOARD.width + FRAME_MARGIN, BOARD.height + FRAME_MARGIN]} />
          <meshBasicMaterial color={COLORS.frame} />
        </mesh>
        <BoardSurface />
        {isWriting ? (
          <NoteKeyboard grabTargetRef={grabTargetRef} />
        ) : (
          <>
            <GrabHandle y={HANDLE.y} target={root} grabTargetRef={grabTargetRef} />
            <StatusLabel />
            <ToolTray />
          </>
        )}
      </group>
    </>
  )
}
