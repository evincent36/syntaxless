// Creating, renaming, moving and deleting files and folders on disk (KIMP-001, KIMP-033,
// KIMP-042).

import { errorMessage, isNotFound, writeDiskFile } from './file-access'

const INVALID_CHARACTERS = /[\\/:*?"<>|]/

/**
 * Why a name can't be used, or null if it can (KIMP-001 FR-CD-003). Checks the name alone: whether
 * it's taken is checked against the folder with `isNameTaken`.
 */
export function nameProblem(name: string): string | null {
  if (!name) return 'Enter a name.'
  if (INVALID_CHARACTERS.test(name)) return 'A name can’t contain \\ / : * ? " < > |'
  if (name.endsWith('.')) return 'A name can’t end with a dot.'
  return null
}

/** KIMP-001 FR-CD-002: `.md` is added when the name has no extension. */
export function withMarkdownExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 && dot < name.length - 1 ? name : `${name}.md`
}

/**
 * Whether the folder already holds a file or folder with this name. Windows names ignore case,
 * so `Notes.md` is taken by `notes.md`. `except` is the entry being renamed.
 */
export async function isNameTaken(
  dir: FileSystemDirectoryHandle,
  name: string,
  except?: string,
): Promise<boolean> {
  const wanted = name.toLowerCase()
  for await (const handle of dir.values()) {
    if (handle.name === except) continue
    if (handle.name.toLowerCase() === wanted) return true
  }
  return false
}

/** An empty file (0 bytes, FR-CD-005). The caller has checked the name isn't taken. */
export function createEmptyFile(
  dir: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemFileHandle> {
  return dir.getFileHandle(name, { create: true })
}

export function createFolder(
  dir: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemDirectoryHandle> {
  return dir.getDirectoryHandle(name, { create: true })
}

/** The number of files in a folder, at any depth (KIMP-033 DR-MF-03.2). */
export async function countFiles(dir: FileSystemDirectoryHandle): Promise<number> {
  let count = 0
  for await (const handle of dir.values()) {
    count += handle.kind === 'file' ? 1 : await countFiles(handle)
  }
  return count
}

export function deleteEntry(
  dir: FileSystemDirectoryHandle,
  name: string,
  kind: FileSystemHandleKind,
): Promise<void> {
  return dir.removeEntry(name, { recursive: kind === 'directory' })
}

/**
 * A folder copy failed partway (FR-MF-003). The original is untouched; `copyName` is the partial
 * copy left behind for the user to remove.
 */
export class PartialCopyError extends Error {
  readonly copyName: string

  constructor(copyName: string, cause: unknown) {
    super(errorMessage(cause), { cause })
    this.name = 'PartialCopyError'
    this.copyName = copyName
  }
}

async function getEntry(
  dir: FileSystemDirectoryHandle,
  name: string,
  kind: FileSystemHandleKind,
): Promise<FileSystemHandle> {
  return kind === 'file' ? dir.getFileHandle(name) : dir.getDirectoryHandle(name)
}

async function exists(dir: FileSystemDirectoryHandle, name: string, kind: FileSystemHandleKind) {
  try {
    await getEntry(dir, name, kind)
    return true
  } catch (error) {
    if (isNotFound(error)) return false
    throw error
  }
}

async function copyFile(
  source: FileSystemFileHandle,
  dir: FileSystemDirectoryHandle,
  name: string,
) {
  const bytes = new Uint8Array(await (await source.getFile()).arrayBuffer())
  await writeDiskFile(await dir.getFileHandle(name, { create: true }), bytes)
}

async function copyFolderContents(
  source: FileSystemDirectoryHandle,
  target: FileSystemDirectoryHandle,
) {
  for await (const handle of source.values()) {
    if (handle.kind === 'file') await copyFile(handle, target, handle.name)
    else await copyFolderContents(handle, await createFolder(target, handle.name))
  }
}

/**
 * Moves by copying into `toDir` as `newName`, then deleting the original once the copy is complete
 * (KIMP-033 DR-MF-02.3, KIMP-042 DR-MV-02.3).
 */
async function copyAndDelete(
  fromDir: FileSystemDirectoryHandle,
  handle: FileSystemFileHandle | FileSystemDirectoryHandle,
  toDir: FileSystemDirectoryHandle,
  newName: string,
) {
  if (handle.kind === 'file') {
    await copyFile(handle, toDir, newName)
  } else {
    try {
      await copyFolderContents(handle, await createFolder(toDir, newName))
    } catch (error) {
      throw new PartialCopyError(newName, error)
    }
  }
  await deleteEntry(fromDir, handle.name, handle.kind)
}

/**
 * Moves an entry from `fromDir` to `toDir` as `newName` (the same folder for a rename), with the
 * browser's move() where it works, otherwise by copying and deleting.
 */
async function moveStep(
  fromDir: FileSystemDirectoryHandle,
  handle: FileSystemFileHandle | FileSystemDirectoryHandle,
  toDir: FileSystemDirectoryHandle,
  newName: string,
) {
  if (typeof handle.move === 'function') {
    try {
      const sameDir = await fromDir.isSameEntry(toDir)
      if (sameDir) await handle.move(newName)
      else await handle.move(toDir, newName)
      return
    } catch (error) {
      // A lost permission or a missing file fails the copy too: report the real reason.
      if (
        error instanceof DOMException &&
        ['NotAllowedError', 'SecurityError', 'NotFoundError'].includes(error.name)
      )
        throw error
      // If the move happened after all, there's nothing to copy. If it left something at the new
      // place, never copy over it.
      const moved = !(await exists(fromDir, handle.name, handle.kind))
      if (moved) return
      if (await exists(toDir, newName, handle.kind)) throw error
    }
  }
  await copyAndDelete(fromDir, handle, toDir, newName)
}

/**
 * Renames a file or folder within its folder and returns the handle under the new name
 * (KIMP-033 DR-MF-02.3, FR-MF-003). The caller has checked the new name isn't taken.
 */
export async function renameEntry(
  dir: FileSystemDirectoryHandle,
  handle: FileSystemFileHandle | FileSystemDirectoryHandle,
  newName: string,
): Promise<FileSystemHandle> {
  if (handle.name.toLowerCase() === newName.toLowerCase()) {
    // A change of case only. On Windows both names are the same entry, so copying `a.md` to `A.md`
    // and deleting `a.md` would delete the file. Go through a temporary name instead.
    const temporary = `${handle.name}.syntaxless-rename`
    await moveStep(dir, handle, dir, temporary)
    const renamed = (await getEntry(dir, temporary, handle.kind)) as typeof handle
    await moveStep(dir, renamed, dir, newName)
  } else {
    await moveStep(dir, handle, dir, newName)
  }
  return getEntry(dir, newName, handle.kind)
}

/**
 * Moves a file or folder from `fromDir` into `toDir`, keeping its name, and returns its handle there
 * (KIMP-042 DR-MV-02.3, FR-MV-004). The caller has checked the name isn't taken in `toDir` and
 * that `toDir` isn't inside the folder being moved.
 */
export async function moveEntry(
  fromDir: FileSystemDirectoryHandle,
  handle: FileSystemFileHandle | FileSystemDirectoryHandle,
  toDir: FileSystemDirectoryHandle,
): Promise<FileSystemHandle> {
  await moveStep(fromDir, handle, toDir, handle.name)
  return getEntry(toDir, handle.name, handle.kind)
}
