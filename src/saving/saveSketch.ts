import { sketch } from '../drawing/sketch'
import { createStore } from '../lib/createStore'
import { getUserId, onSignedIn, supabase } from '../lib/supabase'
import { addPending, listPending, removePending, type PendingSketch } from './pendingSketches'

const BUCKET = 'sketches'
const UNIQUE_VIOLATION = '23505'
const MESSAGE_MS = 5000

type SaveState = 'idle' | 'saving' | 'uploaded' | 'local' | 'failed'

const store = createStore<{ state: SaveState; pending: number }>({ state: 'idle', pending: 0 })
export const useSaveStatus = store.use

let messageTimer = 0
function announce(state: SaveState) {
  window.clearTimeout(messageTimer)
  store.set({ state })
  if (state !== 'saving') messageTimer = window.setTimeout(() => store.set({ state: 'idle' }), MESSAGE_MS)
}

function exportImage() {
  return new Promise<Blob>((resolve, reject) => {
    sketch.canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo crear la imagen'))),
      'image/png',
    )
  })
}

/**
 * Sube la imagen y después su ficha. Se puede repetir sin duplicar: si un intento
 * anterior quedó a medias, lo que ya existe se da por bueno.
 */
async function upload({ id, createdAt, title, image }: PendingSketch, userId: string) {
  if (!supabase) return
  const path = `${userId}/${id}.png`
  const file = await supabase.storage.from(BUCKET).upload(path, image, { contentType: 'image/png' })
  const alreadyUploaded =
    file.error && 'statusCode' in file.error && String(file.error.statusCode) === '409'
  if (file.error && !alreadyUploaded) throw file.error

  const row = await supabase
    .from('sketches')
    .insert({ id, user_id: userId, created_at: createdAt, title, image_path: path })
  if (row.error && row.error.code !== UNIQUE_VIOLATION) throw row.error
}

async function uploadPending() {
  try {
    for (const pending of await listPending()) {
      const userId = getUserId()
      if (!userId) break
      await upload(pending, userId)
      await removePending(pending.id)
    }
  } catch (cause) {
    // Sigue guardado en el visor; se reintenta al volver la conexión o al reabrir.
    console.warn('No se pudo subir un boceto:', cause)
  }
  store.set({ pending: (await listPending()).length })
}

let queue = Promise.resolve()
/** Una subida a la vez, para no enviar dos veces el mismo boceto. */
function syncPending() {
  queue = queue.then(uploadPending).catch((cause) => console.error(cause))
  return queue
}

let lastSaved: { id: string; revision: number } | null = null

async function storeLocally(revision: number) {
  const now = new Date()
  const date = now.toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
  const id = crypto.randomUUID()
  await addPending({
    id,
    createdAt: now.toISOString(),
    title: `Boceto ${date}`,
    image: await exportImage(),
  })
  lastSaved = { id, revision }
  return id
}

/** Guarda primero en el visor y luego sube: sin internet no se pierde nada. */
export async function saveSketch() {
  if (store.get().state === 'saving') return
  announce('saving')
  try {
    sketch.end()
    sketch.endNote()
    // Pulsar dos veces sin cambiar el dibujo no crea otra copia.
    const revision = sketch.getRevision()
    const id = lastSaved?.revision === revision ? lastSaved.id : await storeLocally(revision)
    await syncPending()
    const isPending = (await listPending()).some((pending) => pending.id === id)
    announce(isPending ? 'local' : 'uploaded')
  } catch (cause) {
    console.error(cause)
    announce('failed')
  }
}

onSignedIn(syncPending)
window.addEventListener('online', syncPending)
void syncPending()
