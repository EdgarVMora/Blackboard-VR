import { createXRStore } from '@react-three/xr'
import { ToolController } from '../scene/ToolController'
import { CONTROLLER_OPTIONS } from './controllerOptions'
import { hideUnusableWebXR } from './emulatorSupport'

const MAX_FRAME_RATE = 90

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
  controller: { left: CONTROLLER_OPTIONS, right: ToolController },
  // Descripción de los botones servida por la propia app, sin servidores externos.
  baseAssetPath: new URL('/assets/controllers/', window.location.href).href,
  defaultControllerProfileId: 'meta-quest-touch-plus',
  // Mínimo privilegio: la pizarra no necesita conocer la habitación ni las manos.
  handTracking: false,
  meshDetection: false,
  planeDetection: false,
  anchors: false,
  hitTest: false,
  domOverlay: false,
})
