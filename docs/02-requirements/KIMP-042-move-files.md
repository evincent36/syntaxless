# KIMP-042 Move files and folders by drag and drop

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-033, KIMP-035, KIMP-040 · **Status:** Agreed

Reorganising a `docs/` tree means moving files between folders. KIMP-033 can create, rename and delete, but a move needed a rename trick or another tool. This feature moves files and folders by dragging them in the explorer (KIMP-033 OQ-01).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MV-01 | Drag a file or folder onto a folder in the explorer to move it there |
| HLR-MV-02 | Move it on disk safely, keeping open files open |

## Detailed and functional requirements

### HLR-MV-01: Drag a file or folder onto a folder

- **DR-MV-01.1** A file or folder row can be dragged. Dropping it on a folder row moves it into that folder. Dropping it on a file row moves it into that file's folder. Dropping it on the empty part of the tree, below the rows, moves it to the top of the workspace.
  - **FR-MV-001** While dragging, the folder the item would move into is highlighted (the top of the workspace highlights the whole tree). A drop that would change nothing or is impossible isn't offered: no highlight, and the pointer shows it can't drop. That covers the item's own folder, the item itself, and a folder inside the item being dragged.
  - **FR-MV-002** Holding a drag over a collapsed folder for 700 ms expands it, so a deeper folder can be reached.
  - **FR-MV-003** Only rows dragged within the explorer can be dropped. Files dragged in from outside the browser, and text dragged from the editor, are ignored.
- **DR-MV-01.2** A drop asks for confirmation first (OQ-02): "Move notes.md into docs?", with Move and Cancel. The workspace's top is named by the workspace folder's name. The message says that links in the moved files, and links to them from other files, aren't updated (OQ-01). For a folder, it also says how many files are in it.
- **DR-MV-01.3** If the target folder already has an item with the same name, ignoring case, nothing moves and a message says so (OQ-03, like KIMP-033 FR-MF-002). Nothing is ever overwritten.

### HLR-MV-02: Move it on disk safely

- **DR-MV-02.1** Moving a file, or a folder holding open files, autosaves their tabs first. They stay open under their new paths without reloading, and their editors keep their undo history (as renaming does, KIMP-033 DR-MF-02.2, KIMP-040 DR-TS-04.4). If a tab can't be saved, or has a conflict, nothing moves and a message says why.
- **DR-MV-02.2** Back and forward history (KIMP-035), the recent files (KIMP-034), the expanded folders and the empty folders kept for the session (KIMP-033 DR-MF-01.2) follow the move.
- **DR-MV-02.3** The move uses the browser's `handle.move(folder)` where it works, and otherwise copies the item into the target folder and then deletes the original. Bytes are copied unchanged.
  - **FR-MV-004** A folder that can't be moved is copied with everything in it, including non-Markdown files. The original is deleted only after the whole copy succeeds. If the copy fails, the original stays, and the message names the partial copy (as KIMP-033 FR-MF-003).
- **DR-MV-02.4** Afterwards the moved item is selected in the tree, with its new folder expanded.

## Out of scope

- Updating links in the moved files or in other files (OQ-01).
- Moving with the keyboard, such as Cut and Paste or a "Move to…" command (OQ-04).
- Moving several items at once; the explorer selects one item.
- Copying by drag (`Ctrl` + drag), and dropping files from outside the browser into the workspace.

## Verification

The explorer uses the browser's HTML drag and drop, as the tab strip does (KIMP-040 FR-TS-004), so no library is added. Kimeru-MarkDown adds the following:

- **`document-management/explorer.tsx`:** draggable rows; the drop target (a folder, a file's folder, or the top); the highlight; expanding a folder held under the drag; and the confirmation. A row puts only its own data type on the drag (`EXPLORER_DRAG_TYPE`), so the tree ignores other drags, and the editor ignores a row.
- **`document-management/workspace-tree.ts`:** `canMoveInto`, the rule for which drops are allowed (FR-MV-001).
- **`document-management/manage-files.ts`:** `moveEntry`. Renaming and moving share one step: the browser's `move()` (`move(newName)` or `move(folder, newName)`), falling back to copying and then deleting.
- **`document-management/workspace-context.tsx`:** `moveItem`. It shares with `renameItem` the autosave before the move (`saveTabsWithin`) and the tabs, history, recent files and kept folders following the item (`followMove`).
- **`document-management/explorer-editing.tsx`:** the move confirmation's text.

How it behaves:

- In Chromium 159 (checked 2026-12-12), `move(folder)` moves a file. Folder handles have no `move()`, so a folder is copied and then deleted, as for a rename (see tech-stack.md's known risks).
- After a move, the keyboard focus is in the tree, on the moved item, as after a rename.

Tests are in `KimeruMD-WebApp/`:

- `src/modules/document-management/manage-files.test.ts`: disk operations, with full, file-only and no `move()` support.
- `src/app/move-files.test.tsx`: the whole app, against an in-memory file system, with drag events fired on the rows.
- `tests/e2e/move-files.spec.ts`: real Chromium drag and drop, with real file handles in the private file system.

| Requirement | How |
|---|---|
| DR-MV-01.1 | `move-files.test.tsx` "a file dropped on a folder asks first…", "a drop on a file row moves into that file's folder; on the empty tree, to the top"; `move-files.spec.ts` "a file dragged onto a folder moves there…", "…a drop on the empty tree goes to the top" |
| FR-MV-001 | `move-files.test.tsx` "highlights the folder a drop moves into, or the whole tree for the top", "refuses its own folder, itself and a folder inside it"; `move-files.spec.ts` (the highlight while held over a folder). Look checked by eye in a Chromium screenshot (2026-12-12): the target folder's row is shaded with a ring |
| FR-MV-002 | `move-files.test.tsx` "holding a drag over a collapsed folder expands it" (not before 400 ms, by 700 ms); `move-files.spec.ts` "holding over a collapsed folder expands it…" |
| FR-MV-003 | `move-files.test.tsx` "ignores files dragged in from outside the browser and text from the editor" (and a row's drag carries only its own type); `move-files.spec.ts` "a row dropped in the editor inserts nothing…" |
| DR-MV-01.2 | `move-files.test.tsx` "a file dropped on a folder asks first…" (title and links warning), "a folder asks with its file count…", "cancelling moves nothing"; dialog checked by eye in a Chromium screenshot (2026-12-12) |
| DR-MV-01.3 | `move-files.test.tsx` "refuses a name already in the target folder, ignoring case, and overwrites nothing" |
| DR-MV-02.1 | `move-files.test.tsx` "saves an open file first, and keeps it open under its new path", "moves the folder holding the open file by copying when move() fails"; `move-files.spec.ts` "a file dragged onto a folder moves there, unchanged, and stays open". A tab that can't be saved stops the move through the same code as renaming (`saveTabsWithin`), tested in `manage-files.test.tsx` |
| DR-MV-02.2 | `move-files.test.tsx` "back and forward history follows the move"; the moved folder's expanded state in "a file dropped on a folder…". Recent files and kept folders follow through the code renaming uses (`followMove`) |
| DR-MV-02.3, FR-MV-004 | `manage-files.test.ts` "moving into another folder" (files down and up, folders with non-Markdown files, each with full, file-only and no `move()`; partial copy; lost access); `move-files.test.tsx` "reports a partial folder copy and keeps the original"; `move-files.spec.ts` "a folder dragged onto another moves with its non-Markdown files" |
| DR-MV-02.4 | `move-files.test.tsx` "a file dropped on a folder asks first…" (selected, folder expanded) |

## Open questions

- **OQ-01 Decided (2026-12-12):** links aren't updated. The files' bytes move unchanged, so the move shows in Git as a rename. The confirmation warns that links aren't updated.
- **OQ-02 Decided (2026-12-12):** every drop asks for confirmation, because a move can't be undone in Kimeru-MarkDown and drags are easy to make by accident.
- **OQ-03 Decided (2026-12-12):** a name already used in the target folder refuses the move.
- **OQ-04 Decided (2026-12-12):** dragging only. A keyboard way to move items may come later.
