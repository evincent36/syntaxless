import { commandsCtx, editorViewCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { redoCommand, undoCommand } from '@milkdown/kit/plugin/history'
import {
  addBlockTypeCommand,
  createCodeBlockCommand,
  headingSchema,
  hrSchema,
  paragraphSchema,
  selectTextNearPosCommand,
  toggleBlockquoteCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInHeadingCommand,
} from '@milkdown/kit/preset/commonmark'
import { createTable, getGfmFormat, toggleStrikethroughCommand } from '@milkdown/kit/preset/gfm'
import { selectAll } from '@milkdown/kit/prose/commands'
import type { Node as ProseNode, NodeType } from '@milkdown/kit/prose/model'
import type { Command, EditorState } from '@milkdown/kit/prose/state'
import type { $Command } from '@milkdown/kit/utils'
import { type ImageOptions, openInsertImageDialog } from './image-commands'
import { openLinkEditorCommand } from './link-commands'
import { setBulletListCommand, setOrderedListCommand, setTaskListCommand } from './list-commands'

// The editor commands the menu runs (KIMP-006 DR-MN-01.3). Each is the command its shortcut or
// Crepe's top bar runs, so the menu has no editing logic of its own:
// - marks, paragraph, headings, lists, code block and link: the shortcut's command;
// - blockquote, table and horizontal rule: the top bar's (the blockquote toggles, so the menu item
//   can also take the cursor's block out of its blockquote);
// - image: KimeruMD's image dialog, as the top bar opens it (KIMP-013).

export type EditorCommandId =
  | 'undo'
  | 'redo'
  | 'selectAll'
  | 'bold'
  | 'italic'
  | 'strikethrough'
  | 'inlineCode'
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'heading6'
  | 'blockquote'
  | 'link'
  | 'image'
  | 'table'
  | 'codeBlock'
  | 'horizontalRule'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'

/** Which commands can run now, and which toggles are on (KIMP-006 FR-MN-007). */
export interface EditorCommandState {
  enabled: Record<EditorCommandId, boolean>
  active: Partial<Record<EditorCommandId, boolean>>
}

interface CommandDefinition {
  /** The ProseMirror command. Run without `dispatch`, it says whether it applies. */
  command: (ctx: Ctx, options: ImageOptions) => Command
  /** Whether the command can apply in a read-only document. */
  readOnly?: boolean
  active?: (ctx: Ctx, state: EditorState) => boolean
}

function milkdown<T>(command: $Command<T>, payload?: T) {
  return (ctx: Ctx): Command => ctx.get(commandsCtx).get(command.key)(payload)
}

/** Inserts a block through Milkdown's AddBlockType, as Crepe's top bar does. */
function addBlock(block: (ctx: Ctx) => NodeType | ProseNode, selectInside = false) {
  return (ctx: Ctx): Command =>
    (state, dispatch) => {
      const commands = ctx.get(commandsCtx)
      const nodeType = block(ctx)
      if (!commands.get(addBlockTypeCommand.key)({ nodeType })(state)) return false
      if (!dispatch) return true
      const { from } = state.selection
      commands.call(addBlockTypeCommand.key, { nodeType })
      // Crepe's top bar puts the cursor in the new table's first cell.
      if (selectInside) commands.call(selectTextNearPosCommand.key, { pos: from })
      return true
    }
}

const headingLevel = (ctx: Ctx, state: EditorState): number | null => {
  const { parent } = state.selection.$from
  return parent.type === headingSchema.type(ctx) ? (parent.attrs.level as number) : null
}

function heading(level: number): CommandDefinition {
  return {
    command: milkdown(wrapInHeadingCommand, level),
    active: (ctx, state) => headingLevel(ctx, state) === level,
  }
}

const definitions: Record<EditorCommandId, CommandDefinition> = {
  undo: { command: milkdown(undoCommand) },
  redo: { command: milkdown(redoCommand) },
  selectAll: { command: () => selectAll, readOnly: true },
  bold: {
    command: milkdown(toggleStrongCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).strong,
  },
  italic: {
    command: milkdown(toggleEmphasisCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).emphasis,
  },
  strikethrough: {
    command: milkdown(toggleStrikethroughCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).strikethrough,
  },
  inlineCode: {
    command: milkdown(toggleInlineCodeCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).inlineCode,
  },
  paragraph: {
    command: milkdown(turnIntoTextCommand),
    active: (ctx, state) => state.selection.$from.parent.type === paragraphSchema.type(ctx),
  },
  heading1: heading(1),
  heading2: heading(2),
  heading3: heading(3),
  heading4: heading(4),
  heading5: heading(5),
  heading6: heading(6),
  blockquote: {
    command: milkdown(toggleBlockquoteCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).blockquote,
  },
  link: { command: milkdown(openLinkEditorCommand) },
  image: {
    command: (ctx, options) => (state, dispatch) => {
      if (!state.selection.$from.parent.isTextblock) return false
      if (dispatch) openInsertImageDialog(ctx, options)
      return true
    },
  },
  table: { command: addBlock((ctx) => createTable(ctx, 3, 3), true) },
  codeBlock: { command: milkdown(createCodeBlockCommand) },
  horizontalRule: { command: addBlock((ctx) => hrSchema.type(ctx)) },
  bulletList: {
    command: milkdown(setBulletListCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).list === 'bullet',
  },
  orderedList: {
    command: milkdown(setOrderedListCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).list === 'ordered',
  },
  taskList: {
    command: milkdown(setTaskListCommand),
    active: (ctx, state) => getGfmFormat(ctx, state).list === 'task',
  },
}

export const editorCommandIds = Object.keys(definitions) as EditorCommandId[]

/** Runs a command in the editor, with the focus in the editor so the selection is kept. */
export function runEditorCommand(ctx: Ctx, id: EditorCommandId, options: ImageOptions = {}) {
  const view = ctx.get(editorViewCtx)
  const definition = definitions[id]
  if (!view.editable && !definition.readOnly) return false
  view.focus()
  return definition.command(ctx, options)(view.state, view.dispatch, view)
}

export function editorCommandState(ctx: Ctx): EditorCommandState {
  const view = ctx.get(editorViewCtx)
  const { state } = view
  const enabled = {} as Record<EditorCommandId, boolean>
  const active: Partial<Record<EditorCommandId, boolean>> = {}
  for (const id of editorCommandIds) {
    const definition = definitions[id]
    enabled[id] =
      (view.editable || !!definition.readOnly) && definition.command(ctx, {})(state, undefined)
    if (definition.active) active[id] = definition.active(ctx, state)
  }
  return { enabled, active }
}
