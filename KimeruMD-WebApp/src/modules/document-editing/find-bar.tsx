import { type KeyboardEvent, type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CaseSensitive,
  ChevronDown,
  ChevronRight,
  Regex,
  Replace,
  ReplaceAll,
  WholeWord,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { matchesShortcut, shortcutLabel } from '@/lib/shortcut'
import type { FindController } from './find-controller'
import type { FindQuery } from './find-replace'
import { editingShortcuts } from './shortcuts'

interface FindBarProps {
  controller: FindController
  readOnly: boolean
}

/** The text after the search field: "3 of 12", "No results" or an invalid pattern. */
function countText(total: number, index: number, invalid: boolean, searching: boolean) {
  if (invalid) return 'Invalid regular expression'
  if (!searching) return ''
  if (!total) return 'No results'
  return index >= 0 ? `${index + 1} of ${total}` : `${total} found`
}

// The find bar at the top of the editor (KIMP-032): a search field with its toggles, the count,
// next and previous, and the replace field when Replace is open. The controller does the work.
export function FindBar({ controller, readOnly }: FindBarProps) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  const findRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)
  const replaceDisabled = !state.open || readOnly || state.total === state.frontmatterCount

  useEffect(() => {
    if (!state.open) return
    findRef.current?.focus()
    findRef.current?.select()
  }, [state.open, state.focusRequest])

  // A Replace button that disables itself once nothing is left to replace drops the focus to the
  // page, where Escape no longer reaches the bar: the replace field takes it instead.
  useEffect(() => {
    const active = document.activeElement
    if (!replaceDisabled) return
    if (active === document.body || (active instanceof HTMLButtonElement && active.disabled)) {
      replaceRef.current?.focus()
    }
  }, [replaceDisabled])

  if (!state.open) return null
  const { query } = state

  const toggle = (key: keyof Omit<FindQuery, 'text'>, label: string, icon: ReactNode) => (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      title={label}
      aria-pressed={query[key]}
      onClick={() => controller.setQuery({ [key]: !query[key] })}
      className="text-muted-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
    >
      {icon}
    </Button>
  )

  const onFindKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      controller.step(event.shiftKey)
    }
  }
  const onReplaceKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (matchesShortcut(event.nativeEvent, editingShortcuts.replaceAll)) controller.replaceAll()
      else controller.replace()
    }
  }

  const ReplaceChevron = state.replace ? ChevronDown : ChevronRight

  return (
    <div
      role="search"
      aria-label="Find in file"
      // Escape anywhere in the bar closes it (DR-FR-01.3).
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        controller.close()
      }}
      className="sticky top-0 z-20 border-b bg-background/95 px-3 py-1.5 backdrop-blur"
    >
      <div className="mx-auto flex max-w-3xl items-start gap-1">
        <Button
          variant="ghost"
          size="icon-xs"
          className="mt-1 text-muted-foreground"
          aria-label={state.replace ? 'Hide replace' : 'Show replace'}
          aria-expanded={state.replace}
          title={`Replace (${shortcutLabel(editingShortcuts.replace)})`}
          onClick={() => controller.toggleReplace()}
        >
          <ReplaceChevron />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-1">
            <div className="relative min-w-0 flex-1">
              <Input
                ref={findRef}
                aria-label="Find"
                placeholder="Find"
                value={query.text}
                aria-invalid={state.invalid || undefined}
                spellCheck={false}
                onChange={(event) => controller.setQuery({ text: event.target.value })}
                onKeyDown={onFindKey}
                className="h-7 pr-20"
              />
              <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
                {toggle('caseSensitive', 'Match case', <CaseSensitive />)}
                {toggle('wholeWord', 'Whole word', <WholeWord />)}
                {toggle('regex', 'Regular expression', <Regex />)}
              </div>
            </div>
            <span
              role="status"
              className="min-w-24 px-1 text-xs whitespace-nowrap text-muted-foreground"
            >
              {countText(state.total, state.index, state.invalid, !!query.text)}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Previous match"
              title={`Previous match (${shortcutLabel(editingShortcuts.findPrevious)})`}
              disabled={!state.total}
              onClick={() => controller.step(true)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Next match"
              title={`Next match (${shortcutLabel(editingShortcuts.findNext)})`}
              disabled={!state.total}
              onClick={() => controller.step()}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Close find"
              title="Close (Escape)"
              onClick={() => controller.close()}
            >
              <X />
            </Button>
          </div>
          {state.replace && (
            <div className="flex items-center gap-1">
              <Input
                ref={replaceRef}
                aria-label="Replace with"
                placeholder="Replace"
                value={state.replaceText}
                spellCheck={false}
                onChange={(event) => controller.setReplaceText(event.target.value)}
                onKeyDown={onReplaceKey}
                className="h-7 min-w-0 flex-1"
              />
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Replace"
                title="Replace (Enter)"
                disabled={replaceDisabled}
                onClick={() => controller.replace()}
              >
                <Replace />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Replace all"
                title={`Replace all (${shortcutLabel(editingShortcuts.replaceAll)})`}
                disabled={replaceDisabled}
                onClick={() => controller.replaceAll()}
              >
                <ReplaceAll />
              </Button>
              <span className="min-w-24 px-1 text-xs whitespace-nowrap text-muted-foreground">
                {state.frontmatterCount > 0 &&
                  `${state.frontmatterCount} in Properties not replaced`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
