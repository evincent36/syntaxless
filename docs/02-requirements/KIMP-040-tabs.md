# KIMP-040 Open files in tabs

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031, KIMP-026, KIMP-039 · **Status:** Agreed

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
- **DR-TS-01.3** Next and previous tab are in the View menu, with `Alt+PgDn` and `Alt+PgUp` (OQ-01). The tab strip is usable from the keyboard: arrow keys move between tabs, Enter or Space activates one, and Delete closes it.
- **DR-TS-01.4** A newly opened tab starts at the top of its file. Switching back to a tab keeps its position.

### HLR-TS-02: Preview a file in a reusable tab

- **DR-TS-02.1** Clicking a file in the explorer, or settling on it with the arrow keys (KIMP-025 FR-XP-005), opens it in the preview tab, shown in italics. There is at most one preview tab: the next file previewed replaces it.
- **DR-TS-02.2** The preview tab becomes a permanent tab when its file is edited, when the file is double-clicked in the explorer, or when the tab is double-clicked.

### HLR-TS-03: Close tabs without losing edits

- **DR-TS-03.1** A tab closes from its close button, a middle-click, its context menu (Close, Close others, Close all; OQ-03) or File > Close tab and `Alt+W` (OQ-01).
- **DR-TS-03.2** Closing a tab saves its edits first (KIMP-031). If the save fails, or the tab has a conflict (KIMP-026), a dialog asks before closing, and nothing is written without the user's choice.
- **DR-TS-03.3** Closing the active tab activates the tab to its right, or to its left if it was the last. With no tabs left, the editor shows "Select a file in the explorer."
- **DR-TS-03.4** Closing the folder (File > Close folder) or opening another one saves and closes every tab.

### HLR-TS-04: Keep every open tab saved and up to date

- **DR-TS-04.1** Each tab autosaves after a pause in its own editing (KIMP-031). Switching away from a tab saves its edits.
- **DR-TS-04.2** The external-change check (KIMP-026) covers every open tab. An unedited tab that changed on disk reloads, keeping its position; an edited one gets a conflict, shown on its tab and in the banner when it's active.
- **DR-TS-04.3** Before the page closes, Kimeru-MarkDown warns if any tab has unsaved edits, and saves edited tabs when the window loses focus or is hidden.
- **DR-TS-04.4** Renaming a file or folder (KIMP-033) keeps the affected tabs open under their new paths, without reloading them. Deleting one closes its tabs.

### HLR-TS-05: Restore the open tabs

- **DR-TS-05.1** Session restore (KIMP-039) reopens every tab in its order, which one was the preview tab, and the active tab. Each file is read from disk; a file that no longer exists is skipped.
- **DR-TS-05.2** Single files opened without a folder (File > Open file) open in tabs too (OQ-05). Each needs its own permission, so only the active one is restored.
- **DR-TS-05.3** A restored tab that isn't active opens its file the first time it's shown, so restoring many tabs stays quick.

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

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/tabs.test.tsx` and `src/app/session-restore.test.tsx` (the whole app, against an in-memory file system), and `tests/e2e/tabs.spec.ts` and `tests/e2e/undo-redo.spec.ts` (real Chromium).

| Requirement | How |
|---|---|
| DR-TS-01.1 | `tabs.test.tsx` "keeps each tab’s editor while it’s open, hidden when not active"; `tabs.spec.ts` "switching tabs keeps each tab’s scroll and cursor…"; `undo-redo.spec.ts` "each tab keeps its history while open…" |
| FR-TS-001 | `tabs.test.tsx` "opening a file that has a tab activates it", "files opened without a folder open in tabs of their own, once each" |
| FR-TS-002 | `tabs.test.tsx` "Quick open gives a permanent tab", "New file gives a permanent tab", "files opened without a folder…" (Open file) |
| FR-TS-003 | `tabs.test.tsx` "shows a dot while edits are unsaved, and the path on hover", "shows a warning icon on a read-only tab"; the conflict icon in "reloads an unedited tab that changed on disk, and gives an edited one a conflict" |
| FR-TS-004 | `tabs.test.tsx` "reorders tabs by dragging"; `tabs.spec.ts` "a tab drags to a new place" |
| DR-TS-01.2 | `tabs.test.tsx` "the explorer and the status bar follow the active tab"; the menu, toolbar and find act on the active editor through one handle in `App.tsx`, covered by the existing menu, toolbar and find tests |
| DR-TS-01.3 | `tabs.test.tsx` "Alt+PgDn and Alt+PgUp go to the next and previous tab…", "the tab strip works from the keyboard…"; `tabs.spec.ts` "Alt+PgDn, Alt+PgUp and Alt+W work the tabs, not the browser"; `app-menu.test.tsx` "lists each menu’s items…". Edge's own shortcuts are checked manually (OQ-01, KIMP-017 DR-KS-02.3): in Edge, with three tabs open and the cursor in the editor, `Alt+PgDn` and `Alt+PgUp` switch Kimeru-MarkDown's tabs and `Alt+W` closes one, while the browser's tabs and menus don't react |
| DR-TS-01.4 | `tabs.test.tsx` "a newly opened tab starts at the top; an open tab keeps its scroll"; `tabs.spec.ts` "switching tabs keeps…" |
| DR-TS-02.1 | `tabs.test.tsx` "a click opens the file in one reusable preview tab, in italics", "settling on a file with the arrow keys previews it too" |
| DR-TS-02.2 | `tabs.test.tsx` "becomes permanent when its file is edited", "becomes permanent on a double-click in the explorer or on the tab" |
| DR-TS-03.1 | `tabs.test.tsx` "closes from the close button, a middle-click and Alt+W", "File > Close tab closes the active tab", "the context menu has Close, Close others and Close all" |
| DR-TS-03.2 | `tabs.test.tsx` "saves a tab’s edits before closing it", "asks before closing a tab whose save fails…", "asks before closing a tab with a conflict"; `tabs.spec.ts` "each tab autosaves; closing a tab saves it first" |
| DR-TS-03.3 | `tabs.test.tsx` "activates the tab to the right, or the left for the last one…"; `tabs.spec.ts` "Alt+PgDn, Alt+PgUp and Alt+W…" |
| DR-TS-03.4 | `tabs.test.tsx` "opening another folder saves and closes every tab"; `session-restore.test.tsx` "saves, shows the start screen and forgets the workspace" (Close folder) |
| DR-TS-04.1 | `tabs.test.tsx` "switching away from a tab saves its edits", "each tab autosaves after a pause in its own editing" |
| DR-TS-04.2 | `tabs.test.tsx` "reloads an unedited tab that changed on disk, and gives an edited one a conflict"; `App.test.tsx` "does not overwrite a file another tool changed, and keeps it open"; `autosave-and-changes.test.tsx` "keeps the file open in its tab until the user chooses" |
| DR-TS-04.3 | `tabs.test.tsx` "warns before the page closes if any tab has unsaved edits, and saves them on blur" |
| DR-TS-04.4 | `tabs.test.tsx` "renaming a folder keeps its tabs open under their new paths, without reloading", "deleting a file closes its tab"; the KIMP-033 tests |
| DR-TS-05.1 | `session-restore.test.tsx` "remembers every tab in order…", "reopens every tab in order and the active one…", "skips a tab whose file was deleted…", "reads a record from before tabs as one tab"; `tabs.spec.ts` "a reload brings back every tab, the preview tab and the active one" |
| DR-TS-05.2 | `tabs.test.tsx` "files opened without a folder open in tabs of their own, once each"; `session-restore.test.tsx` "of single files opened without a folder, remembers only the active one" |
| DR-TS-05.3 | `session-restore.test.tsx` "reopens every tab… reading only the active file…"; `tabs.spec.ts` "a reload brings back every tab…" (one panel until another tab is shown) |

## Out of scope

- Split views: two files side by side.
- Tabs for anything other than Markdown files.
- Keeping closed tabs' undo history, or reopening a closed tab.

## Open questions

- **OQ-01 Decided (2026-12-11):** `Alt+W` closes the tab, and `Alt+PgUp` and `Alt+PgDn` go to the previous and next tab. `Ctrl+W`, `Ctrl+Tab` and `Ctrl+PgUp`/`PgDn` belong to the browser. The keys are checked in Edge (KIMP-017 DR-KS-02.3).
- **OQ-02 Decided (2026-12-11):** no limit on open tabs, for now.
- **OQ-03 Decided (2026-12-11):** the tab's context menu has Close, Close others and Close all.
- **OQ-04 Decided (2026-12-11):** Quick open, New file and Open file give a permanent tab; following a link (KIMP-029) uses the preview tab.
- **OQ-05 Decided (2026-12-11):** single files opened without a folder open in tabs too. Only the active one is restored, because each file needs its own permission.
