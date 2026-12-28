import { useFrame } from '@react-three/fiber'
import { useXR } from '@react-three/xr'
import { useEffect, useRef } from 'react'
import { MathUtils, Object3D, type Group } from 'three'
import { sketch } from '../drawing/sketch'
import { getReach, setReach, type Reach } from './boardReach'
import { BoardSurface } from './BoardSurface'
import { GrabHandle } from './GrabHandle'
import { NoteKeyboard } from './NoteKeyboard'
import { placeBoard } from './placement'
import { BOARD, COLORS, HANDLE } from './spatialTokens'
import { StatusLabel } from './StatusLabel'
import { ToolTray } from './ToolTray'
import { TouchControls } from './TouchControls'

const FRAME_MARGIN = 0.02
const GLIDE_SECONDS = 0.45

type Glide = { from: Object3D; to: Object3D; progress: number }

const copyPose = ({ position, quaternion }: Object3D) => {
  const pose = new Object3D()
  pose.position.copy(position)
  pose.quaternion.copy(quaternion)
  return pose
}

export function Whiteboard() {
  const root = useRef<Group>(null)
  const grabTargetRef = useRef<Object3D>(null)
  const needsPlacement = useRef(false)
  const reach = useRef<Reach>('far')
  /** Dónde estaba antes de acercarla, para regresarla justo ahí. */
  const home = useRef<Object3D | null>(null)
  const glide = useRef<Glide | null>(null)
  const referenceSpace = useXR((state) => state.originReferenceSpace)
  const inSession = useXR((state) => state.session != null)

  const isWriting = sketch.useIsWriting()

  useEffect(() => {
    if (inSession) return
    setReach('far')
    reach.current = 'far'
    glide.current = null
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

  useFrame((_, delta, frame?: XRFrame) => {
    if (!root.current || !frame || !referenceSpace) return
    if (needsPlacement.current || reach.current !== getReach()) {
      const pose = frame.getViewerPose(referenceSpace)
      if (!pose) return
      if (needsPlacement.current) {
        placeBoard(root.current, pose)
        home.current = null
        glide.current = null
      } else {
        const from = copyPose(root.current)
        const isLeaving = getReach() === 'near'
        let to = isLeaving ? null : home.current
        if (!to) placeBoard((to = new Object3D()), pose)
        if (isLeaving) home.current = from
        glide.current = { from, to, progress: 0 }
      }
      needsPlacement.current = false
      reach.current = getReach()
    }
    if (!glide.current) return
    const { from, to } = glide.current
    glide.current.progress = Math.min(1, glide.current.progress + delta / GLIDE_SECONDS)
    const amount = MathUtils.smoothstep(glide.current.progress, 0, 1)
    root.current.position.lerpVectors(from.position, to.position, amount)
    root.current.quaternion.slerpQuaternions(from.quaternion, to.quaternion, amount)
    if (glide.current.progress === 1) glide.current = null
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
