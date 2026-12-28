import { createStore } from '../lib/createStore'

/** `near`: al alcance de la mano, para tocarla. `far`: para verla y apuntar. */
export type Reach = 'near' | 'far'

const store = createStore<{ reach: Reach }>({ reach: 'far' })

export const getReach = () => store.get().reach
export const useReach = () => store.use().reach
export const setReach = (reach: Reach) => store.set({ reach })
export const toggleReach = () => setReach(getReach() === 'near' ? 'far' : 'near')
