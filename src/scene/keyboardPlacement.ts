import { MathUtils, type Object3D } from 'three'
import { KEYBOARD, TRAY } from './spatialTokens'

const STORAGE_KEY = 'pizarra-mr:keyboard'

/** Posición respecto a la pizarra: si la pizarra se mueve, el teclado va con ella. */
type Placement = { x: number; y: number; z: number; yaw: number; pitch: number }

const DEFAULT: Placement = { x: 0, y: KEYBOARD.y, z: TRAY.z, yaw: 0, pitch: -TRAY.tilt }

function load(): Placement {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    const keys = ['x', 'y', 'z', 'yaw', 'pitch'] as const
    const valid = saved && keys.every((key) => Number.isFinite(saved[key]) && Math.abs(saved[key]) < 5)
    return valid ? saved : DEFAULT
  } catch {
    return DEFAULT
  }
}

export function placeKeyboard(keyboard: Object3D) {
  const { x, y, z, yaw, pitch } = load()
  keyboard.position.set(x, y, z)
  keyboard.rotation.set(pitch, yaw, 0, 'YXZ')
}

export function saveKeyboardPlacement({ position, rotation }: Object3D) {
  const { x: pitch, y: yaw } = rotation.clone().reorder('YXZ')
  const { x, y, z } = position
  const placement = { x, y, z, yaw: MathUtils.euclideanModulo(yaw + Math.PI, 2 * Math.PI) - Math.PI, pitch }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(placement))
  } catch {
    // Sin almacenamiento disponible, el teclado solo no recordará su lugar.
  }
}
