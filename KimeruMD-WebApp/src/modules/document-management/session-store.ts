// The remembered workspace (KIMP-039, ADR-0006): the last folder or file handle, the current file
// and the explorer layout, kept in IndexedDB so a refresh or a new visit can restore them. This
// module owns the database; nothing else in KimeruMD touches IndexedDB. Document text is never
// stored here: a restored file is always read from disk (DR-SR-03.1).
//
// Every function fails quietly: if storage is blocked or broken, KimeruMD starts from the start
// screen as before (DR-SR-03.3).

const DB_NAME = 'kimerumd'
const STORE = 'session'
const KEY = 'workspace'

export interface ExplorerLayout {
  open: boolean
  width: number
  /** Paths of the expanded folders, relative to the workspace root. */
  expanded: string[]
}

export type RememberedWorkspace =
  | {
      kind: 'folder'
      handle: FileSystemDirectoryHandle
      currentPath: string | null
      explorer: ExplorerLayout
    }
  | { kind: 'file'; handle: FileSystemFileHandle; currentPath: null; explorer: ExplorerLayout }

/** False in browsers (and test environments) without IndexedDB: nothing is remembered. */
export function canRemember(): boolean {
  return typeof indexedDB !== 'undefined'
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
    request.onblocked = () => reject(new Error('IndexedDB open blocked'))
  })
}

/** Runs one request on the store and closes the database when its transaction ends. */
async function withStore<T>(
  mode: IDBTransactionMode,
  makeRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = makeRequest(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB failed'))
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB aborted'))
    })
  } finally {
    db.close()
  }
}

function isLayout(value: unknown): value is ExplorerLayout {
  const layout = value as ExplorerLayout | null
  return (
    !!layout &&
    typeof layout.open === 'boolean' &&
    typeof layout.width === 'number' &&
    Array.isArray(layout.expanded) &&
    layout.expanded.every((path) => typeof path === 'string')
  )
}

function isRemembered(value: unknown): value is RememberedWorkspace {
  const record = value as RememberedWorkspace | null
  if (!record || !isLayout(record.explorer) || typeof record.handle !== 'object') return false
  if (record.kind === 'folder') {
    return (
      record.handle?.kind === 'directory' &&
      (record.currentPath === null || typeof record.currentPath === 'string')
    )
  }
  return record.kind === 'file' && record.handle?.kind === 'file'
}

// Writes run one at a time, in order, so a later write never lands before an earlier one.
let writes: Promise<void> = Promise.resolve()

function queueWrite(write: () => Promise<unknown>): Promise<void> {
  writes = writes.then(write).then(
    () => undefined,
    () => undefined,
  )
  return writes
}

/** The remembered workspace, or null when there's none or storage can't be read. */
export async function loadWorkspace(): Promise<RememberedWorkspace | null> {
  if (!canRemember()) return null
  try {
    await writes
    const value = await withStore<unknown>('readonly', (store) => store.get(KEY))
    return isRemembered(value) ? value : null
  } catch {
    return null
  }
}

export function rememberWorkspace(workspace: RememberedWorkspace): Promise<void> {
  if (!canRemember()) return Promise.resolve()
  return queueWrite(() => withStore('readwrite', (store) => store.put(workspace, KEY)))
}

export function forgetWorkspace(): Promise<void> {
  if (!canRemember()) return Promise.resolve()
  return queueWrite(() => withStore('readwrite', (store) => store.delete(KEY)))
}
