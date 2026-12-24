// The tab strip above the editor: one tab per open file (KIMP-040). Clicking activates a tab,
// double-clicking keeps a preview tab, dragging reorders, and a tab closes from its close button,
// a middle-click, its context menu or the keyboard. Closing saves first; a tab that can't be saved
// asks before closing (DR-TS-03.2).

import { type DragEvent, type KeyboardEvent, useRef, useState } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { shortcutLabel } from '@/lib/shortcut'
import { MarkdownIcon } from './markdown-icon'
import { cn } from '@/lib/utils'
import { workspaceShortcuts } from './shortcuts'
import {
  type TabCloseProblem,
  type TabInfo,
  tabElementId,
  tabPanelId,
  useWorkspace,
} from './workspace'

/** A request from outside the strip to close tabs: File > Close tab or Alt+W. A new object is a new request. */
export interface TabCloseRequest {
  ids: number[]
}

interface TabStripProps {
  request?: TabCloseRequest | null
  /** A tab was clicked and is now active: the keyboard goes to its editor. */
  onClickActivated?: () => void
}

export function TabStrip({ request = null, onClickActivated }: TabStripProps) {
  const { tabs, activeTabId, activateTab, keepTab, moveTab, closeTabs } = useWorkspace()
  const [problems, setProblems] = useState<TabCloseProblem[]>([])
  const [focusedId, setFocusedId] = useState<number | null>(null)
  const dragging = useRef<number | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)

  const close = async (ids: number[]) => {
    const left = await closeTabs(ids)
    if (left.length > 0) setProblems(left)
  }

  const [seenRequest, setSeenRequest] = useState<TabCloseRequest | null>(null)
  if (request !== seenRequest) {
    setSeenRequest(request)
    if (request) void close(request.ids)
  }

  // Roving focus (DR-TS-01.3): the focused tab, or else the active one, is the strip's tab stop.
  const tabStop = tabs.some((tab) => tab.id === focusedId) ? focusedId : activeTabId

  const focusTab = (id: number) => {
    setFocusedId(id)
    stripRef.current?.querySelector<HTMLElement>(`#${tabElementId(id)}`)?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, tab: TabInfo, index: number) => {
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowLeft': {
        const step = event.key === 'ArrowRight' ? 1 : -1
        focusTab(tabs[(index + step + tabs.length) % tabs.length].id)
        break
      }
      case 'Home':
        focusTab(tabs[0].id)
        break
      case 'End':
        focusTab(tabs[tabs.length - 1].id)
        break
      case 'Enter':
      case ' ':
        void activateTab(tab.id)
        break
      case 'Delete': {
        const next = tabs[index + 1] ?? tabs[index - 1]
        void close([tab.id]).then(() => next && focusTab(next.id))
        break
      }
      default:
        return
    }
    event.preventDefault()
  }

  // FR-TS-004: drag a tab onto another to put it in that tab's place.
  const onDragStart = (event: DragEvent<HTMLDivElement>, id: number) => {
    dragging.current = id
    event.dataTransfer?.setData('text/plain', String(id))
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
  }
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (dragging.current === null) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  }
  const onDrop = (event: DragEvent<HTMLDivElement>, index: number) => {
    const id = dragging.current
    dragging.current = null
    if (id === null) return
    event.preventDefault()
    moveTab(id, index)
  }

  return (
    <>
      {tabs.length > 0 && (
        <div
          ref={stripRef}
          role="tablist"
          aria-label="Open files"
          className="flex h-9 shrink-0 gap-0.5 overflow-x-auto border-b bg-sidebar px-1.5"
        >
          {tabs.map((tab, index) => {
            const active = tab.id === activeTabId
            const others = tabs.filter((other) => other.id !== tab.id).map((other) => other.id)
            return (
              <ContextMenu key={tab.id}>
                <ContextMenuTrigger asChild>
                  <div
                    id={tabElementId(tab.id)}
                    role="tab"
                    aria-label={tab.name}
                    aria-selected={active}
                    aria-controls={tab.file ? tabPanelId(tab.id) : undefined}
                    data-preview={tab.preview || undefined}
                    tabIndex={tab.id === tabStop ? 0 : -1}
                    title={tab.path}
                    draggable
                    onDragStart={(event) => onDragStart(event, tab.id)}
                    onDragOver={onDragOver}
                    onDrop={(event) => onDrop(event, index)}
                    onDragEnd={() => (dragging.current = null)}
                    onFocus={() => setFocusedId(tab.id)}
                    onClick={() => void activateTab(tab.id).then(onClickActivated)}
                    onDoubleClick={() => keepTab(tab.id)}
                    // A middle-click closes the tab (DR-TS-03.1), without the browser's autoscroll.
                    onMouseDown={(event) => event.button === 1 && event.preventDefault()}
                    onAuxClick={(event) => {
                      if (event.button !== 1) return
                      event.preventDefault()
                      void close([tab.id])
                    }}
                    onKeyDown={(event) => onKeyDown(event, tab, index)}
                    // As Word's tabs (the Navigation pane's Headings and Pages): plain text, a light
                    // hover, and the active tab in Word blue with a blue underline.
                    className={cn(
                      'group/tab relative flex max-w-56 min-w-0 shrink-0 cursor-pointer items-center gap-1.5 pr-1 pl-3 text-[13px] text-foreground/80 outline-none select-none hover:bg-accent focus-visible:ring-1 focus-visible:ring-sidebar-ring focus-visible:ring-inset',
                      active &&
                        'text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:bg-primary',
                    )}
                  >
                    <MarkdownIcon className="size-3.5 shrink-0 text-file-markdown" />
                    <span className={cn('truncate', tab.preview && 'pr-0.5 italic')}>
                      {tab.name}
                    </span>
                    {tab.warning && (
                      <TriangleAlert
                        role="img"
                        aria-label={tab.warning === 'conflict' ? 'Conflict' : 'Read-only'}
                        className="size-3.5 shrink-0 text-amber-600"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Close ${tab.name}`}
                      title={`Close (${shortcutLabel(workspaceShortcuts.closeTab)})`}
                      onClick={(event) => {
                        event.stopPropagation()
                        void close([tab.id])
                      }}
                      className="relative flex size-5 shrink-0 items-center justify-center rounded-[2px] text-foreground/80 hover:bg-sidebar-accent"
                    >
                      {/* FR-TS-003: a dot while edits are unsaved; the close cross on hover. */}
                      {tab.edited && (
                        <span
                          role="img"
                          aria-label="Unsaved changes"
                          className="size-2 rounded-full bg-current group-hover/tab:hidden"
                        />
                      )}
                      <X
                        className={cn(
                          'size-3.5',
                          tab.edited
                            ? 'hidden group-hover/tab:block'
                            : !active && 'invisible group-hover/tab:visible',
                        )}
                      />
                    </button>
                  </div>
                </ContextMenuTrigger>
                {/* OQ-03: Close, Close others and Close all. */}
                <ContextMenuContent>
                  <ContextMenuItem onSelect={() => void close([tab.id])}>
                    Close
                    <ContextMenuShortcut>
                      {shortcutLabel(workspaceShortcuts.closeTab)}
                    </ContextMenuShortcut>
                  </ContextMenuItem>
                  <ContextMenuItem
                    disabled={others.length === 0}
                    onSelect={() => void close(others)}
                  >
                    Close others
                  </ContextMenuItem>
                  <ContextMenuItem onSelect={() => void close(tabs.map((other) => other.id))}>
                    Close all
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            )
          })}
        </div>
      )}
      <CloseProblemDialog
        problems={problems}
        onDiscard={() => {
          const ids = problems.map((problem) => problem.id)
          setProblems([])
          void closeTabs(ids, true)
        }}
        onCancel={() => setProblems([])}
      />
    </>
  )
}

interface CloseProblemDialogProps {
  problems: TabCloseProblem[]
  onDiscard: () => void
  onCancel: () => void
}

/** DR-TS-03.2: a tab whose save failed or that has a conflict closes only if the user says so. */
function CloseProblemDialog({ problems, onDiscard, onCancel }: CloseProblemDialogProps) {
  const reasons = problems.map((problem) =>
    problem.reason === 'conflict'
      ? `${problem.path} changed on disk while you had unsaved edits.`
      : `${problem.path} couldn't be saved.`,
  )
  return (
    <AlertDialog open={problems.length > 0} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Close without saving?</AlertDialogTitle>
          <AlertDialogDescription>
            {reasons.join(' ')} Closing loses your unsaved edits. Cancel keeps the{' '}
            {problems.length === 1 ? 'tab' : 'tabs'} open, so you can resolve{' '}
            {problems.length === 1 ? 'it' : 'them'} first.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Close without saving
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
