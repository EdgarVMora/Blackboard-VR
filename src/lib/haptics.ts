const HOVER_MS = 15

/** Pulso corto en el control. No hace nada con mouse o sin motor háptico. */
export function pulse(inputSource: XRInputSource | undefined, ms = HOVER_MS, intensity = 0.4) {
  const actuator = inputSource?.gamepad?.hapticActuators?.[0]
  // El pulso es un extra: si el visor lo rechaza, la interacción sigue igual.
  actuator?.pulse(intensity, ms)?.catch(() => {})
}

/** Control que originó un evento de puntero, o `undefined` si fue el mouse. */
export function getInputSource(event: object): XRInputSource | undefined {
  const { pointerState } = event as { pointerState?: { inputSource?: XRInputSource } }
  return pointerState?.inputSource
}
