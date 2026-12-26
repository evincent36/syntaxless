// Workspace state shared by the explorer, tab strip, editor area and status bar (KIMP-002, KIMP-003,
// KIMP-025, KIMP-026, KIMP-031, KIMP-040). The file, status and conflict are the active tab's.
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

/** Where an editor's current Markdown comes from, and how to move around in it. */
export interface MarkdownSource {
  getMarkdown: () => string
  /** Where the user is, kept across a reload from disk. */
  getViewState?: () => EditorViewState | null
  /** Puts the user back where a history entry left them (KIMP-035 FR-NV-001). */
  setViewState?: (state: EditorViewState) => void
  /** Scrolls to the heading a link's fragment names; false if there's none (KIMP-029). */
  scrollToHeading?: (fragment: string) => boolean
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
  /** Can't be edited: not valid UTF-8, or in a folder opened read-only (FR-OP-015). */
  readOnly: boolean
  /** The cursor and scroll position to restore: set when the file is reloaded from disk. */
  viewState: EditorViewState | null
  /** The heading to scroll to once shown: a followed link's fragment (KIMP-029 DR-FL-02.1). */
  heading: string | null
}

/**
 * The current file and the disk disagree (KIMP-026): it changed on disk while the user had
 * unsaved edits, or it no longer exists. Nothing is written until the user chooses.
 */
export type Conflict = { kind: 'changed' } | { kind: 'deleted' }

/** An open tab (KIMP-040), as the tab strip and the editor area show it. */
export interface TabInfo {
  id: number
  path: string
  name: string
  /** The reusable preview tab, shown in italics (DR-TS-02.1). */
  preview: boolean
  /** Unsaved edits, shown as a dot (FR-TS-003). */
  edited: boolean
  /** A conflict or a read-only file, shown as a warning icon (FR-TS-003). */
  warning: 'conflict' | 'read-only' | null
  /** The loaded file, or null for a restored tab not shown yet (DR-TS-05.3). */
  file: OpenFile | null
}

/** The id of a tab's element, for its panel's `aria-labelledby`. */
export const tabElementId = (id: number) => `tab-${id}`
/** The id of a tab's panel, for the tab's `aria-controls`. */
export const tabPanelId = (id: number) => `tab-panel-${id}`

/** A tab that couldn't close without losing edits: its save failed or it has a conflict (DR-TS-03.2). */
export interface TabCloseProblem {
  id: number
  path: string
  reason: 'conflict' | 'failed'
}

/** How a file opens: in the reusable preview tab, or in a tab of its own (KIMP-040). */
export type OpenMode = 'preview' | 'permanent'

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
  /** The folder is open read-only: nothing in it can be edited, created, renamed or deleted. */
  folderReadOnly: boolean
  tree: TreeNode[]
  scanning: boolean
  /** The open tabs, in order (KIMP-040). */
  tabs: TabInfo[]
  activeTabId: number | null
  /** The active tab's id now, for event handlers that run between renders. */
  activeTab: () => number | null
  /** The active tab's file. */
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
  /**
   * Follows a link, or an `@path` import's path, from the active file (KIMP-029). Problems are
   * shown as a notice. Resolves to a folder's path for the explorer to select when a linked folder
   * has no README (FR-FL-003), otherwise null.
   */
  followLink: (href: string) => Promise<string | null>
  /** Shows a message in the notice bar, such as a followed link's missing heading (DR-FL-03.2). */
  showInfo: (message: string) => void
  /** KIMP-035: whether Go back and Go forward have somewhere to go (DR-NV-02.4). */
  canGoBack: boolean
  canGoForward: boolean
  /** Back and forward through the session's files (DR-NV-02.1). */
  goBack: () => void
  goForward: () => void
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
  /** Whether the browser can open a folder read-only (KIMP-002 HLR-OP-04). */
  canOpenReadOnlyFolder: boolean
  openReadOnlyFolder: () => Promise<void>
  openFile: () => Promise<void>
  openUploadedFile: (file: File) => Promise<void>
  /** Opens a workspace file, or activates its tab. Permanent unless asked for the preview tab. */
  selectFile: (path: string, mode?: OpenMode) => Promise<void>
  /** Shows a tab, saving the edits of the tab being left (DR-TS-04.1). */
  activateTab: (id: number) => Promise<void>
  /** The next (1) or previous (-1) tab, wrapping round (DR-TS-01.3). */
  activateNextTab: (step: 1 | -1) => Promise<void>
  /** Makes the preview tab permanent (DR-TS-02.2). */
  keepTab: (id: number) => void
  /** Moves a tab to a new place in the strip (FR-TS-004). */
  moveTab: (id: number, index: number) => void
  /**
   * Saves and closes tabs (DR-TS-03.1, DR-TS-03.2). A tab whose save fails or that has a conflict
   * stays open and is returned, unless `discard` says to close it and drop its edits.
   */
  closeTabs: (ids: number[], discard?: boolean) => Promise<TabCloseProblem[]>
  save: (options?: { ask?: boolean }) => Promise<boolean>
  grantAccess: () => Promise<void>
  /** Called when a tab's editor reports a change. */
  markEdited: (tabId: number) => void
  confirmLargeFile: () => Promise<void>
  cancelLargeFile: () => void
  dismissNotice: () => void
  reloadFromDisk: () => Promise<void>
  keepMine: () => Promise<void>
  saveMineAsCopy: () => Promise<void>
  /** KIMP-004 HLR-EX-01: writes the current Markdown to a new file; the open file is unaffected. */
  saveACopy: () => Promise<void>
  saveAgain: () => Promise<void>
  /** Closes the active tab without saving: Close in the banner of a deleted file (DR-EC-04.1). */
  closeFile: () => Promise<void>
  /** KIMP-001 HLR-CD-02: asks where to save a new file, then opens it on its own. */
  newSingleFile: () => Promise<void>
  /** KIMP-001 HLR-CD-01: creates an empty Markdown file in the folder and opens it. */
  createFile: (folderPath: string, name: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-01. */
  createFolder: (folderPath: string, name: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-02. The caller has confirmed a Markdown file losing its extension (FR-MF-001). */
  renameItem: (path: string, name: string) => Promise<ItemResult>
  /**
   * KIMP-042: moves a file or folder into another folder (`''` for the workspace's top). The caller
   * has asked for confirmation. Problems are shown as notices.
   */
  moveItem: (path: string, targetFolder: string) => Promise<ItemResult>
  /** KIMP-033 HLR-MF-03. The caller has asked for confirmation. */
  deleteItem: (path: string) => Promise<void>
  /** The number of files in a folder at any depth, for the delete confirmation (DR-MF-03.2). */
  countFiles: (path: string) => Promise<number>
  /** The active file's images: reading, listing and saving them (KIMP-013). */
  images: EditorImages
  /** The images service for the file at a path: each tab's editor has its own. */
  imagesFor: (path: string) => EditorImages
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace(): Workspace {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace must be used inside a WorkspaceProvider')
  return workspace
}
