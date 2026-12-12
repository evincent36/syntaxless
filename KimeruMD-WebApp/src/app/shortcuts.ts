// The keyboard shortcut map (KIMP-017), shared by the menu, the tooltips and the help dialog. Each
// module defines its own shortcuts once (document-management the workspace's, document-editing the
// editor's, which its Milkdown keymaps are set from); this file adds the app shell's own and
// groups them for the help dialog.

import { keyLabel, type Shortcut } from '@/lib/shortcut'
import { editingShortcuts } from '@/modules/document-editing'
import { workspaceShortcuts } from '@/modules/document-management'

export const appShortcuts = {
  /** Help > Keyboard shortcuts (KIMP-017 DR-KS-03.1). */
  keyboardShortcuts: { keys: ['Mod-/'] },
  /** Focus the menu bar (KIMP-006 DR-MN-02.1). `Alt` on its own also does, handled separately. */
  focusMenuBar: { keys: ['F10'] },
} satisfies Record<string, Shortcut>

export const shortcuts = { ...workspaceShortcuts, ...editingShortcuts, ...appShortcuts }

export type ShortcutName = keyof typeof shortcuts

export interface ShortcutGroup {
  title: string
  entries: { name: string; keys: string[] }[]
}

/** A command and every key that runs it, as shown in the help dialog. */
function entry(name: string, shortcut: Shortcut, extraKeys: string[] = []) {
  return { name, keys: [...shortcut.keys.map(keyLabel), ...extraKeys] }
}

/** The help dialog's list, grouped as in KIMP-017 DR-KS-01.1. */
export const shortcutGroups: ShortcutGroup[] = [
  {
    title: 'File',
    entries: [
      entry('Save', shortcuts.save),
      entry('Save a copy', shortcuts.saveACopy),
      entry('Open folder', shortcuts.openFolder),
      entry('Quick open', shortcuts.quickOpen),
      entry('Close tab', shortcuts.closeTab),
      entry('New file', shortcuts.newFile),
      entry('New folder', shortcuts.newFolder),
      entry('Rename (in the explorer)', shortcuts.rename),
      entry('Delete (in the explorer)', shortcuts.delete),
    ],
  },
  {
    title: 'Edit',
    entries: [
      entry('Undo', shortcuts.undo),
      entry('Redo', shortcuts.redo),
      entry('Cut', shortcuts.cut),
      entry('Copy', shortcuts.copy),
      entry('Paste', shortcuts.paste),
      entry('Paste as plain text', shortcuts.pastePlainText),
      entry('Select all', shortcuts.selectAll),
      entry('Find', shortcuts.find),
      entry('Replace', shortcuts.replace),
      entry('Next match', shortcuts.findNext),
      entry('Previous match', shortcuts.findPrevious),
      entry('Replace all (in the find bar)', shortcuts.replaceAll),
    ],
  },
  {
    title: 'Inline',
    entries: [
      entry('Bold', shortcuts.bold),
      entry('Italic', shortcuts.italic),
      entry('Strikethrough', shortcuts.strikethrough),
      entry('Inline code', shortcuts.inlineCode),
      entry('Link', shortcuts.link),
    ],
  },
  {
    title: 'Blocks',
    entries: [
      entry('Paragraph', shortcuts.paragraph),
      entry('Heading 1', shortcuts.heading1),
      entry('Heading 2', shortcuts.heading2),
      entry('Heading 3', shortcuts.heading3),
      entry('Heading 4', shortcuts.heading4),
      entry('Heading 5', shortcuts.heading5),
      entry('Heading 6', shortcuts.heading6),
      entry('Blockquote', shortcuts.blockquote),
      entry('Bulleted list', shortcuts.bulletList),
      entry('Numbered list', shortcuts.orderedList),
      entry('Task list', shortcuts.taskList),
      entry('Code block', shortcuts.codeBlock),
      entry('Delete block', shortcuts.deleteBlock),
    ],
  },
  {
    title: 'View',
    entries: [
      entry('Show or hide the explorer', shortcuts.toggleExplorer),
      entry('Show or hide the outline', shortcuts.toggleOutline),
      entry('Next tab', shortcuts.nextTab),
      entry('Previous tab', shortcuts.previousTab),
      entry('Go back', shortcuts.goBack),
      entry('Go forward', shortcuts.goForward),
      entry('Focus the menu bar', shortcuts.focusMenuBar, ['Alt']),
    ],
  },
  {
    title: 'Help',
    entries: [entry('Keyboard shortcuts', shortcuts.keyboardShortcuts)],
  },
]
