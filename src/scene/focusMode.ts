import { createStore } from '../lib/createStore'

const store = createStore({ enabled: false })

export function toggleFocusMode() {
  store.set({ enabled: !store.get().enabled })
}

export function useFocusMode() {
  return store.use().enabled
}
