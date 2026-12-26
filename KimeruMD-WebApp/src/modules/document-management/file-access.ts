// The browser file APIs Syntaxless uses. Only document-management calls these.

const MARKDOWN_PICKER_TYPES: FilePickerAcceptType[] = [
  { description: 'Markdown files', accept: { 'text/markdown': ['.md', '.markdown'] } },
]

export function supportsFolderAccess(): boolean {
  return typeof window.showDirectoryPicker === 'function'
}

export function supportsFileHandles(): boolean {
  return typeof window.showOpenFilePicker === 'function'
}

/** True when the user closed a picker without choosing (nothing should change). */
export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function isNotFound(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError'
}

/** A folder, given its path relative to the workspace root (`''` for the root). */
export async function folderAt(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<FileSystemDirectoryHandle> {
  let dir = root
  for (const part of path ? path.split('/') : []) dir = await dir.getDirectoryHandle(part)
  return dir
}

/** The folder holding a file, given its path relative to the workspace root. */
export async function parentFolder(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<FileSystemDirectoryHandle> {
  return folderAt(root, parentPath(path))
}

/** `a/b/c.md` gives `a/b`; a name at the root gives `''`. */
export function parentPath(path: string): string {
  const slash = path.lastIndexOf('/')
  return slash < 0 ? '' : path.slice(0, slash)
}

export function joinPath(parent: string, name: string): string {
  return parent ? `${parent}/${name}` : name
}

/** `name.syntaxless-conflict.md`, or `name.syntaxless-conflict-2.md` and so on if that exists (FR-EC-008). */
export async function conflictCopyName(
  dir: FileSystemDirectoryHandle,
  name: string,
): Promise<string> {
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  for (let number = 1; ; number++) {
    const candidate = `${base}.syntaxless-conflict${number > 1 ? `-${number}` : ''}${extension}`
    try {
      await dir.getFileHandle(candidate)
    } catch (error) {
      if (isNotFound(error)) return candidate
      throw error
    }
  }
}

export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return (await window.showDirectoryPicker?.({ mode: 'readwrite' })) ?? null
  } catch (error) {
    if (isAbort(error)) return null
    throw error
  }
}

/** Whether the browser can hand over a folder's files read-only (KIMP-002 HLR-OP-04). */
export function supportsReadOnlyFolder(): boolean {
  return 'webkitdirectory' in HTMLInputElement.prototype
}

/**
 * The files of a folder picked through the browser's folder upload, or null if cancelled. Nothing
 * is uploaded: the files are only read in the page.
 */
export function pickFolderFiles(): Promise<File[] | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.webkitdirectory = true
    input.hidden = true
    const finish = (files: File[] | null) => {
      input.remove()
      resolve(files)
    }
    input.addEventListener('change', () => finish([...(input.files ?? [])]))
    input.addEventListener('cancel', () => finish(null))
    document.body.append(input)
    input.click()
  })
}

export async function pickMarkdownFile(): Promise<FileSystemFileHandle | null> {
  try {
    const handles = await window.showOpenFilePicker?.({
      types: MARKDOWN_PICKER_TYPES,
      excludeAcceptAllOption: true,
      multiple: false,
    })
    return handles?.[0] ?? null
  } catch (error) {
    if (isAbort(error)) return null
    throw error
  }
}

export function supportsSaveFilePicker(): boolean {
  return typeof window.showSaveFilePicker === 'function'
}

/** KIMP-001 FR-CD-006: where to save a new file when no folder is open. Null if cancelled. */
export async function pickNewMarkdownFile(): Promise<FileSystemFileHandle | null> {
  try {
    return (
      (await window.showSaveFilePicker?.({
        suggestedName: 'untitled.md',
        types: MARKDOWN_PICKER_TYPES,
      })) ?? null
    )
  } catch (error) {
    if (isAbort(error)) return null
    throw error
  }
}

/**
 * KIMP-004 FR-EX-001: where to save a copy, starting in the current file's folder when there is
 * one. Null if cancelled.
 */
export async function pickCopyLocation(
  suggestedName: string,
  startIn: FileSystemHandle | null,
): Promise<FileSystemFileHandle | null> {
  try {
    return (
      (await window.showSaveFilePicker?.({
        suggestedName,
        types: MARKDOWN_PICKER_TYPES,
        ...(startIn ? { startIn } : {}),
      })) ?? null
    )
  } catch (error) {
    if (isAbort(error)) return null
    throw error
  }
}

/** KIMP-004 FR-EX-001: the browser's download, where there's no save dialog. */
export function downloadFile(name: string, bytes: Uint8Array) {
  const url = URL.createObjectURL(
    new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'text/markdown' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // The download has started from the URL by the time this runs.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Checks read and write access to a handle. With `ask`, shows the browser's permission prompt,
 * which only works right after a click or key press (KIMP-003 FR-SV-009).
 */
export async function hasAccess(handle: FileSystemHandle, ask: boolean): Promise<boolean> {
  if (!handle.queryPermission) return true
  const state = await handle.queryPermission({ mode: 'readwrite' })
  if (state === 'granted') return true
  if (!ask || !handle.requestPermission) return false
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'
}

export interface DiskFile {
  bytes: Uint8Array<ArrayBuffer>
  lastModified: number
  size: number
}

export async function readDiskFile(handle: FileSystemFileHandle): Promise<DiskFile> {
  const file = await handle.getFile()
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    lastModified: file.lastModified,
    size: file.size,
  }
}

/** Writes the whole file, then returns its new modified time. */
export async function writeDiskFile(
  handle: FileSystemFileHandle,
  bytes: Uint8Array,
): Promise<number> {
  const writable = await handle.createWritable()
  try {
    await writable.write(bytes as Uint8Array<ArrayBuffer>)
  } catch (error) {
    await writable.abort().catch(() => {})
    throw error
  }
  await writable.close()
  return (await handle.getFile()).lastModified
}

export function errorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotFoundError') return 'the file no longer exists'
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError')
      return 'access was denied'
    if (error.name === 'NoModificationAllowedError') return 'the file is locked'
    if (error.name === 'QuotaExceededError') return 'the disk is full'
  }
  return error instanceof Error && error.message ? error.message : 'unknown error'
}
