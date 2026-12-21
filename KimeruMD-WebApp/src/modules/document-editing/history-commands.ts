import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { $prose } from '@milkdown/kit/utils'

// Undo and redo (KIMP-016). The history itself, its typing groups and its shortcuts (`Ctrl+Z`,
// `Ctrl+Y`, `Ctrl+Shift+Z`) are Milkdown's history plugin, which Crepe includes. Kimeru-MarkDown only
// adds buttons for it (in the formatting toolbar, KIMP-007), so the commands are Milkdown's own.
export { redoCommand, undoCommand } from '@milkdown/kit/plugin/history'

/**
 * The browser keeps one undo list for the whole page. Once a field outside the editor (the
 * Properties block) has nothing left to undo, the browser's undo moves on to the editor, which
 * the history plugin would take as an undo of the body. Only the editor's own focus may undo
 * or redo the body (DR-UR-01.5).
 */
export const historyNeedsFocus = $prose(
  () =>
    new Plugin({
      key: new PluginKey('kimeru-history-needs-focus'),
      view: (view) => {
        const block = (event: Event) => {
          const { inputType } = event as InputEvent
          if (inputType !== 'historyUndo' && inputType !== 'historyRedo') return
          if (view.hasFocus()) return
          event.preventDefault()
          // Captured before the history plugin's own handler on the editor.
          event.stopImmediatePropagation()
        }
        view.dom.addEventListener('beforeinput', block, true)
        return { destroy: () => view.dom.removeEventListener('beforeinput', block, true) }
      },
    }),
)
