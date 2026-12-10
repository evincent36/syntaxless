// Workspace state shared by the explorer, editor area and status bar (KIMP-002, KIMP-003, KIMP-025).
// The provider is in workspace-context.tsx.

import { createContext, use } from 'react'
import type { TreeNode } from './workspace-tree'

/** Files over this size show a warning before loading (KIMP-002 FR-OP-009). */
export const LARGE_FILE_BYTES = 1024 * 1024

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'failed' | 'changed-on-disk' | 'read-only'

export const saveStatusLabels: Record<SaveStatus, string> = {
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  failed: 'Save failed',
  'changed-on-disk': 'Changed on disk',
  'read-only': 'Read-only',
}

/** Where the editor's current Markdown comes from. */
export interface MarkdownSource {
  getMarkdown: () => string
}

export interface OpenFile {
  /** Relative to the workspace root, or just the name for a file opened on its own. */
  path: string
  name: string
  /** Null for a file uploaded in a browser without file handles: it can't be saved in place. */
  handle: FileSystemFileHandle | null
  /** The text the editor was loaded with. A new load gives a new `loadId`. */
  loadedText: string
  loadId: number
  /** Not valid UTF-8: opened read-only and never saved (FR-OP-010). */
  notUtf8: boolean
}

export interface Notice {
  kind: 'error' | 'warning'
  message: string
}

export interface PendingLargeFile {
  path: string
  size: number
}

export interface Workspace {
  folder: FileSystemDirectoryHandle | null
  tree: TreeNode[]
  scanning: boolean
  file: OpenFile | null
  status: SaveStatus
  /** Why the last save failed. */
  statusDetail: string | null
  /** Access to the folder or file was lost: the status bar offers Grant access (FR-SV-009). */
  accessNeeded: boolean
  notice: Notice | null
  pendingLargeFile: PendingLargeFile | null
  canOpenFolder: boolean
  /** False in browsers without file handles: Open file uses an upload instead (FR-OP-012). */
  canPickFile: boolean
  openFolder: () => Promise<void>
  openFile: () => Promise<void>
  openUploadedFile: (file: File) => Promise<void>
  selectFile: (path: string) => Promise<void>
  save: (options?: { ask?: boolean }) => Promise<boolean>
  grantAccess: () => Promise<void>
  markEdited: () => void
  confirmLargeFile: () => Promise<void>
  cancelLargeFile: () => void
  dismissNotice: () => void
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace(): Workspace {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace must be used inside a WorkspaceProvider')
  return workspace
}
