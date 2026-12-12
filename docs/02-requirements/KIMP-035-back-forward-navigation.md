# KIMP-035 Back and forward navigation

**Module:** Document Editing · **Depends on:** KIMP-029, KIMP-034 · **Status:** Draft. Resolve the open questions with the user before implementing.

Following links between docs (KIMP-029) is only half useful without a way back.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-NV-01 | Keep a navigation history for the session |
| HLR-NV-02 | Go back and forward |

## Detailed and functional requirements

### HLR-NV-01: Keep a navigation history for the session

- **DR-NV-01.1** Every change of current file adds a history entry: explorer selection, followed links (KIMP-029), Quick open (KIMP-034) and new files (KIMP-001).
  - **FR-NV-001** Each entry records the file and the cursor or scroll position, so going back returns to the same place.
  - **FR-NV-002** Arrow-key browsing in the explorer adds only the file the user settles on (KIMP-025 FR-XP-004).
- **DR-NV-01.2** History is kept in the browser's session history (History API), so the browser's own Back and Forward buttons and mouse side buttons work too.
- **DR-NV-01.3** History is cleared when another folder is opened, and isn't kept after the app is closed.

### HLR-NV-02: Go back and forward

- **DR-NV-02.1** `Alt+Left` goes back and `Alt+Right` goes forward, also from toolbar buttons and the View menu (Go back, Go forward).
- **DR-NV-02.2** Going back or forward autosaves the current file first, then loads the target (KIMP-031).
- **DR-NV-02.3** An entry for a file that no longer exists is skipped, with a brief notice.
- **DR-NV-02.4** Going back past the first entry doesn't leave KimeruMD.

## Out of scope

- A visible list of recent files (Quick open covers this).

## Open questions

- **OQ-01** How do Back and Forward work with tabs (KIMP-040)? One history for the whole window, moving between tabs and reopening closed files, or one history per tab, like a browser tab?
