import { createStore } from './createStore'

export type Hand = 'left' | 'right'

const STORAGE_KEY = 'pizarra-mr:hand'

function load(): Hand {
  try {
    // Zurdo por defecto: es la mano de quien usa esta pizarra.
    return localStorage.getItem(STORAGE_KEY) === 'right' ? 'right' : 'left'
  } catch {
    return 'left'
  }
}

/** Mano que dibuja. La otra controla el zoom. */
const store = createStore<{ hand: Hand }>({ hand: load() })

export const getDrawingHand = () => store.get().hand
export const useDrawingHand = () => store.use().hand

export function toggleDrawingHand() {
  const hand = getDrawingHand() === 'left' ? 'right' : 'left'
  store.set({ hand })
  try {
    localStorage.setItem(STORAGE_KEY, hand)
  } catch {
    // Sin almacenamiento disponible, solo no se recordará la próxima vez.
  }
}
