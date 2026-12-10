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
import type { EditorViewState } from '@/modules/document-editing'
import { decodeMarkdownFile, encodeMarkdownFile } from '@/modules/markdown-processing'
import {
  conflictCopyName,
  type DiskFile,
  errorMessage,
  hasAccess,
  isNotFound,
  parentFolder,
  pickFolder,
  pickMarkdownFile,
  readDiskFile,
  supportsFileHandles,
  supportsFolderAccess,
  writeDiskFile,
} from './file-access'
import { type SavedCopy, saveFile } from './save-file'
import {
  AUTOSAVE_DELAY_MS,
  CHECK_INTERVAL_MS,
  type Conflict,
  LARGE_FILE_BYTES,
  type MarkdownSource,
  type Notice,
  type OpenFile,
  type PendingLargeFile,
  type SaveStatus,
  STATUS_NOTE_MS,
  type Workspace,
  WorkspaceContext,
} from './workspace'
import { findNode, listFolder, scanFolder, type TreeNode } from './workspace-tree'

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
    try {
      const next = await scanFolder(root)
      if (folderRef.current === root) setTreeIfChanged(next)
    } catch {
      // A folder removed mid-scan: the next check tries again.
    } finally {
      rescanning.current = false
    }
  }, [setTreeIfChanged])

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
      if (!(await leaveCurrentFile())) return
      folderRef.current = picked
      setFolder(picked)
      clearCurrentFile()
      pendingTargetRef.current = null
      setPendingLargeFile(null)
      setNotice(null)
      const shallow = await listFolder(picked)
      treeRef.current = shallow
      setTree(shallow)
      setScanning(true)
      rescanning.current = true
      void scanFolder(picked)
        .then((full) => {
          if (folderRef.current !== picked) return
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
    })
  }, [run, leaveCurrentFile, clearCurrentFile])

  /** Leaves any workspace and opens one file on its own (HLR-OP-03). */
  const openSingle = useCallback(
    async (show: () => Promise<void>) => {
      if (!(await leaveCurrentFile())) return
      folderRef.current = null
      treeRef.current = []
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
      canSaveCopy: folder !== null,
      pendingLargeFile,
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
      saveAgain,
      closeFile,
    ],
  )

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
