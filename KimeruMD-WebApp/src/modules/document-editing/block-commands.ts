import { commandsCtx, editorViewCtx, type Editor } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { imageBlockSchema } from '@milkdown/kit/component/image-block'
import { paragraphSchema } from '@milkdown/kit/preset/commonmark'
import { NodeSelection, Plugin, Selection, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { $command, $prose, $useKeymap } from '@milkdown/kit/utils'
import { Trash2 } from 'lucide-react'
import { iconMarkup, keepEnsured } from './dom-buttons'
import { editingShortcuts } from './shortcuts'

// Delete block (KIMP-041): removes the whole block the selection is in, whatever it is: a table,
// an image, a code block or Mermaid diagram (which may show only its diagram, so has no text to
// select), a rule, a raw HTML block, a paragraph or heading. It is run by Edit > Delete block, its
// shortcut, a button on Crepe's block handle and a Delete button on every code block's toolbar.
// The deleted block's lines leave the file and nothing else changes (preserveSource).

/** Blocks deleted whole when the cursor is anywhere inside them. */
const WHOLE_BLOCKS = ['table', 'code_block']

/** The range of the block Delete block removes (DR-DB-01.1), or null when there is none. */
export function deletableBlock(ctx: Ctx, state: EditorState): { from: number; to: number } | null {
  const { selection } = state
  const { $from } = selection
  const imageBlock = imageBlockSchema.type(ctx)
  // 1. The nearest table, code block or image block around the selection. This comes first, so a
  //    node selected inside a table (a cell's paragraph, as the browser can select) takes the table.
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (WHOLE_BLOCKS.includes(node.type.name) || node.type === imageBlock) {
      return { from: $from.before(depth), to: $from.after(depth) }
    }
  }
  // 2. A selected block: an image, a rule, a raw HTML block, or a block chosen by its handle.
  if (selection instanceof NodeSelection && selection.node.isBlock) {
    return { from: selection.from, to: selection.to }
  }
  // 3. The cursor's paragraph or heading; a list item's only paragraph takes its list item.
  if (!$from.parent.isTextblock || $from.depth === 0) return null
  let depth = $from.depth
  while (
    depth > 1 &&
    $from.node(depth - 1).type.name === 'list_item' &&
    $from.node(depth - 1).childCount === 1
  ) {
    depth--
  }
  return { from: $from.before(depth), to: $from.after(depth) }
}

/**
 * Deletes the block the selection is in (DR-DB-01.1). A list or blockquote left empty goes too, and
 * deleting the only block leaves an empty paragraph (FR-DB-001). The cursor goes to the next block,
 * or the previous one when there is none (FR-DB-002). One transaction, so one undo step (FR-DB-003).
 */
export const deleteBlockCommand = $command('DeleteBlock', (ctx) => () => (state, dispatch) => {
  if (!ctx.get(editorViewCtx).editable) return false
  const range = deletableBlock(ctx, state)
  if (!range) return false
  if (!dispatch) return true
  const tr = state.tr
  // `deleteRange` widens the range over parents it empties, such as a one-item list.
  tr.deleteRange(range.from, range.to)
  if (tr.doc.childCount === 0 || tr.doc.content.size === 0) {
    tr.insert(0, paragraphSchema.type(ctx).create())
  }
  const pos = Math.min(tr.mapping.map(range.from, -1), tr.doc.content.size)
  tr.setSelection(Selection.near(tr.doc.resolve(pos)))
  dispatch(tr.scrollIntoView())
  return true
})

export const blockKeymap = $useKeymap('kimeruBlock', {
  DeleteBlock: {
    shortcuts: [...editingShortcuts.deleteBlock.keys],
    command: (ctx) => () => ctx.get(commandsCtx).call(deleteBlockCommand.key),
  },
})

// --- Buttons ---------------------------------------------------------------------------------

/** The gap between the block handle and its block, in px. index.css sizes the handle to fit. */
export const BLOCK_HANDLE_OFFSET = 8

export const CODE_BLOCK_DELETE_CLASS = 'kimeru-code-block-delete'
export const BLOCK_HANDLE_DELETE_CLASS = 'kimeru-block-handle-delete'

/** Runs Delete block, then gives the focus back to the editor. */
function deleteSelectedBlock(ctx: Ctx) {
  const view = ctx.get(editorViewCtx)
  if (!view.editable) return
  ctx.get(commandsCtx).call(deleteBlockCommand.key)
  requestAnimationFrame(() => view.focus())
}

/** The position of the code block drawn by `dom`, or null. */
function codeBlockAt(view: EditorView, dom: Element): number | null {
  let found: number | null = null
  view.state.doc.descendants((node, pos) => {
    if (found !== null) return false
    if (node.type.name === 'code_block') {
      if (view.nodeDOM(pos) === dom) found = pos
      return false
    }
    return true
  })
  return found
}

/**
 * A Delete button at the end of a code block's toolbar, after Copy and the preview toggle
 * (DR-DB-02.3). It's kept last, because Vue adds the preview toggle once a diagram is drawn.
 */
function ensureCodeBlockButton(ctx: Ctx, view: EditorView, group: Element) {
  let element = group.querySelector<HTMLButtonElement>(`:scope > .${CODE_BLOCK_DELETE_CLASS}`)
  if (!element) {
    element = document.createElement('button')
    element.type = 'button'
    element.className = CODE_BLOCK_DELETE_CLASS
    element.title = 'Delete code block'
    element.setAttribute('aria-label', 'Delete code block')
    element.innerHTML = `${iconMarkup(Trash2, 14)}Delete`
    // Keep the focus where it is until the click deletes the block.
    element.addEventListener('mousedown', (event) => event.preventDefault())
    element.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      const block = element!.closest('.milkdown-code-block')
      const pos = block ? codeBlockAt(view, block) : null
      if (pos === null || !view.editable) return
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
      deleteSelectedBlock(ctx)
    })
  }
  if (group.lastElementChild !== element) group.append(element)
}

/**
 * A Delete block button at the start of the block handle, before `+` and the drag handle
 * (DR-DB-02.2). Pressing anywhere on the handle selects its block (Milkdown's block plugin does
 * this on mousedown), so the click deletes the selected block. Nothing is deleted if the block
 * couldn't be selected, so a wrong block is never removed.
 */
function ensureHandleButton(ctx: Ctx, handle: Element) {
  // Vue draws the handle's buttons the first time it shows; until then there's nothing to add to.
  if (
    !handle.querySelector('.operation-item') ||
    handle.querySelector(`.${BLOCK_HANDLE_DELETE_CLASS}`)
  ) {
    return
  }
  const element = document.createElement('div')
  element.className = `operation-item ${BLOCK_HANDLE_DELETE_CLASS}`
  element.title = 'Delete block'
  element.setAttribute('role', 'button')
  element.setAttribute('aria-label', 'Delete block')
  element.innerHTML = `<span class="milkdown-icon">${iconMarkup(Trash2, 18, 'var(--crepe-color-outline)')}</span>`
  element.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    const view = ctx.get(editorViewCtx)
    if (view.state.selection instanceof NodeSelection) deleteSelectedBlock(ctx)
  })
  handle.insertBefore(element, handle.firstChild)
}

function addButtons(ctx: Ctx, view: EditorView) {
  for (const group of view.dom.querySelectorAll(
    '.milkdown-code-block .tools .tools-button-group',
  )) {
    keepEnsured(group, (it) => ensureCodeBlockButton(ctx, view, it))
  }
  const root = view.dom.parentElement
  for (const handle of root?.querySelectorAll(':scope > .milkdown-block-handle') ?? []) {
    keepEnsured(handle, (it) => ensureHandleButton(ctx, it))
  }
}

export const blockButtons = $prose(
  (ctx) =>
    new Plugin({
      view: (view) => {
        addButtons(ctx, view)
        // The block handle is added next to the editor's DOM by the block plugin, maybe after this.
        const root = view.dom.parentElement
        const rootObserver = new MutationObserver(() => addButtons(ctx, view))
        if (root) rootObserver.observe(root, { childList: true })
        return {
          update: (updated) => addButtons(ctx, updated),
          destroy: () => rootObserver.disconnect(),
        }
      },
    }),
)

/** Adds Delete block, its shortcut and its buttons. Call before the editor is created. */
export function addBlockCommands(editor: Editor): Editor {
  return editor.use([deleteBlockCommand, blockKeymap, blockButtons].flat())
}
