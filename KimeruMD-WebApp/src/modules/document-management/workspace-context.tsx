// The workspace: the open folder, its Markdown tree, the current file and its save status
// (KIMP-002, KIMP-003, KIMP-025). The one React context for workspace state.

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { decodeMarkdownFile } from '@/modules/markdown-processing'
import {
  errorMessage,
  hasAccess,
  pickFolder,
  pickMarkdownFile,
  readDiskFile,
  supportsFileHandles,
  supportsFolderAccess,
} from './file-access'
import { type SavedCopy, saveFile } from './save-file'
import {
  LARGE_FILE_BYTES,
  type MarkdownSource,
  type Notice,
  type OpenFile,
  type PendingLargeFile,
  type SaveStatus,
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

export function WorkspaceProvider({ editor, children }: WorkspaceProviderProps) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null)
  const [tree, setTree] = useState<TreeNode[]>([])
  const [scanning, setScanning] = useState(false)
  const [file, setFile] = useState<OpenFile | null>(null)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [statusDetail, setStatusDetail] = useState<string | null>(null)
  const [accessNeeded, setAccessNeeded] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [pendingLargeFile, setPendingLargeFile] = useState<PendingLargeFile | null>(null)

  // Async actions read the latest values through refs.
  const folderRef = useRef<FileSystemDirectoryHandle | null>(null)
  const treeRef = useRef<TreeNode[]>([])
  const fileRef = useRef<OpenFile | null>(null)
  const savedRef = useRef<SavedCopy | null>(null)
  const loadIdRef = useRef(0)
  const pendingTargetRef = useRef<LoadTarget | null>(null)
  // Saves, loads and switches run one at a time, in order.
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
      const current = fileRef.current
      const saved = savedRef.current
      // Files that can't be saved (read-only, or no file handle) never block leaving them.
      if (!current || !saved || !current.handle || current.notUtf8) return true
      // The text is always compared, because the editor reports edits after a short delay.
      const text = editor.current?.getMarkdown() ?? saved.text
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
          // The conflict choices come with KIMP-026; until then nothing is written.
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
    [editor, hasEdits],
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
    ) => {
      const { text, isUtf8 } = decodeMarkdownFile(bytes)
      loadIdRef.current += 1
      savedRef.current = { text, lastModified }
      setCurrentFile({ ...target, loadedText: text, loadId: loadIdRef.current, notUtf8: !isUtf8 })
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
    [setCurrentFile],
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

  const leaveCurrentFile = useCallback(async (): Promise<boolean> => {
    if (await saveNow(false)) return true
    const current = fileRef.current
    setNotice({
      kind: 'error',
      message: `${current?.path ?? 'The current file'} couldn't be saved, so it's still open. Resolve the save problem first.`,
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
      setCurrentFile(null)
      savedRef.current = null
      pendingTargetRef.current = null
      setPendingLargeFile(null)
      setNotice(null)
      setStatus('saved')
      setStatusDetail(null)
      const shallow = await listFolder(picked)
      treeRef.current = shallow
      setTree(shallow)
      setScanning(true)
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
          if (folderRef.current === picked) setScanning(false)
        })
    })
  }, [run, leaveCurrentFile, setCurrentFile])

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

  const markEdited = useCallback(() => {
    const current = fileRef.current
    if (!current || current.notUtf8) return
    if (!current.handle) return
    // Only between saves: a save in progress or a failed one sets the status itself.
    const next = hasEdits() ? 'unsaved' : 'saved'
    setStatus((previous) => (previous === 'saved' || previous === 'unsaved' ? next : previous))
  }, [hasEdits])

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
      accessNeeded,
      notice,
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
    }),
    [
      folder,
      tree,
      scanning,
      file,
      status,
      statusDetail,
      accessNeeded,
      notice,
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
    ],
  )

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
