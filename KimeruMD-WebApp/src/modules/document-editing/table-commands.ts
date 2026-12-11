import { commandsCtx, editorViewCtx, type Editor } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { Plugin } from '@milkdown/kit/prose/state'
import { deleteTable, goToNextCell, isInTable } from '@milkdown/kit/prose/tables'
import type { EditorView } from '@milkdown/kit/prose/view'
import { addRowAfterCommand, setAlignCommand } from '@milkdown/kit/preset/gfm'
import { $command, $prose, $useKeymap } from '@milkdown/kit/utils'
import { Grid2x2X, RemoveFormatting } from 'lucide-react'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Tables (KIMP-011). Crepe's table block gives the row and column handles: add, delete, align
// left, centre or right, and drag to reorder. Milkdown gives Tab and Shift+Tab between cells. This
// file adds what they don't have:
// - Tab in the last cell adds a row (FR-TA-001); Milkdown's Tab does nothing there.
// - A "No alignment" button on the column handle (DR-TA-02.3, OQ-04). New cells having no
//   alignment is set in markdown-processing's configuration (FR-TA-003).
// - A "Delete table" button on the row and column handles (DR-TA-02.4, OQ-05).
// Crepe's handle toolbar has no way to add buttons, so they are added to its DOM.

/** Deletes the table the selection is in. The menu (KIMP-006) reuses it. */
export const deleteTableCommand = $command('DeleteTable', () => () => deleteTable)

/** Moves to the next cell; in the last cell, adds a row (with the columns' alignment) and moves into it. */
export const nextCellOrAddRowCommand = $command('NextCellOrAddRow', (ctx) => () => (state) => {
  if (!isInTable(state)) return false
  const view = ctx.get(editorViewCtx)
  if (goToNextCell(1)(state, view.dispatch)) return true
  const commands = ctx.get(commandsCtx)
  if (!commands.call(addRowAfterCommand.key)) return false
  return goToNextCell(1)(view.state, view.dispatch)
})

// Before Milkdown's table Tab (priority 100).
export const tableKeymap = $useKeymap('kimeruTable', {
  NextCellOrAddRow: {
    shortcuts: 'Tab',
    priority: 110,
    command: (ctx) => () => ctx.get(commandsCtx).call(nextCellOrAddRowCommand.key),
  },
})

export const TABLE_BUTTON_CLASS = 'kimeru-table-button'

/** A Lucide icon as markup. Crepe fills the table's icons; Lucide's are drawn with strokes. */
function icon(component: ComponentType<{ size?: number; style?: object }>) {
  return renderToStaticMarkup(
    createElement(component, {
      size: 20,
      style: { fill: 'none', stroke: 'var(--crepe-color-outline)' },
    }),
  )
}

function button(ctx: Ctx, label: string, svg: string, run: () => void) {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = TABLE_BUTTON_CLASS
  element.title = label
  element.setAttribute('aria-label', label)
  element.innerHTML = `<span class="milkdown-icon">${svg}</span>`
  // Crepe's own buttons act on pointerdown, before the click would move the selection.
  element.addEventListener('pointerdown', (event) => {
    const view = ctx.get(editorViewCtx)
    if (!view.editable) return
    event.preventDefault()
    event.stopPropagation()
    run()
    requestAnimationFrame(() => view.focus())
  })
  return element
}

/** Adds KimeruMD's buttons to the handle toolbars of every table in the editor that lacks them. */
function addButtons(ctx: Ctx, view: EditorView) {
  const commands = ctx.get(commandsCtx)
  const deleteTableButton = () =>
    button(ctx, 'Delete table', icon(Grid2x2X), () => commands.call(deleteTableCommand.key))
  for (const group of view.dom.querySelectorAll<HTMLElement>(
    '.milkdown-table-block .cell-handle > .button-group',
  )) {
    if (group.querySelector(`.${TABLE_BUTTON_CLASS}`)) continue
    const column = group.parentElement!.dataset.role === 'col-drag-handle'
    if (column) {
      // After right alignment, before Crepe's delete-column button.
      group.insertBefore(
        button(ctx, 'No alignment', icon(RemoveFormatting), () =>
          commands.call(setAlignCommand.key, null),
        ),
        group.lastElementChild,
      )
    }
    group.append(deleteTableButton())
  }
}

export const tableButtons = $prose(
  (ctx) =>
    new Plugin({
      view: (view) => {
        addButtons(ctx, view)
        return { update: (updated) => addButtons(ctx, updated) }
      },
    }),
)

/** Adds the table commands, keys and buttons. Call before the editor is created. */
export function addTableCommands(editor: Editor): Editor {
  return editor.use([deleteTableCommand, nextCellOrAddRowCommand, tableKeymap, tableButtons].flat())
}
