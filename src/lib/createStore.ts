import { useSyncExternalStore } from 'react'

/** Estado compartido mínimo: lo leen tanto React como el bucle de render. */
export function createStore<T extends object>(initial: T) {
  let state = initial
  const listeners = new Set<() => void>()
  const get = () => state
  const set = (next: Partial<T>) => {
    state = { ...state, ...next }
    listeners.forEach((listener) => listener())
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const use = () => useSyncExternalStore(subscribe, get)
  return { get, set, use }
}
