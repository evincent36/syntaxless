import { type KeyboardEvent, useRef, useState } from 'react'
import { PanelRightClose } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { OutlineState } from './outline'

interface OutlinePanelProps {
  /** The active tab's outline, or null with no file open (DR-OL-01.3). */
  outline: OutlineState | null
  /** Goes to the heading with this index in the editor (DR-OL-02.1). */
  onSelect: (index: number) => void
  onCollapse: () => void
  /** The collapse button's tooltip, with its shortcut. */
  collapseTitle: string
}

// The outline panel on the right (KIMP-030): the current file's headings, indented by level, the
// current section's heading highlighted. One heading at a time is in the tab order; the arrow
// keys, Home and End move between them, and Enter goes to one (DR-OL-02.3).
export function OutlinePanel({ outline, onSelect, onCollapse, collapseTitle }: OutlinePanelProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const headings = outline?.headings ?? []
  const current = outline?.current ?? null
  const topLevel = Math.min(...headings.map((heading) => heading.level))
  // The heading in the tab order: the one last focused, else the current one, else the first.
  const tabStop =
    focused !== null && focused < headings.length
      ? focused
      : current !== null && current < headings.length
        ? current
        : 0

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const from = focused ?? tabStop
    const to =
      event.key === 'ArrowDown'
        ? Math.min(from + 1, headings.length - 1)
        : event.key === 'ArrowUp'
          ? Math.max(from - 1, 0)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? headings.length - 1
              : null
    if (to === null) return
    event.preventDefault()
    listRef.current?.querySelectorAll<HTMLElement>('button')[to]?.focus()
  }

  return (
    <aside
      aria-label="Outline"
      className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <div className="flex h-10 shrink-0 items-center gap-1 pr-2 pl-4">
        <span className="min-w-0 flex-1 truncate text-[13px]">Outline</span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Collapse outline"
          title={collapseTitle}
          onClick={onCollapse}
        >
          <PanelRightClose />
        </Button>
      </div>
      {outline && headings.length === 0 && (
        <p className="px-4 py-2 text-sm text-muted-foreground">No headings</p>
      )}
      {headings.length > 0 && (
        <nav aria-label="Headings" className="min-h-0 flex-1 overflow-auto px-2 pb-2">
          <ul ref={listRef} onKeyDown={onKeyDown}>
            {headings.map((heading, index) => (
              <li key={index}>
                <button
                  type="button"
                  tabIndex={index === tabStop ? 0 : -1}
                  aria-current={index === current ? 'location' : undefined}
                  title={heading.text}
                  onFocus={() => setFocused(index)}
                  onBlur={() => setFocused(null)}
                  onClick={() => onSelect(index)}
                  style={{ paddingLeft: 8 + (heading.level - topLevel) * 12 }}
                  className={cn(
                    'block w-full cursor-pointer truncate rounded-lg py-1 pr-2 text-left text-sm outline-none select-none hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-ring',
                    index === current
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-muted-foreground',
                  )}
                >
                  {heading.text || ' '}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  )
}
