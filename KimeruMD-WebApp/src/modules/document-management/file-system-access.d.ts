// Parts of the File System Access API that TypeScript's DOM types don't include yet.
// Edge and Chrome support them; other browsers fall back to upload (KIMP-002 FR-OP-012).

type FileSystemPermissionMode = 'read' | 'readwrite'

interface FileSystemHandlePermissionDescriptor {
  mode?: FileSystemPermissionMode
}

interface FileSystemHandle {
  queryPermission?(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>
  requestPermission?(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>
  /**
   * Renames the entry in place, or moves it into another folder (optionally renaming it). Not in
   * every browser, and not for every kind of entry.
   */
  move?(newName: string): Promise<void>
  move?(destination: FileSystemDirectoryHandle, newName?: string): Promise<void>
}

interface SaveFilePickerOptions {
  suggestedName?: string
  /** Opens the dialog in this file's folder, or this folder. */
  startIn?: FileSystemHandle
  types?: FilePickerAcceptType[]
  excludeAcceptAllOption?: boolean
}

interface FilePickerAcceptType {
  description?: string
  accept: Record<string, string[]>
}

interface OpenFilePickerOptions {
  types?: FilePickerAcceptType[]
  excludeAcceptAllOption?: boolean
  multiple?: boolean
}

interface DirectoryPickerOptions {
  mode?: FileSystemPermissionMode
}

interface Window {
  showDirectoryPicker?(options?: DirectoryPickerOptions): Promise<FileSystemDirectoryHandle>
  showOpenFilePicker?(options?: OpenFilePickerOptions): Promise<FileSystemFileHandle[]>
  showSaveFilePicker?(options?: SaveFilePickerOptions): Promise<FileSystemFileHandle>
}
