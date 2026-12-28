import { useXR } from '@react-three/xr'
import { BackSide } from 'three'
import { useFocusMode } from './focusMode'
import { COLORS } from './spatialTokens'

/** Fondo oscuro de concentración: tapa la habitación mientras está activo. */
export function FocusBackdrop() {
  const enabled = useFocusMode()
  const inSession = useXR((state) => state.session != null)
  if (!enabled || !inSession) return null
  return (
    <mesh renderOrder={-1} raycast={() => null}>
      <sphereGeometry args={[20, 16, 12]} />
      <meshBasicMaterial color={COLORS.backdrop} side={BackSide} depthWrite={false} />
    </mesh>
  )
}
