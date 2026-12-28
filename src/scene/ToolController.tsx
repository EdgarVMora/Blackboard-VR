import { useGLTF } from '@react-three/drei'
import {
  CombinedPointer,
  DefaultXRInputSourceRayPointer,
  useXRInputSourceStateContext,
} from '@react-three/xr'
import { Suspense, useEffect, useState } from 'react'
import type { MeshStandardMaterial } from 'three'
import { useActiveTool } from '../drawing/toolStore'
import { isShapeTool, type Tool } from '../drawing/tools'
import { CURSOR_MODEL, POINTER_COLOR, RAY_MODEL } from '../lib/controllerOptions'
import { useDrawingHand } from '../lib/handedness'
import { ContactPointer, TIP_DISTANCE } from './ContactPointer'

type Model = 'pencil' | 'pen' | 'marker' | 'eraser'

const modelUrl = (model: Model) => `/assets/models/${model}.glb`

/** Las figuras se trazan con la pluma y el texto se escribe con el lápiz. Mover no lleva herramienta. */
function modelFor(tool: Exclude<Tool, 'move'>): Model {
  if (tool === 'text') return 'pencil'
  return isShapeTool(tool) ? 'pen' : tool
}

function ToolModel({ model, color }: { model: Model; color: string }) {
  // Sin DRACO ni Meshopt: los modelos no van comprimidos y así no se piden decodificadores.
  const { scene, materials } = useGLTF(modelUrl(model), false, false)
  useEffect(() => {
    if (model === 'eraser') return
    const accent = materials.AccentColor as MeshStandardMaterial
    accent.color.set(color)
  }, [materials, model, color])
  return <primitive object={scene} />
}

/**
 * Lejos apunta con el rayo y cerca toca con la punta; cambia solo. Muestra la
 * herramienta activa en la mano que dibuja. El control real ya se ve por el
 * passthrough, así que no se dibuja otro encima.
 */
export function ToolController() {
  const { tool, color } = useActiveTool()
  const { inputSource } = useXRInputSourceStateContext('controller')
  const isDrawingHand = inputSource.handedness === useDrawingHand()
  /** Al atravesar una superficie desaparecen la herramienta y el puntero. */
  const [isThrough, setThrough] = useState(false)
  return (
    <CombinedPointer>
      <DefaultXRInputSourceRayPointer
        makeDefault
        // Lo que está más cerca que la punta ya quedó atrás: el rayo no lo alcanza.
        minDistance={isThrough ? Infinity : TIP_DISTANCE}
        rayModel={!isThrough && RAY_MODEL}
        cursorModel={CURSOR_MODEL}
      />
      <ContactPointer onThroughChange={setThrough} nearOnly={!isDrawingHand}>
        <group name="tool-in-hand" visible={!isThrough} pointerEvents="none">
          {isDrawingHand && tool !== 'move' ? (
            <Suspense fallback={null}>
              <ToolModel model={modelFor(tool)} color={color} />
            </Suspense>
          ) : (
            <mesh>
              <sphereGeometry args={[0.006, 12, 8]} />
              <meshBasicMaterial color={POINTER_COLOR} />
            </mesh>
          )}
        </group>
      </ContactPointer>
    </CombinedPointer>
  )
}

for (const model of ['pencil', 'pen', 'marker', 'eraser'] as const) {
  useGLTF.preload(modelUrl(model), false, false)
}
