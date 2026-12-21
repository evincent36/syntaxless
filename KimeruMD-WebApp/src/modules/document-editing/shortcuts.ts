import type { Editor } from '@milkdown/kit/core'
import { historyKeymap } from '@milkdown/kit/plugin/history'
import {
  blockquoteKeymap,
  codeBlockKeymap,
  emphasisKeymap,
  headingKeymap,
  inlineCodeKeymap,
  paragraphKeymap,
  strongKeymap,
} from '@milkdown/kit/preset/commonmark'
import { strikethroughKeymap } from '@milkdown/kit/preset/gfm'
import type { Shortcut } from '@/lib/shortcut'

// The editor's shortcuts, part of the shortcut map (KIMP-017 DR-KS-01.1). Each is defined here
// once: Milkdown's keymaps and Kimeru-MarkDown's own editor keymaps are set from it (DR-KS-01.2), and the
// menu, the toolbars' tooltips and the help dialog show it.
export const editingShortcuts = {
  undo: { keys: ['Mod-z'] },
  redo: { keys: ['Mod-y', 'Mod-Shift-z'] },
  // Cut, Copy, Paste, Paste as plain text and Select all are the browser's and ProseMirror's own
  // keys; they are listed so the menu and help dialog can show them.
  cut: { keys: ['Mod-x'] },
  copy: { keys: ['Mod-c'] },
  paste: { keys: ['Mod-v'] },
  pastePlainText: { keys: ['Mod-Shift-v'] },
  selectAll: { keys: ['Mod-a'] },
  /** Find and replace (KIMP-032), handled by the app shell so they work outside the editor too. */
  find: { keys: ['Mod-f'] },
  replace: { keys: ['Mod-h'] },
  findNext: { keys: ['F3'] },
  findPrevious: { keys: ['Shift-F3'] },
  /** In the find bar's replace field. */
  replaceAll: { keys: ['Mod-Alt-Enter'] },
  bold: { keys: ['Mod-b'] },
  italic: { keys: ['Mod-i'] },
  /** Milkdown's default (KIMP-009 OQ-02). */
  strikethrough: { keys: ['Mod-Alt-x'] },
  inlineCode: { keys: ['Mod-e'] },
  link: { keys: ['Mod-k'] },
  paragraph: { keys: ['Mod-Alt-0'] },
  heading1: { keys: ['Mod-Alt-1'] },
  heading2: { keys: ['Mod-Alt-2'] },
  heading3: { keys: ['Mod-Alt-3'] },
  heading4: { keys: ['Mod-Alt-4'] },
  heading5: { keys: ['Mod-Alt-5'] },
  heading6: { keys: ['Mod-Alt-6'] },
  /** Milkdown's default; wraps only (KIMP-015 OQ-02). */
  blockquote: { keys: ['Mod-Shift-b'] },
  bulletList: { keys: ['Mod-Shift-8'] },
  orderedList: { keys: ['Mod-Shift-7'] },
  taskList: { keys: ['Mod-Shift-9'] },
  codeBlock: { keys: ['Mod-Alt-c'] },
  /**
   * Delete block (KIMP-041), VS Code's "Delete line". Inside a code block's source, CodeMirror's own
   * Mod-Shift-k deletes the line instead.
   */
  deleteBlock: { keys: ['Mod-Shift-k'] },
  /** Show or hide the outline, handled by the app shell (KIMP-030 DR-OL-03.1, OQ-02). */
  toggleOutline: { keys: ['Alt-Shift-o'] },
} satisfies Record<string, Shortcut>

export type EditingShortcut = keyof typeof editingShortcuts

const keys = (name: EditingShortcut) => [...editingShortcuts[name].keys]

/** Sets Milkdown's own keymaps from the shortcut map. Call before the editor is created. */
export function configureShortcuts(editor: Editor): Editor {
  return editor.config((ctx) => {
    ctx.update(historyKeymap.key, (prev) => ({
      ...prev,
      Undo: { ...prev.Undo, shortcuts: keys('undo') },
      Redo: { ...prev.Redo, shortcuts: keys('redo') },
    }))
    ctx.update(strongKeymap.key, (prev) => ({
      ...prev,
      ToggleBold: { ...prev.ToggleBold, shortcuts: keys('bold') },
    }))
    ctx.update(emphasisKeymap.key, (prev) => ({
      ...prev,
      ToggleEmphasis: { ...prev.ToggleEmphasis, shortcuts: keys('italic') },
    }))
    ctx.update(strikethroughKeymap.key, (prev) => ({
      ...prev,
      ToggleStrikethrough: { ...prev.ToggleStrikethrough, shortcuts: keys('strikethrough') },
    }))
    ctx.update(inlineCodeKeymap.key, (prev) => ({
      ...prev,
      ToggleInlineCode: { ...prev.ToggleInlineCode, shortcuts: keys('inlineCode') },
    }))
    ctx.update(paragraphKeymap.key, (prev) => ({
      ...prev,
      TurnIntoText: { ...prev.TurnIntoText, shortcuts: keys('paragraph') },
    }))
    ctx.update(headingKeymap.key, (prev) => ({
      ...prev,
      TurnIntoH1: { ...prev.TurnIntoH1, shortcuts: keys('heading1') },
      TurnIntoH2: { ...prev.TurnIntoH2, shortcuts: keys('heading2') },
      TurnIntoH3: { ...prev.TurnIntoH3, shortcuts: keys('heading3') },
      TurnIntoH4: { ...prev.TurnIntoH4, shortcuts: keys('heading4') },
      TurnIntoH5: { ...prev.TurnIntoH5, shortcuts: keys('heading5') },
      TurnIntoH6: { ...prev.TurnIntoH6, shortcuts: keys('heading6') },
    }))
    ctx.update(blockquoteKeymap.key, (prev) => ({
      ...prev,
      WrapInBlockquote: { ...prev.WrapInBlockquote, shortcuts: keys('blockquote') },
    }))
    ctx.update(codeBlockKeymap.key, (prev) => ({
      ...prev,
      CreateCodeBlock: { ...prev.CreateCodeBlock, shortcuts: keys('codeBlock') },
    }))
  })
}
