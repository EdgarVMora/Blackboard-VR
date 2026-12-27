import { useXRSessionModeSupported } from '@react-three/xr'
import { useState, useSyncExternalStore } from 'react'
import { xrStore } from './lib/xrStore'

const hasEmulator = () => xrStore.getState().emulator != null

export function EnterMR() {
  // El soporte se consulta una sola vez al montar. El emulador de desarrollo carga
  // después, así que la `key` obliga a consultarlo de nuevo cuando aparece.
  const emulated = useSyncExternalStore(xrStore.subscribe, hasEmulator)
  return <EnterButton key={String(emulated)} />
}

function EnterButton() {
  const supported = useXRSessionModeSupported('immersive-ar')
  const [error, setError] = useState<string | null>(null)

  const enter = async () => {
    setError(null)
    try {
      await xrStore.enterAR()
    } catch (cause) {
      console.error(cause)
      setError('No se pudo iniciar la sesión de realidad mixta.')
    }
  }

  return (
    <div className="hud">
      <button type="button" onClick={enter} disabled={!supported}>
        Entrar a MR
      </button>
      {supported === false && <p>Este navegador no admite realidad mixta. Ábrelo en el Quest.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
