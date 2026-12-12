import type { EditorView } from '@milkdown/kit/prose/view'
import {
  clearFindCommand,
  emptyQuery,
  escapeRegExp,
  type FindQuery,
  findInText,
  findPattern,
  findStatus,
  focusCurrentMatch,
  replaceAllCommand,
  replaceCurrentCommand,
  searchCommand,
  selectedText,
  setCurrentCommand,
  type TextMatch,
} from './find-replace'

/** What the find bar shows. A new object on every change. */
export interface FindBarState {
  open: boolean
  /** Whether the replace field is shown (DR-FR-02.1). */
  replace: boolean
  query: FindQuery
  replaceText: string
  /** Matches in the frontmatter and the document together. */
  total: number
  /** The current match's index in that list, or -1. */
  index: number
  invalid: boolean
  /** Matches in the frontmatter: found, never replaced (FR-FR-009). */
  frontmatterCount: number
  /** The current match when it's in the frontmatter. */
  frontmatterMatch: TextMatch | null
  /** Goes up each time the bar should take the focus and select its search text. */
  focusRequest: number
}

const closed: FindBarState = {
  open: false,
  replace: false,
  query: emptyQuery,
  replaceText: '',
  total: 0,
  index: -1,
  invalid: false,
  frontmatterCount: 0,
  frontmatterMatch: null,
  focusRequest: 0,
}

interface FindControllerOptions {
  /** The editor's view once it's ready, else null. */
  view: () => EditorView | null
  /** The frontmatter's YAML, or null when the file has none. */
  frontmatter: () => string | null
  /** Puts the focus in the frontmatter field with `match` selected. */
  focusFrontmatter: (match: TextMatch) => void
}

// The find bar's state and actions (KIMP-032), outside React so every action runs from the event
// that caused it. The document's matches live in the editor's find plugin; the frontmatter's are
// found here, and come first, because the Properties block is above the document. The bar reads
// the state with useSyncExternalStore.
export class FindController {
  private state = closed
  private readonly listeners = new Set<() => void>()
  /** The current match in the frontmatter, by index; null when it's in the document. */
  private frontmatterIndex: number | null = null
  private options: FindControllerOptions = {
    view: () => null,
    frontmatter: () => null,
    focusFrontmatter: () => {},
  }

  /** Connects the controller to the editor, the frontmatter and its field. */
  connect(options: FindControllerOptions) {
    this.options = options
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  getSnapshot = () => this.state

  private frontmatterMatches(query = this.state.query): TextMatch[] {
    const yaml = this.options.frontmatter()
    const pattern = findPattern(query)
    return yaml && pattern && pattern !== 'invalid' ? findInText(yaml, pattern) : []
  }

  /** Rebuilds the state from the plugin and the frontmatter, and tells the bar. */
  private update(changes: Partial<FindBarState> = {}) {
    const next = { ...this.state, ...changes }
    const view = this.options.view()
    const body = view ? findStatus(view.state) : { count: 0, current: -1, invalid: false }
    const fm = next.open ? this.frontmatterMatches(next.query) : []
    if (this.frontmatterIndex !== null && this.frontmatterIndex >= fm.length) {
      this.frontmatterIndex = null
    }
    const index = this.frontmatterIndex ?? (body.current >= 0 ? fm.length + body.current : -1)
    this.state = {
      ...next,
      total: fm.length + body.count,
      index,
      invalid: next.open && findPattern(next.query) === 'invalid',
      frontmatterCount: fm.length,
      frontmatterMatch: this.frontmatterIndex === null ? null : fm[this.frontmatterIndex],
    }
    for (const listener of this.listeners) listener()
  }

  /** Makes match `index` of the combined list the current one. */
  private goTo(index: number) {
    const view = this.options.view()
    const fmCount = this.frontmatterMatches().length
    if (index < fmCount) {
      this.frontmatterIndex = index
      if (view) setCurrentCommand(view, -1)
    } else {
      this.frontmatterIndex = null
      if (view) setCurrentCommand(view, index - fmCount)
    }
    this.update()
  }

  /** Searches from the cursor; with no match after it, wraps round to the first (FR-FR-002). */
  private search(query: FindQuery) {
    const view = this.options.view()
    this.frontmatterIndex = null
    if (view) searchCommand(view, query)
    this.update({ query })
    this.keepACurrentMatch()
  }

  /** While there are matches, one is current: with none after the cursor, the first. */
  private keepACurrentMatch() {
    if (this.state.index < 0 && this.state.total > 0) this.goTo(0)
  }

  /** Ctrl+F or Ctrl+H: opens the bar with the selected text (DR-FR-01.1, DR-FR-02.1). */
  open(replace: boolean) {
    const view = this.options.view()
    const active = document.activeElement
    // Selected text in the frontmatter or an HTML block's field counts too.
    let seed = view ? selectedText(view.state) : ''
    if (active instanceof HTMLTextAreaElement && active.selectionEnd > active.selectionStart) {
      const text = active.value.slice(active.selectionStart, active.selectionEnd)
      seed = text.includes('\n') ? '' : text
    }
    const focusRequest = this.state.focusRequest + 1
    const wasOpen = this.state.open
    this.update({ open: true, replace: replace || (wasOpen && this.state.replace), focusRequest })
    if (seed) {
      this.search({ ...this.state.query, text: this.state.query.regex ? escapeRegExp(seed) : seed })
    } else if (!wasOpen && this.state.query.text) {
      this.search(this.state.query)
    }
  }

  /** Escape: closes the bar, clears the highlights and focuses the current match (DR-FR-01.3). */
  close() {
    if (!this.state.open) return
    const view = this.options.view()
    const fmMatch = this.state.frontmatterMatch
    if (fmMatch) this.options.focusFrontmatter(fmMatch)
    else if (view) focusCurrentMatch(view)
    this.frontmatterIndex = null
    if (view) clearFindCommand(view)
    this.update({ open: false })
  }

  setQuery(changes: Partial<FindQuery>) {
    this.search({ ...this.state.query, ...changes })
  }

  setReplaceText(replaceText: string) {
    this.update({ replaceText })
  }

  toggleReplace() {
    this.update({ replace: !this.state.replace })
  }

  /** Enter, F3 or the arrows: the next or previous match, wrapping round (FR-FR-002). */
  step(backward = false) {
    if (!this.state.open) return this.open(false)
    const { total, index } = this.state
    if (!total) return
    if (index < 0) return this.goTo(backward ? total - 1 : 0)
    this.goTo((index + (backward ? total - 1 : 1)) % total)
  }

  /**
   * Replaces the current match and moves on (FR-FR-004). A current match in the frontmatter isn't
   * replaced (FR-FR-009): Replace moves to the first match in the document instead.
   */
  replace() {
    const view = this.options.view()
    if (!view) return
    if (this.frontmatterIndex !== null || findStatus(view.state).current < 0) {
      if (findStatus(view.state).count) this.goTo(this.state.frontmatterCount)
      return
    }
    replaceCurrentCommand(view, this.state.replaceText)
    this.update()
    this.keepACurrentMatch()
  }

  replaceAll() {
    const view = this.options.view()
    if (!view) return
    this.frontmatterIndex = null
    replaceAllCommand(view, this.state.replaceText)
    this.update()
    this.keepACurrentMatch()
  }

  /** The document's matches changed: typing, undo, a replacement. */
  bodyChanged() {
    if (this.state.open) this.update()
  }

  /** The frontmatter was edited. */
  frontmatterChanged() {
    if (this.state.open) this.update()
  }
}
