import type { Node } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey, TextSelection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { $prose } from '@milkdown/kit/utils'

// The document outline (KIMP-030). The headings come from Milkdown's `outline()` helper
// (DR-OL-01.4); it has no positions, so a heading is found by its index among the document's
// headings, counted in the same order (`descendants`, every heading).

/** The outline panel's width in pixels: resizable between min and max (DR-OL-03.1). */
export const OUTLINE_WIDTH = { min: 160, max: 480, initial: 240 }

export interface OutlineHeading {
  /** The heading's text, inline formatting removed (FR-OL-001). */
  text: string
  level: number
}

export interface OutlineState {
  headings: OutlineHeading[]
  /** Index of the current section's heading (DR-OL-02.2), or null before the first heading. */
  current: number | null
}

/** Each heading's position, in document order: the same headings `outline()` lists. */
export function headingPositions(doc: Node): number[] {
  const positions: number[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'heading' && node.attrs.level) positions.push(pos)
    return !node.isTextblock
  })
  return positions
}

/** The index of the last heading at or before a position: the section it's in. */
export function headingIndexAt(doc: Node, pos: number): number | null {
  const positions = headingPositions(doc)
  let found: number | null = null
  for (const [index, start] of positions.entries()) {
    if (start > pos) break
    found = index
  }
  return found
}

/**
 * Puts the cursor at the start of the heading at a position, scrolls it to the top and focuses
 * the editor (KIMP-029 DR-FL-02.1, KIMP-030 DR-OL-02.1). Not an undoable change.
 */
export function moveToHeading(view: EditorView, pos: number) {
  const { state } = view
  view.dispatch(
    state.tr
      .setSelection(TextSelection.near(state.doc.resolve(pos + 1)))
      .setMeta('addToHistory', false),
  )
  const dom = view.nodeDOM(pos)
  if (dom instanceof HTMLElement) dom.scrollIntoView?.({ block: 'start' })
  view.focus()
}

/** Goes to the heading with an index in the outline (DR-OL-02.1). False if there's none. */
export function goToHeading(view: EditorView, index: number): boolean {
  const pos = headingPositions(view.state.doc)[index]
  if (pos === undefined) return false
  moveToHeading(view, pos)
  return true
}

/**
 * The index of the heading of the section at the top of a scrolling container: the last heading
 * whose top is at or above the container's top, with a few pixels' slack (DR-OL-02.2).
 */
export function headingIndexInView(view: EditorView, container: HTMLElement): number | null {
  const top = container.getBoundingClientRect().top + 8
  let found: number | null = null
  for (const [index, pos] of headingPositions(view.state.doc).entries()) {
    const dom = view.nodeDOM(pos)
    if (!(dom instanceof HTMLElement)) continue
    if (dom.getBoundingClientRect().top > top) break
    found = index
  }
  return found
}

/**
 * Reports the cursor's section (DR-OL-02.2) when the editor starts and on every change of the
 * selection or the document, even when the section is the same, since a scroll in between may
 * have moved the highlight elsewhere (OQ-03).
 */
export const cursorSectionWatcher = (onCursorSection: (index: number | null) => void) =>
  $prose(
    () =>
      new Plugin({
        key: new PluginKey('kimeru-outline-cursor'),
        view: (view) => {
          onCursorSection(headingIndexAt(view.state.doc, view.state.selection.from))
          return {
            update: (updated, previous) => {
              const { state } = updated
              if (state.doc.eq(previous.doc) && state.selection.eq(previous.selection)) return
              onCursorSection(headingIndexAt(state.doc, state.selection.from))
            },
          }
        },
      }),
  )
