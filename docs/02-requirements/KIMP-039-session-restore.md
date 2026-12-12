# KIMP-039 Session restore

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Agreed

KimeruMD comes back the way it was left: after the browser is refreshed, and after the tab or browser is closed and opened again. The user goes back to the same folder and file without picking them again.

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

- **DR-SR-01.1** KimeruMD remembers, as it changes:
  - the open folder (its directory handle), or the open single file (its file handle);
  - the current file, by its path in the folder;
  - the explorer: open or collapsed, its width and its expanded folders.
- **DR-SR-01.2** Only one workspace is remembered: the last one opened (OQ-04).
- **DR-SR-01.3** It isn't remembered: the cursor and scroll position, document text, unsaved edits, the explorer filter, Quick open's recent files, open dialogs, and undo history (OQ-02, OQ-03).
- **DR-SR-01.4** Handles are kept in IndexedDB, because they can't go in `localStorage`. The theme stays in `localStorage` (ADR-0005).

### HLR-SR-02: Restore it on refresh and on reopening

- **DR-SR-02.1** On start, if a workspace is remembered and the browser still grants access to it, KimeruMD opens it without asking: the folder, the explorer layout and the current file.
  - **FR-SR-001** A browser refresh (F5, `Ctrl+R`) restores the workspace in this way: the browser keeps access until the last KimeruMD tab is closed (OQ-07).
- **DR-SR-02.2** If the browser needs the user's permission again (usually after the browser was closed), the start screen offers "Reopen *name*" as its first action. One click asks for permission and restores the workspace. The browser requires that click: permission can't be asked for without one. In Chrome and Edge, that prompt offers "Allow on every visit", after which restores need no click (OQ-07).
  - **FR-SR-002** If permission is refused, the start screen stays as it is, and the remembered workspace is still offered next time.
- **DR-SR-02.3** If the remembered folder or file no longer exists or can't be read, the start screen is shown with a brief notice, and the workspace is forgotten.
- **DR-SR-02.4** If the remembered current file no longer exists in the folder, the folder opens with no file selected.
- **DR-SR-02.5** Opening another folder or file replaces the remembered workspace. A file opened by upload (browsers without the File System Access API) has no handle, so nothing is remembered.
- **DR-SR-02.6** While KimeruMD checks for a remembered workspace on start, the start screen isn't shown, so it doesn't flash before a restore.

### HLR-SR-03: Never lose or overwrite content while restoring

- **DR-SR-03.1** A restored file is read from disk, never from a stored copy, so changes Claude Code made while KimeruMD was closed are shown.
- **DR-SR-03.2** Refreshing with unsaved edits keeps the current behaviour: the browser's "Leave site?" prompt (KIMP-031 DR-AS-02.3). Edits not saved before a refresh are lost, as they are today (OQ-03).
- **DR-SR-03.3** If storage can't be read or written, KimeruMD starts as it does today, from the start screen, and nothing fails.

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
- **OQ-07 Decided (2026-12-11):** per the [Chrome docs](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api), access lasts until the last tab of the origin is closed, so a refresh restores without a prompt. After that, `requestPermission()` on a stored handle needs a click, and Chrome 122+ offers "Allow on every visit" in that prompt. KimeruMD uses both: a silent restore when access is granted, the Reopen button otherwise.

## Verification

To be filled in when the feature is built.
