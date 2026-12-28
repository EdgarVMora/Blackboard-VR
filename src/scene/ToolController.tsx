import { useGLTF } from '@react-three/drei'
import { DefaultXRController, XRSpace, useXRInputSourceStateContext } from '@react-three/xr'
import { Suspense, useEffect } from 'react'
import type { MeshStandardMaterial } from 'three'
import { useActiveTool } from '../drawing/toolStore'
import { isShapeTool, type Tool } from '../drawing/tools'
import { CONTROLLER_OPTIONS } from '../lib/controllerOptions'
import { useDrawingHand } from '../lib/handedness'

type Model = 'pencil' | 'pen' | 'marker' | 'eraser'

const modelUrl = (model: Model) => `/assets/models/${model}.glb`

/** Las figuras se trazan con la pluma y el texto se escribe con el lápiz. */
function modelFor(tool: Tool): Model {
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
 * Muestra la herramienta activa en la mano que dibuja. El control real ya
 * se ve por el passthrough, así que no se dibuja otro encima.
 */
export function ToolController() {
  const { tool, color } = useActiveTool()
  const { inputSource } = useXRInputSourceStateContext('controller')
  const isDrawingHand = inputSource.handedness === useDrawingHand()
  return (
    <>
      <DefaultXRController {...CONTROLLER_OPTIONS} />
      {isDrawingHand && (
        <XRSpace space="target-ray-space">
          <group name="tool-in-hand" position-z={-0.08} pointerEvents="none">
            <Suspense fallback={null}>
              <ToolModel model={modelFor(tool)} color={color} />
            </Suspense>
          </group>
        </XRSpace>
      )}
    </>
  )
}

for (const model of ['pencil', 'pen', 'marker', 'eraser'] as const) {
  useGLTF.preload(modelUrl(model), false, false)
}
