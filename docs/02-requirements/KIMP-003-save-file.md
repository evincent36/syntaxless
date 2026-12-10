# KIMP-003 Save and update Markdown documents

**Module:** Document Management · **Depends on:** KIMP-018, KIMP-026, KIMP-028 · **Status:** Agreed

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
  - **FR-SV-008** Manual check (moved from KIMP-028 DR-MD-04.4): open this repo, save several docs without edits and confirm `git status` shows nothing, then edit them and confirm `git diff` shows only the edited blocks.
- **DR-SV-01.4** Failed saves keep the user's work.
  - **FR-SV-005** If a write fails (permission revoked, file locked, disk full), the edits stay in the editor, the status shows "Save failed" with the reason, and the next autosave or `Ctrl+S` retries.
  - **FR-SV-009** If access to the folder or file is lost, the status shows "Save failed: access needed" with a **Grant access** button. `Ctrl+S` and File > Save also ask for access again. Autosave never asks, because browsers only show the prompt right after a click or key press (OQ-01).

### HLR-SV-02: Save on demand

- **DR-SV-02.1** `Ctrl+S` and File > Save save the current file at once.
  - **FR-SV-006** `Ctrl+S` never opens the browser's "Save page" dialog.

### HLR-SV-03: Show the save status

- **DR-SV-03.1** The status bar always shows the current file's save status.
  - **FR-SV-007** The states are "Saved", "Unsaved changes", "Saving…", "Save failed" and "Changed on disk".

## Out of scope

- Saving several files at once (only one file is open at a time).
- Version history or backups. Git covers this.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/document-management/save-file.test.ts`, the component tests in `src/app/App.test.tsx` and `tests/e2e/workspace.spec.ts` (real Chromium file handles).

| Requirement | How |
|---|---|
| FR-SV-001 | `save-file.test.ts` "writes nothing when the text is unchanged"; `App.test.tsx` "writes nothing when nothing changed"; `workspace.spec.ts` "saving without edits writes nothing" |
| FR-SV-002 | `save-file.test.ts` "does not write when another tool changed the file", "writes when the file was only touched"; `App.test.tsx` "does not overwrite a file another tool changed"; `workspace.spec.ts` "does not overwrite a file changed on disk". The conflict choices come with KIMP-026: until then the status shows "Changed on disk" and nothing is written |
| FR-SV-003 | `save-file.test.ts` CRLF and byte order mark; `workspace.spec.ts` "Ctrl+S saves an edit and changes only the edited line" (a CRLF file) |
| FR-SV-004 | `save-file.test.ts` "returns the new saved copy" |
| FR-SV-008 | `workspace.spec.ts` "this repository's Markdown files": every tracked `.md` file in the repo, saved without edits, stays byte-identical with its modified time, and edits to `CLAUDE.md`, the project scope and the frontend rules change only the edited block. The `git status` and `git diff` check on the real folder is manual, as described above |
| FR-SV-005 | `save-file.test.ts` "reports a failed write", "reports a deleted file"; `App.test.tsx` "keeps the edits when a write fails" |
| FR-SV-009 | `save-file.test.ts` "needs access without asking"; `App.test.tsx` "asks for access again on Ctrl+S", "does not ask for access when saving before a switch" |
| DR-SV-02.1, FR-SV-006 | `App.test.tsx` "Ctrl+S saves at once without the browser dialog". File > Save comes with KIMP-006 |
| DR-SV-03.1, FR-SV-007 | `App.test.tsx` checks Saved, Unsaved changes, Save failed, Changed on disk and Read-only, and "shows Unsaved changes only while the text differs". "Saving…" shows too briefly to assert; it's checked manually on a slow disk |

## Open questions

- **OQ-01 Decided (2026-12-09):** ask again on `Ctrl+S` or the **Grant access** button, never from autosave (FR-SV-009).
