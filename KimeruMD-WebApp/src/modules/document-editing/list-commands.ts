import type { Ctx } from '@milkdown/kit/ctx'
import { commandsCtx, type Editor } from '@milkdown/kit/core'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import type { Command, Transaction } from '@milkdown/kit/prose/state'
import { wrapIn } from '@milkdown/kit/prose/commands'
import { splitListItem } from '@milkdown/kit/prose/schema-list'
import {
  bulletListKeymap,
  bulletListSchema,
  listItemSchema,
  orderedListKeymap,
  orderedListSchema,
} from '@milkdown/kit/preset/commonmark'
import { $command, $useKeymap } from '@milkdown/kit/utils'
import { editingShortcuts } from './shortcuts'

// Lists from the keyboard (KIMP-010 FR-LS-001, DR-LS-02.2). One command per list type: in a
// paragraph it wraps the block in a new list, as Milkdown's wrap commands do; inside a list of
// another type it switches that list, keeping its items, its nesting and whether it's tight or
// loose. Nested lists keep their own type. Milkdown's wrap commands would nest a new list instead,
// and it has no task-list command. The toolbar and menu (KIMP-007, KIMP-006) reuse these commands.
// Enter in a ticked task item is also handled here (splitTickedTaskItem).

export type ListType = 'bullet' | 'ordered' | 'task'

/** The list type of a list node, or null for any other node. A list with a task item is a task list. */
export function listTypeOf(ctx: Ctx, node: ProseNode): ListType | null {
  if (node.type === orderedListSchema.type(ctx)) return 'ordered'
  if (node.type !== bulletListSchema.type(ctx)) return null
  let task = false
  node.forEach((item) => {
    if (item.attrs.checked != null) task = true
  })
  return task ? 'task' : 'bullet'
}

/** Rewrites the list at `pos` in `tr` as a list of type `to`. Returns false if nothing changes. */
function switchList(ctx: Ctx, tr: Transaction, pos: number, to: ListType): boolean {
  const list = tr.doc.nodeAt(pos)!
  const from = listTypeOf(ctx, list)
  let changed = false

  if ((from === 'ordered') !== (to === 'ordered')) {
    // The other type's marker (`*` or `)`) doesn't carry over: the fixed style applies.
    const attrs =
      to === 'ordered'
        ? { spread: list.attrs.spread, order: 1, delimiter: null }
        : { spread: list.attrs.spread, marker: null }
    const type = to === 'ordered' ? orderedListSchema.type(ctx) : bulletListSchema.type(ctx)
    tr.setNodeMarkup(pos, type, attrs)
    changed = true
  }

  // Each item's label and type drive how Crepe draws it, and Milkdown's list-order sync turns a
  // bullet list whose first item says "ordered" back into a numbered list.
  list.forEach((item, offset, index) => {
    const attrs: Record<string, unknown> = {
      ...item.attrs,
      listType: to === 'ordered' ? 'ordered' : 'bullet',
      label: to === 'ordered' ? `${index + 1}.` : '•',
      checked: to === 'task' ? (item.attrs.checked ?? false) : null,
    }
    if (Object.keys(attrs).some((key) => attrs[key] !== item.attrs[key])) {
      tr.setNodeMarkup(pos + 1 + offset, undefined, attrs)
      changed = true
    }
  })
  if (changed) keepApartFromNeighbours(ctx, tr, pos)
  return changed
}

/**
 * Gives the list at `pos` a marker its neighbouring lists don't use. Two lists of the same kind
 * next to each other must use different markers, or they read back as one list. remark would
 * otherwise rewrite the neighbour's markers (`1.` as `1)`), changing lines the user didn't edit,
 * so the list the user changed takes the other marker instead (KIMP-028).
 */
function keepApartFromNeighbours(ctx: Ctx, tr: Transaction, pos: number) {
  const $pos = tr.doc.resolve(pos)
  const list = tr.doc.nodeAt(pos)!
  const index = $pos.index()
  const neighbours = [$pos.parent.maybeChild(index - 1), $pos.parent.maybeChild(index + 1)].filter(
    (node): node is ProseNode => node?.type === list.type,
  )
  if (neighbours.length === 0) return

  const ordered = list.type === orderedListSchema.type(ctx)
  const attr = ordered ? 'delimiter' : 'marker'
  const style = ordered ? '.' : '-'
  const markerOf = (node: ProseNode) => (node.attrs[attr] as string | null) ?? style
  const taken = new Set(neighbours.map(markerOf))
  if (!taken.has(markerOf(list))) return
  const free = (ordered ? ['.', ')'] : ['-', '*', '+']).find((marker) => !taken.has(marker))
  if (free) tr.setNodeMarkup(pos, undefined, { ...list.attrs, [attr]: free })
}

/** The position of the innermost list around the selection's start, or null. */
function listAround(ctx: Ctx, doc: ProseNode, at: number): number | null {
  const $at = doc.resolve(at)
  for (let depth = $at.depth; depth > 0; depth--) {
    if (listTypeOf(ctx, $at.node(depth))) return $at.before(depth)
  }
  return null
}

/** Makes the block at the cursor a list of type `to`, or switches the list it's in. */
export function setListType(ctx: Ctx, to: ListType): Command {
  return (state, dispatch) => {
    const listPos = listAround(ctx, state.doc, state.selection.from)
    if (listPos !== null) {
      const tr = state.tr
      // The list is already this type: nothing to do, but the key is still handled.
      if (switchList(ctx, tr, listPos, to)) dispatch?.(tr.scrollIntoView())
      return true
    }

    const listType = to === 'ordered' ? orderedListSchema.type(ctx) : bulletListSchema.type(ctx)
    let wrapped: Transaction | null = null
    if (!wrapIn(listType)(state, (tr) => (wrapped = tr))) return false
    if (!dispatch) return true
    const tr = wrapped! as Transaction
    const newList = listAround(ctx, tr.doc, tr.selection.from)
    if (newList !== null) {
      if (to === 'task') switchList(ctx, tr, newList, 'task')
      else keepApartFromNeighbours(ctx, tr, newList)
    }
    dispatch(tr.scrollIntoView())
    return true
  }
}

export const setBulletListCommand = $command(
  'SetBulletList',
  (ctx) => () => setListType(ctx, 'bullet'),
)
export const setOrderedListCommand = $command(
  'SetOrderedList',
  (ctx) => () => setListType(ctx, 'ordered'),
)
export const setTaskListCommand = $command('SetTaskList', (ctx) => () => setListType(ctx, 'task'))

/**
 * Enter in a ticked task item starts an unticked one. ProseMirror's split copies the item's
 * attributes, so the new item was ticked too. Enter in an empty item is left to Milkdown, which ends
 * the list (DR-LS-01.3), and so is any item that isn't ticked.
 */
export function splitTickedTaskItem(ctx: Ctx): Command {
  return (state, dispatch, view) => {
    const { $from } = state.selection
    const itemType = listItemSchema.type(ctx)
    let depth = $from.depth
    while (depth > 0 && $from.node(depth).type !== itemType) depth--
    if (depth === 0 || $from.node(depth).attrs.checked !== true) return false
    if ($from.parent.content.size === 0) return false

    return splitListItem(itemType)(
      state,
      dispatch &&
        ((tr) => {
          const $cursor = tr.selection.$from
          const newItem = $cursor.node(depth)
          if (newItem.type === itemType && newItem.attrs.checked === true) {
            tr.setNodeMarkup($cursor.before(depth), undefined, { ...newItem.attrs, checked: false })
          }
          dispatch(tr)
        }),
      view,
    )
  }
}

export const splitTickedTaskItemCommand = $command(
  'SplitTickedTaskItem',
  (ctx) => () => splitTickedTaskItem(ctx),
)

/** `Ctrl+Shift+8` bulleted, `Ctrl+Shift+7` numbered and `Ctrl+Shift+9` task list (FR-LS-001). */
export const listKeymap = $useKeymap('kimeruList', {
  SetBulletList: {
    shortcuts: [...editingShortcuts.bulletList.keys],
    command: (ctx) => () => ctx.get(commandsCtx).call(setBulletListCommand.key),
  },
  SetOrderedList: {
    shortcuts: [...editingShortcuts.orderedList.keys],
    command: (ctx) => () => ctx.get(commandsCtx).call(setOrderedListCommand.key),
  },
  SetTaskList: {
    shortcuts: [...editingShortcuts.taskList.keys],
    command: (ctx) => () => ctx.get(commandsCtx).call(setTaskListCommand.key),
  },
  // Before Milkdown's own Enter in a list item (priority 50).
  SplitTickedTaskItem: {
    shortcuts: 'Enter',
    priority: 100,
    command: (ctx) => () => ctx.get(commandsCtx).call(splitTickedTaskItemCommand.key),
  },
})

/**
 * Adds the list commands and their keys, and unbinds Milkdown's `Ctrl+Alt+8` and `Ctrl+Alt+7`
 * (KIMP-010 OQ-03). Call before the editor is created.
 */
export function addListCommands(editor: Editor): Editor {
  return editor
    .config((ctx) => {
      ctx.update(bulletListKeymap.key, (prev) => ({
        ...prev,
        WrapInBulletList: { ...prev.WrapInBulletList, shortcuts: [] },
      }))
      ctx.update(orderedListKeymap.key, (prev) => ({
        ...prev,
        WrapInOrderedList: { ...prev.WrapInOrderedList, shortcuts: [] },
      }))
    })
    .use(
      [
        setBulletListCommand,
        setOrderedListCommand,
        setTaskListCommand,
        splitTickedTaskItemCommand,
        listKeymap,
      ].flat(),
    )
}
