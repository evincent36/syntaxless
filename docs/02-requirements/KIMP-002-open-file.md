# KIMP-002 Open and load existing Markdown files

**Module:** Document Management · **Depends on:** KIMP-019, KIMP-025 · **Status:** Agreed

The main way in is to open a repository folder, which becomes the workspace, and then pick files in the explorer. Opening a single file is the fallback, and the only option in browsers without folder access.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-OP-01 | Open a folder as the workspace |
| HLR-OP-02 | Load a file into the editor |
| HLR-OP-03 | Open a single file without a folder |
| HLR-OP-04 | Open a folder read-only |

## Detailed and functional requirements

### HLR-OP-01: Open a folder as the workspace

- **DR-OP-01.1** "Open folder" is available from the File menu, the empty explorer and the start screen.
  - **FR-OP-001** It uses the browser's folder picker and asks for read and write permission. If permission is refused, nothing changes and a message explains why it's needed.
  - **FR-OP-002** Opening a folder replaces the current workspace. The current file is autosaved first (KIMP-031).
  - **FR-OP-003** The browser tab title shows the folder name.
- **DR-OP-01.2** When no folder is open, the app shows a start screen.
  - **FR-OP-004** The start screen offers "Open folder" and "Open file", with a note that folder access needs Edge or Chrome. When a remembered workspace needs permission again, "Reopen *name*" comes first (KIMP-039 DR-SR-02.2).

### HLR-OP-02: Load a file into the editor

- **DR-OP-02.1** Selecting a Markdown file in the explorer loads it into the editor, in the preview tab, or activates its tab if it has one (KIMP-040).
  - **FR-OP-005** The file is read as UTF-8, parsed (KIMP-019) and shown with the cursor at the start of the file.
  - **FR-OP-006** Syntaxless keeps the text and modified time as loaded, for autosave (KIMP-031) and change detection (KIMP-026).
  - **FR-OP-007** The status bar shows the file's path relative to the workspace root.
- **DR-OP-02.2** Problems loading a file never lose data or lock up the app.
  - **FR-OP-008** If the file can't be read (deleted, or permission revoked), show a message and keep the previous file open.
  - **FR-OP-009** A file over 1 MB shows a warning before loading, with "Open anyway" and "Cancel". Cancel keeps the previous file open.
  - **FR-OP-010** A file that isn't valid UTF-8 opens read-only, with a warning that it can't be saved (KIMP-019 DR-PR-02.2).

### HLR-OP-03: Open a single file without a folder

- **DR-OP-03.1** "Open file" opens one `.md` file through the browser's file picker.
  - **FR-OP-011** The picker filters on `.md` and `.markdown`.
  - **FR-OP-012** In Edge and Chrome the file can be saved back in place. In other browsers it opens read-and-download only: changes are kept through "Save a copy" (KIMP-004), and autosave is off.

### HLR-OP-04: Open a folder read-only

Edge and Chrome refuse to open some folders, including every dot-folder directly in the home folder (`~/.claude`, `~/.copilot`), with "can't open this folder because it contains system files". See [ADR-0009](../03-design/decisions/ADR-0009-read-only-folders.md).

- **DR-OP-04.1** "Open read-only folder" is available from the File menu and the start screen, which says when to use it. Syntaxless can't offer it by itself after a refusal: the browser reports a refused folder as a cancelled picker.
  - **FR-OP-013** It uses the browser's folder upload picker. Nothing leaves the computer. The folder becomes the workspace, with the explorer, tabs, Quick open, links, images and outline working as usual.
  - **FR-OP-014** Only Markdown files and images are kept. Syntaxless never reads the folder's other files, such as credentials and logs.
  - **FR-OP-015** Nothing in the folder can be edited, created, renamed, moved or deleted, and the explorer and status bar say it's read-only. "Save a copy" (KIMP-004) still works, to a folder the browser allows.
  - **FR-OP-016** The files are as they were when the folder was opened. When an open file changes on disk, the status bar says to open the folder again. A changed file that isn't open yet can't be opened, with a message saying the same.

## Out of scope

- A list of recent folders or files (no session state; see the project scope).
- Opening files by drag and drop (OQ-03).

## Verification

Tests are in `KimeruMD-WebApp/`: the component tests in `src/app/App.test.tsx` (against an in-memory file system) and `tests/e2e/` (real Chromium file handles).

| Requirement | How |
|---|---|
| DR-OP-01.1 | `App.test.tsx` start screen and empty explorer tests; "saves the current file before replacing the workspace" uses the explorer header's **Open another folder** button. The File menu entry comes with KIMP-006 |
| FR-OP-001 | `App.test.tsx` "shows the Markdown tree" (picker asked for `readwrite`), "changes nothing when the picker is cancelled", "explains why permission is needed" |
| FR-OP-002 | `App.test.tsx` "saves the current file before replacing the workspace" |
| FR-OP-003 | `App.test.tsx` and `workspace.spec.ts` check the tab title |
| DR-OP-01.2, FR-OP-004 | `App.test.tsx` "offers Open folder and Open file"; `smoke.spec.ts` |
| DR-OP-02.1, FR-OP-005 | `App.test.tsx` "loads the file with its frontmatter"; `workspace.spec.ts` "shows the Markdown tree and opens a file". The cursor starting at the beginning is checked manually: open a file, press Tab into the editor and type |
| FR-OP-006 | `document-management/save-file.test.ts` (every save compares with the saved copy) |
| FR-OP-007 | `App.test.tsx` "shows the path relative to the workspace root" |
| FR-OP-008 | `App.test.tsx` "keeps the previous file open when a file can no longer be read" |
| FR-OP-009 | `App.test.tsx` "warns before loading a file over 1 MB" |
| FR-OP-010 | `App.test.tsx` "opens a file that is not valid UTF-8 read-only" |
| FR-OP-011, FR-OP-012 | `App.test.tsx` "opens a picked file with the Markdown filter and saves it in place", "falls back to an upload". "Save a copy" in other browsers: `save-a-copy.test.tsx` "keeps the changes to an uploaded file…" (KIMP-004) |
| DR-OP-04.1, FR-OP-013 | `read-only-folder.test.tsx` "shows only its Markdown files…", "changes nothing when the picker is cancelled"; `read-only-folder.spec.ts` (a real dot-folder through Chromium's file chooser, from the start screen and the menu). Playwright answers the picker itself, so choosing `~/.claude` in the browser's own dialog is checked manually |
| FR-OP-014 | `read-only-folder.test.tsx` "shows only its Markdown files, and never reads the others" |
| FR-OP-015 | `read-only-folder.test.tsx` "opens a file that can’t be edited", "offers no way to create, rename, delete or move", "saves a copy elsewhere"; `read-only-folder.test.ts` "refuse every write" |
| FR-OP-016 | `read-only-folder.test.tsx` "says when a file has changed…"; `read-only-folder.spec.ts` |

## Open questions

- **OQ-01 Decided (2026-12-09):** non-Markdown files are hidden in the explorer (KIMP-025), so only Markdown files can be opened.
- **OQ-02 Decided (2026-12-09):** warn before loading a file over 1 MB.
- **OQ-03 Decided (2026-12-09):** no; drag and drop stays out of scope.
