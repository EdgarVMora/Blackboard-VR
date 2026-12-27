/**
 * Chrome de escritorio expone `navigator.xr` aunque no haya visor, y el emulador
 * se niega a reemplazarlo. Lo oculta solo si no puede abrir sesiones inmersivas,
 * así que en un visor real no cambia nada. Usar únicamente en desarrollo.
 */
export async function hideUnusableWebXR() {
  const xr = navigator.xr
  if (!xr) return
  const supported = await Promise.all(
    (['immersive-ar', 'immersive-vr'] as const).map((mode) =>
      xr.isSessionSupported(mode).catch(() => false),
    ),
  )
  if (supported.some(Boolean)) return
  Object.defineProperty(navigator, 'xr', { value: undefined, configurable: true })
}
