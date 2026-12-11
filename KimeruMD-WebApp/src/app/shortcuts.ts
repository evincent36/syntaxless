// Keyboard shortcut map, shared by the menu and toolbar.

export interface Shortcut {
  key: string
  ctrl?: boolean
  shift?: boolean
  alt?: boolean
  label: string
}

export const shortcuts = {
  /** Save the current file at once (KIMP-003 DR-SV-02.1). */
  save: { key: 's', ctrl: true, label: 'Ctrl+S' },
  /** Write the current file's Markdown to a new file (KIMP-004 DR-EX-01.1). */
  saveACopy: { key: 's', ctrl: true, shift: true, label: 'Ctrl+Shift+S' },
  /** Collapse or show the explorer (KIMP-025 DR-XP-01.5). */
  toggleExplorer: { key: 'e', ctrl: true, shift: true, label: 'Ctrl+Shift+E' },
  /** New file: browsers reserve Ctrl+N (KIMP-001 DR-CD-01.1, OQ-01). */
  newFile: { key: 'n', alt: true, label: 'Alt+N' },
  /** New folder (KIMP-033 DR-MF-01.1). */
  newFolder: { key: 'n', alt: true, shift: true, label: 'Alt+Shift+N' },
  /** Find and open a workspace file by name (KIMP-034 DR-QO-01.1). */
  quickOpen: { key: 'p', ctrl: true, label: 'Ctrl+P' },
} satisfies Record<string, Shortcut>

export function matchesShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
  return (
    event.key.toLowerCase() === shortcut.key &&
    (event.ctrlKey || event.metaKey) === !!shortcut.ctrl &&
    event.shiftKey === !!shortcut.shift &&
    event.altKey === !!shortcut.alt
  )
}
