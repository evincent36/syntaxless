// Back and forward between the files opened in the session (KIMP-035). One history for the whole
// window (OQ-01), kept in step with the browser's session history (DR-NV-01.2), so the browser's
// Back and Forward buttons and the mouse's side buttons move through it too.

import type { EditorViewState } from '@/modules/document-editing'

export interface HistoryEntry {
  /** The file's workspace path. */
  path: string
  /** Where the user left the file, restored on coming back (FR-NV-001). */
  viewState: EditorViewState | null
}

/** The entries and where the user is among them. Knows nothing of the browser. */
export class NavigationHistory {
  entries: HistoryEntry[] = []
  index = -1

  get current(): HistoryEntry | null {
    return this.entries[this.index] ?? null
  }

  get canGoBack(): boolean {
    return this.index > 0
  }

  get canGoForward(): boolean {
    return this.index < this.entries.length - 1
  }

  /**
   * Adds an entry for `path` after the current one, dropping the entries ahead of it, as a browser
   * does. False, adding nothing, if the current entry is that file already.
   */
  visit(path: string): boolean {
    if (this.current?.path === path) return false
    this.entries.splice(this.index + 1, Infinity, { path, viewState: null })
    this.index = this.entries.length - 1
    return true
  }

  /** A file or folder renamed (FR-NV-003): its entries, and those of files in it, follow. */
  rename(from: string, to: string) {
    for (const entry of this.entries) {
      if (entry.path === from || entry.path.startsWith(`${from}/`))
        entry.path = to + entry.path.slice(from.length)
    }
  }
}

/** What Kimeru-MarkDown keeps in each of its browser history entries. */
interface EntryState {
  kimeruHistory: string
  index: number
}

/**
 * The history, mirrored in the browser's session history: each entry is a browser history entry
 * whose state names the history and the entry's index. Going back or forward goes through the
 * browser (`history.back()`), and every move, whatever made it, arrives as a `popstate` event and
 * is handed to `onMove`. Entries of an earlier history (before a reload or another folder) are
 * ignored (DR-NV-01.3).
 */
export class SessionNavigation {
  history = new NavigationHistory()
  #id = newId()
  readonly #onMove: (index: number) => void
  readonly #onChange: () => void

  constructor(onMove: (index: number) => void, onChange: () => void) {
    this.#onMove = onMove
    this.#onChange = onChange
  }

  /** Listens for the browser's moves; returns the function that stops listening. */
  attach(): () => void {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as Partial<EntryState> | null
      if (state?.kimeruHistory !== this.#id || typeof state.index !== 'number') return
      if (state.index < 0 || state.index >= this.history.entries.length) return
      this.#onMove(state.index)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }

  /**
   * An entry for the file now shown. The first one takes over the page's current browser entry, so
   * going back from it leaves the history as it was before Kimeru-MarkDown's entries.
   */
  visit(path: string) {
    if (!this.history.visit(path)) return
    const state: EntryState = { kimeruHistory: this.#id, index: this.history.index }
    if (this.history.index === 0) window.history.replaceState(state, '')
    else window.history.pushState(state, '')
    this.#onChange()
  }

  /** Moves to an entry: called once the browser has. */
  moveTo(index: number) {
    this.history.index = index
    this.#onChange()
  }

  /** A file or folder renamed (FR-NV-003). */
  rename(from: string, to: string) {
    this.history.rename(from, to)
  }

  /** Starts a new, empty history: another folder was opened (DR-NV-01.3). */
  clear() {
    this.history = new NavigationHistory()
    this.#id = newId()
    this.#onChange()
  }

  back() {
    if (this.history.canGoBack) window.history.back()
  }

  forward() {
    if (this.history.canGoForward) window.history.forward()
  }

  /** Moves the browser by `steps` entries, as `history.go`. */
  go(steps: number) {
    if (steps !== 0) window.history.go(steps)
  }
}

function newId(): string {
  return Math.random().toString(36).slice(2)
}
