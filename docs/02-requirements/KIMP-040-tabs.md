# KIMP-040 Open files in tabs

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031, KIMP-026, KIMP-039 · **Status:** Draft. Resolve the open questions with the user before implementing.

Several files can be open at once, each in a tab above the editor. Each tab keeps its own editor while it's open, so switching tabs keeps its undo history, cursor and scroll position. This replaces the one-file-at-a-time rule ([ADR-0007](../03-design/decisions/ADR-0007-open-files-in-tabs.md)).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TS-01 | Open files in tabs and switch between them |
| HLR-TS-02 | Preview a file in a reusable tab |
| HLR-TS-03 | Close tabs without losing edits |
| HLR-TS-04 | Keep every open tab saved and up to date |
| HLR-TS-05 | Restore the open tabs |

## Detailed and functional requirements

### HLR-TS-01: Open files in tabs and switch between them

- **DR-TS-01.1** A tab strip above the editor shows one tab per open file, with its name. The active tab's file is shown in the editor; the others keep their editors hidden, with their undo history, cursor and scroll position.
  - **FR-TS-001** Opening a file that already has a tab activates that tab instead of opening another.
  - **FR-TS-002** Quick open (KIMP-034), File > New file and File > Open file open a permanent tab (OQ-04).
  - **FR-TS-003** A tab shows a dot when it has unsaved edits, and a warning icon when it has a conflict or is read-only. Hovering shows the file's path.
  - **FR-TS-004** Tabs can be reordered by dragging.
- **DR-TS-01.2** The explorer highlights the active tab's file and expands its folders (as KIMP-025 DR-XP-02.2 does for the current file). The status bar, the conflict banner, the menu, the formatting toolbar and find (KIMP-032) all act on the active tab.
- **DR-TS-01.3** Next and previous tab are in the View menu and have shortcuts (OQ-01). The tab strip is usable from the keyboard: arrow keys move between tabs, Enter or Space activates one, and Delete closes it.
- **DR-TS-01.4** A newly opened tab starts at the top of its file. Switching back to a tab keeps its position.

### HLR-TS-02: Preview a file in a reusable tab

- **DR-TS-02.1** Clicking a file in the explorer, or settling on it with the arrow keys (KIMP-025 FR-XP-005), opens it in the preview tab, shown in italics. There is at most one preview tab: the next file previewed replaces it.
- **DR-TS-02.2** The preview tab becomes a permanent tab when its file is edited, when the file is double-clicked in the explorer, or when the tab is double-clicked.

### HLR-TS-03: Close tabs without losing edits

- **DR-TS-03.1** A tab closes from its close button, a middle-click, its context menu (Close, Close others, Close all; OQ-03) or File > Close tab and its shortcut (OQ-01).
- **DR-TS-03.2** Closing a tab saves its edits first (KIMP-031). If the save fails, or the tab has a conflict (KIMP-026), a dialog asks before closing, and nothing is written without the user's choice.
- **DR-TS-03.3** Closing the active tab activates the tab to its right, or to its left if it was the last. With no tabs left, the editor shows "Select a file in the explorer."
- **DR-TS-03.4** Closing the folder (File > Close folder) or opening another one saves and closes every tab.

### HLR-TS-04: Keep every open tab saved and up to date

- **DR-TS-04.1** Each tab autosaves after a pause in its own editing (KIMP-031). Switching away from a tab saves its edits.
- **DR-TS-04.2** The external-change check (KIMP-026) covers every open tab. An unedited tab that changed on disk reloads, keeping its position; an edited one gets a conflict, shown on its tab and in the banner when it's active.
- **DR-TS-04.3** Before the page closes, KimeruMD warns if any tab has unsaved edits, and saves edited tabs when the window loses focus or is hidden.
- **DR-TS-04.4** Renaming a file or folder (KIMP-033) keeps the affected tabs open under their new paths, without reloading them. Deleting one closes its tabs.

### HLR-TS-05: Restore the open tabs

- **DR-TS-05.1** Session restore (KIMP-039) reopens every tab in its order, which one was the preview tab, and the active tab. Each file is read from disk; a file that no longer exists is skipped.
- **DR-TS-05.2** A restored tab that isn't active opens its file the first time it's shown, so restoring many tabs stays quick.

## Changes to other features' requirements

These agreed requirements assume one file at a time. They are updated in the commits that build KIMP-040, with their tests:

| Requirement | Change |
|---|---|
| KIMP-002 DR-OP-02.1 | Opening a file opens or activates its tab, not "one file at a time" |
| KIMP-016 DR-UR-02.2, OQ-01 | Each tab keeps its undo history while it's open; closing the tab drops it |
| KIMP-024 DR-SE-02.3, OQ-02 | Only a newly opened tab starts at the top; an open tab keeps its position |
| KIMP-025 intro, DR-XP-01.1, HLR-XP-02, DR-XP-02.1, DR-XP-02.2 | A click or settling opens the preview tab; the tree highlights the active tab's file |
| KIMP-026 | Every open tab is checked; Close in the conflict banner closes the tab |
| KIMP-031 HLR-AS-02 | Each tab autosaves; the tab you leave or close is saved |
| KIMP-033 DR-MF-02.2, DR-MF-03.3 | Rename keeps the affected tabs open; delete closes them |
| KIMP-034 FR-QO-002, FR-QO-003 | The recent list leaves out the active tab's file; Enter opens or activates a permanent tab |
| KIMP-039 | Every tab is restored (DR-TS-05.1) |
| KIMP-035 (Draft) | Add an open question: how back and forward work with tabs |

## Out of scope

- Split views: two files side by side.
- Tabs for anything other than Markdown files.
- Keeping closed tabs' undo history, or reopening a closed tab.

## Open questions

- **OQ-01** Shortcuts. `Ctrl+W`, `Ctrl+Tab`, `Ctrl+Shift+Tab` and `Ctrl+PgUp`/`PgDn` are taken by Chrome and Edge for their own tabs, and pages can't override most of them. Proposed: `Alt+W` closes the tab, and `Alt+PgUp` and `Alt+PgDn` go to the previous and next tab, checked in Edge as KIMP-017 DR-KS-02.3 requires.
- **OQ-02** A limit on open tabs? Each tab keeps a whole editor in memory. Proposed: no limit for now.
- **OQ-03** Context menu items. Proposed: Close, Close others and Close all.
- **OQ-04** Which ways of opening give a permanent tab? Proposed: Quick open, New file and Open file give a permanent tab; following a link (KIMP-029, not built yet) uses the preview tab.
- **OQ-05** Opening a single file without a folder (File > Open file): can several such files be open in tabs at once, or does opening another replace it as today? Proposed: tabs work the same way.
