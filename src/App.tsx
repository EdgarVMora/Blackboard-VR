import { Canvas } from '@react-three/fiber'
import { XR } from '@react-three/xr'
import { useEffect } from 'react'
import { handlePhysicalKey } from './drawing/noteWriter'
import { sketch } from './drawing/sketch'
import { Account } from './Account'
import { EnterMR } from './EnterMR'
import { xrStore } from './lib/xrStore'
import { BOARD } from './scene/spatialTokens'
import { FocusBackdrop } from './scene/FocusBackdrop'
import { Whiteboard } from './scene/Whiteboard'

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (handlePhysicalKey(event)) return event.preventDefault()
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.key !== 'z') return
      if (event.target instanceof HTMLInputElement) return
      event.preventDefault()
      sketch.undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}

export function App() {
  useKeyboardShortcuts()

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
          <FocusBackdrop />
          <Whiteboard />
        </XR>
      </Canvas>
      <EnterMR />
      <Account />
    </>
  )
}
