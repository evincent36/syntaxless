// The workspace: the open folder, its Markdown tree, the current file and its save status
// (KIMP-002, KIMP-003, KIMP-025), with autosave (KIMP-031) and external-change detection
// (KIMP-026). The one React context for workspace state.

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
  pickMarkdownFile,
  pickNewMarkdownFile,
  readDiskFile,
  supportsFileHandles,
  supportsFolderAccess,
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
  PartialCopyError,
  renameEntry,
  withMarkdownExtension,
} from './manage-files'
import { type SavedCopy, saveFile } from './save-file'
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
  type PendingLargeFile,
  type Restorable,
  type SaveStatus,
  STATUS_NOTE_MS,
  type Workspace,
  WorkspaceContext,
} from './workspace'
import { findNode, isMarkdownName, listFolder, scanFolder, type TreeNode } from './workspace-tree'
import {
  canRemember,
  type ExplorerLayout,
  forgetWorkspace,
  loadWorkspace,
  type RememberedWorkspace,
  rememberWorkspace,
} from './session-store'

interface LoadTarget {
  path: string
  name: string
  handle: FileSystemFileHandle
}

interface WorkspaceProviderProps {
  /** The editor showing the current file. */
  editor: RefObject<MarkdownSource | null>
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

export function WorkspaceProvider({ editor, children }: WorkspaceProviderProps) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null)
  const [tree, setTree] = useState<TreeNode[]>([])
  const [scanning, setScanning] = useState(false)
  const [file, setFile] = useState<OpenFile | null>(null)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [statusDetail, setStatusDetail] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [accessNeeded, setAccessNeeded] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [conflict, setConflictState] = useState<Conflict | null>(null)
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
  const fileRef = useRef<OpenFile | null>(null)
  const savedRef = useRef<SavedCopy | null>(null)
  const conflictRef = useRef<Conflict | null>(null)
  const loadIdRef = useRef(0)
  const pendingTargetRef = useRef<LoadTarget | null>(null)
  const autosaveTimer = useRef<number | undefined>(undefined)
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

  const setCurrentFile = useCallback((next: OpenFile | null) => {
    fileRef.current = next
    setFile(next)
    if (next && folderRef.current) {
      const path = next.path
      setRecentPaths((recent) =>
        recent[0] === path ? recent : [path, ...recent.filter((other) => other !== path)],
      )
    }
  }, [])

  const setConflict = useCallback((next: Conflict | null) => {
    conflictRef.current = next
    setConflictState(next)
    if (next) window.clearTimeout(autosaveTimer.current)
  }, [])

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
    document.title = folder ? `${folder.name} - KimeruMD` : 'KimeruMD'
  }, [folder])

  /** Whether the editor's text differs from the copy last loaded or saved. */
  const hasEdits = useCallback(() => {
    const saved = savedRef.current
    return !!saved && (editor.current?.getMarkdown() ?? saved.text) !== saved.text
  }, [editor])

  /** Saves the current file if it has edits. True when it's safe to leave the file. */
  const saveNow = useCallback(
    async (ask: boolean): Promise<boolean> => {
      window.clearTimeout(autosaveTimer.current)
      const current = fileRef.current
      const saved = savedRef.current
      // Files that can't be saved (read-only, or no file handle) never block leaving them.
      if (!current || !saved || !current.handle || current.notUtf8) return true
      // KIMP-026 DR-EC-03.3: nothing is written while the user hasn't chosen.
      if (conflictRef.current) return !hasEdits()
      // The text is always compared, because the editor reports edits after a short delay.
      const text = editor.current?.getMarkdown() ?? saved.text
      if (text === saved.text) {
        // Nothing to write: the edits were undone, or a failed save no longer matters.
        setStatus((previous) =>
          previous === 'unsaved' || previous === 'failed' ? 'saved' : previous,
        )
        setStatusDetail(null)
        setAccessNeeded(false)
        return true
      }
      setStatus('saving')
      const result = await saveFile(current.handle, text, saved, {
        accessHandle: folderRef.current ?? current.handle,
        ask,
      })
      if (fileRef.current !== current) return true
      switch (result.kind) {
        case 'unchanged':
        case 'written':
          if (result.kind === 'written') savedRef.current = result.saved
          setAccessNeeded(false)
          setStatusDetail(null)
          setStatus(hasEdits() ? 'unsaved' : 'saved')
          return true
        case 'changed-on-disk':
          setConflict({ kind: 'changed' })
          setStatus('changed-on-disk')
          setStatusDetail(null)
          return false
        case 'missing':
          setConflict({ kind: 'deleted' })
          setStatus('changed-on-disk')
          setStatusDetail(null)
          return false
        case 'access-needed':
          setAccessNeeded(true)
          setStatus('failed')
          setStatusDetail('access needed')
          return false
        case 'failed':
          setStatus('failed')
          setStatusDetail(result.reason)
          return false
      }
    },
    [editor, hasEdits, setConflict],
  )

  const save = useCallback(
    (options?: { ask?: boolean }) => run(() => saveNow(options?.ask ?? false)),
    [run, saveNow],
  )

  const showLoaded = useCallback(
    (
      target: { path: string; name: string; handle: FileSystemFileHandle | null },
      bytes: Uint8Array<ArrayBuffer>,
      lastModified: number,
      viewState: EditorViewState | null = null,
    ) => {
      const { text, isUtf8 } = decodeMarkdownFile(bytes)
      window.clearTimeout(autosaveTimer.current)
      loadIdRef.current += 1
      savedRef.current = { text, lastModified }
      setConflict(null)
      setCurrentFile({
        ...target,
        loadedText: text,
        loadId: loadIdRef.current,
        notUtf8: !isUtf8,
        viewState,
      })
      setStatus(isUtf8 && target.handle ? 'saved' : 'read-only')
      setStatusDetail(target.handle ? null : 'this browser can’t save in place')
      setAccessNeeded(false)
      setNotice(
        isUtf8
          ? null
          : {
              kind: 'warning',
              message: `${target.name} isn't valid UTF-8. It's open read-only and won't be saved.`,
            },
      )
    },
    [setCurrentFile, setConflict],
  )

  /** Loads a file into the editor. If it can't be read, the previous file stays open (FR-OP-008). */
  const load = useCallback(
    async (target: LoadTarget, force = false) => {
      try {
        const disk = await readDiskFile(target.handle)
        if (disk.size > LARGE_FILE_BYTES && !force) {
          pendingTargetRef.current = target
          setPendingLargeFile({ path: target.path, size: disk.size })
          return
        }
        pendingTargetRef.current = null
        setPendingLargeFile(null)
        showLoaded(target, disk.bytes, disk.lastModified)
      } catch (error) {
        setNotice({
          kind: 'error',
          message: `Couldn't open ${target.path}: ${errorMessage(error)}.`,
        })
      }
    },
    [showLoaded],
  )

  /** Shows the file as it is on disk, keeping the cursor's block and the scroll position. */
  const reloadCurrent = useCallback(
    (current: OpenFile, disk: DiskFile) => {
      const viewState = editor.current?.getViewState?.() ?? null
      showLoaded(current, disk.bytes, disk.lastModified, viewState)
    },
    [editor, showLoaded],
  )

  /** KIMP-026 HLR-EC-01: compares the current file on disk with the saved copy. */
  const checkCurrentFile = useCallback(async () => {
    const current = fileRef.current
    const saved = savedRef.current
    if (!current?.handle || !saved || conflictRef.current?.kind === 'deleted') return
    let disk: DiskFile
    try {
      disk = await readDiskFile(current.handle)
    } catch (error) {
      // DR-EC-04.1: deleted or renamed by another tool. Other errors (such as lost access)
      // show up when saving.
      if (isNotFound(error) && fileRef.current === current) {
        setConflict({ kind: 'deleted' })
        setStatus('changed-on-disk')
        setStatusDetail(null)
      }
      return
    }
    if (fileRef.current !== current || disk.lastModified === saved.lastModified) return
    const onDisk = decodeMarkdownFile(disk.bytes)
    // FR-EC-002: touched, not changed.
    if (onDisk.text === saved.text && onDisk.isUtf8 === !current.notUtf8) {
      savedRef.current = { ...saved, lastModified: disk.lastModified }
      return
    }
    if (conflictRef.current) return
    if (!hasEdits()) {
      // DR-EC-02.1: no unsaved edits, so show the new content.
      reloadCurrent(current, disk)
      showNote('Reloaded: changed on disk')
      return
    }
    // DR-EC-03.1: both changed. Autosave stops until the user chooses.
    setConflict({ kind: 'changed' })
    setStatus('changed-on-disk')
    setStatusDetail(null)
  }, [hasEdits, reloadCurrent, setConflict, showNote])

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

  /** Rescans now and waits for it: after KimeruMD itself creates, renames or deletes something. */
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

  /** FR-EC-001: one round of checks. Skipped while the previous one is still running. */
  const checkNow = useCallback(async () => {
    if (checking.current) return
    checking.current = true
    try {
      await run(checkCurrentFile)
    } finally {
      checking.current = false
    }
    void rescanTree()
  }, [run, checkCurrentFile, rescanTree])

  const leaveCurrentFile = useCallback(async (): Promise<boolean> => {
    if (await saveNow(false)) return true
    const current = fileRef.current
    setNotice({
      kind: 'error',
      message: conflictRef.current
        ? `${current?.path ?? 'The current file'} has unsaved edits and changed on disk. Choose what to do in the banner first.`
        : `${current?.path ?? 'The current file'} couldn't be saved, so it's still open. Resolve the save problem first.`,
    })
    return false
  }, [saveNow])

  const selectFile = useCallback(
    (path: string) =>
      run(async () => {
        if (fileRef.current?.path === path && !pendingTargetRef.current) return
        const node = findNode(treeRef.current, path)
        if (!node || node.kind !== 'file') return
        if (!(await leaveCurrentFile())) return
        await load({ path: node.path, name: node.name, handle: node.handle })
      }),
    [run, leaveCurrentFile, load],
  )

  const clearCurrentFile = useCallback(() => {
    window.clearTimeout(autosaveTimer.current)
    setCurrentFile(null)
    savedRef.current = null
    setConflict(null)
    setStatus('saved')
    setStatusDetail(null)
    setAccessNeeded(false)
  }, [setCurrentFile, setConflict])

  /** Opens a file of the folder by its path, for a restore. A missing file opens nothing (DR-SR-02.4). */
  const loadPath = useCallback(
    async (root: FileSystemDirectoryHandle, path: string) => {
      const name = path.slice(path.lastIndexOf('/') + 1)
      let handle: FileSystemFileHandle
      try {
        handle = await (await parentFolder(root, path)).getFileHandle(name)
      } catch (error) {
        const gone =
          isNotFound(error) || (error instanceof DOMException && error.name === 'TypeMismatchError')
        if (!gone)
          setNotice({ kind: 'error', message: `Couldn't open ${path}: ${errorMessage(error)}.` })
        return
      }
      await load({ path, name, handle })
    },
    [load],
  )

  /**
   * Makes a folder the workspace, once the current file is saved. With `restore`, also brings back
   * the explorer layout and the current file (KIMP-039). False if the folder couldn't be opened.
   */
  const openFolderHandle = useCallback(
    async (
      picked: FileSystemDirectoryHandle,
      restore?: { currentPath: string | null; layout: ExplorerLayout },
    ): Promise<boolean> => {
      if (!(await leaveCurrentFile())) return false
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
      clearCurrentFile()
      pendingTargetRef.current = null
      setPendingLargeFile(null)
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
      if (restore?.currentPath) await loadPath(picked, restore.currentPath)
      return true
    },
    [leaveCurrentFile, clearCurrentFile, loadPath],
  )

  const openFolder = useCallback(async () => {
    let dir: FileSystemDirectoryHandle | null
    try {
      dir = await pickFolder()
    } catch (error) {
      setNotice({
        kind: 'error',
        message: `KimeruMD couldn't open the folder (${errorMessage(error)}). It needs permission to read and save the Markdown files in it.`,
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
            'KimeruMD needs permission to read and save files in the folder, so it can show and save its Markdown files.',
        })
        return
      }
      await openFolderHandle(picked)
    })
  }, [run, openFolderHandle])

  /** Leaves any workspace and opens one file on its own (HLR-OP-03). */
  const openSingle = useCallback(
    async (show: () => Promise<void>) => {
      if (!(await leaveCurrentFile())) return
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
    [leaveCurrentFile],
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
    await run(() =>
      openSingle(() => load({ path: picked.name, name: picked.name, handle: picked })),
    )
  }, [run, openSingle, load])

  const openUploadedFile = useCallback(
    (upload: File) =>
      run(() =>
        openSingle(async () => {
          const bytes = new Uint8Array(await upload.arrayBuffer())
          showLoaded(
            { path: upload.name, name: upload.name, handle: null },
            bytes,
            upload.lastModified,
          )
        }),
      ),
    [run, openSingle, showLoaded],
  )

  /** KIMP-039: opens a remembered workspace the browser has granted access to. */
  const restore = useCallback(
    async (remembered: RememberedWorkspace) => {
      if (remembered.kind === 'folder') {
        const opened = await openFolderHandle(remembered.handle, {
          currentPath: remembered.currentPath,
          layout: remembered.explorer,
        })
        // DR-SR-02.3: a folder that's gone or can't be read is forgotten.
        if (!opened) void forgetWorkspace()
        return
      }
      const handle = remembered.handle
      layoutRef.current = remembered.explorer
      setRestoredLayout(remembered.explorer)
      await openSingle(() => load({ path: handle.name, name: handle.name, handle }))
      if (!fileRef.current && !pendingTargetRef.current) void forgetWorkspace()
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

  /** KIMP-039 HLR-SR-04: saves, returns to the start screen and forgets the workspace. */
  const closeWorkspace = useCallback(
    () =>
      run(async () => {
        if (!(await leaveCurrentFile())) return
        folderRef.current = null
        treeRef.current = []
        keptFoldersRef.current = new Set()
        scanIdRef.current += 1
        layoutRef.current = { ...layoutRef.current, expanded: [] }
        setRecentPaths([])
        setFolder(null)
        setTree([])
        setScanning(false)
        clearCurrentFile()
        pendingTargetRef.current = null
        setPendingLargeFile(null)
        setNotice(null)
        await forgetWorkspace()
      }),
    [run, leaveCurrentFile, clearCurrentFile],
  )

  /** DR-SR-01.1: remembers the open workspace, its current file and the explorer layout. */
  const persist = useCallback(() => {
    const root = folderRef.current
    const current = fileRef.current
    const explorer = layoutRef.current
    if (root) {
      void rememberWorkspace({
        kind: 'folder',
        handle: root,
        currentPath: current?.path ?? null,
        explorer,
      })
    } else if (current?.handle) {
      void rememberWorkspace({ kind: 'file', handle: current.handle, currentPath: null, explorer })
    } else if (current) {
      // DR-SR-02.5: an uploaded file has no handle to remember.
      void forgetWorkspace()
    }
  }, [])

  const fileHandle = file?.handle ?? null
  const currentPath = file?.path ?? null
  useEffect(() => {
    persist()
  }, [folder, currentPath, fileHandle, persist])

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
        const handle = folderRef.current ?? fileRef.current?.handle
        if (!handle || !(await hasAccess(handle, true))) return
        setAccessNeeded(false)
        await saveNow(false)
      }),
    [run, saveNow],
  )

  /** KIMP-031 DR-AS-01.1: called when the editor reports a change; autosaves after a pause. */
  const markEdited = useCallback(() => {
    const current = fileRef.current
    if (!current?.handle || current.notUtf8) return
    window.clearTimeout(autosaveTimer.current)
    const edited = hasEdits()
    // Only between saves: a save in progress, a failed save or a conflict sets the status itself.
    setStatus((previous) =>
      previous === 'saved' || previous === 'unsaved' ? (edited ? 'unsaved' : 'saved') : previous,
    )
    // DR-AS-03.3: a failed save is retried on the next pause. DR-EC-03.1: not during a conflict.
    if (edited && !conflictRef.current) {
      autosaveTimer.current = window.setTimeout(() => void save(), AUTOSAVE_DELAY_MS)
    }
  }, [hasEdits, save])

  // FR-EC-006: discard my edits and load the file as it is on disk.
  const reloadFromDisk = useCallback(
    () =>
      run(async () => {
        const current = fileRef.current
        if (!current?.handle) return
        try {
          reloadCurrent(current, await readDiskFile(current.handle))
        } catch (error) {
          if (isNotFound(error)) setConflict({ kind: 'deleted' })
          else setNotice({ kind: 'error', message: `Couldn't reload: ${errorMessage(error)}.` })
        }
      }),
    [run, reloadCurrent, setConflict],
  )

  /** Writes my version, ignoring what's on disk (Keep mine, Save again). */
  const writeMine = useCallback(
    async (handle: FileSystemFileHandle) => {
      const current = fileRef.current
      const saved = savedRef.current
      if (!current || !saved) return false
      const text = editor.current?.getMarkdown() ?? saved.text
      setStatus('saving')
      const result = await saveFile(handle, text, saved, {
        accessHandle: folderRef.current ?? handle,
        ask: true,
        force: true,
      })
      if (result.kind !== 'written') {
        setStatus('failed')
        setStatusDetail(result.kind === 'failed' ? result.reason : 'access needed')
        setAccessNeeded(result.kind === 'access-needed')
        return false
      }
      savedRef.current = result.saved
      setConflict(null)
      setStatusDetail(null)
      setAccessNeeded(false)
      setStatus(hasEdits() ? 'unsaved' : 'saved')
      return true
    },
    [editor, hasEdits, setConflict],
  )

  // FR-EC-007: overwrite the file with my version.
  const keepMine = useCallback(
    () =>
      run(async () => {
        const current = fileRef.current
        if (current?.handle) await writeMine(current.handle)
      }),
    [run, writeMine],
  )

  // FR-EC-008: write my version next to the original, then reload the original.
  const saveMineAsCopy = useCallback(
    () =>
      run(async () => {
        const current = fileRef.current
        const root = folderRef.current
        if (!current?.handle || !root) return
        const text = editor.current?.getMarkdown() ?? current.loadedText
        let copyPath: string
        try {
          const dir = await parentFolder(root, current.path)
          const name = await conflictCopyName(dir, current.name)
          await writeDiskFile(
            await dir.getFileHandle(name, { create: true }),
            encodeMarkdownFile(text),
          )
          copyPath = current.path.slice(0, current.path.length - current.name.length) + name
        } catch (error) {
          setNotice({
            kind: 'error',
            message: `Couldn't save your version as a copy: ${errorMessage(error)}.`,
          })
          return
        }
        try {
          reloadCurrent(current, await readDiskFile(current.handle))
        } catch {
          setConflict({ kind: 'deleted' })
        }
        setNotice({ kind: 'info', message: `Your version was saved as ${copyPath}.` })
        void rescanTree()
      }),
    [editor, run, reloadCurrent, rescanTree, setConflict],
  )

  // KIMP-004 HLR-EX-01. Not queued: it doesn't touch the open file, and the browser shows the
  // save dialog only straight after the click or key press.
  const saveACopy = useCallback(async () => {
    const current = fileRef.current
    if (!current || current.notUtf8) return
    // FR-EX-002: exactly what a save would write.
    const bytes = encodeMarkdownFile(editor.current?.getMarkdown() ?? current.loadedText)
    if (!supportsSaveFilePicker()) {
      downloadFile(current.name, bytes)
      return
    }
    let target: FileSystemFileHandle | null
    try {
      target = await pickCopyLocation(current.name, current.handle)
    } catch (error) {
      setNotice({ kind: 'error', message: `Couldn't save a copy: ${errorMessage(error)}.` })
      return
    }
    // FR-EX-004: cancelled.
    if (!target) return
    // The open file itself was chosen: that's a save, with its external-change check.
    if (current.handle && (await target.isSameEntry(current.handle))) {
      await save({ ask: true })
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
  }, [editor, save, rescanTree])

  // DR-EC-04.1 Save again: recreate the file at the same path with my version.
  const saveAgain = useCallback(
    () =>
      run(async () => {
        const current = fileRef.current
        const root = folderRef.current
        if (!current?.handle) return
        let handle = current.handle
        if (root) {
          try {
            const dir = await parentFolder(root, current.path)
            handle = await dir.getFileHandle(current.name, { create: true })
          } catch (error) {
            setNotice({ kind: 'error', message: `Couldn't save again: ${errorMessage(error)}.` })
            return
          }
        }
        if (!(await writeMine(handle))) return
        setCurrentFile({ ...current, handle })
        void rescanTree()
      }),
    [run, writeMine, setCurrentFile, rescanTree],
  )

  // DR-EC-04.1 Close: drop the deleted file from the editor.
  const closeFile = useCallback(
    () =>
      run(async () => {
        clearCurrentFile()
      }),
    [run, clearCurrentFile],
  )

  // KIMP-026 FR-EC-001 and DR-EC-01.2: check every 2 seconds while visible, and on focus.
  // KIMP-031 DR-AS-02.2 and DR-AS-02.3: save when the window loses focus or is hidden, and warn
  // before closing the tab with unsaved edits.
  useEffect(() => {
    const flush = () => {
      if (!fileRef.current?.handle || conflictRef.current || !hasEdits()) return
      void save()
    }
    const tick = () => {
      if (document.visibilityState === 'visible') void checkNow()
    }
    const onVisibility = () => (document.visibilityState === 'hidden' ? flush() : tick())
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const current = fileRef.current
      if (!current || current.notUtf8 || !hasEdits()) return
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
  }, [checkNow, hasEdits, save])

  useEffect(
    () => () => {
      window.clearTimeout(autosaveTimer.current)
      window.clearTimeout(noteTimer.current)
    },
    [],
  )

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
        // FR-CD-005: the previous file autosaves first (KIMP-031).
        if (!(await leaveCurrentFile())) return {}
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
        showLoaded({ path, name, handle }, disk.bytes, disk.lastModified, NEW_FILE_VIEW)
        return { path }
      }),
    [run, folderFor, leaveCurrentFile, refreshTree, showLoaded],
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
        showLoaded(
          { path: picked.name, name: picked.name, handle: picked },
          disk.bytes,
          disk.lastModified,
          NEW_FILE_VIEW,
        )
      }),
    )
  }, [run, openSingle, showLoaded])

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
        // DR-MF-02.2: the current file (or the folder holding it) autosaves first.
        const current = fileRef.current
        const movesCurrent = !!current && isWithin(current.path, path)
        if (movesCurrent && !(await leaveCurrentFile())) return {}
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
        keptFoldersRef.current = new Set(
          [...keptFoldersRef.current].map((kept) =>
            isWithin(kept, path) ? newPath + kept.slice(path.length) : kept,
          ),
        )
        setRecentPaths((recent) =>
          recent.map((other) =>
            isWithin(other, path) ? newPath + other.slice(path.length) : other,
          ),
        )
        if (current && movesCurrent && fileRef.current === current) {
          // It stays open under its new path, without reloading the editor.
          const filePath = newPath + current.path.slice(path.length)
          const fileName = filePath.slice(filePath.lastIndexOf('/') + 1)
          try {
            const handle = await (await parentFolder(root, filePath)).getFileHandle(fileName)
            const disk = await readDiskFile(handle)
            // A copy (when move isn't available) has a new modified time, but the same text.
            if (savedRef.current)
              savedRef.current = { ...savedRef.current, lastModified: disk.lastModified }
            setCurrentFile({ ...current, path: filePath, name: fileName, handle })
          } catch (error) {
            setNotice({
              kind: 'error',
              message: `Renamed, but couldn't reopen ${filePath}: ${errorMessage(error)}.`,
            })
            clearCurrentFile()
          }
        }
        await refreshTree()
        return { path: newPath }
      }),
    [run, folderFor, leaveCurrentFile, setCurrentFile, clearCurrentFile, refreshTree],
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
        // DR-MF-03.3: deleting the current file clears the editor. Its edits went with it.
        const current = fileRef.current
        if (current && isWithin(current.path, path)) clearCurrentFile()
        keptFoldersRef.current = new Set(
          [...keptFoldersRef.current].filter((kept) => !isWithin(kept, path)),
        )
        await refreshTree()
      }),
    [run, folderFor, clearCurrentFile, refreshTree],
  )

  const countFiles = useCallback(async (path: string) => {
    const node = findNode(treeRef.current, path)
    if (!node) return 0
    return node.kind === 'file' ? 1 : countFilesIn(node.handle)
  }, [])

  const confirmLargeFile = useCallback(
    () =>
      run(async () => {
        const target = pendingTargetRef.current
        if (!target) return
        if (!(await leaveCurrentFile())) return
        await load(target, true)
      }),
    [run, leaveCurrentFile, load],
  )

  const cancelLargeFile = useCallback(() => {
    pendingTargetRef.current = null
    setPendingLargeFile(null)
  }, [])

  const dismissNotice = useCallback(() => setNotice(null), [])

  // KIMP-013: images for the current file. Workspace images are read into blob URLs, kept per
  // path while the file is unchanged, and released when the folder closes.
  const imageUrlsRef = useRef(new Map<string, { lastModified: number; url: string }>())
  useEffect(() => {
    const urls = imageUrlsRef.current
    return () => {
      for (const { url } of urls.values()) URL.revokeObjectURL(url)
      urls.clear()
    }
  }, [folder])
  const filePath = file?.path ?? null
  const images = useMemo<EditorImages>(
    () => ({
      resolve: async (src) => {
        if (isUrl(src)) return src
        const path = folder && filePath !== null ? resolveImagePath(filePath, src) : null
        const image = path ? await readImageFile(folder!, path).catch(() => null) : null
        if (!path || !image) return MISSING_IMAGE_URL
        const cached = imageUrlsRef.current.get(path)
        if (cached?.lastModified === image.lastModified) return cached.url
        if (cached) URL.revokeObjectURL(cached.url)
        const url = URL.createObjectURL(withImageType(image, path))
        imageUrlsRef.current.set(path, { lastModified: image.lastModified, url })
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
    }),
    [folder, filePath],
  )

  const value = useMemo<Workspace>(
    () => ({
      folder,
      tree,
      scanning,
      file,
      status,
      statusDetail,
      statusNote,
      accessNeeded,
      notice,
      conflict,
      canSaveMineAsCopy: folder !== null,
      canSaveACopy: !!file && !file.notUtf8,
      saveACopy,
      pendingLargeFile,
      recentPaths,
      restoring,
      restorable,
      reopen,
      closeWorkspace,
      restoredLayout,
      explorerLayout,
      rememberLayout,
      canOpenFolder: supportsFolderAccess(),
      openFolder,
      canPickFile: supportsFileHandles(),
      openFile,
      openUploadedFile,
      selectFile,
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
      deleteItem,
      countFiles,
      images,
    }),
    [
      folder,
      tree,
      scanning,
      file,
      status,
      statusDetail,
      statusNote,
      accessNeeded,
      notice,
      conflict,
      pendingLargeFile,
      recentPaths,
      restoring,
      restorable,
      reopen,
      closeWorkspace,
      restoredLayout,
      explorerLayout,
      rememberLayout,
      openFolder,
      openFile,
      openUploadedFile,
      selectFile,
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
      deleteItem,
      countFiles,
      images,
    ],
  )

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
