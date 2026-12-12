// An in-memory stand-in for the File System Access API, for unit and component tests.
// Handles behave like the browser's: reads return a File with a modified time, writes go through
// createWritable(), and permission can be revoked. The test can also change files "externally".

export type FakeTree = { [name: string]: string | Uint8Array | FakeTree }

interface FakeEntry {
  bytes: Uint8Array
  lastModified: number
}

export class FakeFileSystem {
  permission: PermissionState = 'granted'
  /** What requestPermission() answers. */
  grantOnRequest = true
  permissionRequests = 0
  /** When set, writes fail with this DOMException name. */
  failWrites: string | null = null
  /** When set, this many more writes succeed and the rest fail (a copy that fails partway). */
  writesLeft: number | null = null
  /**
   * What handle.move() renames or moves into another folder: everything, files only (it fails on
   * folders), or nothing (it fails on every handle). It always exists, as in Edge and Chrome.
   */
  moveSupport: 'all' | 'files' | 'none' = 'all'
  /** Paths written by the app, in order. */
  readonly writes: string[] = []
  /** Paths whose File was read (getFile), in order. */
  readonly reads: string[] = []
  readonly root: FakeDirectoryHandle
  private clock = 1_700_000_000_000

  constructor(name: string, tree: FakeTree) {
    this.root = new FakeDirectoryHandle(this, name, null)
    this.add(this.root, tree)
  }

  tick(): number {
    this.clock += 1000
    return this.clock
  }

  private add(dir: FakeDirectoryHandle, tree: FakeTree) {
    for (const [name, value] of Object.entries(tree)) {
      if (typeof value === 'string' || value instanceof Uint8Array) {
        dir.files.set(name, { bytes: toBytes(value), lastModified: this.tick() })
      } else {
        const child = new FakeDirectoryHandle(this, name, dir)
        dir.folders.set(name, child)
        this.add(child, value)
      }
    }
  }

  private locate(path: string): { dir: FakeDirectoryHandle; name: string } {
    const parts = path.split('/')
    const name = parts.pop()!
    let dir = this.root
    for (const part of parts) {
      const next = dir.folders.get(part)
      if (!next) throw new Error(`No folder ${part} in ${path}`)
      dir = next
    }
    return { dir, name }
  }

  /** Whether a file or folder exists at the path. */
  has(path: string): boolean {
    try {
      const { dir, name } = this.locate(path)
      return dir.files.has(name) || dir.folders.has(name)
    } catch {
      return false
    }
  }

  /** The names in a folder (`''` for the root), folders and files, sorted. */
  list(path = ''): string[] {
    const dir = path ? this.locate(`${path}/_`).dir : this.root
    return [...dir.folders.keys(), ...dir.files.keys()].sort()
  }

  entry(path: string): FakeEntry | undefined {
    const { dir, name } = this.locate(path)
    return dir.files.get(name)
  }

  read(path: string): string {
    const entry = this.entry(path)
    if (!entry) throw new Error(`No file ${path}`)
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(entry.bytes)
  }

  bytes(path: string): Uint8Array {
    return this.entry(path)!.bytes
  }

  lastModified(path: string): number {
    return this.entry(path)!.lastModified
  }

  /** Another tool changes (or creates) a file. */
  writeExternally(path: string, content: string | Uint8Array) {
    const { dir, name } = this.locate(path)
    dir.files.set(name, { bytes: toBytes(content), lastModified: this.tick() })
  }

  /** Another tool touches a file without changing it. */
  touch(path: string) {
    this.entry(path)!.lastModified = this.tick()
  }

  remove(path: string) {
    const { dir, name } = this.locate(path)
    dir.files.delete(name)
  }

  fileHandle(path: string): FileSystemFileHandle {
    const { dir, name } = this.locate(path)
    return new FakeFileHandle(this, dir, name) as unknown as FileSystemFileHandle
  }

  get rootHandle(): FileSystemDirectoryHandle {
    return this.root as unknown as FileSystemDirectoryHandle
  }

  async queryPermission(): Promise<PermissionState> {
    return this.permission
  }

  async requestPermission(): Promise<PermissionState> {
    this.permissionRequests += 1
    if (this.grantOnRequest) this.permission = 'granted'
    return this.permission
  }
}

function toBytes(value: string | Uint8Array): Uint8Array {
  return typeof value === 'string' ? new TextEncoder().encode(value) : value
}

function join(parent: string, name: string) {
  return parent ? `${parent}/${name}` : name
}

/** Where move(newName) or move(folder, newName?) puts an entry: its folder and name. */
function moveTarget(
  from: FakeDirectoryHandle,
  name: string,
  target: string | FakeDirectoryHandle,
  newName?: string,
): [FakeDirectoryHandle, string] {
  return typeof target === 'string' ? [from, target] : [target, newName ?? name]
}

function notFound(name: string) {
  return new DOMException(`${name} not found`, 'NotFoundError')
}

class FakeDirectoryHandle {
  readonly kind = 'directory'
  readonly files = new Map<string, FakeEntry>()
  readonly folders = new Map<string, FakeDirectoryHandle>()
  private readonly fs: FakeFileSystem
  name: string
  parent: FakeDirectoryHandle | null

  constructor(fs: FakeFileSystem, name: string, parent: FakeDirectoryHandle | null) {
    this.fs = fs
    this.name = name
    this.parent = parent
  }

  get path(): string {
    return this.parent ? join(this.parent.path, this.name) : ''
  }

  async *values() {
    for (const folder of this.folders.values()) yield folder
    for (const name of this.files.keys()) yield new FakeFileHandle(this.fs, this, name)
  }

  async *entries() {
    for await (const handle of this.values()) yield [handle.name, handle] as const
  }

  async getFileHandle(name: string, options?: { create?: boolean }) {
    if (!this.files.has(name)) {
      if (!options?.create) throw notFound(name)
      if (this.folders.has(name)) throw new DOMException(name, 'TypeMismatchError')
      this.files.set(name, { bytes: new Uint8Array(), lastModified: this.fs.tick() })
    }
    return new FakeFileHandle(this.fs, this, name)
  }

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    let folder = this.folders.get(name)
    if (!folder) {
      if (!options?.create) throw notFound(name)
      if (this.files.has(name)) throw new DOMException(name, 'TypeMismatchError')
      folder = new FakeDirectoryHandle(this.fs, name, this)
      this.folders.set(name, folder)
    }
    return folder
  }

  async removeEntry(name: string, options?: { recursive?: boolean }) {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    if (this.files.delete(name)) return
    const folder = this.folders.get(name)
    if (!folder) throw notFound(name)
    if (!options?.recursive && (folder.files.size > 0 || folder.folders.size > 0))
      throw new DOMException(`${name} isn't empty`, 'InvalidModificationError')
    this.folders.delete(name)
  }

  async isSameEntry(other: unknown): Promise<boolean> {
    return other === this
  }

  /** Whether `dir` is this folder or inside it. */
  contains(dir: FakeDirectoryHandle): boolean {
    for (let at: FakeDirectoryHandle | null = dir; at; at = at.parent) if (at === this) return true
    return false
  }

  async move(target: string | FakeDirectoryHandle, newName?: string) {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    if (this.fs.moveSupport !== 'all' || !this.parent)
      throw new DOMException('move not supported', 'NotSupportedError')
    if (!this.parent.folders.has(this.name)) throw notFound(this.name)
    const [dir, name] = moveTarget(this.parent, this.name, target, newName)
    if (this.contains(dir)) throw new DOMException('into itself', 'InvalidModificationError')
    this.parent.folders.delete(this.name)
    this.name = name
    this.parent = dir
    dir.folders.set(name, this)
  }

  queryPermission() {
    return this.fs.queryPermission()
  }

  requestPermission() {
    return this.fs.requestPermission()
  }
}

class FakeFileHandle {
  readonly kind = 'file'
  private readonly fs: FakeFileSystem
  private dir: FakeDirectoryHandle
  name: string

  constructor(fs: FakeFileSystem, dir: FakeDirectoryHandle, name: string) {
    this.fs = fs
    this.dir = dir
    this.name = name
  }

  private get path() {
    return join(this.dir.path, this.name)
  }

  async isSameEntry(other: unknown): Promise<boolean> {
    return other instanceof FakeFileHandle && other.fs === this.fs && other.path === this.path
  }

  async getFile(): Promise<File> {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    const entry = this.dir.files.get(this.name)
    if (!entry) throw notFound(this.name)
    this.fs.reads.push(this.path)
    return new File([entry.bytes as Uint8Array<ArrayBuffer>], this.name, {
      lastModified: entry.lastModified,
    })
  }

  async createWritable() {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    if (this.fs.failWrites) throw new DOMException('write failed', this.fs.failWrites)
    if (this.fs.writesLeft !== null) {
      if (this.fs.writesLeft <= 0) throw new DOMException('write failed', 'QuotaExceededError')
      this.fs.writesLeft -= 1
    }
    const chunks: Uint8Array[] = []
    return {
      write: async (data: Uint8Array | string) => {
        chunks.push(toBytes(data))
      },
      abort: async () => {},
      close: async () => {
        const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
        let offset = 0
        for (const chunk of chunks) {
          bytes.set(chunk, offset)
          offset += chunk.length
        }
        this.dir.files.set(this.name, { bytes, lastModified: this.fs.tick() })
        this.fs.writes.push(this.path)
      },
    }
  }

  async move(target: string | FakeDirectoryHandle, newName?: string) {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    if (this.fs.moveSupport === 'none')
      throw new DOMException('move not supported', 'NotSupportedError')
    const entry = this.dir.files.get(this.name)
    if (!entry) throw notFound(this.name)
    const [dir, name] = moveTarget(this.dir, this.name, target, newName)
    this.dir.files.delete(this.name)
    dir.files.set(name, entry)
    this.dir = dir
    this.name = name
  }

  queryPermission() {
    return this.fs.queryPermission()
  }

  requestPermission() {
    return this.fs.requestPermission()
  }
}
