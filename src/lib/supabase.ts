import { createClient } from '@supabase/supabase-js'
import { createStore } from './createStore'

const REQUEST_TIMEOUT_MS = 20_000

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL
const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Todo lo que empieza con VITE_ queda público dentro de la app.
if (key?.startsWith('sb_secret_')) {
  throw new Error('Clave secreta de Supabase en la app: usa la que empieza con sb_publishable_')
}

/** `null` si falta configurarlo: los bocetos se quedan en el visor. */
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: { detectSessionInUrl: false },
        global: {
          fetch: (input, init) =>
            fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
        },
      })
    : null

const account = createStore<{ userId: string | null; email: string | null }>({
  userId: null,
  email: null,
})
export const useAccount = account.use
export const getUserId = () => account.get().userId

const listeners = new Set<() => void>()
/** Avisa al iniciar sesión, también cuando se recupera una sesión guardada. */
export function onSignedIn(listener: () => void) {
  listeners.add(listener)
}

supabase?.auth.onAuthStateChange((_, session) => {
  const userId = session?.user.id ?? null
  const isNew = userId !== null && userId !== getUserId()
  account.set({ userId, email: session?.user.email ?? null })
  // Fuera de este aviso: la librería se bloquea si se la llama desde aquí.
  if (isNew) setTimeout(() => listeners.forEach((listener) => listener()))
})
