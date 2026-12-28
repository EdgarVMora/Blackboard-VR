/** Boceto guardado en el visor que todavía no está en Supabase. */
export type PendingSketch = { id: string; createdAt: string; title: string; image: Blob }

const DB_NAME = 'pizarra-mr'
const STORE = 'pending-sketches'

let connection: Promise<IDBDatabase> | null = null

function toPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function open() {
  if (connection) return connection
  const request = indexedDB.open(DB_NAME, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
  connection = toPromise(request)
  // Si falla, el siguiente intento vuelve a abrirla.
  connection.catch(() => {
    connection = null
  })
  return connection
}

/** Espera a que quede escrito en disco, no solo pedido. */
async function write(change: (store: IDBObjectStore) => void) {
  const transaction = (await open()).transaction(STORE, 'readwrite')
  change(transaction.objectStore(STORE))
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export const addPending = (sketch: PendingSketch) => write((store) => store.put(sketch))
export const removePending = (id: string) => write((store) => store.delete(id))

export async function listPending(): Promise<PendingSketch[]> {
  const store = (await open()).transaction(STORE).objectStore(STORE)
  const sketches: PendingSketch[] = await toPromise(store.getAll())
  return sketches.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
