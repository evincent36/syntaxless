# KIMP-026 Detect files changed on disk by other tools

**Module:** Document Management · **Depends on:** KIMP-002, KIMP-003 · **Status:** Agreed

With tabs (KIMP-040), every open tab is checked: an unedited tab reloads and an edited one gets a conflict, shown on its tab and in the banner when it's active (DR-TS-04.2). **Close** in the banner of a deleted file closes its tab.

Claude Code edits the same files Kimeru-MarkDown has open. Kimeru-MarkDown must notice, show the new content when that's safe, and never silently overwrite the other tool's work. Browsers have no reliable file-watching API, so Kimeru-MarkDown checks files itself.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-EC-01 | Detect external changes to the current file |
| HLR-EC-02 | Reload when there's no conflict |
| HLR-EC-03 | Resolve conflicts without losing either side |
| HLR-EC-04 | Handle deleted and renamed files |

## Detailed and functional requirements

### HLR-EC-01: Detect external changes to the current file

- **DR-EC-01.1** Kimeru-MarkDown checks the current file's modified time against the copy it last loaded or saved.
  - **FR-EC-001** Checks run every 2 seconds while the window is visible, when the window regains focus, and before every save (OQ-01). The explorer tree is rescanned on the same schedule (DR-EC-04.2).
  - **FR-EC-002** If the modified time changed, the content is compared too, so touching a file without changing it isn't treated as a change.
- **DR-EC-01.2** Checks don't run while the window is hidden, to save resources.

### HLR-EC-02: Reload when there's no conflict

- **DR-EC-02.1** If the file changed on disk and the user has no unsaved edits, Kimeru-MarkDown reloads it automatically.
  - **FR-EC-003** The cursor stays in the same block where possible and the scroll position is kept.
  - **FR-EC-004** A brief notice in the status bar says "Reloaded: changed on disk".
  - **FR-EC-005** The reload clears undo history (KIMP-016) and doesn't trigger autosave (KIMP-020).

### HLR-EC-03: Resolve conflicts without losing either side

- **DR-EC-03.1** If the file changed on disk and the user also has unsaved edits, autosave stops for that file and the status shows "Changed on disk".
- **DR-EC-03.2** A banner above the editor offers:
  - **FR-EC-006** **Reload from disk:** discard my unsaved edits and load the file as it is on disk.
  - **FR-EC-007** **Keep mine:** overwrite the file with my version.
  - **FR-EC-008** **Save mine as a copy:** write my version to a new file next to the original (for example `name.kimeru-conflict.md`) and reload the original from disk.
- **DR-EC-03.3** Nothing is written until the user chooses. Switching to another file while in conflict asks the same question first.

### HLR-EC-04: Handle deleted and renamed files

- **DR-EC-04.1** If the current file is deleted or renamed on disk, the editor keeps its content and shows a banner: "This file no longer exists" with **Save again** (recreate it at the same path) and **Close**.
- **DR-EC-04.2** The explorer reflects created, deleted and renamed files within a few seconds, keeping expanded folders and the current file as they were (KIMP-025 HLR-XP-04, delivered here).

## Out of scope

- A side-by-side diff or merge view (OQ-02). A copy saved with **Save mine as a copy** can be compared with Git or another tool.
- Watching files other than the current one for content changes (only the tree structure is refreshed).

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/save-file.test.ts`, the component tests in `src/app/autosave-and-changes.test.tsx` (against an in-memory file system) and `tests/e2e/autosave-and-changes.spec.ts` (real Chromium file handles).

| Requirement | How |
|---|---|
| DR-EC-01.1, FR-EC-001 | `autosave-and-changes.test.tsx` "reloads a file with no unsaved edits" (the 2-second check), "checks at once when the window regains focus"; `save-file.test.ts` (the check before every save) |
| FR-EC-002 | `autosave-and-changes.test.tsx` "treats a touched file as unchanged"; `save-file.test.ts` "writes when the file was only touched" |
| DR-EC-01.2 | `autosave-and-changes.test.tsx` "does not check while the window is hidden" |
| DR-EC-02.1, FR-EC-004 | `autosave-and-changes.test.tsx` "reloads a file with no unsaved edits, with a note" |
| FR-EC-003 | `autosave-and-changes.spec.ts` "reloads a file changed on disk, keeping the cursor block, scroll and focus" |
| FR-EC-005 | `autosave-and-changes.test.tsx` (no write after a reload); `autosave-and-changes.spec.ts` (undo doesn't bring back the old text) |
| DR-EC-03.1, DR-EC-03.2 | `autosave-and-changes.test.tsx` "stops autosave and asks when both sides changed"; `autosave-and-changes.spec.ts` "asks when both sides changed" |
| FR-EC-006 | `autosave-and-changes.test.tsx` "Reload from disk discards my edits" |
| FR-EC-007 | `autosave-and-changes.test.tsx` "Keep mine overwrites the file"; `autosave-and-changes.spec.ts`; `save-file.test.ts` "overwrites a file changed on disk only when forced" |
| FR-EC-008 | `autosave-and-changes.test.tsx` "Save mine as a copy", "numbers a second conflict copy". A file opened on its own (no folder) offers only Reload and Keep mine |
| DR-EC-03.3 | `autosave-and-changes.test.tsx` "keeps the file open until the user chooses" |
| DR-EC-04.1 | `autosave-and-changes.test.tsx` "keeps a deleted file in the editor and can save it again", "closes a deleted file"; `save-file.test.ts` "reports a deleted file as missing" |
| DR-EC-04.2 | `autosave-and-changes.test.tsx` "shows files and folders other tools create or delete, keeping the tree as it was"; `autosave-and-changes.spec.ts` "shows files created by other tools" |

## Open questions

- **OQ-01 Decided (2026-12-09):** every 2 seconds while the window is visible.
- **OQ-02 Decided (2026-12-09):** not now; may be revisited later.
