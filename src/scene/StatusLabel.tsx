import { useEffect, useMemo } from 'react'
import { useZoom } from '../drawing/boardView'
import { useActiveTool } from '../drawing/toolStore'
import { createStatusTexture } from './canvasTextures'
import { STATUS } from './spatialTokens'

/** Muestra el grosor y el zoom, que se cambian con los joysticks y botones. */
export function StatusLabel() {
  const { width } = useActiveTool()
  const zoom = useZoom()
  const text = `Grosor ${width} px · Zoom ${zoom * 100} %`
  const texture = useMemo(() => createStatusTexture(text), [text])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh name="status" position={[STATUS.x, STATUS.y, 0]} raycast={() => null}>
      <planeGeometry args={[STATUS.width, STATUS.height]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}
