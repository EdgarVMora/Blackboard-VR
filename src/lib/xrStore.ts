import { createXRStore } from '@react-three/xr'
import { hideUnusableWebXR } from './emulatorSupport'

const MAX_FRAME_RATE = 90
/** Azul visible tanto sobre el papel claro como sobre la habitación. */
const POINTER_COLOR = '#1D6FE0'

/** La mayor frecuencia que admite el visor sin pasar de 90 Hz. */
function pickFrameRate(supported: ArrayLike<number>) {
  const allowed = Array.from(supported).filter((rate) => rate <= MAX_FRAME_RATE)
  return allowed.length > 0 ? Math.max(...allowed) : false
}

if (import.meta.env.DEV) await hideUnusableWebXR()

export const xrStore = createXRStore({
  // Emulador de Quest 3 incluido en la librería; solo en desarrollo.
  emulate: import.meta.env.DEV ? 'metaQuest3' : false,
  offerSession: false,
  frameRate: pickFrameRate,
  controller: {
    rayPointer: {
      rayModel: { color: POINTER_COLOR, opacity: 0.8 },
      cursorModel: {
        color: POINTER_COLOR,
        // Sobre el lienzo ya se ve la retícula del trazo.
        opacity: (pointer) =>
          pointer.getIntersection()?.object.name === 'board-surface' ? 0 : 0.8,
      },
    },
  },
  // Mínimo privilegio: la pizarra no necesita conocer la habitación ni las manos.
  handTracking: false,
  meshDetection: false,
  planeDetection: false,
  anchors: false,
  hitTest: false,
  domOverlay: false,
})
