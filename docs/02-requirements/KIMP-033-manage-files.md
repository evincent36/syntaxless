# KIMP-033 Manage files and folders in the explorer

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Agreed

Reorganising docs means creating folders, renaming files and deleting old ones without leaving Kimeru-MarkDown.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MF-01 | Create folders |
| HLR-MF-02 | Rename files and folders |
| HLR-MF-03 | Delete files and folders |

## Detailed and functional requirements

### HLR-MF-01: Create folders

- **DR-MF-01.1** "New folder" is available from the explorer's context menu and header, and the `Alt+Shift+N` shortcut. The name is typed inline, and is validated like file names (KIMP-001 FR-CD-003).
- **DR-MF-01.2** A new empty folder stays visible in the explorer for the rest of the session, even though it contains no Markdown files (KIMP-025).

### HLR-MF-02: Rename files and folders

- **DR-MF-02.1** `F2` or "Rename" in the context menu edits the name inline. Enter confirms and Escape cancels.
  - **FR-MF-001** Renaming a Markdown file to a name without `.md` or `.markdown` asks for confirmation, because the file will disappear from the explorer.
  - **FR-MF-002** A name that already exists is rejected, and nothing changes.
- **DR-MF-02.2** Renaming a file, or a folder holding open files, autosaves their tabs first, and they stay open under their new paths without reloading (KIMP-040 DR-TS-04.4).
- **DR-MF-02.3** The rename uses the browser's move support (`handle.move()`) where it works, and otherwise copies the item and deletes the original.
  - **FR-MF-003** A folder that can't be moved is copied with everything in it (including non-Markdown files). The original is deleted only after the whole copy succeeds. If the copy fails, the original stays, and the message names the partial copy so the user can remove it.

### HLR-MF-03: Delete files and folders

- **DR-MF-03.1** `Delete` or "Delete" in the context menu asks for confirmation, naming the item and warning that the browser deletes permanently (no Recycle Bin). Files tracked by Git can be restored with Git.
- **DR-MF-03.2** Deleting a folder lists how many files it contains in the confirmation.
- **DR-MF-03.3** Deleting a file, or a folder holding open files, closes their tabs (KIMP-040 DR-TS-04.4), and focus moves to the next item in the tree.

## Out of scope

- Moving files by drag and drop: KIMP-042 (OQ-01).
- Updating links in other files when a file is renamed.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/manage-files.test.tsx` (the whole app, against an in-memory file system), `src/modules/document-management/manage-files.test.ts` (disk operations, with and without `move()`) and `tests/e2e/manage-files.spec.ts` (real Chromium file handles, where folders are copied because `move()` fails on them).

| Requirement | How |
|---|---|
| DR-MF-01.1 | `manage-files.test.tsx` "creates a folder from the header", "validates the name like file names, and starts with Alt+Shift+N"; `manage-files.spec.ts` "the context menu creates a folder" |
| DR-MF-01.2 | `manage-files.test.tsx` "…and keeps it while empty" (after a rescan); `manage-files.spec.ts` "…that stays while empty" |
| DR-MF-02.1 | `manage-files.test.tsx` "renames with F2 and Enter, and cancels with Escape", "renames from the context menu" |
| FR-MF-001 | `manage-files.test.tsx` "asks before a Markdown file loses its extension" (cancel and confirm) |
| FR-MF-002 | `manage-files.test.tsx` "rejects a name that exists, ignoring case, and changes nothing" |
| DR-MF-02.2 | `manage-files.test.tsx` "saves the current file first, and keeps it open under its new name", "renames the folder holding the current file", "notices a change another tool made just before the rename"; `manage-files.spec.ts` "F2 renames the current file, which stays open" |
| DR-MF-02.3 | `manage-files.test.ts` renaming with `move()` and by copy and delete (bytes kept exactly, case-only renames, folders when `move()` works only on files); `manage-files.spec.ts` "renames a folder with its non-Markdown files" |
| FR-MF-003 | `manage-files.test.ts` "keeps the original and reports the partial copy"; `manage-files.test.tsx` "reports a partial folder copy and keeps the original" |
| DR-MF-03.1 | `manage-files.test.tsx` "asks first, naming the file and warning there is no Recycle Bin"; `manage-files.spec.ts` "Delete asks…" |
| DR-MF-03.2 | `manage-files.test.tsx` "counts the files in a folder, and deletes it with them"; `manage-files.test.ts` "counts every file at any depth" |
| DR-MF-03.3 | `manage-files.test.tsx` "deleting the current file clears the editor and moves to the next item"; `manage-files.spec.ts` "…clears the editor". The cursor moves to the next item without opening it |

## Open questions

- **OQ-01 Decided (2026-12-09):** not in KIMP-033. Drag-and-drop moving is listed under future considerations in the project scope, as a possible feature of its own. It became KIMP-042 (2026-12-12).
