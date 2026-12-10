# KIMP-026 Detect files changed on disk by other tools

**Module:** Document Management · **Depends on:** KIMP-002, KIMP-003 · **Status:** Draft. Resolve the open questions with the user before implementing.

Claude Code edits the same files KimeruMD has open. KimeruMD must notice, show the new content when that's safe, and never silently overwrite the other tool's work. Browsers have no reliable file-watching API, so KimeruMD checks files itself.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-EC-01 | Detect external changes to the current file |
| HLR-EC-02 | Reload when there's no conflict |
| HLR-EC-03 | Resolve conflicts without losing either side |
| HLR-EC-04 | Handle deleted and renamed files |

## Detailed and functional requirements

### HLR-EC-01: Detect external changes to the current file

- **DR-EC-01.1** KimeruMD checks the current file's modified time against the copy it last loaded or saved.
  - **FR-EC-001** Checks run every 2 seconds while the window is visible, when the window regains focus, and before every save. See OQ-01.
  - **FR-EC-002** If the modified time changed, the content is compared too, so touching a file without changing it isn't treated as a change.
- **DR-EC-01.2** Checks don't run while the window is hidden, to save resources.

### HLR-EC-02: Reload when there's no conflict

- **DR-EC-02.1** If the file changed on disk and the user has no unsaved edits, KimeruMD reloads it automatically.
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

- A side-by-side diff or merge view. See OQ-02.
- Watching files other than the current one for content changes (only the tree structure is refreshed).

## Open questions

- **OQ-01** Is a 2-second check interval right? Shorter catches Claude Code's edits sooner, longer uses less CPU on large trees.
- **OQ-02** Would a simple diff view of "mine vs. disk" be worth adding to the conflict banner later?
