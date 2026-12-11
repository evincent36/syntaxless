import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { EXPLORER_TREE_ID } from './explorer'
import { emptyQueryPaths, type QuickOpenMatch, searchPaths } from './quick-open-match'
import { useWorkspace } from './workspace'
import type { TreeNode } from './workspace-tree'

// Quick open (KIMP-034): find a workspace file by name and open it.

interface QuickOpenProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function filePaths(nodes: TreeNode[], into: string[] = []): string[] {
  for (const node of nodes) {
    if (node.kind === 'file') into.push(node.path)
    else filePaths(node.children, into)
  }
  return into
}

const optionId = (index: number) => `quick-open-option-${index}`

// The list shows only the rows in view, so it stays fast with thousands of files (DR-QO-01.3).
const ROW_HEIGHT = 28
const ROWS_SHOWN = 16
const OVERSCAN = 8

export function QuickOpen({ open, onOpenChange }: QuickOpenProps) {
  const chosen = useRef(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="top-[12%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
        onOpenAutoFocus={() => (chosen.current = false)}
        onCloseAutoFocus={(event) => {
          // FR-QO-003: after opening a file, the keyboard is in the explorer, on that file.
          const tree = chosen.current ? document.getElementById(EXPLORER_TREE_ID) : null
          if (tree) {
            event.preventDefault()
            tree.focus()
          }
        }}
      >
        <DialogTitle className="sr-only">Quick open</DialogTitle>
        <QuickOpenPanel
          onChoose={() => {
            chosen.current = true
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function QuickOpenPanel({ onChoose }: { onChoose: () => void }) {
  const { tree, file, recentPaths, selectFile } = useWorkspace()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)

  const paths = useMemo(() => filePaths(tree), [tree])
  const results: QuickOpenMatch[] = useMemo(() => {
    if (query.trim() === '') {
      return emptyQueryPaths(paths, recentPaths, file?.path ?? null).map((path) => ({
        path,
        score: 0,
        positions: [],
      }))
    }
    return searchPaths(paths, query)
  }, [paths, recentPaths, file, query])

  const activeIndex = Math.min(active, results.length - 1)

  const listHeight = Math.min(results.length, ROWS_SHOWN) * ROW_HEIGHT
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(results.length, first + ROWS_SHOWN + 2 * OVERSCAN)

  // Keep the active row in view.
  useEffect(() => {
    const list = listRef.current
    if (!list || activeIndex < 0) return
    const top = activeIndex * ROW_HEIGHT
    if (top < list.scrollTop) list.scrollTop = top
    else if (top + ROW_HEIGHT > list.scrollTop + listHeight)
      list.scrollTop = top + ROW_HEIGHT - listHeight
    setScrollTop(list.scrollTop)
  }, [activeIndex, listHeight])

  const choose = (path: string) => {
    onChoose()
    void selectFile(path)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((activeIndex + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((activeIndex - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[activeIndex].path)
    }
  }

  return (
    <>
      <input
        role="combobox"
        aria-label="Search files by name"
        aria-expanded="true"
        aria-controls="quick-open-results"
        aria-autocomplete="list"
        aria-activedescendant={results.length > 0 ? optionId(activeIndex) : undefined}
        placeholder="Search files by name"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          if (listRef.current) listRef.current.scrollTop = 0
          setScrollTop(0)
        }}
        onKeyDown={onKeyDown}
        className="h-10 w-full border-b bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
      />
      <div
        ref={listRef}
        id="quick-open-results"
        role="listbox"
        aria-label="Files"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        style={{ height: listHeight || undefined }}
        className="relative box-content overflow-auto py-1"
      >
        {results.length === 0 ? (
          <p className="px-3 py-2 text-sm text-muted-foreground">No matching files.</p>
        ) : (
          <div style={{ height: results.length * ROW_HEIGHT }}>
            {results.slice(first, last).map((match, offset) => {
              const index = first + offset
              return (
                <ResultRow
                  key={match.path}
                  id={optionId(index)}
                  top={index * ROW_HEIGHT}
                  position={index + 1}
                  count={results.length}
                  match={match}
                  active={index === activeIndex}
                  onPoint={() => setActive(index)}
                  onChoose={() => choose(match.path)}
                />
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

interface ResultRowProps {
  id: string
  top: number
  position: number
  count: number
  match: QuickOpenMatch
  active: boolean
  onPoint: () => void
  onChoose: () => void
}

function ResultRow({ id, top, position, count, match, active, onPoint, onChoose }: ResultRowProps) {
  const { path, positions } = match
  const nameStart = path.lastIndexOf('/') + 1
  const folder = nameStart > 0 ? path.slice(0, nameStart - 1) : ''
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      aria-label={path}
      aria-posinset={position}
      aria-setsize={count}
      style={{ top, height: ROW_HEIGHT }}
      onMouseMove={onPoint}
      // Keep the keyboard in the search box.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn(
        'absolute inset-x-1 flex cursor-pointer items-center gap-2 rounded-md px-2 text-sm',
        active && 'bg-accent text-accent-foreground',
      )}
    >
      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="shrink-0 truncate">
        <Highlighted text={path} from={nameStart} to={path.length} positions={positions} />
      </span>
      {folder && (
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          <Highlighted text={path} from={0} to={folder.length} positions={positions} />
        </span>
      )}
    </div>
  )
}

/** `text` from `from` to `to`, with the matched characters in bold (FR-QO-001). */
function Highlighted({
  text,
  from,
  to,
  positions,
}: {
  text: string
  from: number
  to: number
  positions: number[]
}) {
  const parts: { text: string; matched: boolean }[] = []
  const matched = new Set(positions)
  for (let index = from; index < to; index++) {
    const isMatched = matched.has(index)
    const last = parts[parts.length - 1]
    if (last && last.matched === isMatched) last.text += text[index]
    else parts.push({ text: text[index], matched: isMatched })
  }
  return parts.map((part, index) =>
    part.matched ? (
      <mark key={index} data-match="" className="bg-transparent font-semibold text-primary">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  )
}
