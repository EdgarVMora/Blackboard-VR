import type { ComponentProps } from 'react'
import type { DefaultXRController } from '@react-three/xr'

/** Azul visible tanto sobre el papel claro como sobre la habitación. */
const POINTER_COLOR = '#1D6FE0'

export const CONTROLLER_OPTIONS: ComponentProps<typeof DefaultXRController> = {
  model: false,
  rayPointer: {
    rayModel: { color: POINTER_COLOR, opacity: 0.8 },
    cursorModel: {
      color: POINTER_COLOR,
      // Sobre el lienzo ya se ve la retícula del trazo.
      opacity: (pointer) =>
        pointer.getIntersection()?.object.name === 'board-surface' ? 0 : 0.8,
    },
  },
}
