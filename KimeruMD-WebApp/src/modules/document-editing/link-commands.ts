import { commandsCtx, type Editor } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import {
  linkPreviewTooltip,
  linkTooltipAPI,
  linkTooltipState,
} from '@milkdown/kit/component/link-tooltip'
import { linkSchema, sanitizeLinkHref } from '@milkdown/kit/preset/commonmark'
import { posToDOMRect } from '@milkdown/kit/prose'
import type { Mark } from '@milkdown/kit/prose/model'
import { Plugin, type EditorState, type PluginView } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { $command, $prose, $useKeymap } from '@milkdown/kit/utils'
import { editingShortcuts } from './shortcuts'

// Links (KIMP-012). Crepe's link tooltip gives the popover: the toolbar's and selection toolbar's
// link buttons open its URL field (through `Ctrl+K`'s command), and hovering a link shows its URL with Copy, Edit and Remove.
// This file adds what it doesn't have:
// - `Ctrl+K` opens the URL field, or edits the link at the cursor (DR-LK-01.1, FR-LK-001).
// - Pasting a URL over selected text links the selection (FR-LK-002).
// - The popover also shows when the text cursor is in a link (DR-LK-01.2, OQ-03).
// - A relative URL in the popover isn't clickable until KIMP-029 opens it (FR-LK-004).

export interface LinkRange {
  mark: Mark
  from: number
  to: number
}

/**
 * The link the cursor at `pos` is in or next to, with its whole range, or null. A link may span
 * several text nodes (part of it bold, say), so neighbouring nodes with the same link are joined.
 */
export function linkAt(ctx: Ctx, state: EditorState, pos: number): LinkRange | null {
  const type = linkSchema.type(ctx)
  const $pos = state.doc.resolve(pos)
  const parent = $pos.parent
  if (!parent.inlineContent) return null
  const after = $pos.nodeAfter && type.isInSet($pos.nodeAfter.marks)
  const mark = after || ($pos.nodeBefore && type.isInSet($pos.nodeBefore.marks))
  if (!mark) return null

  // The children of the textblock with their positions; find the run of nodes carrying `mark`
  // around the cursor.
  const start = $pos.start()
  const index = after ? $pos.index() : $pos.index() - 1
  let first = index
  let last = index
  while (first > 0 && mark.isInSet(parent.child(first - 1).marks)) first--
  while (last < parent.childCount - 1 && mark.isInSet(parent.child(last + 1).marks)) last++
  let from = start
  for (let i = 0; i < first; i++) from += parent.child(i).nodeSize
  let to = from
  for (let i = first; i <= last; i++) to += parent.child(i).nodeSize
  return { mark, from, to }
}

/** The link around the selection: the cursor's link, or a link holding the whole selection. */
function linkAroundSelection(ctx: Ctx, state: EditorState): LinkRange | null {
  const { from, to, empty } = state.selection
  const link = linkAt(ctx, state, from) ?? (empty ? null : linkAt(ctx, state, from + 1))
  if (!link) return null
  return empty || (link.from <= from && to <= link.to) ? link : null
}

/**
 * Opens Crepe's link URL field (`Ctrl+K`, FR-LK-001): to edit the link at the cursor, or to link
 * the selection, or with nothing selected to insert a link whose text is its URL. The menu
 * (KIMP-006) reuses it.
 */
export const openLinkEditorCommand = $command(
  'OpenLinkEditor',
  (ctx) => () => (state, dispatch) => {
    const api = ctx.get(linkTooltipAPI.key)
    const link = linkAroundSelection(ctx, state)
    if (link) {
      // Without dispatch, only whether it applies (the menu's enabled state).
      if (dispatch) api.editLink(link.mark, link.from, link.to)
      return true
    }
    const { $from, from, to } = state.selection
    if (!$from.parent.inlineContent || !$from.parent.type.allowsMarkType(linkSchema.type(ctx))) {
      return false
    }
    if (dispatch) api.addLink(from, to)
    return true
  },
)

export const linkKeymap = $useKeymap('kimeruLink', {
  OpenLinkEditor: {
    shortcuts: [...editingShortcuts.link.keys],
    command: (ctx) => () => ctx.get(commandsCtx).call(openLinkEditorCommand.key),
  },
})

const PASTED_URL = /^(?:https?:\/\/|mailto:)\S+$/i

/**
 * Pasting a URL over selected text makes the selection a link to it (FR-LK-002). It runs as a DOM
 * paste handler, before Milkdown's clipboard plugin replaces the selection with the text.
 */
export const pasteUrlAsLink = $prose(
  (ctx) =>
    new Plugin({
      props: {
        handleDOMEvents: {
          paste: (view, event) => {
            const { state } = view
            const { $from, $to, empty, from, to } = state.selection
            if (empty || !$from.sameParent($to) || !$from.parent.inlineContent) return false
            const type = linkSchema.type(ctx)
            if (!$from.parent.type.allowsMarkType(type)) return false
            const text = event.clipboardData?.getData('text/plain').trim() ?? ''
            if (!PASTED_URL.test(text)) return false
            const href = sanitizeLinkHref(text)
            if (!href) return false
            event.preventDefault()
            view.dispatch(
              state.tr
                .removeMark(from, to, type)
                .addMark(from, to, type.create({ href }))
                .scrollIntoView(),
            )
            return true
          },
        },
      },
    }),
)

/** Crepe's link preview popover. Its class isn't exported; these are the methods used here. */
interface LinkPreview extends PluginView {
  show: (mark: Mark, from: number, to: number, rect: DOMRect) => void
  hide: () => void
}

const OPENS_IN_BROWSER = /^(?:https?:|mailto:)/i

/**
 * Shows Crepe's link popover while the text cursor is in a link (DR-LK-01.2, OQ-03), as well as on
 * mouse hover. Crepe's hover handler hides the popover when the mouse is over other text; while
 * the cursor is in a link it shows that link's popover instead. Also stops clicks on a relative
 * URL in the popover, which would open the app's own address in a new tab (FR-LK-004).
 */
export function addLinkPopover(editor: Editor): Editor {
  let preview: LinkPreview | null = null
  let cursorLink: LinkRange | null = null

  const showCursorLink = (view: EditorView) => {
    if (!preview || !cursorLink) return
    const { mark, from, to } = cursorLink
    preview.show(mark, from, to, posToDOMRect(view, from, to))
  }

  return editor
    .config((ctx) => {
      ctx.update(linkPreviewTooltip.key, (spec) => ({
        ...spec,
        view: (view: EditorView) => {
          const tooltip = spec.view!(view) as LinkPreview
          const hide = tooltip.hide
          tooltip.hide = () => {
            if (cursorLink) showCursorLink(view)
            else hide()
          }
          preview = tooltip
          return tooltip
        },
      }))
    })
    .use(
      $prose(
        (ctx) =>
          new Plugin({
            view: (view) => {
              const root = view.dom.parentElement
              const onClick = (event: MouseEvent) => {
                const anchor = (event.target as Element | null)?.closest?.(
                  '.milkdown-link-preview a.link-display',
                )
                const href = anchor?.getAttribute('href') ?? ''
                if (anchor && !OPENS_IN_BROWSER.test(href)) event.preventDefault()
              }
              root?.addEventListener('click', onClick, true)

              return {
                update: (view, prevState) => {
                  const { state } = view
                  if (prevState.doc.eq(state.doc) && prevState.selection.eq(state.selection)) {
                    return
                  }
                  const editing = ctx.get(linkTooltipState.key).mode === 'edit'
                  const next =
                    !editing && state.selection.empty && view.hasFocus()
                      ? linkAt(ctx, state, state.selection.from)
                      : null
                  const had = cursorLink
                  cursorLink = next
                  if (next) showCursorLink(view)
                  else if (had && !editing) preview?.hide()
                },
                destroy: () => {
                  root?.removeEventListener('click', onClick, true)
                  preview = null
                  cursorLink = null
                },
              }
            },
          }),
      ),
    )
}

/** Adds `Ctrl+K`, paste-to-link and the cursor popover. Call before the editor is created. */
export function addLinkCommands(editor: Editor): Editor {
  editor.use([openLinkEditorCommand, linkKeymap, pasteUrlAsLink].flat())
  return addLinkPopover(editor)
}
