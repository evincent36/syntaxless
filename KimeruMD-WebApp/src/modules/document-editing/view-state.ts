// Where the user is in the document, kept across a reload from disk (KIMP-026 FR-EC-003).

import type { EditorView } from '@milkdown/kit/prose/view'
import { Selection } from '@milkdown/kit/prose/state'

export interface EditorViewState {
  /** Index of the top-level block holding the cursor. */
  block: number
  focused: boolean
  scrollTop: number
}

/** The nearest scrolling ancestor, or the page. */
export function scrollContainer(element: HTMLElement): HTMLElement {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent)
    if (overflowY === 'auto' || overflowY === 'scroll') return parent
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

export function readViewState(view: EditorView): EditorViewState {
  return {
    block: view.state.selection.$from.index(0),
    focused: view.hasFocus(),
    scrollTop: scrollContainer(view.dom).scrollTop,
  }
}

/** Puts the cursor at the start of the same block (or the last one, if the document got shorter). */
export function applyViewState(view: EditorView, state: EditorViewState) {
  const { doc } = view.state
  const block = Math.min(state.block, doc.childCount - 1)
  let pos = 0
  for (let index = 0; index < block; index++) pos += doc.child(index).nodeSize
  const selection = Selection.near(doc.resolve(Math.min(pos + 1, doc.content.size)))
  view.dispatch(view.state.tr.setSelection(selection).setMeta('addToHistory', false))
  scrollContainer(view.dom).scrollTop = state.scrollTop
  if (state.focused) view.focus()
}
