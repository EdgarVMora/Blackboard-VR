import { useEffect, useMemo } from 'react'
import { useZoom } from '../drawing/boardView'
import { useActiveTool } from '../drawing/toolStore'
import { useSaveStatus } from '../saving/saveSketch'
import { createStatusTexture } from './canvasTextures'
import { STATUS } from './spatialTokens'

const SAVE_MESSAGES = {
  saving: 'Guardando…',
  uploaded: 'Guardado en Supabase',
  local: 'Guardado aquí · falta subir',
  failed: 'No se pudo guardar',
}

/** Muestra el grosor y el zoom, que se cambian con los controles, o cómo va el guardado. */
export function StatusLabel() {
  const { tool, width } = useActiveTool()
  const zoom = useZoom()
  const { state } = useSaveStatus()
  const size = tool === 'move' ? 'Mover' : `${tool === 'text' ? 'Letra' : 'Grosor'} ${width} px`
  const settings = `${size} · Zoom ${zoom * 100} %`
  const text = state === 'idle' ? settings : SAVE_MESSAGES[state]
  const texture = useMemo(() => createStatusTexture(text), [text])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh name="status" position={[STATUS.x, STATUS.y, 0]} raycast={() => null}>
      <planeGeometry args={[STATUS.width, STATUS.height]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}
