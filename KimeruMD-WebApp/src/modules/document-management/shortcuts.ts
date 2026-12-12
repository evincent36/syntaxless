import type { Shortcut } from '@/lib/shortcut'

// The workspace's shortcuts, part of the shortcut map (KIMP-017 DR-KS-01.1). The app shell handles
// the file shortcuts; the explorer handles Rename and Delete while it has focus.
export const workspaceShortcuts = {
  /** Save the current file at once (KIMP-003 DR-SV-02.1). */
  save: { keys: ['Mod-s'] },
  /** Write the current file's Markdown to a new file (KIMP-004 DR-EX-01.1). */
  saveACopy: { keys: ['Mod-Shift-s'] },
  /** KIMP-002; never the browser's Open file dialog (KIMP-017 DR-KS-02.1). */
  openFolder: { keys: ['Mod-o'] },
  /** Find and open a workspace file by name (KIMP-034 DR-QO-01.1). */
  quickOpen: { keys: ['Mod-p'] },
  /** New file: browsers reserve Ctrl+N (KIMP-001 DR-CD-01.1, OQ-01). */
  newFile: { keys: ['Alt-n'] },
  /** New folder (KIMP-033 DR-MF-01.1). */
  newFolder: { keys: ['Alt-Shift-n'] },
  /** Rename the explorer's selected item (KIMP-033 DR-MF-02.1). */
  rename: { keys: ['F2'] },
  /** Delete the explorer's selected item (KIMP-033 DR-MF-03.1). */
  delete: { keys: ['Delete'] },
  /** Close the active tab: the browser keeps Ctrl+W (KIMP-040 DR-TS-03.1, OQ-01). */
  closeTab: { keys: ['Alt-w'] },
  /** The next tab: the browser keeps Ctrl+Tab and Ctrl+PgDn (KIMP-040 DR-TS-01.3, OQ-01). */
  nextTab: { keys: ['Alt-PageDown'] },
  /** The previous tab (KIMP-040 DR-TS-01.3, OQ-01). */
  previousTab: { keys: ['Alt-PageUp'] },
  /** Back to the previous file in the session's history (KIMP-035 DR-NV-02.1). */
  goBack: { keys: ['Alt-ArrowLeft'] },
  /** Forward again (KIMP-035 DR-NV-02.1). */
  goForward: { keys: ['Alt-ArrowRight'] },
  /** Collapse or show the explorer (KIMP-025 DR-XP-01.5). */
  toggleExplorer: { keys: ['Mod-Shift-e'] },
} satisfies Record<string, Shortcut>
