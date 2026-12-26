# KIMP-039 Session restore

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Agreed

Syntaxless comes back the way it was left: after the browser is refreshed, and after the tab or browser is closed and opened again. The user goes back to the same folder and file without picking them again.

This narrows the "nothing kept between sessions" rule (tech-stack.md, ADR-0005) for workspace state: see [ADR-0006](../03-design/decisions/ADR-0006-remember-workspace.md).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SR-01 | Remember the workspace |
| HLR-SR-02 | Restore it on refresh and on reopening |
| HLR-SR-03 | Never lose or overwrite content while restoring |
| HLR-SR-04 | Close the workspace |

## Detailed and functional requirements

### HLR-SR-01: Remember the workspace

- **DR-SR-01.1** Syntaxless remembers, as it changes:
  - the open folder (its directory handle), or the open single file (its file handle);
  - the open tabs, by their paths in the folder, in order, with which is the preview tab and which is active (KIMP-040 DR-TS-05.1). Of single files, only the active one (DR-TS-05.2);
  - the explorer: open or collapsed, its width and its expanded folders; and the outline panel: open or collapsed and its width (KIMP-030 DR-OL-03.2).
- **DR-SR-01.2** Only one workspace is remembered: the last one opened (OQ-04).
- **DR-SR-01.3** It isn't remembered: the cursor and scroll position, document text, unsaved edits, the explorer filter, Quick open's recent files, open dialogs, and undo history (OQ-02, OQ-03).
- **DR-SR-01.4** Handles are kept in IndexedDB, because they can't go in `localStorage`. The theme stays in `localStorage` (ADR-0005).

### HLR-SR-02: Restore it on refresh and on reopening

- **DR-SR-02.1** On start, if a workspace is remembered and the browser still grants access to it, Syntaxless opens it without asking: the folder, the explorer layout and the open tabs.
  - **FR-SR-001** A browser refresh (F5, `Ctrl+R`) restores the workspace in this way: the browser keeps access until the last Syntaxless tab is closed (OQ-07).
- **DR-SR-02.2** If the browser needs the user's permission again (usually after the browser was closed), the start screen offers "Reopen *name*" as its first action. One click asks for permission and restores the workspace. The browser requires that click: permission can't be asked for without one. In Chrome and Edge, that prompt offers "Allow on every visit", after which restores need no click (OQ-07).
  - **FR-SR-002** If permission is refused, the start screen stays as it is, and the remembered workspace is still offered next time.
- **DR-SR-02.3** If the remembered folder or file no longer exists or can't be read, the start screen is shown with a brief notice, and the workspace is forgotten.
- **DR-SR-02.4** A remembered tab whose file no longer exists is skipped. If none is left, the folder opens with no file selected.
- **DR-SR-02.5** Opening another folder or file replaces the remembered workspace. A file opened by upload (browsers without the File System Access API) has no handle, so nothing is remembered. The same goes for a folder opened read-only (KIMP-002 HLR-OP-04).
- **DR-SR-02.6** While Syntaxless checks for a remembered workspace on start, the start screen isn't shown, so it doesn't flash before a restore.

### HLR-SR-03: Never lose or overwrite content while restoring

- **DR-SR-03.1** A restored file is read from disk, never from a stored copy, so changes Claude Code made while Syntaxless was closed are shown.
- **DR-SR-03.2** Refreshing with unsaved edits keeps the current behaviour: the browser's "Leave site?" prompt (KIMP-031 DR-AS-02.3). Edits not saved before a refresh are lost, as they are today (OQ-03).
- **DR-SR-03.3** If storage can't be read or written, Syntaxless starts as it does today, from the start screen, and nothing fails.

### HLR-SR-04: Close the workspace

- **DR-SR-04.1** File > Close folder ("Close file" when a single file is open) saves pending edits, shows the start screen and forgets the remembered workspace. It has no shortcut: `Ctrl+W` closes the browser tab (OQ-05).
  - **FR-SR-003** If the pending edits can't be saved (a failed save or a conflict), the workspace stays open with a notice, as when switching files (KIMP-031 DR-AS-02.1).

## Out of scope

- A list of recent folders (OQ-04).
- Restoring the cursor and scroll position (OQ-02).
- Restoring more than one browser tab's workspace separately (OQ-06).

## Open questions

- **OQ-01 Decided (2026-12-11):** yes, recorded in [ADR-0006](../03-design/decisions/ADR-0006-remember-workspace.md).
- **OQ-02 Decided (2026-12-11):** the folder or file, the current file and the explorer layout. Not the cursor and scroll position, and not Quick open's recent files.
- **OQ-03 Decided (2026-12-11):** unsaved edits aren't kept. Autosave runs 1 second after typing stops and when the window is hidden, and the "Leave site?" prompt covers the rest.
- **OQ-04 Decided (2026-12-11):** only the last workspace.
- **OQ-05 Decided (2026-12-11):** add File > Close folder, which forgets the workspace (HLR-SR-04).
- **OQ-06 Decided (2026-12-11):** with two tabs on different folders, the last change wins. Acceptable for a personal tool.
- **OQ-07 Decided (2026-12-11):** per the [Chrome docs](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api), access lasts until the last tab of the origin is closed, so a refresh restores without a prompt. After that, `requestPermission()` on a stored handle needs a click, and Chrome 122+ offers "Allow on every visit" in that prompt. Syntaxless uses both: a silent restore when access is granted, the Reopen button otherwise.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/app/session-restore.test.tsx` (the whole app against an in-memory file system, with the IndexedDB store replaced by an in-memory record), `src/modules/document-management/session-store.test.ts` (the store failing quietly) and `tests/e2e/session-restore.spec.ts` (real Chromium: handles stored in IndexedDB and restored on a reload).

| Requirement | How |
|---|---|
| DR-SR-01.1 | `session-restore.test.tsx` "remembers the folder, the current file and the explorer layout as they change"; `session-restore.spec.ts` "a reload restores the folder, the current file and the explorer layout", "a reload keeps the explorer collapsed" |
| DR-SR-01.2, DR-SR-02.5 | `session-restore.test.tsx` "replaces the remembered workspace when another folder is opened". The uploaded-file case is in `persist()` in `workspace-context.tsx`, checked by reading the code: jsdom tests use file handles |
| DR-SR-01.3 | By design: `RememberedWorkspace` in `session-store.ts` has no text, cursor or filter fields, and its records are validated on load |
| DR-SR-01.4 | `session-restore.spec.ts` (every reload restores from IndexedDB) |
| DR-SR-02.1, FR-SR-001 | `session-restore.test.tsx` "reopens the folder, the current file and the explorer layout without asking", "restores a collapsed explorer", "reopens a single file on its own"; `session-restore.spec.ts` "a reload restores…" |
| DR-SR-02.2 | `session-restore.test.tsx` "offers Reopen when the browser needs permission again…"; `session-restore.spec.ts` "when the browser asks again, Reopen restores…" (permission answers simulated). The browser's real prompt is checked manually in Edge: open a real folder, close every Syntaxless tab, open Syntaxless again, click Reopen, and check the prompt offers "Allow on every visit"; after choosing it, reopening again restores without a click |
| FR-SR-002 | `session-restore.test.tsx` "keeps the start screen and the remembered workspace when permission is refused"; `session-restore.spec.ts` "a refused permission keeps…" |
| DR-SR-02.3 | `session-restore.test.tsx` "forgets a folder that no longer exists, with a notice" |
| DR-SR-02.4 | `session-restore.test.tsx` "opens the folder with no file when the current file is gone" |
| DR-SR-02.6 | `session-restore.test.tsx` "reopens the folder…" (no Open folder button while checking) |
| DR-SR-03.1 | `session-restore.test.tsx` "reads the restored file from disk…"; `session-restore.spec.ts` "a restored file shows changes made on disk…" |
| DR-SR-03.2 | Unchanged KIMP-031 behaviour: `autosave-and-changes.test.tsx` "asks before the tab closes only while edits are unsaved" |
| DR-SR-03.3 | `session-store.test.ts` "remembers nothing where IndexedDB doesn’t exist", "starts with nothing remembered, and never fails, when storage is blocked" |
| DR-SR-04.1 | `session-restore.test.tsx` "saves, shows the start screen and forgets the workspace", "is Close file for a single file, and disabled with nothing open"; `session-restore.spec.ts` "File > Close folder returns to the start screen, and a reload stays there"; `app-menu.test.tsx` "lists each menu’s items…" |
| FR-SR-003 | `session-restore.test.tsx` "stays open when the edits can’t be saved because the file changed on disk" |
