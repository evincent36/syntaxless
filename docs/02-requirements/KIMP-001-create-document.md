# KIMP-001 Create new Markdown documents

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Agreed

Creating a file is mostly done inside the open workspace, such as adding a new doc under `docs/` or a new rule under `.claude/rules/`. Only one file is open at a time and files autosave, so a new document gets a name and a location before any editing starts.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-CD-01 | Create a new Markdown file in the workspace |
| HLR-CD-02 | Create a new Markdown file when no folder is open |

## Detailed and functional requirements

### HLR-CD-01: Create a new Markdown file in the workspace

- **DR-CD-01.1** The user can start a new file from the File menu, the explorer (context menu or a "New file" button) and the `Alt+N` shortcut. The File menu entry comes with KIMP-006, which builds the menu.
  - **FR-CD-001** The new file goes in the folder selected in the explorer, or the folder containing the selected file, or the workspace root if nothing is selected.
  - **FR-CD-002** The user types the file name inline in the explorer tree. `.md` is added if no extension is given. A name with another extension, such as `notes.txt`, is rejected with an inline message, because the file wouldn't appear in the explorer.
- **DR-CD-01.2** Creating the file validates the name before writing.
  - **FR-CD-003** An empty name, characters invalid on Windows (`\ / : * ? " < > |`) or an existing name is rejected with an inline message, and nothing is written.
  - **FR-CD-004** Escape cancels without creating anything.
- **DR-CD-01.3** The new file opens straight away.
  - **FR-CD-005** The file is created empty (0 bytes), appears in the explorer, gets focus there and opens in the editor with the cursor in the first line. Autosaving the previous file follows KIMP-031.

### HLR-CD-02: Create a new Markdown file when no folder is open

- **DR-CD-02.1** With no workspace, "New file" asks where to save it before editing starts.
  - **FR-CD-006** The browser's save dialog opens with a suggested name of `untitled.md`. Cancelling creates nothing.
  - **FR-CD-007** After saving, the file opens in the editor and autosaves like any other file. The explorer stays empty until a folder is opened.

## Out of scope

- Templates for new files (for example a starter `CLAUDE.md` or rules file with frontmatter). See OQ-03.
- Creating folders: see KIMP-033.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/manage-files.test.tsx` (the whole app, against an in-memory file system), `src/modules/document-management/manage-files.test.ts` (names and disk operations) and `tests/e2e/manage-files.spec.ts` (real Chromium file handles).

| Requirement | How |
|---|---|
| DR-CD-01.1 | `manage-files.test.tsx` "goes in the selected file’s folder" (explorer button), "starts from the context menu", "starts from the empty part of the tree", "starts with Alt+N, opening a collapsed explorer"; `manage-files.spec.ts` "Alt+N creates a file". The File menu entry comes with KIMP-006 |
| FR-CD-001 | `manage-files.test.tsx` "goes in the selected file’s folder", "goes in the selected folder, or the root when nothing is selected", "starts from the context menu, in the folder that was right-clicked" |
| FR-CD-002 | `manage-files.test.tsx` "with .md added"; `manage-files.test.ts` "adds .md only when there is no extension" |
| FR-CD-003 | `manage-files.test.tsx` "rejects bad and taken names inline, and writes nothing"; `manage-files.test.ts` "rejects empty names…", "finds a taken name ignoring case" |
| FR-CD-004 | `manage-files.test.tsx` "cancels with Escape" |
| FR-CD-005 | `manage-files.test.tsx` "…empty, and opens" (0 bytes, current in the tree, cursor in the editor), "autosaves the previous file first", "leaves an untouched new file empty when switching away"; `manage-files.spec.ts` "typing in it autosaves" |
| FR-CD-006 | `manage-files.test.tsx` "asks where to save it, suggesting untitled.md", "cancelling creates nothing" |
| FR-CD-007 | `manage-files.test.tsx` "…then opens it" (saved state, explorer stays empty). Autosave is the same code as for any file with a handle (KIMP-031 tests). The real save dialog is checked manually: with no folder open, press Alt+N, save, type, and check the file on disk |

## Open questions

- **OQ-01 Decided (2026-12-09):** `Alt+N`, because browsers reserve `Ctrl+N` in a normal tab.
- **OQ-02 Decided (2026-12-09):** yes; added as KIMP-033.
- **OQ-03 Decided (2026-12-09):** not now. New files are empty; templates are listed under future considerations in the project scope.
