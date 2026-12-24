# KIMP-025 Explorer panel

**Module:** Document Management · **Depends on:** KIMP-002 · **Status:** Agreed

The explorer is the left panel showing the workspace's Markdown files as a tree. Its tree follows the file panel in the Claude Code desktop app, styled like Word's Navigation pane ([tree_view.png](tree_view.png)): a near-white pane, a bordered search box, square-cornered rows with a light-blue selected row, the Markdown mark as each file's icon, and amber folder icons (open while expanded), as Windows shows folders. Clicking a file, or settling on it with the arrow keys, opens it in the preview tab above the editor (KIMP-040); the tree highlights the active tab's file.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-XP-01 | Show the workspace's Markdown files as a tree |
| HLR-XP-02 | Open the focused file in the preview tab |
| HLR-XP-03 | Filter the tree |
| HLR-XP-04 | Keep the tree up to date |

## Detailed and functional requirements

### HLR-XP-01: Show the workspace's Markdown files as a tree

- **DR-XP-01.1** The panel header shows the active tab's file name (as in the screenshot), or the workspace name when no file is open.
- **DR-XP-01.2** Only Markdown files (`.md` and `.markdown`, any case) are shown. Other files are hidden.
  - **FR-XP-001** Dot-folders (for example `.claude/`, `.github/`) are shown when they contain Markdown files.
  - **FR-XP-002** `.git/` and `node_modules/` are never shown or scanned. `.gitignore` isn't read (OQ-02).
- **DR-XP-01.3** Folders that contain no Markdown files at any depth are hidden.
  - **FR-XP-003** When a folder is opened, the workspace is scanned in the background for Markdown files. Until the scan finishes, folders are shown and a subtle progress indicator appears in the panel header.
  - **FR-XP-004** Folders created in Kimeru-MarkDown (KIMP-033) stay visible for the session even while empty.
- **DR-XP-01.4** Folders are listed first, then files, each sorted alphabetically (case-insensitive). Folders have a chevron and expand or collapse on click.
- **DR-XP-01.5** The panel is on the left by default, can be resized by dragging its edge, and can be collapsed with a button in its header and `Ctrl+Shift+E` (and the View menu, once KIMP-006 adds it).

### HLR-XP-02: Open the focused file in the preview tab

- **DR-XP-02.1** Clicking a file, or moving to it with the arrow keys, autosaves the active tab (KIMP-031) and opens the file in the preview tab, or activates its tab if it has one (KIMP-040 DR-TS-02.1). Double-clicking opens it in a permanent tab.
  - **FR-XP-005** Moving quickly through the tree with the arrow keys loads only the file the user settles on (after about 150 ms), not every file passed over.
- **DR-XP-02.2** The active tab's file is highlighted, and its parent folders are expanded so it's visible.
- **DR-XP-02.3** The tree is fully usable from the keyboard: Up and Down move, Right expands or enters a folder, Left collapses or goes to the parent, Home and End jump, and typing a letter jumps to the next matching name.

### HLR-XP-03: Filter the tree

- **DR-XP-03.1** A filter box at the top of the panel ("Filter files") narrows the tree to files whose name or path contains the text, case-insensitive, and keeps their parent folders visible.
  - **FR-XP-006** Filtering covers the whole workspace, including folders that aren't expanded.
  - **FR-XP-007** Escape clears the filter, and Down moves from the filter box into the results.

### HLR-XP-04: Keep the tree up to date

- **DR-XP-04.1** Markdown files and folders created, deleted or renamed by other tools appear in the tree within a few seconds, as part of the change checks in KIMP-026.
- **DR-XP-04.2** Expanded folders and the current file stay as they were when the tree refreshes.

## Out of scope

- Git status badges (such as the `M` in the screenshot): a browser app can't read Git status.
- Creating folders, renaming and deleting: see KIMP-033.
- Searching file contents.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/workspace-tree.test.ts`, the component tests in `src/app/App.test.tsx` (against an in-memory file system, `src/test/fake-file-system.ts`) and `tests/e2e/workspace.spec.ts` (real Chromium file handles).

| Requirement | How |
|---|---|
| DR-XP-01.1 | `App.test.tsx` "shows the Markdown tree with the folder name in the header", "opens a clicked file" (header shows the file name) |
| DR-XP-01.2, FR-XP-001 | `workspace-tree.test.ts` "accepts .md and .markdown in any case", "shows only Markdown files, dot-folders that hold them" |
| FR-XP-002 | `workspace-tree.test.ts` "never shows .git or node_modules"; `App.test.tsx` tree contents |
| DR-XP-01.3, FR-XP-003 | `workspace-tree.test.ts` "no empty folders", "lists the top level before the scan". The progress spinner is checked manually: open a large repository and watch the header while it scans |
| FR-XP-004 | Delivered and tested with KIMP-033 DR-MF-01.2 (folders created in Kimeru-MarkDown) |
| DR-XP-01.4 | `workspace-tree.test.ts` sorting; `App.test.tsx` "expands and collapses folders on click" |
| DR-XP-01.5 | `App.test.tsx` "collapses and shows the explorer", "resizes the explorer from its edge". The View menu entry comes with KIMP-006 |
| DR-XP-02.1 | `App.test.tsx` "opens a clicked file", "saves the current file before switching"; `workspace.spec.ts` "switching files saves the edited file first". The timed autosave is KIMP-031 |
| FR-XP-005 | `App.test.tsx` "loads only the file the user settles on" |
| DR-XP-02.2 | `App.test.tsx` "expands the folders of the current file", "opens a clicked file, highlights it" |
| DR-XP-02.3 | `App.test.tsx` "moves with the keyboard"; `workspace-tree.test.ts` type-ahead |
| DR-XP-03.1, FR-XP-006, FR-XP-007 | `workspace-tree.test.ts` filtering; `App.test.tsx` "filters the whole tree", "moves from the filter box into the results" |
| HLR-XP-04 | Delivered and tested with KIMP-026 (DR-EC-04.2): the tree refreshes as part of its change checks |

## Open questions

- **OQ-01 Decided (2026-12-09):** hide non-Markdown files in the explorer.
- **OQ-02 Decided (2026-12-09):** the fixed list (`.git`, `node_modules`) is enough; `.gitignore` isn't read.
- **OQ-03 Decided (2026-12-09):** rename, delete and new folder are wanted; added as KIMP-033.
