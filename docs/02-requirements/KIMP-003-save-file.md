# KIMP-003 Save and update Markdown documents

**Module:** Document Management · **Depends on:** KIMP-018, KIMP-026, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

Saving writes the current file back in place. Most saves are triggered by autosave (KIMP-031). This feature covers the save itself, the manual save, and how saves fail safely.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SV-01 | Write the current file back to disk safely |
| HLR-SV-02 | Save on demand |
| HLR-SV-03 | Show the save status |

## Detailed and functional requirements

### HLR-SV-01: Write the current file back to disk safely

- **DR-SV-01.1** A save writes only when there's something to write.
  - **FR-SV-001** If the generated Markdown is identical to the text last loaded or saved, nothing is written and the file's modified time doesn't change.
- **DR-SV-01.2** A save never overwrites someone else's change without asking.
  - **FR-SV-002** Before writing, check the file on disk against the copy last loaded or saved (KIMP-026). If it changed, don't write: follow the conflict flow in KIMP-026.
- **DR-SV-01.3** The saved text keeps the file's conventions.
  - **FR-SV-003** Line endings, the final newline, the encoding and any byte order mark are kept as they were in the loaded file (KIMP-028).
  - **FR-SV-004** After a successful save, the saved text and the new modified time become the "last saved" copy.
  - **FR-SV-006** Manual check (moved from KIMP-028 DR-MD-04.4): open this repo, save several docs without edits and confirm `git status` shows nothing, then edit them and confirm `git diff` shows only the edited blocks.
- **DR-SV-01.4** Failed saves keep the user's work.
  - **FR-SV-005** If a write fails (permission revoked, file locked, disk full), the edits stay in the editor, the status shows "Save failed" with the reason, and the next autosave or `Ctrl+S` retries.

### HLR-SV-02: Save on demand

- **DR-SV-02.1** `Ctrl+S` and File > Save save the current file at once.
  - **FR-SV-006** `Ctrl+S` never opens the browser's "Save page" dialog.

### HLR-SV-03: Show the save status

- **DR-SV-03.1** The status bar always shows the current file's save status.
  - **FR-SV-007** The states are "Saved", "Unsaved changes", "Saving…", "Save failed" and "Changed on disk".

## Out of scope

- Saving several files at once (only one file is open at a time).
- Version history or backups. Git covers this.

## Open questions

- **OQ-01** If permission to the folder is lost mid-session, should KimeruMD ask for it again automatically on the next save, or wait for the user?
