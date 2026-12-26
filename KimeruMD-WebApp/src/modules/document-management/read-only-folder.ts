// A folder opened read-only (KIMP-002 HLR-OP-04, ADR-0009): the files the browser's folder upload
// gave, behind the same handles the rest of the module uses for a real folder. It's for folders
// that Edge and Chrome refuse to open for editing, such as `.claude` in the home folder.
//
// Every write fails here, whatever the UI offers, so nothing in the folder can be changed.

import { isImageName } from './workspace-images'
import { isMarkdownName, SKIPPED_FOLDERS } from './workspace-tree'

function refuse(): never {
  throw new DOMException('the folder is open read-only', 'NotAllowedError')
}

class ReadOnlyFile {
  readonly kind = 'file'
  readonly name: string
  private readonly file: File

  constructor(file: File) {
    this.name = file.name
    this.file = file
  }

  /** The file as it was when the folder was opened: reading it fails if it has changed since. */
  async getFile() {
    return this.file
  }

  async createWritable() {
    refuse()
  }

  async isSameEntry(other: unknown) {
    return other === this
  }
}

class ReadOnlyFolder {
  readonly kind = 'directory'
  readonly name: string
  private readonly items = new Map<string, ReadOnlyFile | ReadOnlyFolder>()

  constructor(name: string) {
    this.name = name
  }

  /** Adds a file at its path in this folder, with the folders on the way. */
  add(parts: string[], file: File) {
    const [name, ...rest] = parts
    if (rest.length === 0) {
      this.items.set(name, new ReadOnlyFile(file))
      return
    }
    let child = this.items.get(name)
    if (!(child instanceof ReadOnlyFolder)) {
      child = new ReadOnlyFolder(name)
      this.items.set(name, child)
    }
    child.add(rest, file)
  }

  async *values() {
    yield* this.items.values()
  }

  async getFileHandle(name: string, options?: { create?: boolean }) {
    return this.get(name, 'file', options)
  }

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    return this.get(name, 'directory', options)
  }

  async removeEntry() {
    refuse()
  }

  async isSameEntry(other: unknown) {
    return other === this
  }

  private get(name: string, kind: 'file' | 'directory', options?: { create?: boolean }) {
    const item = this.items.get(name)
    if (item?.kind === kind) return item
    if (item) throw new DOMException(name, 'TypeMismatchError')
    if (options?.create) refuse()
    throw new DOMException(`${name} not found`, 'NotFoundError')
  }
}

/**
 * The folder holding the uploaded files, or null if there are none. Only Markdown files and images
 * are kept: a folder such as `.claude` also holds credentials and logs, which are never read
 * (FR-OP-014).
 */
export function readOnlyFolder(files: Iterable<File>): FileSystemDirectoryHandle | null {
  let root: ReadOnlyFolder | null = null
  for (const file of files) {
    // The path starts with the picked folder's own name.
    const [rootName, ...parts] = file.webkitRelativePath.split('/')
    if (parts.length === 0) continue
    root ??= new ReadOnlyFolder(rootName)
    if (!isMarkdownName(file.name) && !isImageName(file.name)) continue
    if (parts.some((part) => SKIPPED_FOLDERS.has(part))) continue
    root.add(parts, file)
  }
  return root as unknown as FileSystemDirectoryHandle | null
}

/** Whether a handle is a read-only folder, or a file in one. */
export function isReadOnlyHandle(handle: FileSystemHandle | null): boolean {
  const value: unknown = handle
  return value instanceof ReadOnlyFolder || value instanceof ReadOnlyFile
}
