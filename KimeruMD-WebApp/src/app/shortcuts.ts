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
  /** Collapse or show the explorer (KIMP-025 DR-XP-01.5). */
  toggleExplorer: { key: 'e', ctrl: true, shift: true, label: 'Ctrl+Shift+E' },
} satisfies Record<string, Shortcut>

export function matchesShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
  return (
    event.key.toLowerCase() === shortcut.key &&
    (event.ctrlKey || event.metaKey) === !!shortcut.ctrl &&
    event.shiftKey === !!shortcut.shift &&
    event.altKey === !!shortcut.alt
  )
}
