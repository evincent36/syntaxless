// The explorer panel: the workspace's Markdown files as a tree (KIMP-025), where files and
// folders are created, renamed and deleted (KIMP-001, KIMP-033), and moved by dragging (KIMP-042).

import {
  type ComponentProps,
  type DragEvent,
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderSearch,
  Loader2,
  Pencil,
  X,
  Search,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { Input } from '@/components/ui/input'
import { MarkdownIcon, NewMarkdownIcon } from './markdown-icon'
import { shortcutLabel } from '@/lib/shortcut'
import { cn } from '@/lib/utils'
import { ConfirmDialog, type Confirmation, NameInput } from './explorer-editing'
import { parentPath } from './file-access'
import { nameProblem } from './manage-files'
import { workspaceShortcuts } from './shortcuts'
import { type OpenMode, useWorkspace } from './workspace'
import {
  ancestorPaths,
  canMoveInto,
  filterTree,
  findNode,
  isMarkdownName,
  type TreeFolder,
  type TreeRow,
  typeAheadIndex,
  visibleRows,
} from './workspace-tree'

/** Moving through the tree with the keyboard loads only the file the user settles on (FR-XP-005). */
export const SETTLE_DELAY_MS = 150

/**
 * A request from outside the explorer, such as a shortcut or the File menu: start a new file or
 * folder, or rename or delete a file (KIMP-006 FR-MN-001).
 */
export type ExplorerRequest =
  | { kind: 'file' | 'folder' }
  | { kind: 'rename' | 'delete'; path: string }
  /** Expand and select a folder: a followed link to a folder without a README (KIMP-029). */
  | { kind: 'reveal'; path: string }

interface ExplorerProps {
  onCollapse: () => void
  /** Starts typing a name in the tree, or asks to delete. A new object is a new request. */
  request?: ExplorerRequest | null
}

/** The name being typed in the tree: a new file or folder in `parent`, or a new name for `path`. */
type Editing =
  { mode: 'new-file' | 'new-folder'; parent: string } | { mode: 'rename'; path: string }

/** Paths of `from` and everything in it, moved to `to`. */
function movePaths(paths: ReadonlySet<string>, from: string, to: string): Set<string> {
  return new Set(
    [...paths].map((path) =>
      path === from || path.startsWith(`${from}/`) ? to + path.slice(from.length) : path,
    ),
  )
}

/**
 * The drag data type for an explorer row, holding its path. Only drags carrying it can be dropped
 * in the tree, so files from outside the browser and text from the editor are ignored (FR-MV-003).
 * There is no `text/plain`, so a row dropped in the editor inserts nothing.
 */
export const EXPLORER_DRAG_TYPE = 'application/x-kimeru-explorer-path'

/** How long a drag must stay over a collapsed folder to expand it (KIMP-042 FR-MV-002). */
export const DRAG_EXPAND_DELAY_MS = 700

/** The tree's element id, so Quick open can give it the keyboard (KIMP-034 FR-QO-003). */
export const EXPLORER_TREE_ID = 'explorer-tree'

export function Explorer({ onCollapse, request = null }: ExplorerProps) {
  const workspace = useWorkspace()
  const { folder, folderReadOnly, tree, scanning, file, selectFile } = workspace
  const { explorerLayout, rememberLayout } = workspace
  const [filter, setFilter] = useState('')
  // KIMP-039: the expanded folders are remembered, so they survive collapsing the explorer and a
  // restore.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(explorerLayout().expanded),
  )
  const [cursor, setCursor] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  // The row the context menu opened on, or null for the empty part of the tree.
  const [menuTarget, setMenuTarget] = useState<string | null>(null)
  const treeRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const settleTimer = useRef<number | undefined>(undefined)
  // While a name is being saved or confirmed, leaving the name field doesn't cancel it.
  const holdName = useRef(false)
  // What a context menu item does once the menu has closed and given focus back.
  const afterMenu = useRef<(() => void) | null>(null)
  // KIMP-042: the row being dragged, the folder a drop would move it into (`''` for the top), and
  // the collapsed folder waiting to expand under the drag.
  const dragging = useRef<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const expandTimer = useRef<{ path: string; timer: number } | null>(null)

  // A new workspace starts collapsed; a restored one as it was left (KIMP-039).
  const [shownFolder, setShownFolder] = useState(folder)
  if (folder !== shownFolder) {
    setShownFolder(folder)
    setExpanded(new Set(explorerLayout().expanded))
    setCursor(null)
    setFilter('')
    setEditing(null)
    setConfirmation(null)
  }

  // DR-XP-02.2, DR-TS-01.2: when the active tab changes, expand its file's folders and put the
  // cursor on it.
  const currentPath = file?.path ?? null
  const [shownPath, setShownPath] = useState<string | null>(null)
  if (currentPath !== shownPath) {
    setShownPath(currentPath)
    if (currentPath && folder) {
      setCursor(currentPath)
      setExpanded((previous) => new Set([...previous, ...ancestorPaths(currentPath)]))
    }
  }

  useEffect(() => {
    if (folder) rememberLayout({ expanded: [...expanded] })
  }, [folder, expanded, rememberLayout])

  const rows = useMemo(() => {
    const filtering = filter.trim() !== ''
    const isExpanded = (node: TreeFolder) => filtering || expanded.has(node.path)
    return visibleRows(filterTree(tree, filter), isExpanded)
  }, [tree, filter, expanded])

  const cursorIndex = rows.findIndex((row) => row.node.path === cursor)

  useEffect(() => () => window.clearTimeout(settleTimer.current), [])
  useEffect(() => () => window.clearTimeout(expandTimer.current?.timer), [])

  useEffect(() => {
    if (cursorIndex < 0) return
    treeRef.current?.querySelector(`#${rowId(cursorIndex)}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [cursorIndex])

  /** KIMP-040 DR-TS-02.1: a click or Enter opens the preview tab; a double-click keeps it. */
  const openNow = (path: string, mode: OpenMode = 'preview') => {
    window.clearTimeout(settleTimer.current)
    void selectFile(path, mode)
  }

  const openWhenSettled = (path: string) => {
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => void selectFile(path, 'preview'), SETTLE_DELAY_MS)
  }

  const moveTo = (index: number) => {
    const row = rows[index]
    if (!row) return
    setCursor(row.node.path)
    if (row.node.kind === 'file') openWhenSettled(row.node.path)
  }

  const setFolderOpen = (path: string, open: boolean) => {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (open) next.add(path)
      else next.delete(path)
      return next
    })
  }

  const isOpen = (row: TreeRow) =>
    row.node.kind === 'folder' && (filter.trim() !== '' || expanded.has(row.node.path))

  /** KIMP-001 FR-CD-001: the folder a new item goes in, given the selected row. */
  const targetFolder = (path: string | null): string => {
    const node = path === null ? null : findNode(tree, path)
    if (!node) return ''
    return node.kind === 'folder' ? node.path : parentPath(node.path)
  }

  const startCreate = (kind: 'file' | 'folder', from: string | null = cursor) => {
    if (!folder || folderReadOnly) return
    const parent = targetFolder(from)
    setFilter('')
    if (parent) setExpanded((previous) => new Set([...previous, ...ancestorPaths(parent), parent]))
    setEditing({ mode: kind === 'file' ? 'new-file' : 'new-folder', parent })
    setEditValue('')
    setEditError(null)
  }

  const startRename = (path: string) => {
    const node = findNode(tree, path)
    if (!node || folderReadOnly) return
    setCursor(path)
    setEditing({ mode: 'rename', path })
    setEditValue(node.name)
    setEditError(null)
  }

  const startDelete = async (path: string) => {
    const node = findNode(tree, path)
    if (!node || folderReadOnly) return
    setCursor(path)
    const files = node.kind === 'folder' ? await workspace.countFiles(path) : 1
    setConfirmation({ kind: 'delete', node, files })
  }

  // A new request starts a name. The shell drops the request when the explorer collapses, so
  // showing the explorer again doesn't repeat it.
  const [seenRequest, setSeenRequest] = useState<ExplorerRequest | null>(null)
  if (request !== seenRequest) {
    setSeenRequest(request)
    if (request?.kind === 'file' || request?.kind === 'folder') startCreate(request.kind)
    else if (request?.kind === 'rename') startRename(request.path)
    else if (request?.kind === 'reveal') {
      setFilter('')
      setCursor(request.path)
      setExpanded(
        (previous) => new Set([...previous, ...ancestorPaths(request.path), request.path]),
      )
    } else if (request?.kind === 'delete' && !folderReadOnly) {
      // A file: a folder would need its files counted first (startDelete).
      const node = findNode(tree, request.path)
      if (node?.kind === 'file') {
        setCursor(node.path)
        setConfirmation({ kind: 'delete', node, files: 1 })
      }
    }
  }

  // A revealed folder is shown selected in the focused tree.
  useEffect(() => {
    if (request?.kind === 'reveal') treeRef.current?.focus()
  }, [request])

  const cancelEditing = () => {
    if (holdName.current) return
    setEditing(null)
    setEditError(null)
  }

  const cancelAndFocusTree = () => {
    cancelEditing()
    treeRef.current?.focus()
  }

  /** Runs a create or rename. A problem with the name keeps the field open with the message. */
  const finishEditing = async (
    action: () => Promise<{ path?: string; error?: string }>,
    done: (path: string | undefined) => void,
  ) => {
    holdName.current = true
    let result: { path?: string; error?: string }
    try {
      result = await action()
    } finally {
      holdName.current = false
    }
    if (result.error) {
      setEditError(result.error)
      nameRef.current?.focus()
      return
    }
    setEditing(null)
    setEditError(null)
    done(result.path)
  }

  const rename = (path: string, name: string) =>
    finishEditing(
      () => workspace.renameItem(path, name),
      (newPath) => {
        if (newPath) {
          setExpanded((previous) => movePaths(previous, path, newPath))
          setCursor(newPath)
        }
        treeRef.current?.focus()
      },
    )

  const submitName = () => {
    if (!editing || holdName.current) return
    if (editing.mode === 'rename') {
      const node = findNode(tree, editing.path)
      const name = editValue.trim()
      const problem = nameProblem(name)
      if (problem) {
        setEditError(problem)
        return
      }
      // KIMP-033 FR-MF-001: confirm before a Markdown file leaves the explorer.
      if (node?.kind === 'file' && name !== node.name && !isMarkdownName(name)) {
        holdName.current = true
        setConfirmation({ kind: 'rename-extension', path: editing.path, name })
        return
      }
      void rename(editing.path, name)
      return
    }
    const { parent } = editing
    if (editing.mode === 'new-file') {
      void finishEditing(
        () => workspace.createFile(parent, editValue),
        // The new file opens with the cursor in the editor; nothing else needs focus.
        (path) => (path ? setCursor(path) : treeRef.current?.focus()),
      )
    } else {
      void finishEditing(
        () => workspace.createFolder(parent, editValue),
        (path) => {
          if (path) setCursor(path)
          treeRef.current?.focus()
        },
      )
    }
  }

  const onConfirm = async (confirmed: Confirmation) => {
    setConfirmation(null)
    if (confirmed.kind === 'rename-extension') {
      holdName.current = false
      await rename(confirmed.path, confirmed.name)
      return
    }
    if (confirmed.kind === 'move') {
      // DR-MV-02.4: the moved item is selected, in its expanded new folder.
      const { node, target } = confirmed
      const { path } = await workspace.moveItem(node.path, target)
      if (path) {
        setExpanded((previous) => {
          const next = movePaths(previous, node.path, path)
          for (const ancestor of ancestorPaths(path)) next.add(ancestor)
          return next
        })
        setCursor(path)
      }
      treeRef.current?.focus()
      return
    }
    // DR-MF-03.3: the cursor moves to the next item (or the previous one, at the end).
    const index = rows.findIndex((row) => row.node.path === confirmed.node.path)
    const depth = rows[index]?.depth ?? 0
    const following = rows.slice(index + 1).find((row) => row.depth <= depth)
    const next = following ?? rows[index - 1]
    await workspace.deleteItem(confirmed.node.path)
    setCursor(next?.node.path ?? null)
    treeRef.current?.focus()
  }

  const onCancelConfirmation = () => {
    const cancelled = confirmation
    setConfirmation(null)
    if (cancelled?.kind === 'rename-extension') {
      // Back to the name, to change it or press Escape.
      holdName.current = false
      window.setTimeout(() => nameRef.current?.focus())
    }
  }

  // --- Moving by drag and drop (KIMP-042) ---------------------------------------------------

  const stopExpanding = () => {
    window.clearTimeout(expandTimer.current?.timer)
    expandTimer.current = null
  }

  const endDrag = () => {
    dragging.current = null
    setDropTarget(null)
    stopExpanding()
  }

  const onRowDragStart = (event: DragEvent<HTMLDivElement>, path: string) => {
    dragging.current = path
    event.dataTransfer.setData(EXPLORER_DRAG_TYPE, path)
    event.dataTransfer.effectAllowed = 'move'
  }

  /**
   * DR-MV-01.1: the folder a drop at this event moves into: a folder row's folder, a file row's
   * folder, or the top for the empty part of the tree. Null when the drop isn't allowed.
   */
  const dropFolderAt = (event: DragEvent<HTMLDivElement>): string | null => {
    const source = dragging.current
    if (!source || !event.dataTransfer.types.includes(EXPLORER_DRAG_TYPE)) return null
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-path]')
    const node = row ? findNode(tree, row.dataset.path!) : null
    const target = !node ? '' : node.kind === 'folder' ? node.path : parentPath(node.path)
    return canMoveInto(source, target) ? target : null
  }

  const onTreeDragOver = (event: DragEvent<HTMLDivElement>) => {
    const target = dropFolderAt(event)
    // FR-MV-002: a collapsed folder under the drag expands after a pause.
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-path]')
    const node = row ? findNode(tree, row.dataset.path!) : null
    const collapsed =
      node?.kind === 'folder' &&
      filter.trim() === '' &&
      !expanded.has(node.path) &&
      dragging.current
    if (!collapsed) stopExpanding()
    else if (expandTimer.current?.path !== node.path) {
      stopExpanding()
      const path = node.path
      expandTimer.current = {
        path,
        timer: window.setTimeout(() => setFolderOpen(path, true), DRAG_EXPAND_DELAY_MS),
      }
    }
    setDropTarget(target)
    if (target === null) return
    // Allows the drop.
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  const onTreeDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const into = event.relatedTarget as Node | null
    if (into && event.currentTarget.contains(into)) return
    setDropTarget(null)
    stopExpanding()
  }

  /** DR-MV-01.2: a drop asks first, naming the folder and counting a folder's files. */
  const onTreeDrop = async (event: DragEvent<HTMLDivElement>) => {
    const target = dropFolderAt(event)
    const source = dragging.current
    endDrag()
    if (target === null || !source) return
    event.preventDefault()
    const node = findNode(tree, source)
    if (!node) return
    const targetName = target ? (findNode(tree, target)?.name ?? target) : (folder?.name ?? '')
    const files = node.kind === 'folder' ? await workspace.countFiles(node.path) : 1
    setCursor(node.path)
    setConfirmation({ kind: 'move', node, target, targetName, files })
  }

  const onTreeContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-path]')
    const path = row?.dataset.path ?? null
    setMenuTarget(path)
    if (path) setCursor(path)
  }

  const onTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = cursorIndex
    const row = rows[index]
    let handled = true
    switch (event.key) {
      case 'ArrowDown':
        moveTo(index < 0 ? 0 : Math.min(index + 1, rows.length - 1))
        break
      case 'ArrowUp':
        moveTo(index < 0 ? 0 : Math.max(index - 1, 0))
        break
      case 'Home':
        moveTo(0)
        break
      case 'End':
        moveTo(rows.length - 1)
        break
      case 'ArrowRight':
        if (row?.node.kind === 'folder') {
          if (!isOpen(row)) setFolderOpen(row.node.path, true)
          else if (rows[index + 1]?.depth === row.depth + 1) moveTo(index + 1)
        }
        break
      case 'ArrowLeft':
        if (row && isOpen(row) && filter.trim() === '') {
          setFolderOpen(row.node.path, false)
        } else if (row && row.depth > 0) {
          const parent = rows
            .slice(0, index)
            .findLastIndex((other) => other.depth === row.depth - 1)
          if (parent >= 0) setCursor(rows[parent].node.path)
        }
        break
      case 'Enter':
        if (row?.node.kind === 'folder') setFolderOpen(row.node.path, !isOpen(row))
        else if (row) openNow(row.node.path)
        break
      case workspaceShortcuts.rename.keys[0]:
        // KIMP-033 DR-MF-02.1.
        if (row) startRename(row.node.path)
        break
      case workspaceShortcuts.delete.keys[0]:
        // KIMP-033 DR-MF-03.1.
        if (row) void startDelete(row.node.path)
        break
      default:
        if (
          event.key.length === 1 &&
          /\S/.test(event.key) &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.metaKey
        ) {
          moveTo(typeAheadIndex(rows, index, event.key))
        } else {
          handled = false
        }
    }
    if (handled) event.preventDefault()
  }

  const onFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setFilter('')
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      treeRef.current?.focus()
      moveTo(0)
    }
  }

  const nameInput = (label: string): ReactNode => (
    <NameInput
      label={label}
      value={editValue}
      error={editError}
      inputRef={nameRef}
      onChange={(value) => {
        setEditValue(value)
        setEditError(null)
      }}
      onSubmit={submitName}
      onCancel={cancelAndFocusTree}
      onBlur={cancelEditing}
    />
  )

  /** The row where a new file or folder's name is typed, at the top of its folder. */
  const newItemRow = (depth: number): ReactNode => {
    const isFile = editing?.mode === 'new-file'
    return (
      <div
        key="new-item"
        role="treeitem"
        aria-level={depth + 1}
        aria-selected={false}
        style={{ paddingLeft: `${depth * INDENT + 8}px` }}
        className="relative flex min-h-[30px] items-start gap-2 py-0.5 pr-2 text-sm"
      >
        <IndentGuides depth={depth} />
        <span aria-hidden className="mt-2 size-4 shrink-0" />
        {isFile ? (
          <MarkdownIcon className="mt-2 shrink-0 text-file-markdown" />
        ) : (
          <FolderIcon open={false} className="mt-2" />
        )}
        {nameInput(isFile ? 'New file name' : 'New folder name')}
      </div>
    )
  }

  const title = file?.name ?? folder?.name ?? 'Explorer'

  return (
    <aside
      aria-label="Explorer"
      className="flex h-full min-h-0 flex-col bg-pane text-sidebar-foreground"
    >
      <div className="flex h-12 shrink-0 items-center gap-1 pr-2 pl-4">
        <span className="min-w-0 flex-1 truncate text-base" data-testid="explorer-title">
          {title}
        </span>
        {scanning && (
          <Loader2
            aria-label="Scanning folder"
            role="status"
            className="size-3.5 animate-spin text-muted-foreground"
          />
        )}
        {folderReadOnly && (
          <span
            className="shrink-0 text-xs text-muted-foreground"
            title="The files are shown as they were when the folder was opened"
          >
            Read-only
          </span>
        )}
        {folder && !folderReadOnly && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className={HEADER_BUTTON}
              aria-label="New file"
              title="New file (Alt+N)"
              onClick={() => startCreate('file')}
            >
              <NewMarkdownIcon className="text-file-markdown" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={HEADER_BUTTON}
              aria-label="New folder"
              title="New folder (Alt+Shift+N)"
              onClick={() => startCreate('folder')}
            >
              <NewFolderIcon />
            </Button>
          </>
        )}
        {folder && workspace.canOpenFolder && (
          <Button
            variant="ghost"
            size="icon"
            className={HEADER_BUTTON}
            aria-label="Open another folder"
            title="Open another folder"
            onClick={() => void workspace.openFolder()}
          >
            <FolderSearch />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={HEADER_BUTTON}
          aria-label="Collapse explorer"
          title={`Collapse explorer (${shortcutLabel(workspaceShortcuts.toggleExplorer)})`}
          onClick={onCollapse}
        >
          <X strokeWidth={1.5} className="size-5" />
        </Button>
      </div>

      {!folder ? (
        <div className="flex flex-col gap-3 p-4 text-sm text-muted-foreground">
          <p>No folder open.</p>
          {workspace.canOpenFolder && (
            <Button variant="secondary" size="sm" onClick={() => void workspace.openFolder()}>
              <FolderSearch data-icon="inline-start" />
              Open folder
            </Button>
          )}
          {workspace.canCreateSingleFile && (
            <Button variant="secondary" size="sm" onClick={() => void workspace.newSingleFile()}>
              <NewMarkdownIcon data-icon="inline-start" className="text-file-markdown" />
              New file
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="relative shrink-0 px-4 pb-3">
            <Search className="pointer-events-none absolute top-[calc(50%-6px)] right-6 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={filterRef}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={onFilterKeyDown}
              placeholder="Filter files"
              aria-label="Filter files"
              className="h-8 rounded-[2px] border-input bg-background pr-8 pl-2.5 text-sm shadow-none placeholder:text-muted-foreground focus-visible:border-ring dark:bg-background"
            />
          </div>
          <ContextMenu>
            <ContextMenuTrigger asChild disabled={folderReadOnly}>
              <div
                ref={treeRef}
                id={EXPLORER_TREE_ID}
                role="tree"
                aria-label="Markdown files"
                tabIndex={0}
                aria-activedescendant={cursorIndex >= 0 ? rowId(cursorIndex) : undefined}
                onKeyDown={onTreeKeyDown}
                onContextMenu={onTreeContextMenu}
                onDragOver={onTreeDragOver}
                onDragLeave={onTreeDragLeave}
                onDrop={(event) => void onTreeDrop(event)}
                data-drop-target={dropTarget === '' ? '' : undefined}
                className={cn(
                  'group min-h-0 flex-1 overflow-auto rounded-lg px-2 pb-2 outline-none',
                  // FR-MV-001: the top of the workspace is the target.
                  dropTarget === '' && 'ring-1 ring-sidebar-ring ring-inset',
                )}
              >
                {editing?.mode !== 'rename' && editing?.parent === '' && newItemRow(0)}
                {rows.length === 0 && !scanning && !editing && (
                  <p className="px-3 py-2 text-sm text-muted-foreground">
                    {filter ? 'No matching files.' : 'No Markdown files in this folder.'}
                  </p>
                )}
                {rows.map((row, index) => {
                  const { node } = row
                  const isFolder = node.kind === 'folder'
                  const open = isOpen(row)
                  const current = node.kind === 'file' && node.path === file?.path
                  const renaming = editing?.mode === 'rename' && editing.path === node.path
                  const target = isFolder && dropTarget === node.path
                  return (
                    <Fragment key={node.path}>
                      <div
                        id={rowId(index)}
                        role="treeitem"
                        aria-level={row.depth + 1}
                        aria-expanded={isFolder ? open : undefined}
                        aria-selected={current}
                        aria-current={current ? 'page' : undefined}
                        title={node.path}
                        data-path={node.path}
                        data-drop-target={target ? '' : undefined}
                        draggable={!editing && !folderReadOnly}
                        onDragStart={(event) => onRowDragStart(event, node.path)}
                        onDragEnd={endDrag}
                        onClick={() => {
                          if (renaming) return
                          setCursor(node.path)
                          treeRef.current?.focus()
                          if (isFolder) setFolderOpen(node.path, !open)
                          else openNow(node.path)
                        }}
                        onDoubleClick={() => {
                          if (!renaming && !isFolder) openNow(node.path, 'permanent')
                        }}
                        style={{ paddingLeft: `${row.depth * INDENT + 8}px` }}
                        className={cn(
                          'relative flex min-h-[30px] cursor-pointer items-center gap-2 rounded-[2px] pr-2 text-sm select-none hover:bg-accent',
                          current && 'bg-pane-selected text-foreground hover:bg-pane-selected',
                          // FR-MV-001: the folder a drop moves into.
                          target && 'bg-pane-selected ring-1 ring-sidebar-ring ring-inset',
                          index === cursorIndex &&
                            'group-focus-visible:ring-1 group-focus-visible:ring-sidebar-ring group-focus-visible:ring-inset',
                        )}
                      >
                        <IndentGuides depth={row.depth} />
                        {isFolder ? (
                          <>
                            {open ? (
                              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                            )}
                            <FolderIcon open={open} />
                          </>
                        ) : (
                          <>
                            {/* Where a folder has its chevron, so icons line up at each level. */}
                            <span aria-hidden className="size-4 shrink-0" />
                            <MarkdownIcon className="shrink-0 text-file-markdown" />
                          </>
                        )}
                        {renaming ? (
                          nameInput('New name')
                        ) : (
                          <span className="truncate">{node.name}</span>
                        )}
                      </div>
                      {isFolder &&
                        open &&
                        editing?.mode !== 'rename' &&
                        editing?.parent === node.path &&
                        newItemRow(row.depth + 1)}
                    </Fragment>
                  )
                })}
              </div>
            </ContextMenuTrigger>
            {/* Menu items act once the menu has closed, so their name field or dialog keeps focus. */}
            <ContextMenuContent
              onCloseAutoFocus={(event) => {
                const action = afterMenu.current
                afterMenu.current = null
                if (!action) return
                event.preventDefault()
                action()
              }}
            >
              <ContextMenuItem
                onSelect={() => (afterMenu.current = () => startCreate('file', menuTarget))}
              >
                <NewMarkdownIcon className="text-file-markdown" />
                New file
                <ContextMenuShortcut>
                  {shortcutLabel(workspaceShortcuts.newFile)}
                </ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem
                onSelect={() => (afterMenu.current = () => startCreate('folder', menuTarget))}
              >
                <NewFolderIcon />
                New folder
                <ContextMenuShortcut>
                  {shortcutLabel(workspaceShortcuts.newFolder)}
                </ContextMenuShortcut>
              </ContextMenuItem>
              {menuTarget !== null && (
                <>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    onSelect={() => (afterMenu.current = () => startRename(menuTarget))}
                  >
                    <Pencil />
                    Rename
                    <ContextMenuShortcut>
                      {shortcutLabel(workspaceShortcuts.rename)}
                    </ContextMenuShortcut>
                  </ContextMenuItem>
                  <ContextMenuItem
                    variant="destructive"
                    onSelect={() => (afterMenu.current = () => void startDelete(menuTarget))}
                  >
                    <Trash2 />
                    Delete
                    <ContextMenuShortcut>
                      {shortcutLabel(workspaceShortcuts.delete)}
                    </ContextMenuShortcut>
                  </ContextMenuItem>
                </>
              )}
            </ContextMenuContent>
          </ContextMenu>
          <ConfirmDialog
            confirmation={confirmation}
            onConfirm={(confirmed) => void onConfirm(confirmed)}
            onCancel={onCancelConfirmation}
          />
        </>
      )}
    </aside>
  )
}

/** Pixels of indent per tree level. */
/** The header's buttons, as Word's Navigation pane: squares that grey on hover. */
const HEADER_BUTTON =
  'size-8 rounded-[2px] text-foreground/80 hover:bg-accent hover:text-foreground'

const INDENT = 16

/**
 * New folder: Lucide's FolderPlus in the folders' amber. Lucide draws the + before the folder, so
 * a filled folder would hide it; here the folder comes first.
 */
function NewFolderIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
      className={cn('size-4 shrink-0 fill-folder-fill text-folder', props.className)}
    >
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
      <path d="M12 10v6M9 13h6" fill="none" />
    </svg>
  )
}

/** A folder, amber as Windows shows them: open while the folder is expanded. */
function FolderIcon({ open, className }: { open: boolean; className?: string }) {
  const Icon = open ? FolderOpen : Folder
  return (
    <Icon aria-hidden className={cn('size-4 shrink-0 fill-folder-fill text-folder', className)} />
  )
}

/** Faint vertical lines down each level a row is nested in, as in the Claude Code explorer. */
function IndentGuides({ depth }: { depth: number }) {
  return Array.from({ length: depth }, (_, level) => (
    <span
      key={level}
      aria-hidden
      style={{ left: `${level * INDENT + 15}px` }}
      className="pointer-events-none absolute inset-y-0 w-px bg-border"
    />
  ))
}

function rowId(index: number): string {
  return `explorer-row-${index}`
}
