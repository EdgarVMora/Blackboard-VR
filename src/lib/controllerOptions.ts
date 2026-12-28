import type { ComponentProps } from 'react'
import type { DefaultXRInputSourceRayPointer } from '@react-three/xr'

type RayPointerProps = ComponentProps<typeof DefaultXRInputSourceRayPointer>

/** Azul visible tanto sobre el papel claro como sobre la habitación. */
export const POINTER_COLOR = '#1D6FE0'

export const RAY_MODEL: RayPointerProps['rayModel'] = { color: POINTER_COLOR, opacity: 0.8 }

export const CURSOR_MODEL: RayPointerProps['cursorModel'] = {
  color: POINTER_COLOR,
  // Sobre el lienzo ya se ve la retícula del trazo.
  opacity: (pointer) => (pointer.getIntersection()?.object.name === 'board-surface' ? 0 : 0.8),
}
