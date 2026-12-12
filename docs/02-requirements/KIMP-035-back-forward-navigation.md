# KIMP-035 Back and forward navigation

**Module:** Document Editing · **Depends on:** KIMP-029, KIMP-034 · **Status:** Agreed

Following links between docs (KIMP-029) is only half useful without a way back. There is one history for the whole window, not one per tab (OQ-01): going back switches to the file's tab, or reopens the file if its tab was closed (KIMP-040).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-NV-01 | Keep a navigation history for the session |
| HLR-NV-02 | Go back and forward |

## Detailed and functional requirements

### HLR-NV-01: Keep a navigation history for the session

- **DR-NV-01.1** Every change of the active tab's file adds a history entry: explorer selection, followed links (KIMP-029), Quick open (KIMP-034), new files (KIMP-001) and switching tabs (KIMP-040).
  - **FR-NV-001** Each entry records the file and the cursor and scroll position it was left at, so going back returns to the same place.
  - **FR-NV-002** Arrow-key browsing in the explorer, and cycling tabs with `Alt+PgDn` and `Alt+PgUp`, add only the file the user settles on (KIMP-025 FR-XP-005, OQ-02).
  - **FR-NV-003** Closing a tab doesn't remove its entries. Renaming a file or folder (KIMP-033) updates its entries' paths.
- **DR-NV-01.2** History is kept in the browser's session history (History API), so the browser's own Back and Forward buttons and mouse side buttons work too.
- **DR-NV-01.3** History is cleared when another folder is opened, and isn't kept after the app is closed or reloaded: the browser's entries from before then do nothing.

### HLR-NV-02: Go back and forward

- **DR-NV-02.1** `Alt+Left` goes back and `Alt+Right` goes forward, also from Back and Forward buttons at the left end of the formatting toolbar (OQ-04) and the View menu (Go back, Go forward).
- **DR-NV-02.2** Going back or forward autosaves the active tab first (KIMP-031), then activates the target file's tab, or opens the file in the preview tab if it has none (KIMP-040). Either way the entry's position is restored.
- **DR-NV-02.3** An entry for a file that no longer exists is skipped, with a brief notice.
- **DR-NV-02.4** KimeruMD's Back (`Alt+Left`, the button and the menu) is disabled at the first entry, so it never leaves KimeruMD. The browser's own Back button can still leave the page from there (OQ-03).

## Out of scope

- A visible list of recent files (Quick open covers this).

## Open questions

- **OQ-01 Decided (2026-12-11):** one history for the whole window, as in VS Code, not one per tab. The browser's History API (DR-NV-01.2) gives the page a single history, so the browser's buttons can drive only one; followed links share the preview tab with explorer clicks (KIMP-040 OQ-04), so a per-tab history would mix them; and a window-wide history can reopen a closed file at its position, which KIMP-024 DR-SE-02.3 leaves to Back and Forward. The cost: there's no "back within this tab only", so with several tabs open, going back may switch tabs.
- **OQ-02 Decided (2026-12-11):** cycling tabs with `Alt+PgDn` and `Alt+PgUp` adds only the tab the user settles on, as arrow-key browsing in the explorer does (FR-NV-002). Clicking a tab adds one entry.
- **OQ-03 Decided (2026-12-11):** a page can't reliably stop the browser's own Back button from leaving it: browsers skip history entries a page adds without a click. So only KimeruMD's own Back stops at the first entry. Leaving loses nothing: autosave has saved the tabs and session restore (KIMP-039) reopens them.
- **OQ-04 Decided (2026-12-11):** the Back and Forward buttons go at the left end of the formatting toolbar, before Undo and Redo.
