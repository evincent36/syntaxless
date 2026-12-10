// Writing the current file back safely (KIMP-003 HLR-SV-01).

import { decodeMarkdownFile, encodeMarkdownFile } from '@/modules/markdown-processing'
import { errorMessage, hasAccess, isNotFound, readDiskFile, writeDiskFile } from './file-access'

/** The file's text and modified time as last loaded or saved (FR-OP-006, FR-SV-004). */
export interface SavedCopy {
  text: string
  lastModified: number
}

export type SaveResult =
  | { kind: 'unchanged' }
  | { kind: 'written'; saved: SavedCopy }
  | { kind: 'changed-on-disk' }
  | { kind: 'missing' }
  | { kind: 'access-needed' }
  | { kind: 'failed'; reason: string }

export interface SaveOptions {
  /** The handle whose permission covers the file: the workspace folder, or the file itself. */
  accessHandle: FileSystemHandle
  /** Show the browser's permission prompt if access was lost (only after a click or key press). */
  ask: boolean
  /** Write even if the file changed on disk: the user chose Keep mine (KIMP-026 FR-EC-007). */
  force?: boolean
}

export async function saveFile(
  handle: FileSystemFileHandle,
  text: string,
  saved: SavedCopy,
  { accessHandle, ask, force = false }: SaveOptions,
): Promise<SaveResult> {
  // FR-SV-001: nothing to write, so the modified time stays as it is.
  if (text === saved.text && !force) return { kind: 'unchanged' }
  try {
    if (!(await hasAccess(accessHandle, ask))) return { kind: 'access-needed' }

    // FR-SV-002: never overwrite a change made by another tool. A changed modified time with the
    // same content (a touched file) isn't a change (KIMP-026 FR-EC-002).
    if (!force) {
      let disk
      try {
        disk = await readDiskFile(handle)
      } catch (error) {
        if (isNotFound(error)) return { kind: 'missing' }
        throw error
      }
      if (disk.lastModified !== saved.lastModified) {
        const onDisk = decodeMarkdownFile(disk.bytes)
        if (!onDisk.isUtf8 || onDisk.text !== saved.text) return { kind: 'changed-on-disk' }
      }
    }

    // FR-SV-003: the text keeps the loaded file's line endings, final newline and BOM.
    const lastModified = await writeDiskFile(handle, encodeMarkdownFile(text))
    return { kind: 'written', saved: { text, lastModified } }
  } catch (error) {
    return { kind: 'failed', reason: errorMessage(error) }
  }
}
