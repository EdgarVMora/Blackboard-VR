import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three'
import { getReach, type Reach } from './boardReach'
import { BOARD } from './spatialTokens'

/** Cada distancia recuerda su propio lugar. */
const STORAGE_KEYS: Record<Reach, string> = {
  far: 'pizarra-mr:placement',
  near: 'pizarra-mr:placement-near',
}
const UP = new Vector3(0, 1, 0)

/**
 * Posición de la pizarra respecto a la cabeza (altura de ojos y hacia dónde
 * mira), no a la habitación: así aparece igual de cómoda en cualquier lugar.
 */
type Placement = { x: number; y: number; z: number; yaw: number; pitch: number }

const DEFAULTS: Record<Reach, Placement> = {
  far: { x: 0, y: -BOARD.belowEyes, z: -BOARD.distance, yaw: 0, pitch: 0 },
  near: { x: 0, y: -BOARD.nearBelowEyes, z: -BOARD.nearDistance, yaw: 0, pitch: 0 },
}

function readHead({ transform }: XRViewerPose) {
  const { position: p, orientation: o } = transform
  const yaw = new Euler().setFromQuaternion(new Quaternion(o.x, o.y, o.z, o.w), 'YXZ').y
  return { position: new Vector3(p.x, p.y, p.z), yaw }
}

function load(): Placement {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS[getReach()]) ?? 'null')
    const keys = ['x', 'y', 'z', 'yaw', 'pitch'] as const
    const valid = saved && keys.every((key) => Number.isFinite(saved[key]) && Math.abs(saved[key]) < 5)
    return valid ? saved : DEFAULTS[getReach()]
  } catch {
    return DEFAULTS[getReach()]
  }
}

export function placeBoard(board: Object3D, pose: XRViewerPose) {
  const head = readHead(pose)
  const { x, y, z, yaw, pitch } = load()
  board.position.set(x, y, z).applyAxisAngle(UP, head.yaw).add(head.position)
  board.rotation.set(pitch, yaw + head.yaw, 0, 'YXZ')
}

export function savePlacement(board: Object3D, pose: XRViewerPose) {
  const head = readHead(pose)
  const { x, y, z } = board.position.clone().sub(head.position).applyAxisAngle(UP, -head.yaw)
  const { x: pitch, y: yaw } = new Euler().setFromQuaternion(board.quaternion, 'YXZ')
  const relativeYaw = MathUtils.euclideanModulo(yaw - head.yaw + Math.PI, 2 * Math.PI) - Math.PI
  try {
    localStorage.setItem(STORAGE_KEYS[getReach()], JSON.stringify({ x, y, z, yaw: relativeYaw, pitch }))
  } catch {
    // Sin almacenamiento disponible, la pizarra solo no recordará su lugar.
  }
}
