// The workspace: the open folder, its Markdown tree, the open tabs and their save status
// (KIMP-002, KIMP-003, KIMP-025, KIMP-040), with autosave (KIMP-031) and external-change detection
// (KIMP-026) for every tab. The one React context for workspace state.

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  type EditorImages,
  type EditorViewState,
  MISSING_IMAGE_URL,
} from '@/modules/document-editing'
import { decodeMarkdownFile, encodeMarkdownFile } from '@/modules/markdown-processing'
import {
  conflictCopyName,
  type DiskFile,
  downloadFile,
  errorMessage,
  folderAt,
  hasAccess,
  isNotFound,
  joinPath,
  parentFolder,
  parentPath,
  pickCopyLocation,
  pickFolder,
  pickFolderFiles,
  pickMarkdownFile,
  pickNewMarkdownFile,
  readDiskFile,
  supportsFileHandles,
  supportsFolderAccess,
  supportsReadOnlyFolder,
  supportsSaveFilePicker,
  writeDiskFile,
} from './file-access'
import {
  isUrl,
  listImageFiles,
  readImageFile,
  relativePath,
  resolveImagePath,
  saveImageFile,
  withImageType,
} from './workspace-images'
import {
  countFiles as countFilesIn,
  createEmptyFile,
  createFolder as createFolderIn,
  deleteEntry,
  isNameTaken,
  nameProblem,
  moveEntry,
  PartialCopyError,
  renameEntry,
  withMarkdownExtension,
} from './manage-files'
import { isReadOnlyHandle, readOnlyFolder } from './read-only-folder'
import { type SavedCopy, saveFile } from './save-file'
import { SETTLE_DELAY_MS } from './explorer'
import { readmeOf, resolveLink } from './link-target'
import { SessionNavigation } from './navigation-history'
import {
  AUTOSAVE_DELAY_MS,
  CHECK_INTERVAL_MS,
  type Conflict,
  EXPLORER_WIDTH,
  type ItemResult,
  LARGE_FILE_BYTES,
  type MarkdownSource,
  type Notice,
  type OpenFile,
  type OpenMode,
  type PendingLargeFile,
  type Restorable,
  type SaveStatus,
  STATUS_NOTE_MS,
  type TabCloseProblem,
  type TabInfo,
  type Workspace,
  WorkspaceContext,
} from './workspace'
import { findNode, isMarkdownName, listFolder, scanFolder, type TreeNode } from './workspace-tree'
import {
  canRemember,
  type ExplorerLayout,
  forgetWorkspace,
  loadWorkspace,
  type RememberedTab,
  type RememberedWorkspace,
  rememberWorkspace,
} from './session-store'

interface LoadTarget {
  path: string
  name: string
  handle: FileSystemFileHandle
}

/** Where a load puts the file: a new or the preview tab (`mode`), or a tab already open (`tabId`). */
interface LoadPlace {
  mode?: OpenMode
  tabId?: number
  viewState?: EditorViewState | null
  /** A followed link's heading to scroll to (KIMP-029 DR-FL-02.1). */
  heading?: string | null
}

/** An open tab and everything kept for it while it's open (KIMP-040, ADR-0007). */
interface Tab {
  id: number
  path: string
  name: string
  /** Null for an uploaded file, which can't be saved in place. */
  handle: FileSystemFileHandle | null
  preview: boolean
  /** Null until the file is first shown (DR-TS-05.3). */
  file: OpenFile | null
  /** The text and modified time as last loaded or saved. */
  saved: SavedCopy | null
  status: SaveStatus
  statusDetail: string | null
  accessNeeded: boolean
  conflict: Conflict | null
}

interface WorkspaceProviderProps {
  /** Each open tab's editor, by tab id. */
  editors: RefObject<Map<number, MarkdownSource>>
  children: ReactNode
}

/** A new file opens with the cursor in its first line (KIMP-001 FR-CD-005). */
const NEW_FILE_VIEW: EditorViewState = { block: 0, focused: true, scrollTop: 0 }

/** Whether `path` is `folder` or inside it. */
function isWithin(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`)
}

/** Every path in the tree, to tell whether a rescan found anything new. */
function treeSignature(nodes: TreeNode[]): string {
  return nodes
    .map((node) =>
      node.kind === 'folder' ? `${node.path}/[${treeSignature(node.children)}]` : node.path,
    )
    .join('|')
}

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** A file's handle from its workspace path, or null if it no longer exists. */
async function fileHandleAt(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<FileSystemFileHandle | null> {
  try {
    return await (await parentFolder(root, path)).getFileHandle(nameOf(path))
  } catch (error) {
    if (isNotFound(error) || (error instanceof DOMException && error.name === 'TypeMismatchError'))
      return null
    throw error
  }
}

/** The open tabs of a remembered folder, reading a record from before tabs as one tab. */
function rememberedTabs(
  workspace: Extract<RememberedWorkspace, { kind: 'folder' }>,
): RememberedTab[] {
  if (workspace.tabs) return workspace.tabs
  return workspace.currentPath ? [{ path: workspace.currentPath, preview: false }] : []
}

/** KIMP-013: reading, listing and saving the images of the file at `filePath`. */
function imagesService(
  folder: FileSystemDirectoryHandle | null,
  filePath: string | null,
  urls: Map<string, { lastModified: number; url: string }>,
  setNotice: (notice: Notice) => void,
): EditorImages {
  return {
    resolve: async (src) => {
      if (isUrl(src)) return src
      const path = folder && filePath !== null ? resolveImagePath(filePath, src) : null
      const image = path ? await readImageFile(folder!, path).catch(() => null) : null
      if (!path || !image) return MISSING_IMAGE_URL
      const cached = urls.get(path)
      if (cached?.lastModified === image.lastModified) return cached.url
      if (cached) URL.revokeObjectURL(cached.url)
      const url = URL.createObjectURL(withImageType(image, path))
      urls.set(path, { lastModified: image.lastModified, url })
      return url
    },
    list: async () => {
      if (!folder || filePath === null) return []
      const paths = await listImageFiles(folder)
      return paths.map((path) => relativePath(filePath, path))
    },
    save: async (image, fromClipboard) => {
      if (!folder || filePath === null) {
        // FR-IM-007: a single file has no folder to save the image in.
        setNotice({
          kind: 'warning',
          message: 'Images can be pasted or dropped only when a folder is open.',
        })
        return null
      }
      try {
        return await saveImageFile(folder, filePath, image, fromClipboard)
      } catch (error) {
        setNotice({ kind: 'error', message: `Couldn't save the image: ${errorMessage(error)}.` })
        return null
      }
    },
  }
}

export function WorkspaceProvider({ editors, children }: WorkspaceProviderProps) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null)
  const [tree, setTree] = useState<TreeNode[]>([])
  const [scanning, setScanning] = useState(false)
  const [tabs, setTabsState] = useState<Tab[]>([])
  const [activeId, setActiveIdState] = useState<number | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [pendingLargeFile, setPendingLargeFile] = useState<PendingLargeFile | null>(null)
  // KIMP-034 FR-QO-002: the workspace files opened this session, most recent first.
  const [recentPaths, setRecentPaths] = useState<string[]>([])
  // KIMP-039: checking for a remembered workspace on start (DR-SR-02.6), one that needs the
  // user's permission to reopen (DR-SR-02.2), and the explorer layout restored with it.
  const [restoring, setRestoring] = useState(canRemember)
  const [restorable, setRestorable] = useState<Restorable | null>(null)
  const [restoredLayout, setRestoredLayout] = useState<ExplorerLayout | null>(null)

  // Async actions read the latest values through refs.
  const folderRef = useRef<FileSystemDirectoryHandle | null>(null)
  const treeRef = useRef<TreeNode[]>([])
  const tabsRef = useRef<Tab[]>([])
  const activeIdRef = useRef<number | null>(null)
  const nextTabIdRef = useRef(0)
  const loadIdRef = useRef(0)
  const pendingRef = useRef<{ target: LoadTarget; place: LoadPlace } | null>(null)
  // Each tab's autosave timer (KIMP-031 DR-AS-01.1, DR-TS-04.1).
  const timersRef = useRef(new Map<number, number>())
  const noteTimer = useRef<number | undefined>(undefined)
  const checking = useRef(false)
  const rescanning = useRef(false)
  // Each scan gets a number; only the latest one's result is shown, so a slow background rescan
  // never replaces a tree refreshed after a file was created, renamed or deleted.
  const scanIdRef = useRef(0)
  // KIMP-033 DR-MF-01.2: folders created in this session, shown even while empty.
  const keptFoldersRef = useRef<Set<string>>(new Set())
  const isKept = useCallback((path: string) => keptFoldersRef.current.has(path), [])
  // KIMP-039: the explorer layout as it is now, and the remembered workspace awaiting Reopen.
  const layoutRef = useRef<ExplorerLayout>({
    open: true,
    width: EXPLORER_WIDTH.initial,
    expanded: [],
  })
  const rememberedRef = useRef<RememberedWorkspace | null>(null)
  // Saves, loads, checks and switches run one at a time, in order.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())

  const run = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = queueRef.current.catch(() => {}).then(task)
    queueRef.current = next
    return next
  }, [])

  const setTabs = useCallback((next: Tab[]) => {
    tabsRef.current = next
    setTabsState(next)
  }, [])

  const tabOf = useCallback(
    (id: number | null) =>
      id === null ? null : (tabsRef.current.find((tab) => tab.id === id) ?? null),
    [],
  )

  const updateTab = useCallback(
    (id: number, patch: Partial<Tab> | ((tab: Tab) => Partial<Tab>)) => {
      setTabs(
        tabsRef.current.map((tab) =>
          tab.id === id ? { ...tab, ...(typeof patch === 'function' ? patch(tab) : patch) } : tab,
        ),
      )
    },
    [setTabs],
  )

  // KIMP-035: back and forward. `moveRef` is the move handler, set once the actions it uses exist.
  const moveRef = useRef<(index: number) => void>(() => {})
  const [navigation, setNavigation] = useState({ canGoBack: false, canGoForward: false })
  const [nav] = useState(
    () =>
      new SessionNavigation(
        (index) => moveRef.current(index),
        () =>
          setNavigation({
            canGoBack: nav.history.canGoBack,
            canGoForward: nav.history.canGoForward,
          }),
      ),
  )
  useEffect(() => nav.attach(), [nav])
  // A tab passed while cycling tabs is added only once the user settles on it (FR-NV-002).
  const settleRef = useRef<{ timer: number; path: string } | null>(null)

  /** Stops waiting to add a tab passed while cycling; with `add`, adds it now. */
  const settleNow = useCallback(
    (add: boolean) => {
      const pending = settleRef.current
      if (!pending) return
      window.clearTimeout(pending.timer)
      settleRef.current = null
      if (add) nav.visit(pending.path)
    },
    [nav],
  )

  /** FR-NV-001: the history's current entry remembers where the user leaves its file. */
  const rememberPlace = useCallback(() => {
    const entry = nav.history.current
    const id = activeIdRef.current
    const tab = id === null ? null : tabsRef.current.find((other) => other.id === id)
    if (!entry || !tab?.file || tab.path !== entry.path) return
    entry.viewState = editors.current?.get(id!)?.getViewState?.() ?? entry.viewState
  }, [nav, editors])

  const setActive = useCallback(
    (id: number | null, options?: { settle?: boolean }) => {
      rememberPlace()
      activeIdRef.current = id
      setActiveIdState(id)
      const path = id === null ? null : tabsRef.current.find((tab) => tab.id === id)?.path
      if (path && folderRef.current) {
        setRecentPaths((recent) =>
          recent[0] === path ? recent : [path, ...recent.filter((other) => other !== path)],
        )
        // DR-NV-01.1: every change of the active tab's file adds a history entry.
        settleNow(false)
        if (options?.settle) {
          settleRef.current = {
            path,
            timer: window.setTimeout(() => settleNow(true), SETTLE_DELAY_MS),
          }
        } else nav.visit(path)
      }
    },
    [rememberPlace, settleNow, nav],
  )

  const clearTimer = useCallback((id: number) => {
    window.clearTimeout(timersRef.current.get(id))
    timersRef.current.delete(id)
  }, [])

  const setConflict = useCallback(
    (id: number, next: Conflict | null) => {
      if (next) clearTimer(id)
      updateTab(id, { conflict: next })
    },
    [clearTimer, updateTab],
  )

  const showNote = useCallback((note: string) => {
    window.clearTimeout(noteTimer.current)
    setStatusNote(note)
    noteTimer.current = window.setTimeout(() => setStatusNote(null), STATUS_NOTE_MS)
  }, [])

  const setTreeIfChanged = useCallback((next: TreeNode[]) => {
    if (treeSignature(next) === treeSignature(treeRef.current)) return
    treeRef.current = next
    setTree(next)
  }, [])

  // FR-OP-003: the tab title shows the folder name.
  useEffect(() => {
    document.title = folder ? `${folder.name} - Syntaxless` : 'Syntaxless'
  }, [folder])

  /** Whether a tab's editor text differs from the copy last loaded or saved. */
  const hasEdits = useCallback(
    (id: number) => {
      const saved = tabOf(id)?.saved
      return !!saved && (editors.current?.get(id)?.getMarkdown() ?? saved.text) !== saved.text
    },
    [editors, tabOf],
  )

  /** Saves a tab if it has edits. True when it's safe to leave or close it. */
  const saveTab = useCallback(
    async (id: number, ask: boolean): Promise<boolean> => {
      clearTimer(id)
      const tab = tabOf(id)
      // Files that can't be saved (read-only, or no file handle) never block leaving them.
      if (!tab?.file || !tab.saved || !tab.handle || tab.file.readOnly) return true
      // KIMP-026 DR-EC-03.3: nothing is written while the user hasn't chosen.
      if (tab.conflict) return !hasEdits(id)
      // The text is always compared, because the editor reports edits after a short delay.
      const text = editors.current?.get(id)?.getMarkdown() ?? tab.saved.text
      if (text === tab.saved.text) {
        // Nothing to write: the edits were undone, or a failed save no longer matters.
        updateTab(id, (previous) => ({
          status:
            previous.status === 'unsaved' || previous.status === 'failed'
              ? 'saved'
              : previous.status,
          statusDetail: null,
          accessNeeded: false,
        }))
        return true
      }
      updateTab(id, { status: 'saving' })
      const loadId = tab.file.loadId
      const result = await saveFile(tab.handle, text, tab.saved, {
        accessHandle: folderRef.current ?? tab.handle,
        ask,
      })
      if (tabOf(id)?.file?.loadId !== loadId) return true
      switch (result.kind) {
        case 'unchanged':
        case 'written':
          if (result.kind === 'written') updateTab(id, { saved: result.saved })
          updateTab(id, {
            accessNeeded: false,
            statusDetail: null,
            status: hasEdits(id) ? 'unsaved' : 'saved',
          })
          return true
        case 'changed-on-disk':
        case 'missing':
          setConflict(id, { kind: result.kind === 'missing' ? 'deleted' : 'changed' })
          updateTab(id, { status: 'changed-on-disk', statusDetail: null })
          return false
        case 'access-needed':
          updateTab(id, { accessNeeded: true, status: 'failed', statusDetail: 'access needed' })
          return false
        case 'failed':
          updateTab(id, { status: 'failed', statusDetail: result.reason })
          return false
      }
    },
    [editors, clearTimer, tabOf, hasEdits, updateTab, setConflict],
  )

  const save = useCallback(
    (options?: { ask?: boolean }) =>
      run(async () => {
        const id = activeIdRef.current
        return id === null ? true : saveTab(id, options?.ask ?? false)
      }),
    [run, saveTab],
  )

  /** DR-TS-04.1: the tab being left is saved. A failed save doesn't stop the switch. */
  const saveActive = useCallback(async () => {
    const id = activeIdRef.current
    if (id !== null) await saveTab(id, false)
  }, [saveTab])

  /**
   * Shows loaded bytes in a tab: reloading an open tab (`place.tabId`), filling the preview tab, or
   * in a new tab to the right of the active one. Returns the tab's id.
   */
  const showLoaded = useCallback(
    (
      target: { path: string; name: string; handle: FileSystemFileHandle | null },
      bytes: Uint8Array<ArrayBuffer>,
      lastModified: number,
      place: LoadPlace = {},
    ): number => {
      const { text, isUtf8 } = decodeMarkdownFile(bytes)
      const inReadOnlyFolder = isReadOnlyHandle(target.handle)
      // The preview tab's file is about to be replaced: remember where the user left it.
      if (place.tabId === undefined) rememberPlace()
      loadIdRef.current += 1
      const fields: Omit<Tab, 'id' | 'preview'> = {
        ...target,
        file: {
          ...target,
          loadedText: text,
          loadId: loadIdRef.current,
          notUtf8: !isUtf8,
          readOnly: !isUtf8 || inReadOnlyFolder,
          viewState: place.viewState ?? null,
          heading: place.heading ?? null,
        },
        saved: { text, lastModified },
        status: isUtf8 && target.handle && !inReadOnlyFolder ? 'saved' : 'read-only',
        statusDetail: inReadOnlyFolder
          ? 'the folder was opened read-only'
          : target.handle
            ? null
            : 'this browser can’t save in place',
        accessNeeded: false,
        conflict: null,
      }
      let id: number
      const reused =
        place.tabId !== undefined
          ? tabOf(place.tabId)
          : place.mode === 'preview'
            ? (tabsRef.current.find((tab) => tab.preview) ?? null)
            : null
      if (reused) {
        id = reused.id
        clearTimer(id)
        updateTab(id, fields)
      } else {
        id = ++nextTabIdRef.current
        const next = [...tabsRef.current]
        const activeIndex = next.findIndex((tab) => tab.id === activeIdRef.current)
        next.splice(activeIndex + 1, 0, { ...fields, id, preview: place.mode === 'preview' })
        setTabs(next)
      }
      if (place.tabId === undefined) setActive(id)
      if (id === activeIdRef.current) {
        setNotice(
          isUtf8
            ? null
            : {
                kind: 'warning',
                message: `${target.name} isn't valid UTF-8. It's open read-only and won't be saved.`,
              },
        )
      }
      return id
    },
    [tabOf, clearTimer, updateTab, setTabs, setActive, rememberPlace],
  )

  /**
   * Loads a file into a tab. If it can't be read, the tabs stay as they were (FR-OP-008). A tab
   * being filled that no longer exists is reported as missing.
   */
  const load = useCallback(
    async (
      target: LoadTarget,
      place: LoadPlace,
      force = false,
    ): Promise<'loaded' | 'pending' | 'missing' | 'failed'> => {
      try {
        const disk = await readDiskFile(target.handle)
        if (disk.size > LARGE_FILE_BYTES && !force) {
          pendingRef.current = { target, place }
          setPendingLargeFile({ path: target.path, size: disk.size })
          return 'pending'
        }
        pendingRef.current = null
        setPendingLargeFile(null)
        // DR-TS-02.2: a preview tab with edits the editor hasn't reported yet is kept, not reused.
        const preview = tabsRef.current.find((tab) => tab.preview)
        if (place.mode === 'preview' && preview && hasEdits(preview.id))
          updateTab(preview.id, { preview: false })
        if (place.tabId === undefined) await saveActive()
        showLoaded(target, disk.bytes, disk.lastModified, place)
        return 'loaded'
      } catch (error) {
        if (place.tabId !== undefined && isNotFound(error)) return 'missing'
        setNotice({
          kind: 'error',
          message: isReadOnlyHandle(target.handle)
            ? `Couldn't open ${target.path}: it changed since the folder was opened. Open the folder again to see it.`
            : `Couldn't open ${target.path}: ${errorMessage(error)}.`,
        })
        return 'failed'
      }
    },
    [hasEdits, updateTab, saveActive, showLoaded],
  )

  /** Closes a tab without saving it; the tab to its right (or left) becomes active (DR-TS-03.3). */
  const removeTab = useCallback(
    (id: number) => {
      clearTimer(id)
      const index = tabsRef.current.findIndex((tab) => tab.id === id)
      if (index < 0) return
      const next = tabsRef.current.filter((tab) => tab.id !== id)
      setTabs(next)
      if (pendingRef.current?.place.tabId === id) {
        pendingRef.current = null
        setPendingLargeFile(null)
      }
      if (activeIdRef.current === id) setActive((next[index] ?? next[index - 1])?.id ?? null)
    },
    [clearTimer, setTabs, setActive],
  )

  /** Reads the active tab's file if it isn't loaded yet: a restored tab (DR-TS-05.3). */
  const ensureActiveLoaded = useCallback(async () => {
    for (;;) {
      const tab = tabOf(activeIdRef.current)
      if (!tab || tab.file) return
      const result = tab.handle
        ? await load({ path: tab.path, name: tab.name, handle: tab.handle }, { tabId: tab.id })
        : 'missing'
      // DR-TS-05.1: a file that no longer exists is skipped.
      if (result !== 'missing') return
      removeTab(tab.id)
    }
  }, [tabOf, load, removeTab])

  const activateNow = useCallback(
    async (id: number, options?: { settle?: boolean }) => {
      if (!tabOf(id)) return
      if (activeIdRef.current !== id) await saveActive()
      if (!tabOf(id)) return
      if (pendingRef.current) {
        pendingRef.current = null
        setPendingLargeFile(null)
      }
      setActive(id, options)
      await ensureActiveLoaded()
    },
    [tabOf, saveActive, setActive, ensureActiveLoaded],
  )

  const activateTab = useCallback((id: number) => run(() => activateNow(id)), [run, activateNow])

  const activateNextTab = useCallback(
    (step: 1 | -1) =>
      run(async () => {
        const list = tabsRef.current
        if (list.length < 2) return
        const index = list.findIndex((tab) => tab.id === activeIdRef.current)
        // FR-NV-002: only the tab the user settles on is added to the history.
        await activateNow(list[(index + step + list.length) % list.length].id, { settle: true })
      }),
    [run, activateNow],
  )

  const keepTab = useCallback((id: number) => updateTab(id, { preview: false }), [updateTab])

  const moveTab = useCallback(
    (id: number, index: number) => {
      const moving = tabOf(id)
      if (!moving) return
      const next = tabsRef.current.filter((tab) => tab.id !== id)
      next.splice(Math.max(0, Math.min(index, next.length)), 0, moving)
      setTabs(next)
    },
    [tabOf, setTabs],
  )

  const closeTabs = useCallback(
    (ids: number[], discard = false) =>
      run(async () => {
        const problems: TabCloseProblem[] = []
        for (const id of ids) {
          const tab = tabOf(id)
          if (!tab) continue
          // DR-TS-03.2: saved first; nothing is written without the user's choice.
          if (!discard && !(await saveTab(id, false))) {
            problems.push({
              id,
              path: tab.path,
              reason: tabOf(id)?.conflict ? 'conflict' : 'failed',
            })
            continue
          }
          removeTab(id)
        }
        await ensureActiveLoaded()
        return problems
      }),
    [run, tabOf, saveTab, removeTab, ensureActiveLoaded],
  )

  /** Shows a tab's file as it is on disk, keeping the cursor's block and the scroll position. */
  const reloadTab = useCallback(
    (id: number, disk: DiskFile) => {
      const tab = tabOf(id)
      if (!tab) return
      const viewState = editors.current?.get(id)?.getViewState?.() ?? null
      showLoaded(tab, disk.bytes, disk.lastModified, { tabId: id, viewState })
    },
    [editors, tabOf, showLoaded],
  )

  /** KIMP-026 HLR-EC-01: compares a tab's file on disk with its saved copy. */
  const checkTab = useCallback(
    async (id: number) => {
      const tab = tabOf(id)
      if (!tab?.file || !tab.handle || !tab.saved || tab.conflict?.kind === 'deleted') return
      const loadId = tab.file.loadId
      const stillShown = () => tabOf(id)?.file?.loadId === loadId
      let disk: DiskFile
      try {
        disk = await readDiskFile(tab.handle)
      } catch (error) {
        // FR-OP-016: a read-only folder's files are as they were when it was opened.
        if (isReadOnlyHandle(tab.handle)) {
          if (stillShown())
            updateTab(id, { statusDetail: 'changed on disk, open the folder again to see it' })
          return
        }
        // DR-EC-04.1: deleted or renamed by another tool. Other errors (such as lost access)
        // show up when saving.
        if (isNotFound(error) && stillShown()) {
          setConflict(id, { kind: 'deleted' })
          updateTab(id, { status: 'changed-on-disk', statusDetail: null })
        }
        return
      }
      const saved = tabOf(id)?.saved
      if (!stillShown() || !saved || disk.lastModified === saved.lastModified) return
      const onDisk = decodeMarkdownFile(disk.bytes)
      // FR-EC-002: touched, not changed.
      if (onDisk.text === saved.text && onDisk.isUtf8 === !tab.file.notUtf8) {
        updateTab(id, { saved: { ...saved, lastModified: disk.lastModified } })
        return
      }
      if (tabOf(id)?.conflict) return
      if (!hasEdits(id)) {
        // DR-EC-02.1, DR-TS-04.2: no unsaved edits, so show the new content.
        reloadTab(id, disk)
        showNote(
          id === activeIdRef.current
            ? 'Reloaded: changed on disk'
            : `Reloaded ${tab.name}: changed on disk`,
        )
        return
      }
      // DR-EC-03.1: both changed. Autosave stops until the user chooses.
      setConflict(id, { kind: 'changed' })
      updateTab(id, { status: 'changed-on-disk', statusDetail: null })
    },
    [tabOf, hasEdits, reloadTab, setConflict, updateTab, showNote],
  )

  /** KIMP-025 HLR-XP-04: picks up files and folders created, deleted or renamed by other tools. */
  const rescanTree = useCallback(async () => {
    const root = folderRef.current
    if (!root || rescanning.current) return
    rescanning.current = true
    const scanId = ++scanIdRef.current
    try {
      const next = await scanFolder(root, '', isKept)
      if (folderRef.current === root && scanId === scanIdRef.current) setTreeIfChanged(next)
    } catch {
      // A folder removed mid-scan: the next check tries again.
    } finally {
      rescanning.current = false
    }
  }, [isKept, setTreeIfChanged])

  /** Rescans now and waits for it: after Syntaxless itself creates, renames or deletes something. */
  const refreshTree = useCallback(async () => {
    const root = folderRef.current
    if (!root) return
    const scanId = ++scanIdRef.current
    try {
      const next = await scanFolder(root, '', isKept)
      if (folderRef.current === root && scanId === scanIdRef.current) setTreeIfChanged(next)
    } catch {
      // The next check tries again.
    }
  }, [isKept, setTreeIfChanged])

  /** FR-EC-001, DR-TS-04.2: one round of checks of every open tab. Skipped while one is running. */
  const checkNow = useCallback(async () => {
    if (checking.current) return
    checking.current = true
    try {
      await run(async () => {
        for (const tab of tabsRef.current) await checkTab(tab.id)
      })
    } finally {
      checking.current = false
    }
    void rescanTree()
  }, [run, checkTab, rescanTree])

  /** Saves every tab before they all close. False, with a notice, if one can't be saved. */
  const leaveAllTabs = useCallback(async (): Promise<boolean> => {
    for (const tab of tabsRef.current) {
      if (await saveTab(tab.id, false)) continue
      // The tab that's blocking is shown, with its banner or status.
      setActive(tab.id)
      setNotice({
        kind: 'error',
        message: tabOf(tab.id)?.conflict
          ? `${tab.path} has unsaved edits and changed on disk. Choose what to do in the banner first.`
          : `${tab.path} couldn't be saved, so it's still open. Resolve the save problem first.`,
      })
      return false
    }
    return true
  }, [saveTab, setActive, tabOf])

  const clearTabs = useCallback(() => {
    for (const id of timersRef.current.keys()) clearTimer(id)
    setTabs([])
    setActive(null)
    pendingRef.current = null
    setPendingLargeFile(null)
    // DR-NV-01.3: another workspace starts a new history.
    settleNow(false)
    nav.clear()
  }, [clearTimer, setTabs, setActive, settleNow, nav])

  const selectFile = useCallback(
    (path: string, mode: OpenMode = 'permanent') =>
      run(async () => {
        // FR-TS-001: a file with a tab already is shown in that tab.
        const open = tabsRef.current.find((tab) => tab.path === path)
        if (open) {
          if (mode === 'permanent' && open.preview) updateTab(open.id, { preview: false })
          await activateNow(open.id)
          return
        }
        const node = findNode(treeRef.current, path)
        if (!node || node.kind !== 'file') return
        await load({ path: node.path, name: node.name, handle: node.handle }, { mode })
      }),
    [run, updateTab, activateNow, load],
  )

  /** A workspace path's kind on disk: a file, a folder, or null if there's nothing there. */
  const kindOnDisk = useCallback(async (path: string): Promise<'file' | 'folder' | null> => {
    const root = folderRef.current
    if (!root) return null
    try {
      await folderAt(root, path)
      return 'folder'
    } catch {
      return (await fileHandleAt(root, path).catch(() => null)) ? 'file' : null
    }
  }, [])

  /**
   * Shows a workspace Markdown file: activates its tab, or opens it in the preview tab (KIMP-040
   * OQ-04). Scrolls to `heading` or restores `viewState`. False if the file doesn't exist.
   */
  const showFile = useCallback(
    async (
      path: string,
      at: { heading?: string | null; viewState?: EditorViewState | null },
    ): Promise<boolean> => {
      const open = tabsRef.current.find((tab) => tab.path === path)
      if (open) {
        await run(() => activateNow(open.id))
        const editor = editors.current?.get(open.id)
        if (at.viewState) editor?.setViewState?.(at.viewState)
        if (at.heading && editor?.scrollToHeading && !editor.scrollToHeading(at.heading))
          setNotice({ kind: 'info', message: `Not found: ${path}#${at.heading}` })
        return true
      }
      // From the disk, not the tree: the tree may still list a file deleted since its last scan.
      const root = folderRef.current
      const handle = root ? await fileHandleAt(root, path).catch(() => null) : null
      if (!handle) return false
      await run(() =>
        load(
          { path, name: nameOf(path), handle },
          { mode: 'preview', heading: at.heading, viewState: at.viewState },
        ),
      )
      return true
    },
    [run, activateNow, editors, load],
  )

  const followLink = useCallback(
    async (href: string): Promise<string | null> => {
      const active = tabOf(activeIdRef.current)
      const target = resolveLink(href, active?.path ?? '')
      const tell = (message: string) => setNotice({ kind: 'info', message })
      switch (target.kind) {
        case 'none':
          return null
        case 'external':
          // DR-FL-03.1.
          window.open(target.url, '_blank', 'noopener,noreferrer')
          return null
        case 'heading': {
          const editor = active ? editors.current?.get(active.id) : null
          if (editor?.scrollToHeading && !editor.scrollToHeading(target.fragment))
            tell(`Not found: #${target.fragment}`)
          return null
        }
        case 'outside':
          tell(`Can't open ${href}: it's outside the workspace.`)
          return null
      }
      // A file opened on its own has no workspace to follow links in (DR-FL-03.3).
      if (!folderRef.current) {
        tell(`Can't open ${href}: it's outside the workspace.`)
        return null
      }
      let path = target.path
      const node = path ? findNode(treeRef.current, path) : null
      const kind = path === '' ? 'folder' : (node?.kind ?? (await kindOnDisk(path)))
      if (kind === null) {
        tell(`Not found: ${path}`)
        return null
      }
      if (kind === 'folder') {
        // FR-FL-003: a folder shows its README, or is selected in the explorer.
        const children =
          path === '' ? treeRef.current : node?.kind === 'folder' ? node.children : []
        const readme = readmeOf(children)
        if (!readme) return path
        path = readme.path
      } else if (!isMarkdownName(path)) {
        // FR-FL-004.
        tell(`Can't open ${nameOf(path)}: only Markdown files open in Syntaxless.`)
        return null
      }
      if (!(await showFile(path, { heading: target.fragment }))) tell(`Not found: ${path}`)
      return null
    },
    [tabOf, editors, kindOnDisk, showFile],
  )

  // KIMP-035 DR-NV-02.2: the browser moved to a history entry; show its file where it was left.
  useEffect(() => {
    moveRef.current = (index: number) => {
      settleNow(true)
      const from = nav.history.index
      const entry = nav.history.entries[index]
      if (!entry || index === from) return
      rememberPlace()
      nav.moveTo(index)
      void showFile(entry.path, { viewState: entry.viewState }).then((shown) => {
        if (shown) return
        // DR-NV-02.3: a file that no longer exists is skipped, in the same direction if there
        // are more entries, or back to where the user was.
        showNote(`Skipped ${entry.path}: it no longer exists`)
        const step = index < from ? -1 : 1
        const next = index + step
        nav.go(next >= 0 && next < nav.history.entries.length ? step : from - index)
      })
    }
  }, [nav, settleNow, rememberPlace, showFile, showNote])

  const showInfo = useCallback((message: string) => setNotice({ kind: 'info', message }), [])

  const goBack = useCallback(() => {
    settleNow(true)
    nav.back()
  }, [nav, settleNow])

  const goForward = useCallback(() => {
    settleNow(true)
    nav.forward()
  }, [nav, settleNow])

  /**
   * Makes a folder the workspace, once every tab is saved. With `restore`, also brings back the
   * explorer layout and the open tabs (KIMP-039, DR-TS-05.1). False if the folder couldn't be opened.
   */
  const openFolderHandle = useCallback(
    async (
      picked: FileSystemDirectoryHandle,
      restore?: { tabs: RememberedTab[]; activePath: string | null; layout: ExplorerLayout },
    ): Promise<boolean> => {
      if (!(await leaveAllTabs())) return false
      let shallow: TreeNode[]
      try {
        shallow = await listFolder(picked)
      } catch (error) {
        setNotice({
          kind: 'error',
          message: `Couldn't open the folder ${picked.name}: ${errorMessage(error)}.`,
        })
        return false
      }
      folderRef.current = picked
      keptFoldersRef.current = new Set()
      rememberedRef.current = null
      setRestorable(null)
      // A new folder starts with its folders collapsed; a restored one as it was left.
      layoutRef.current = restore ? restore.layout : { ...layoutRef.current, expanded: [] }
      if (restore) setRestoredLayout(restore.layout)
      setRecentPaths([])
      setFolder(picked)
      clearTabs()
      setNotice(null)
      treeRef.current = shallow
      setTree(shallow)
      setScanning(true)
      rescanning.current = true
      const scanId = ++scanIdRef.current
      void scanFolder(picked)
        .then((full) => {
          if (folderRef.current !== picked || scanId !== scanIdRef.current) return
          treeRef.current = full
          setTree(full)
        })
        .catch((error: unknown) => {
          setNotice({ kind: 'error', message: `Couldn't read the folder: ${errorMessage(error)}.` })
        })
        .finally(() => {
          rescanning.current = false
          if (folderRef.current === picked) setScanning(false)
        })
      if (restore && restore.tabs.length > 0) {
        // DR-TS-05.1 and DR-TS-05.3: every tab comes back in its order; only the active one is
        // read now. A file that no longer exists is skipped.
        const restored: Tab[] = []
        for (const remembered of restore.tabs) {
          let handle: FileSystemFileHandle | null
          try {
            handle = await fileHandleAt(picked, remembered.path)
          } catch (error) {
            setNotice({
              kind: 'error',
              message: `Couldn't open ${remembered.path}: ${errorMessage(error)}.`,
            })
            continue
          }
          if (!handle || restored.some((tab) => tab.path === remembered.path)) continue
          restored.push({
            id: ++nextTabIdRef.current,
            path: remembered.path,
            name: nameOf(remembered.path),
            handle,
            preview: remembered.preview,
            file: null,
            saved: null,
            status: 'saved',
            statusDetail: null,
            accessNeeded: false,
            conflict: null,
          })
        }
        setTabs(restored)
        const active = restored.find((tab) => tab.path === restore.activePath) ?? restored[0]
        if (active) {
          setActive(active.id)
          await ensureActiveLoaded()
        }
      }
      return true
    },
    [leaveAllTabs, clearTabs, setTabs, setActive, ensureActiveLoaded],
  )

  const openFolder = useCallback(async () => {
    let dir: FileSystemDirectoryHandle | null
    try {
      dir = await pickFolder()
    } catch (error) {
      setNotice({
        kind: 'error',
        message: `Syntaxless couldn't open the folder (${errorMessage(error)}). It needs permission to read and save the Markdown files in it.`,
      })
      return
    }
    if (!dir) return
    const picked = dir
    await run(async () => {
      if (!(await hasAccess(picked, true))) {
        setNotice({
          kind: 'error',
          message:
            'Syntaxless needs permission to read and save files in the folder, so it can show and save its Markdown files.',
        })
        return
      }
      await openFolderHandle(picked)
    })
  }, [run, openFolderHandle])

  /** KIMP-002 HLR-OP-04: opens a folder the browser won't open for editing, to read its files. */
  const openReadOnlyFolder = useCallback(async () => {
    const files = await pickFolderFiles()
    if (!files) return
    const picked = readOnlyFolder(files)
    if (!picked) {
      setNotice({ kind: 'info', message: 'That folder has no files to show.' })
      return
    }
    await run(() => openFolderHandle(picked))
  }, [run, openFolderHandle])

  /**
   * Opens files on their own (HLR-OP-03). A folder workspace is left first, closing its tabs;
   * single files already open stay in their tabs (KIMP-040 DR-TS-05.2).
   */
  const openSingle = useCallback(
    async (show: () => Promise<void>) => {
      if (folderRef.current) {
        if (!(await leaveAllTabs())) return
        clearTabs()
      }
      folderRef.current = null
      treeRef.current = []
      keptFoldersRef.current = new Set()
      rememberedRef.current = null
      setRestorable(null)
      setRecentPaths([])
      setFolder(null)
      setTree([])
      setScanning(false)
      await show()
    },
    [leaveAllTabs, clearTabs],
  )

  /** Opens a picked single file in a tab of its own, or shows its tab if it has one (FR-TS-001). */
  const openSingleHandle = useCallback(
    async (handle: FileSystemFileHandle) => {
      for (const tab of tabsRef.current) {
        if (tab.handle && (await tab.handle.isSameEntry(handle))) {
          await activateNow(tab.id)
          return
        }
      }
      await load({ path: handle.name, name: handle.name, handle }, { mode: 'permanent' })
    },
    [activateNow, load],
  )

  const openFile = useCallback(async () => {
    let handle: FileSystemFileHandle | null
    try {
      handle = await pickMarkdownFile()
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't open the file: ${errorMessage(error)}.` })
      return
    }
    if (!handle) return
    const picked = handle
    await run(() => openSingle(() => openSingleHandle(picked)))
  }, [run, openSingle, openSingleHandle])

  const openUploadedFile = useCallback(
    (upload: File) =>
      run(() =>
        openSingle(async () => {
          const bytes = new Uint8Array(await upload.arrayBuffer())
          await saveActive()
          showLoaded(
            { path: upload.name, name: upload.name, handle: null },
            bytes,
            upload.lastModified,
            { mode: 'permanent' },
          )
        }),
      ),
    [run, openSingle, saveActive, showLoaded],
  )

  /** KIMP-039: opens a remembered workspace the browser has granted access to. */
  const restore = useCallback(
    async (remembered: RememberedWorkspace) => {
      if (remembered.kind === 'folder') {
        const opened = await openFolderHandle(remembered.handle, {
          tabs: rememberedTabs(remembered),
          activePath: remembered.currentPath,
          layout: remembered.explorer,
        })
        // DR-SR-02.3: a folder that's gone or can't be read is forgotten.
        if (!opened) void forgetWorkspace()
        return
      }
      const handle = remembered.handle
      layoutRef.current = remembered.explorer
      setRestoredLayout(remembered.explorer)
      await openSingle(() =>
        load({ path: handle.name, name: handle.name, handle }, { mode: 'permanent' }).then(
          () => undefined,
        ),
      )
      if (tabsRef.current.length === 0 && !pendingRef.current) void forgetWorkspace()
    },
    [openFolderHandle, openSingle, load],
  )

  // KIMP-039 DR-SR-02.1 and DR-SR-02.2: on start, restore the remembered workspace if the browser
  // still grants access (as it does after a refresh), or offer to reopen it.
  const restoreCheckedRef = useRef(false)
  useEffect(() => {
    if (!canRemember() || restoreCheckedRef.current) return
    let cancelled = false
    void (async () => {
      const remembered = await loadWorkspace()
      // StrictMode mounts twice: only the run still mounted goes on, and only once.
      if (cancelled || restoreCheckedRef.current) return
      restoreCheckedRef.current = true
      try {
        if (remembered && (await hasAccess(remembered.handle, false))) {
          await run(() => restore(remembered))
        } else if (remembered) {
          rememberedRef.current = remembered
          setRestorable({ name: remembered.handle.name, kind: remembered.kind })
        }
      } catch (error) {
        setNotice({
          kind: 'error',
          message: `Couldn't reopen ${remembered?.handle.name ?? 'the last workspace'}: ${errorMessage(error)}.`,
        })
        void forgetWorkspace()
      } finally {
        setRestoring(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [run, restore])

  /** DR-SR-02.2: asks for access to the remembered workspace (needs a click), then restores it. */
  const reopen = useCallback(async () => {
    const remembered = rememberedRef.current
    if (!remembered) return
    let granted = false
    try {
      granted = await hasAccess(remembered.handle, true)
    } catch (error) {
      setNotice({
        kind: 'error',
        message: `Couldn't reopen ${remembered.handle.name}: ${errorMessage(error)}.`,
      })
    }
    // FR-SR-002: if refused, the start screen stays and the workspace is still remembered.
    if (!granted || rememberedRef.current !== remembered) return
    await run(() => restore(remembered))
  }, [run, restore])

  /** KIMP-039 HLR-SR-04, DR-TS-03.4: saves, closes every tab, and forgets the workspace. */
  const closeWorkspace = useCallback(
    () =>
      run(async () => {
        if (!(await leaveAllTabs())) return
        folderRef.current = null
        treeRef.current = []
        keptFoldersRef.current = new Set()
        scanIdRef.current += 1
        layoutRef.current = { ...layoutRef.current, expanded: [] }
        setRecentPaths([])
        setFolder(null)
        setTree([])
        setScanning(false)
        clearTabs()
        setNotice(null)
        await forgetWorkspace()
      }),
    [run, leaveAllTabs, clearTabs],
  )

  /** DR-SR-01.1, DR-TS-05.1: remembers the workspace, its tabs and the explorer layout. */
  const persist = useCallback(() => {
    const root = folderRef.current
    const active = tabOf(activeIdRef.current)
    const explorer = layoutRef.current
    if (isReadOnlyHandle(root)) {
      // DR-SR-02.5: uploaded files can't be read again without picking the folder.
      void forgetWorkspace()
    } else if (root) {
      void rememberWorkspace({
        kind: 'folder',
        handle: root,
        currentPath: active?.path ?? null,
        tabs: tabsRef.current.map((tab) => ({ path: tab.path, preview: tab.preview })),
        explorer,
      })
    } else if (active?.handle) {
      // DR-TS-05.2: of single files, only the active one is remembered.
      void rememberWorkspace({ kind: 'file', handle: active.handle, currentPath: null, explorer })
    } else if (active) {
      // DR-SR-02.5: an uploaded file has no handle to remember.
      void forgetWorkspace()
    }
  }, [tabOf])

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? null
  const tabsSignature = tabs.map((tab) => `${tab.path}${tab.preview ? '*' : ''}`).join('|')
  const activeHandle = activeTab?.handle ?? null
  useEffect(() => {
    persist()
  }, [folder, tabsSignature, activeId, activeHandle, persist])

  const explorerLayout = useCallback(() => layoutRef.current, [])
  const rememberLayout = useCallback(
    (patch: Partial<ExplorerLayout>) => {
      layoutRef.current = { ...layoutRef.current, ...patch }
      persist()
    },
    [persist],
  )

  const grantAccess = useCallback(
    () =>
      run(async () => {
        const tab = tabOf(activeIdRef.current)
        const handle = folderRef.current ?? tab?.handle
        if (!tab || !handle || !(await hasAccess(handle, true))) return
        updateTab(tab.id, { accessNeeded: false })
        await saveTab(tab.id, false)
      }),
    [run, tabOf, updateTab, saveTab],
  )

  /** KIMP-031 DR-AS-01.1, DR-TS-04.1: a tab's editor reports a change; autosave after a pause. */
  const markEdited = useCallback(
    (id: number) => {
      const tab = tabOf(id)
      if (!tab?.file || !tab.handle || tab.file.readOnly) return
      clearTimer(id)
      const edited = hasEdits(id)
      // Only between saves: a save in progress, a failed save or a conflict sets the status
      // itself. DR-TS-02.2: an edit makes the preview tab permanent.
      updateTab(id, (previous) => ({
        status:
          previous.status === 'saved' || previous.status === 'unsaved'
            ? edited
              ? 'unsaved'
              : 'saved'
            : previous.status,
        preview: previous.preview && !edited,
      }))
      // DR-AS-03.3: a failed save is retried on the next pause. DR-EC-03.1: not during a conflict.
      if (edited && !tab.conflict) {
        timersRef.current.set(
          id,
          window.setTimeout(() => void run(() => saveTab(id, false)), AUTOSAVE_DELAY_MS),
        )
      }
    },
    [tabOf, clearTimer, hasEdits, updateTab, run, saveTab],
  )

  // FR-EC-006: discard my edits and load the file as it is on disk.
  const reloadFromDisk = useCallback(
    () =>
      run(async () => {
        const tab = tabOf(activeIdRef.current)
        if (!tab?.handle) return
        try {
          reloadTab(tab.id, await readDiskFile(tab.handle))
        } catch (error) {
          if (isNotFound(error)) setConflict(tab.id, { kind: 'deleted' })
          else setNotice({ kind: 'error', message: `Couldn't reload: ${errorMessage(error)}.` })
        }
      }),
    [run, tabOf, reloadTab, setConflict],
  )

  /** Writes my version, ignoring what's on disk (Keep mine, Save again). */
  const writeMine = useCallback(
    async (id: number, handle: FileSystemFileHandle) => {
      const tab = tabOf(id)
      if (!tab?.file || !tab.saved) return false
      const text = editors.current?.get(id)?.getMarkdown() ?? tab.saved.text
      updateTab(id, { status: 'saving' })
      const result = await saveFile(handle, text, tab.saved, {
        accessHandle: folderRef.current ?? handle,
        ask: true,
        force: true,
      })
      if (result.kind !== 'written') {
        updateTab(id, {
          status: 'failed',
          statusDetail: result.kind === 'failed' ? result.reason : 'access needed',
          accessNeeded: result.kind === 'access-needed',
        })
        return false
      }
      updateTab(id, {
        saved: result.saved,
        conflict: null,
        statusDetail: null,
        accessNeeded: false,
      })
      updateTab(id, { status: hasEdits(id) ? 'unsaved' : 'saved' })
      return true
    },
    [editors, tabOf, updateTab, hasEdits],
  )

  // FR-EC-007: overwrite the file with my version.
  const keepMine = useCallback(
    () =>
      run(async () => {
        const tab = tabOf(activeIdRef.current)
        if (tab?.handle) await writeMine(tab.id, tab.handle)
      }),
    [run, tabOf, writeMine],
  )

  // FR-EC-008: write my version next to the original, then reload the original.
  const saveMineAsCopy = useCallback(
    () =>
      run(async () => {
        const tab = tabOf(activeIdRef.current)
        const root = folderRef.current
        if (!tab?.handle || !tab.file || !root) return
        const text = editors.current?.get(tab.id)?.getMarkdown() ?? tab.file.loadedText
        let copyPath: string
        try {
          const dir = await parentFolder(root, tab.path)
          const name = await conflictCopyName(dir, tab.name)
          await writeDiskFile(
            await dir.getFileHandle(name, { create: true }),
            encodeMarkdownFile(text),
          )
          copyPath = tab.path.slice(0, tab.path.length - tab.name.length) + name
        } catch (error) {
          setNotice({
            kind: 'error',
            message: `Couldn't save your version as a copy: ${errorMessage(error)}.`,
          })
          return
        }
        try {
          reloadTab(tab.id, await readDiskFile(tab.handle))
        } catch {
          setConflict(tab.id, { kind: 'deleted' })
        }
        setNotice({ kind: 'info', message: `Your version was saved as ${copyPath}.` })
        void rescanTree()
      }),
    [editors, run, tabOf, reloadTab, rescanTree, setConflict],
  )

  // KIMP-004 HLR-EX-01. Not queued: it doesn't touch the open file, and the browser shows the
  // save dialog only straight after the click or key press.
  const saveACopy = useCallback(async () => {
    const tab = tabOf(activeIdRef.current)
    const current = tab?.file
    if (!tab || !current || current.notUtf8) return
    // FR-EX-002: exactly what a save would write.
    const bytes = encodeMarkdownFile(
      editors.current?.get(tab.id)?.getMarkdown() ?? current.loadedText,
    )
    if (!supportsSaveFilePicker()) {
      downloadFile(tab.name, bytes)
      return
    }
    // The browser knows nothing of a read-only folder's handles.
    const ownHandle = isReadOnlyHandle(tab.handle) ? null : tab.handle
    let target: FileSystemFileHandle | null
    try {
      target = await pickCopyLocation(tab.name, ownHandle)
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't save a copy: ${errorMessage(error)}.` })
      return
    }
    // FR-EX-004: cancelled.
    if (!target) return
    // The open file itself was chosen: that's a save, with its external-change check.
    if (ownHandle && (await target.isSameEntry(ownHandle))) {
      await run(() => saveTab(tab.id, true))
      return
    }
    try {
      await writeDiskFile(target, bytes)
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't save a copy: ${errorMessage(error)}.` })
      return
    }
    setNotice({ kind: 'info', message: `Saved a copy as ${target.name}.` })
    if (folderRef.current) void rescanTree()
  }, [editors, tabOf, run, saveTab, rescanTree])

  // DR-EC-04.1 Save again: recreate the file at the same path with my version.
  const saveAgain = useCallback(
    () =>
      run(async () => {
        const tab = tabOf(activeIdRef.current)
        const root = folderRef.current
        if (!tab?.handle || !tab.file) return
        let handle = tab.handle
        if (root) {
          try {
            const dir = await parentFolder(root, tab.path)
            handle = await dir.getFileHandle(tab.name, { create: true })
          } catch (error) {
            setNotice({ kind: 'error', message: `Couldn't save again: ${errorMessage(error)}.` })
            return
          }
        }
        if (!(await writeMine(tab.id, handle))) return
        updateTab(tab.id, (current) => ({
          handle,
          file: current.file && { ...current.file, handle },
        }))
        void rescanTree()
      }),
    [run, tabOf, writeMine, updateTab, rescanTree],
  )

  // DR-EC-04.1 Close: drop the deleted file's tab.
  const closeFile = useCallback(
    () =>
      run(async () => {
        const id = activeIdRef.current
        if (id === null) return
        removeTab(id)
        await ensureActiveLoaded()
      }),
    [run, removeTab, ensureActiveLoaded],
  )

  // KIMP-026 FR-EC-001 and DR-EC-01.2: check every 2 seconds while visible, and on focus.
  // KIMP-031 DR-AS-02.2 and DR-AS-02.3, DR-TS-04.3: save every edited tab when the window loses
  // focus or is hidden, and warn before closing the page with unsaved edits in any tab.
  useEffect(() => {
    const flush = () => {
      for (const tab of tabsRef.current) {
        if (!tab.handle || tab.conflict || !hasEdits(tab.id)) continue
        void run(() => saveTab(tab.id, false))
      }
    }
    const tick = () => {
      if (document.visibilityState === 'visible') void checkNow()
    }
    const onVisibility = () => (document.visibilityState === 'hidden' ? flush() : tick())
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const edited = tabsRef.current.some(
        (tab) => tab.file && !tab.file.readOnly && hasEdits(tab.id),
      )
      if (!edited) return
      event.preventDefault()
      event.returnValue = ''
    }
    const interval = window.setInterval(tick, CHECK_INTERVAL_MS)
    window.addEventListener('focus', tick)
    window.addEventListener('blur', flush)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
      window.removeEventListener('blur', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [checkNow, hasEdits, run, saveTab])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer)
      window.clearTimeout(noteTimer.current)
    }
  }, [])

  /** The folder at a workspace path, or null with a notice if it can't be reached. */
  const folderFor = useCallback(async (path: string, action: string) => {
    const root = folderRef.current
    if (!root) return null
    try {
      return await folderAt(root, path)
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't ${action}: ${errorMessage(error)}.` })
      return null
    }
  }, [])

  // KIMP-001 HLR-CD-01.
  const createFile = useCallback(
    (folderPath: string, rawName: string) =>
      run(async (): Promise<ItemResult> => {
        const typed = rawName.trim()
        const problem = nameProblem(typed)
        if (problem) return { error: problem }
        const name = withMarkdownExtension(typed)
        if (!isMarkdownName(name)) {
          return { error: 'Use .md or .markdown, so the file shows in the explorer.' }
        }
        const dir = await folderFor(folderPath, `create ${name}`)
        if (!dir) return {}
        if (await isNameTaken(dir, name)) return { error: `${name} already exists here.` }
        const path = joinPath(folderPath, name)
        let disk: DiskFile
        let handle: FileSystemFileHandle
        try {
          handle = await createEmptyFile(dir, name)
          disk = await readDiskFile(handle)
        } catch (error) {
          setNotice({ kind: 'error', message: `Couldn't create ${path}: ${errorMessage(error)}.` })
          return {}
        }
        await refreshTree()
        // FR-CD-005: the previous file autosaves first (KIMP-031). FR-TS-002: a permanent tab.
        await saveActive()
        showLoaded({ path, name, handle }, disk.bytes, disk.lastModified, {
          mode: 'permanent',
          viewState: NEW_FILE_VIEW,
        })
        return { path }
      }),
    [run, folderFor, refreshTree, saveActive, showLoaded],
  )

  // KIMP-001 HLR-CD-02.
  const newSingleFile = useCallback(async () => {
    let handle: FileSystemFileHandle | null
    try {
      handle = await pickNewMarkdownFile()
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't create the file: ${errorMessage(error)}.` })
      return
    }
    if (!handle) return
    const picked = handle
    await run(() =>
      openSingle(async () => {
        let disk: DiskFile
        try {
          // The save dialog has asked about replacing an existing file. A new file starts empty.
          await writeDiskFile(picked, new Uint8Array())
          disk = await readDiskFile(picked)
        } catch (error) {
          setNotice({
            kind: 'error',
            message: `Couldn't create ${picked.name}: ${errorMessage(error)}.`,
          })
          return
        }
        // A file replaced on disk that was open in a tab is shown in that tab.
        let open: Tab | undefined
        for (const tab of tabsRef.current) {
          if (tab.handle && (await tab.handle.isSameEntry(picked))) open = tab
        }
        if (!open) await saveActive()
        showLoaded(
          { path: picked.name, name: picked.name, handle: picked },
          disk.bytes,
          disk.lastModified,
          { mode: 'permanent', tabId: open?.id, viewState: NEW_FILE_VIEW },
        )
        if (open) setActive(open.id)
      }),
    )
  }, [run, openSingle, saveActive, showLoaded, setActive])

  // KIMP-033 HLR-MF-01.
  const createFolder = useCallback(
    (folderPath: string, rawName: string) =>
      run(async (): Promise<ItemResult> => {
        const name = rawName.trim()
        const problem = nameProblem(name)
        if (problem) return { error: problem }
        const dir = await folderFor(folderPath, `create ${name}`)
        if (!dir) return {}
        if (await isNameTaken(dir, name)) return { error: `${name} already exists here.` }
        const path = joinPath(folderPath, name)
        try {
          await createFolderIn(dir, name)
        } catch (error) {
          setNotice({ kind: 'error', message: `Couldn't create ${path}: ${errorMessage(error)}.` })
          return {}
        }
        keptFoldersRef.current.add(path)
        await refreshTree()
        return { path }
      }),
    [run, folderFor, refreshTree],
  )

  /**
   * KIMP-033 DR-MF-02.2, KIMP-042 DR-MV-02.1: before a file or folder is renamed or moved, the tabs
   * of the files it holds autosave. Returns those tabs, or null (with a notice) if one can't save.
   */
  const saveTabsWithin = useCallback(
    async (path: string): Promise<Tab[] | null> => {
      const within = tabsRef.current.filter((tab) => isWithin(tab.path, path))
      for (const tab of within) {
        if (await saveTab(tab.id, false)) continue
        setNotice({
          kind: 'error',
          message: tabOf(tab.id)?.conflict
            ? `${tab.path} has unsaved edits and changed on disk. Choose what to do in the banner first.`
            : `${tab.path} couldn't be saved, so it's still open. Resolve the save problem first.`,
        })
        return null
      }
      return within
    },
    [saveTab, tabOf],
  )

  /**
   * After `path` was renamed or moved to `newPath`: the kept folders, recent files, history
   * (KIMP-035 FR-NV-003) and the tabs of the files in it follow, the tabs without reloading their
   * editors (KIMP-040 DR-TS-04.4, KIMP-042 DR-MV-02.1, DR-MV-02.2).
   */
  const followMove = useCallback(
    async (path: string, newPath: string, moved: Tab[], verb: 'Renamed' | 'Moved') => {
      const root = folderRef.current
      if (!root) return
      const follow = (other: string) =>
        isWithin(other, path) ? newPath + other.slice(path.length) : other
      keptFoldersRef.current = new Set([...keptFoldersRef.current].map(follow))
      setRecentPaths((recent) => recent.map(follow))
      nav.rename(path, newPath)
      for (const { id } of moved) {
        const tab = tabOf(id)
        if (!tab) continue
        const filePath = follow(tab.path)
        const fileName = nameOf(filePath)
        try {
          const handle = await (await parentFolder(root, filePath)).getFileHandle(fileName)
          // A copy (when move isn't available) has a new modified time, but the same text. If the
          // text differs, another tool changed the file before the move: the old time stays, so the
          // next check or save sees the change (KIMP-026) instead of overwriting it.
          const disk = tab.saved ? await readDiskFile(handle) : null
          const sameText = !!disk && decodeMarkdownFile(disk.bytes).text === tab.saved?.text
          updateTab(id, (current) => ({
            path: filePath,
            name: fileName,
            handle,
            file: current.file && { ...current.file, path: filePath, name: fileName, handle },
            saved:
              current.saved && disk && sameText
                ? { ...current.saved, lastModified: disk.lastModified }
                : current.saved,
          }))
        } catch (error) {
          setNotice({
            kind: 'error',
            message: `${verb}, but couldn't reopen ${filePath}: ${errorMessage(error)}.`,
          })
          removeTab(id)
        }
      }
      await ensureActiveLoaded()
      await refreshTree()
    },
    [tabOf, updateTab, removeTab, ensureActiveLoaded, refreshTree, nav],
  )

  // KIMP-033 HLR-MF-02.
  const renameItem = useCallback(
    (path: string, rawName: string) =>
      run(async (): Promise<ItemResult> => {
        const root = folderRef.current
        const node = findNode(treeRef.current, path)
        if (!root || !node) return {}
        const name = rawName.trim()
        const problem = nameProblem(name)
        if (problem) return { error: problem }
        if (name === node.name) return { path }
        const parent = parentPath(path)
        const dir = await folderFor(parent, `rename ${path}`)
        if (!dir) return {}
        // FR-MF-002. A change of case only is the same name to Windows, and allowed.
        if (await isNameTaken(dir, name, node.name))
          return { error: `${name} already exists here.` }
        const newPath = joinPath(parent, name)
        // DR-MF-02.2: the files being moved (the file, or those in the folder) autosave first.
        const moved = await saveTabsWithin(path)
        if (!moved) return {}
        try {
          await renameEntry(dir, node.handle, name)
        } catch (error) {
          setNotice({
            kind: 'error',
            message:
              error instanceof PartialCopyError
                ? `Couldn't rename ${path}: ${error.message}. ${path} is unchanged, but a partial copy was left at ${joinPath(parent, error.copyName)}: delete it before trying again.`
                : `Couldn't rename ${path}: ${errorMessage(error)}.`,
          })
          await refreshTree()
          return {}
        }
        await followMove(path, newPath, moved, 'Renamed')
        return { path: newPath }
      }),
    [run, folderFor, saveTabsWithin, followMove, refreshTree],
  )

  // KIMP-042: moves a file or folder into another folder (`''` for the workspace's top). The caller
  // has asked for confirmation (DR-MV-01.2). Problems are shown as notices; `path` is where the item
  // now is, if it moved.
  const moveItem = useCallback(
    (path: string, targetFolder: string) =>
      run(async (): Promise<ItemResult> => {
        const node = findNode(treeRef.current, path)
        if (!folderRef.current || !node) return {}
        const from = parentPath(path)
        // FR-MV-001: its own folder, itself, or a folder inside it.
        if (targetFolder === from || isWithin(targetFolder, path)) return {}
        const newPath = joinPath(targetFolder, node.name)
        const fromDir = await folderFor(from, `move ${path}`)
        const toDir = fromDir && (await folderFor(targetFolder, `move ${path}`))
        if (!fromDir || !toDir) return {}
        const into = targetFolder || folderRef.current.name
        // DR-MV-01.3: never over an item with the same name.
        if (await isNameTaken(toDir, node.name)) {
          const error = `${into} already has an item named ${node.name}, so ${path} wasn't moved.`
          setNotice({ kind: 'error', message: error })
          return { error }
        }
        const moved = await saveTabsWithin(path)
        if (!moved) return {}
        try {
          await moveEntry(fromDir, node.handle, toDir)
        } catch (error) {
          setNotice({
            kind: 'error',
            message:
              error instanceof PartialCopyError
                ? `Couldn't move ${path}: ${error.message}. ${path} is unchanged, but a partial copy was left at ${joinPath(targetFolder, error.copyName)}: delete it before trying again.`
                : `Couldn't move ${path}: ${errorMessage(error)}.`,
          })
          await refreshTree()
          return {}
        }
        await followMove(path, newPath, moved, 'Moved')
        return { path: newPath }
      }),
    [run, folderFor, saveTabsWithin, followMove, refreshTree],
  )

  // KIMP-033 HLR-MF-03.
  const deleteItem = useCallback(
    (path: string) =>
      run(async () => {
        const node = findNode(treeRef.current, path)
        if (!node) return
        const dir = await folderFor(parentPath(path), `delete ${path}`)
        if (!dir) return
        try {
          await deleteEntry(dir, node.name, node.handle.kind)
        } catch (error) {
          setNotice({ kind: 'error', message: `Couldn't delete ${path}: ${errorMessage(error)}.` })
          await refreshTree()
          return
        }
        // DR-MF-03.3, DR-TS-04.4: the deleted files' tabs close. Their edits went with them.
        for (const tab of tabsRef.current) if (isWithin(tab.path, path)) removeTab(tab.id)
        keptFoldersRef.current = new Set(
          [...keptFoldersRef.current].filter((kept) => !isWithin(kept, path)),
        )
        await ensureActiveLoaded()
        await refreshTree()
      }),
    [run, folderFor, removeTab, ensureActiveLoaded, refreshTree],
  )

  const countFiles = useCallback(async (path: string) => {
    const node = findNode(treeRef.current, path)
    if (!node) return 0
    return node.kind === 'file' ? 1 : countFilesIn(node.handle)
  }, [])

  const confirmLargeFile = useCallback(
    () =>
      run(async () => {
        const pending = pendingRef.current
        if (!pending) return
        const result = await load(pending.target, pending.place, true)
        if (result === 'missing' && pending.place.tabId !== undefined) {
          removeTab(pending.place.tabId)
          await ensureActiveLoaded()
        }
      }),
    [run, load, removeTab, ensureActiveLoaded],
  )

  const cancelLargeFile = useCallback(() => {
    const tabId = pendingRef.current?.place.tabId
    pendingRef.current = null
    setPendingLargeFile(null)
    // A restored tab that was never loaded has nothing to show, so it closes.
    if (tabId !== undefined && !tabOf(tabId)?.file) {
      void run(async () => {
        removeTab(tabId)
        await ensureActiveLoaded()
      })
    }
  }, [run, tabOf, removeTab, ensureActiveLoaded])

  const dismissNotice = useCallback(() => setNotice(null), [])

  // KIMP-013: each file's images. Workspace images are read into blob URLs, kept per path while
  // the image is unchanged, and released when the folder closes.
  const imageUrls = useMemo(() => new Map<string, { lastModified: number; url: string }>(), [])
  useEffect(
    () => () => {
      for (const { url } of imageUrls.values()) URL.revokeObjectURL(url)
      imageUrls.clear()
    },
    [folder, imageUrls],
  )
  // One service per file path, so each tab's editor keeps the same one while its path stays.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new folder starts a new cache
  const imageServices = useMemo(() => new Map<string, EditorImages>(), [folder])
  const imagesFor = useCallback(
    (path: string) => {
      let service = imageServices.get(path)
      if (!service) {
        service = imagesService(folder, path, imageUrls, setNotice)
        imageServices.set(path, service)
      }
      return service
    },
    [folder, imageServices, imageUrls],
  )
  const file = activeTab?.file ?? null
  const filePath = file?.path ?? null
  const images = useMemo(
    () =>
      filePath === null ? imagesService(folder, null, imageUrls, setNotice) : imagesFor(filePath),
    [folder, filePath, imageUrls, imagesFor],
  )

  const tabInfos = useMemo<TabInfo[]>(
    () =>
      tabs.map((tab) => ({
        id: tab.id,
        path: tab.path,
        name: tab.name,
        preview: tab.preview,
        edited:
          tab.status === 'unsaved' ||
          tab.status === 'saving' ||
          tab.status === 'failed' ||
          tab.conflict?.kind === 'changed',
        warning: tab.conflict ? 'conflict' : tab.status === 'read-only' ? 'read-only' : null,
        file: tab.file,
      })),
    [tabs],
  )
  const getActiveTab = useCallback(() => activeIdRef.current, [])

  const value = useMemo<Workspace>(
    () => ({
      folder,
      folderReadOnly: isReadOnlyHandle(folder),
      tree,
      scanning,
      tabs: tabInfos,
      activeTabId: activeId,
      activeTab: getActiveTab,
      file,
      status: activeTab?.status ?? 'saved',
      statusDetail: activeTab?.statusDetail ?? null,
      statusNote,
      accessNeeded: activeTab?.accessNeeded ?? false,
      notice,
      conflict: activeTab?.conflict ?? null,
      canSaveMineAsCopy: folder !== null,
      canSaveACopy: !!file && !file.notUtf8,
      saveACopy,
      pendingLargeFile,
      recentPaths,
      restoring,
      restorable,
      reopen,
      closeWorkspace,
      followLink,
      showInfo,
      canGoBack: navigation.canGoBack,
      canGoForward: navigation.canGoForward,
      goBack,
      goForward,
      restoredLayout,
      explorerLayout,
      rememberLayout,
      canOpenFolder: supportsFolderAccess(),
      openFolder,
      canOpenReadOnlyFolder: supportsReadOnlyFolder(),
      openReadOnlyFolder,
      canPickFile: supportsFileHandles(),
      openFile,
      openUploadedFile,
      selectFile,
      activateTab,
      activateNextTab,
      keepTab,
      moveTab,
      closeTabs,
      save,
      grantAccess,
      markEdited,
      confirmLargeFile,
      cancelLargeFile,
      dismissNotice,
      reloadFromDisk,
      keepMine,
      saveMineAsCopy,
      saveAgain,
      closeFile,
      canCreateSingleFile: supportsSaveFilePicker(),
      newSingleFile,
      createFile,
      createFolder,
      renameItem,
      moveItem,
      deleteItem,
      countFiles,
      images,
      imagesFor,
    }),
    [
      folder,
      tree,
      scanning,
      tabInfos,
      activeId,
      getActiveTab,
      file,
      activeTab,
      statusNote,
      notice,
      pendingLargeFile,
      recentPaths,
      restoring,
      restorable,
      reopen,
      closeWorkspace,
      followLink,
      showInfo,
      navigation,
      goBack,
      goForward,
      restoredLayout,
      explorerLayout,
      rememberLayout,
      openFolder,
      openReadOnlyFolder,
      openFile,
      openUploadedFile,
      selectFile,
      activateTab,
      activateNextTab,
      keepTab,
      moveTab,
      closeTabs,
      save,
      grantAccess,
      markEdited,
      confirmLargeFile,
      cancelLargeFile,
      dismissNotice,
      reloadFromDisk,
      keepMine,
      saveMineAsCopy,
      saveACopy,
      saveAgain,
      closeFile,
      newSingleFile,
      createFile,
      createFolder,
      renameItem,
      moveItem,
      deleteItem,
      countFiles,
      images,
      imagesFor,
    ],
  )

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
