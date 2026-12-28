import { useGLTF } from '@react-three/drei'
import { DefaultXRController, XRSpace } from '@react-three/xr'
import { Suspense, useEffect } from 'react'
import type { MeshStandardMaterial } from 'three'
import { useActiveTool, type Tool } from '../drawing/toolStore'
import { CONTROLLER_OPTIONS } from '../lib/controllerOptions'

const modelUrl = (tool: Tool) => `/assets/models/${tool}.glb`

function ToolModel({ tool, color }: { tool: Tool; color: string }) {
  // Sin DRACO ni Meshopt: los modelos no van comprimidos y así no se piden decodificadores.
  const { scene, materials } = useGLTF(modelUrl(tool), false, false)
  useEffect(() => {
    if (tool === 'eraser') return
    const accent = materials.AccentColor as MeshStandardMaterial
    accent.color.set(color)
  }, [materials, tool, color])
  return <primitive object={scene} />
}

/**
 * Control derecho: muestra la herramienta activa en la mano. El control real ya
 * se ve por el passthrough, así que no se dibuja otro encima.
 */
export function ToolController() {
  const { tool, color } = useActiveTool()
  return (
    <>
      <DefaultXRController {...CONTROLLER_OPTIONS} />
      <XRSpace space="target-ray-space">
        <group name="tool-in-hand" position-z={-0.08} pointerEvents="none">
          <Suspense fallback={null}>
            <ToolModel tool={tool} color={color} />
          </Suspense>
        </group>
      </XRSpace>
    </>
  )
}

for (const tool of ['pencil', 'pen', 'marker', 'eraser'] as const) {
  useGLTF.preload(modelUrl(tool), false, false)
}
