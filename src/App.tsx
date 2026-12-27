import { Canvas } from '@react-three/fiber'
import { XR } from '@react-three/xr'
import { EnterMR } from './EnterMR'
import { xrStore } from './lib/xrStore'
import { BOARD } from './scene/spatialTokens'
import { Whiteboard } from './scene/Whiteboard'

export function App() {
  return (
    <>
      <Canvas
        flat
        camera={{ position: [0, 1.45, 0.25], fov: 55 }}
        onCreated={({ camera }) => camera.lookAt(0, BOARD.defaultHeight - 0.12, -BOARD.distance)}
      >
        <XR store={xrStore}>
          {/* Solo la necesitan los controles y las herramientas; la pizarra no usa luz. */}
          <hemisphereLight args={['#ffffff', '#8a93a0', 3]} />
          <Whiteboard />
        </XR>
      </Canvas>
      <EnterMR />
    </>
  )
}
