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
  /** Paths written by the app, in order. */
  readonly writes: string[] = []
  /** Paths whose File was read (getFile), in order. */
  readonly reads: string[] = []
  readonly root: FakeDirectoryHandle
  private clock = 1_700_000_000_000

  constructor(name: string, tree: FakeTree) {
    this.root = new FakeDirectoryHandle(this, name, '')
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
        const child = new FakeDirectoryHandle(this, name, join(dir.path, name))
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

class FakeDirectoryHandle {
  readonly kind = 'directory'
  readonly files = new Map<string, FakeEntry>()
  readonly folders = new Map<string, FakeDirectoryHandle>()
  private readonly fs: FakeFileSystem
  readonly name: string
  readonly path: string

  constructor(fs: FakeFileSystem, name: string, path: string) {
    this.fs = fs
    this.name = name
    this.path = path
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
      if (!options?.create) throw new DOMException(`${name} not found`, 'NotFoundError')
      this.files.set(name, { bytes: new Uint8Array(), lastModified: this.fs.tick() })
    }
    return new FakeFileHandle(this.fs, this, name)
  }

  async getDirectoryHandle(name: string) {
    const folder = this.folders.get(name)
    if (!folder) throw new DOMException(`${name} not found`, 'NotFoundError')
    return folder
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
  private readonly dir: FakeDirectoryHandle
  readonly name: string

  constructor(fs: FakeFileSystem, dir: FakeDirectoryHandle, name: string) {
    this.fs = fs
    this.dir = dir
    this.name = name
  }

  private get path() {
    return join(this.dir.path, this.name)
  }

  async getFile(): Promise<File> {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    const entry = this.dir.files.get(this.name)
    if (!entry) throw new DOMException(`${this.name} not found`, 'NotFoundError')
    this.fs.reads.push(this.path)
    return new File([entry.bytes as Uint8Array<ArrayBuffer>], this.name, {
      lastModified: entry.lastModified,
    })
  }

  async createWritable() {
    if (this.fs.permission !== 'granted') throw new DOMException('denied', 'NotAllowedError')
    if (this.fs.failWrites) throw new DOMException('write failed', this.fs.failWrites)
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

  queryPermission() {
    return this.fs.queryPermission()
  }

  requestPermission() {
    return this.fs.requestPermission()
  }
}
