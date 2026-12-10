// The explorer panel: the workspace's Markdown files as a tree (KIMP-025).

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FileText,
  FolderOpen,
  Loader2,
  PanelLeftClose,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useWorkspace } from './workspace'
import {
  ancestorPaths,
  filterTree,
  type TreeFolder,
  type TreeRow,
  typeAheadIndex,
  visibleRows,
} from './workspace-tree'

/** Moving through the tree with the keyboard loads only the file the user settles on (FR-XP-005). */
export const SETTLE_DELAY_MS = 150

interface ExplorerProps {
  onCollapse: () => void
}

export function Explorer({ onCollapse }: ExplorerProps) {
  const workspace = useWorkspace()
  const { folder, tree, scanning, file, selectFile } = workspace
  const [filter, setFilter] = useState('')
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const [cursor, setCursor] = useState<string | null>(null)
  const treeRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLInputElement>(null)
  const settleTimer = useRef<number | undefined>(undefined)

  // DR-XP-02.2: when the current file changes, expand its folders and put the cursor on it.
  const currentPath = file?.path ?? null
  const [shownPath, setShownPath] = useState<string | null>(null)
  if (currentPath !== shownPath) {
    setShownPath(currentPath)
    if (currentPath && folder) {
      setCursor(currentPath)
      setExpanded((previous) => new Set([...previous, ...ancestorPaths(currentPath)]))
    }
  }

  // A new workspace starts collapsed.
  const [shownFolder, setShownFolder] = useState(folder)
  if (folder !== shownFolder) {
    setShownFolder(folder)
    setExpanded(new Set())
    setCursor(null)
    setFilter('')
  }

  const rows = useMemo(() => {
    const filtering = filter.trim() !== ''
    const isExpanded = (node: TreeFolder) => filtering || expanded.has(node.path)
    return visibleRows(filterTree(tree, filter), isExpanded)
  }, [tree, filter, expanded])

  const cursorIndex = rows.findIndex((row) => row.node.path === cursor)

  useEffect(() => () => window.clearTimeout(settleTimer.current), [])

  useEffect(() => {
    if (cursorIndex < 0) return
    treeRef.current?.querySelector(`#${rowId(cursorIndex)}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [cursorIndex])

  const openNow = (path: string) => {
    window.clearTimeout(settleTimer.current)
    void selectFile(path)
  }

  const openWhenSettled = (path: string) => {
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => void selectFile(path), SETTLE_DELAY_MS)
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

  const title = file?.name ?? folder?.name ?? 'Explorer'

  return (
    <aside
      aria-label="Explorer"
      className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium" data-testid="explorer-title">
          {title}
        </span>
        {scanning && (
          <Loader2
            aria-label="Scanning folder"
            role="status"
            className="size-3.5 animate-spin text-muted-foreground"
          />
        )}
        {folder && workspace.canOpenFolder && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Open another folder"
            title="Open another folder"
            onClick={() => void workspace.openFolder()}
          >
            <FolderOpen />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Collapse explorer"
          title="Collapse explorer (Ctrl+Shift+E)"
          onClick={onCollapse}
        >
          <PanelLeftClose />
        </Button>
      </div>

      {!folder ? (
        <div className="flex flex-col gap-3 p-4 text-sm text-muted-foreground">
          <p>No folder open.</p>
          {workspace.canOpenFolder && (
            <Button variant="outline" size="sm" onClick={() => void workspace.openFolder()}>
              <FolderOpen data-icon="inline-start" />
              Open folder
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="relative shrink-0 p-2">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={filterRef}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={onFilterKeyDown}
              placeholder="Filter files"
              aria-label="Filter files"
              className="h-7 pl-7 text-sm"
            />
          </div>
          <div
            ref={treeRef}
            role="tree"
            aria-label="Markdown files"
            tabIndex={0}
            aria-activedescendant={cursorIndex >= 0 ? rowId(cursorIndex) : undefined}
            onKeyDown={onTreeKeyDown}
            className="min-h-0 flex-1 overflow-auto px-1 pb-2 outline-none"
          >
            {rows.length === 0 && !scanning && (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                {filter ? 'No matching files.' : 'No Markdown files in this folder.'}
              </p>
            )}
            {rows.map((row, index) => {
              const { node } = row
              const isFolder = node.kind === 'folder'
              const open = isOpen(row)
              const current = node.kind === 'file' && node.path === file?.path
              return (
                <div
                  key={node.path}
                  id={rowId(index)}
                  role="treeitem"
                  aria-level={row.depth + 1}
                  aria-expanded={isFolder ? open : undefined}
                  aria-selected={current}
                  aria-current={current ? 'page' : undefined}
                  title={node.path}
                  onClick={() => {
                    setCursor(node.path)
                    treeRef.current?.focus()
                    if (isFolder) setFolderOpen(node.path, !open)
                    else openNow(node.path)
                  }}
                  style={{ paddingLeft: `${row.depth * 14 + 8}px` }}
                  className={cn(
                    'flex h-7 cursor-pointer items-center gap-1.5 rounded-md pr-2 text-sm select-none hover:bg-sidebar-accent/70',
                    current && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
                    index === cursorIndex && 'ring-1 ring-sidebar-ring ring-inset',
                  )}
                >
                  {isFolder ? (
                    open ? (
                      <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                    )
                  ) : (
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{node.name}</span>
                </div>
              )
            })}
          </div>
        </>
      )}
    </aside>
  )
}

function rowId(index: number): string {
  return `explorer-row-${index}`
}
