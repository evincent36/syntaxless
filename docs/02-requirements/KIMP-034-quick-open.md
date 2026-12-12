# KIMP-034 Quick open

**Module:** Document Management · **Depends on:** KIMP-025 · **Status:** Agreed

A keyboard-driven file search, like VS Code's `Ctrl+P`, for jumping to a file by name in a large repository.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-QO-01 | Find and open a workspace file by name |

## Detailed and functional requirements

### HLR-QO-01: Find and open a workspace file by name

- **DR-QO-01.1** `Ctrl+P` (and File > Quick open) opens a search dialog over all Markdown files in the workspace, using the same file list as the explorer (KIMP-025). It needs an open folder: with none, `Ctrl+P` does nothing, and the browser's Print dialog doesn't open. The File menu item is added with the menu (KIMP-006 FR-MN-001).
  - **FR-QO-001** Matching is fuzzy on the file name and path (for example `techst` finds `docs/03-design/architecture/tech-stack.md`). Matched characters are highlighted, and each result shows its folder path.
  - **FR-QO-002** When the search box is empty, the files opened this session are listed first, most recent first, leaving out the active tab's file, so `Ctrl+P` then Enter goes back to the previous file. Every other workspace file follows, sorted by path.
- **DR-QO-01.2** Arrow keys move through the results, Enter opens the file and Escape closes the dialog.
  - **FR-QO-003** Opening a file autosaves the active tab (KIMP-031), opens the chosen file in a permanent tab or activates its tab (KIMP-040 FR-TS-002), and focuses it in the explorer.
- **DR-QO-01.3** Results appear within 100 ms in a workspace of 2,000 Markdown files.

## Out of scope

- Searching file contents (see KIMP-032 OQ-01).
- Command palette actions (`>` commands). See OQ-01.
- Folders as results: only Markdown files are listed.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/quick-open-match.test.ts` (matching and ordering), `src/app/quick-open.test.tsx` (the whole app, against an in-memory file system) and `tests/e2e/quick-open.spec.ts` (real Chromium file handles and keyboard).

| Requirement | How |
|---|---|
| DR-QO-01.1 | `quick-open.test.tsx` "Ctrl+P opens a search over every Markdown file in the workspace", "does nothing without an open folder, and still prevents Print". The File menu item comes with KIMP-006 |
| FR-QO-001 | `quick-open-match.test.ts` `matchPath` and `searchPaths`; `quick-open.test.tsx` "matches fuzzily, highlights the matched characters and shows the folder"; `quick-open.spec.ts` (the highlighted `tech` and `st`) |
| FR-QO-002 | `quick-open-match.test.ts` `emptyQueryPaths`; `quick-open.test.tsx` "lists files opened this session first…"; `quick-open.spec.ts` (Ctrl+P, Enter goes back) |
| DR-QO-01.2 | `quick-open.test.tsx` "arrow keys move through the results, wrapping around", "Escape closes the dialog…", "a click opens the file"; `quick-open.spec.ts` "Escape closes Quick open and keeps the current file" |
| FR-QO-003 | `quick-open.test.tsx` "Enter opens the file, makes it current and focuses it in the explorer", "autosaves the current file before opening the chosen one"; `quick-open.spec.ts` (autosave, current file, explorer focus) |
| DR-QO-01.3 | `quick-open-match.test.ts` "searches 2,000 files well within 100 ms" (matching only); `quick-open.spec.ts` "results stay fast in a workspace of 2,000 files" (key to list update, under 200 ms on the dev server). Checked manually against the production build on 2026-12-10, by running that spec against `vite preview`: opening took 20–46 ms and each key 2–60 ms. The list draws only the rows in view, so its cost doesn't grow with the number of files |

## Open questions

- **OQ-01 Decided (2026-12-10):** no. Quick open finds files only.
