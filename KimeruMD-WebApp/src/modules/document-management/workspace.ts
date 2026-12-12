// Workspace state shared by the explorer, editor area and status bar (KIMP-002, KIMP-003, KIMP-025,
// KIMP-026, KIMP-031).
// The provider is in workspace-context.tsx.

import { createContext, use } from 'react'
import type { EditorImages, EditorViewState } from '@/modules/document-editing'
import type { ExplorerLayout } from './session-store'
import type { TreeNode } from './workspace-tree'

/** The explorer's width in pixels: its limits and the width it starts at. */
export const EXPLORER_WIDTH = { min: 180, max: 600, initial: 280 }

/** Files over this size show a warning before loading (KIMP-002 FR-OP-009). */
export const LARGE_FILE_BYTES = 1024 * 1024

/** Autosave runs once editing has paused this long (KIMP-031 DR-AS-01.1). */
export const AUTOSAVE_DELAY_MS = 1000

/** How often the current file and the tree are checked for external changes (KIMP-026 FR-EC-001). */
export const CHECK_INTERVAL_MS = 2000

/** How long a status bar note such as "Reloaded: changed on disk" stays (KIMP-026 FR-EC-004). */
export const STATUS_NOTE_MS = 4000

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
  /** Where the user is, kept across a reload from disk. */
  getViewState?: () => EditorViewState | null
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
  /** The cursor and scroll position to restore: set when the file is reloaded from disk. */
  viewState: EditorViewState | null
}

/**
 * The current file and the disk disagree (KIMP-026): it changed on disk while the user had
 * unsaved edits, or it no longer exists. Nothing is written until the user chooses.
 */
export type Conflict = { kind: 'changed' } | { kind: 'deleted' }

export interface Notice {
  kind: 'error' | 'warning' | 'info'
  message: string
}

/**
 * The outcome of creating or renaming a file or folder (KIMP-001, KIMP-033). `error` is a problem
 * with the name, shown inline while the name stays open for editing. Otherwise the name editing
 * ends; `path` is where the item now is, if it was created or renamed.
 */
export interface ItemResult {
  path?: string
  error?: string
}

/** A remembered workspace the browser needs permission to reopen (KIMP-039 DR-SR-02.2). */
export interface Restorable {
  name: string
  kind: 'folder' | 'file'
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
  conflict: Conflict | null
  /** A brief note in the status bar, such as "Reloaded: changed on disk". */
  statusNote: string | null
  /** Save mine as a copy needs the folder holding the file: not available for a single file. */
  canSaveMineAsCopy: boolean
  /** Save a copy (KIMP-004): any open file, except one that isn't valid UTF-8. */
  canSaveACopy: boolean
  pendingLargeFile: PendingLargeFile | null
  /** The workspace files opened this session, most recent first (KIMP-034 FR-QO-002). */
  recentPaths: string[]
  /** KIMP-039 DR-SR-02.6: checking for a remembered workspace on start. */
  restoring: boolean
  /** KIMP-039 DR-SR-02.2: a remembered workspace that needs a click to reopen. */
  restorable: Restorable | null
  reopen: () => Promise<void>
  /** KIMP-039 HLR-SR-04: saves, shows the start screen and forgets the workspace. */
  closeWorkspace: () => Promise<void>
  /** The explorer layout a restore brought back; a new object for each restore. */
  restoredLayout: ExplorerLayout | null
  /** The explorer layout as remembered now (open, width, expanded folders). */
  explorerLayout: () => ExplorerLayout
  /** Remembers a change to the explorer layout (KIMP-039 DR-SR-01.1). */
  rememberLayout: (patch: Partial<ExplorerLayout>) => void
  canOpenFolder: boolean
  /** False in browsers without file handles: Open file uses an upload instead (FR-OP-012). */
  canPickFile: boolean
  /** Whether New file works with no folder open: it needs the browser's save dialog (HLR-CD-02). */
  canCreateSingleFile: boolean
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
  reloadFromDisk: () => Promise<void>
  keepMine: () => Promise<void>
  saveMineAsCopy: () => Promise<void>
  /** KIMP-004 HLR-EX-01: writes the current Markdown to a new file; the open file is unaffected. */
  saveACopy: () => Promise<void>
  saveAgain: () => Promise<void>
  closeFile: () => Promise<void>
  /** KIMP-001 HLR-CD-02: asks where to save a new file, then opens it on its own. */
  newSingleFile: () => Promise<void>
  /** KIMP-001 HLR-CD-01: creates an empty Markdown file in the folder and opens it. */
  createFile: (folderPath: string, name: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-01. */
  createFolder: (folderPath: string, name: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-02. The caller has confirmed a Markdown file losing its extension (FR-MF-001). */
  renameItem: (path: string, name: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-03. The caller has asked for confirmation. */
  deleteItem: (path: string) => Promise<void>
  /** The number of files in a folder at any depth, for the delete confirmation (DR-MF-03.2). */
  countFiles: (path: string) => Promise<number>
  /** The current file's images: reading, listing and saving them (KIMP-013). */
  images: EditorImages
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace(): Workspace {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace must be used inside a WorkspaceProvider')
  return workspace
}
