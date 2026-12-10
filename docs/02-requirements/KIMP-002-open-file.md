# KIMP-002 Open and load existing Markdown files

**Module:** Document Management · **Depends on:** KIMP-019, KIMP-025 · **Status:** Draft. Resolve the open questions with the user before implementing.

The main way in is to open a repository folder, which becomes the workspace, and then pick files in the explorer. Opening a single file is the fallback, and the only option in browsers without folder access.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-OP-01 | Open a folder as the workspace |
| HLR-OP-02 | Load a file into the editor |
| HLR-OP-03 | Open a single file without a folder |

## Detailed and functional requirements

### HLR-OP-01: Open a folder as the workspace

- **DR-OP-01.1** "Open folder" is available from the File menu, the empty explorer and the start screen.
  - **FR-OP-001** It uses the browser's folder picker and asks for read and write permission. If permission is refused, nothing changes and a message explains why it's needed.
  - **FR-OP-002** Opening a folder replaces the current workspace. The current file is autosaved first (KIMP-031).
  - **FR-OP-003** The browser tab title shows the folder name.
- **DR-OP-01.2** When no folder is open, the app shows a start screen.
  - **FR-OP-004** The start screen offers "Open folder" and "Open file", with a note that folder access needs Edge or Chrome.

### HLR-OP-02: Load a file into the editor

- **DR-OP-02.1** Selecting a Markdown file in the explorer loads it into the editor (one file at a time).
  - **FR-OP-005** The file is read as UTF-8, parsed (KIMP-019) and shown with the cursor at the start of the file.
  - **FR-OP-006** KimeruMD keeps the text and modified time as loaded, for autosave (KIMP-031) and change detection (KIMP-026).
  - **FR-OP-007** The status bar shows the file's path relative to the workspace root.
- **DR-OP-02.2** Problems loading a file never lose data or lock up the app.
  - **FR-OP-008** If the file can't be read (deleted, or permission revoked), show a message and keep the previous file open.
  - **FR-OP-009** A file over 1 MB shows a warning before loading. See OQ-02.
  - **FR-OP-010** A file that isn't valid UTF-8 opens read-only, with a warning that it can't be saved (KIMP-019 DR-PR-02.2).

### HLR-OP-03: Open a single file without a folder

- **DR-OP-03.1** "Open file" opens one `.md` file through the browser's file picker.
  - **FR-OP-010** The picker filters on `.md` and `.markdown`.
  - **FR-OP-011** In Edge and Chrome the file can be saved back in place. In other browsers it opens read-and-download only: changes are kept through "Save a copy" (KIMP-004), and autosave is off.

## Out of scope

- A list of recent folders or files (no session state; see the project scope).
- Opening files by drag and drop. See OQ-03.

## Open questions

- **OQ-01 Decided (2026-12-09):** non-Markdown files are hidden in the explorer (KIMP-025), so only Markdown files can be opened.
- **OQ-02** What file size should trigger the warning, if any? Repository docs are usually small.
- **OQ-03** Should dragging a file or folder onto the window open it?
