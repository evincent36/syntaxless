# KIMP-039 Session restore

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Draft. Resolve the open questions with the user before implementing.

KimeruMD comes back the way it was left: after the browser is refreshed, and after the tab or browser is closed and opened again. The user goes back to the same folder and file without picking them again.

This reverses the "nothing kept between sessions" rule (tech-stack.md, ADR-0005) for workspace state. It needs an ADR before it's built (OQ-01).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-SR-01 | Remember the workspace |
| HLR-SR-02 | Restore it on refresh and on reopening |
| HLR-SR-03 | Never lose or overwrite content while restoring |

## Detailed and functional requirements

### HLR-SR-01: Remember the workspace

- **DR-SR-01.1** KimeruMD remembers, as it changes:
  - the open folder (its directory handle), or the open single file (its file handle);
  - the current file, by its path in the folder;
  - the explorer: open or collapsed, its width and its expanded folders;
  - where the user was in the current file: the cursor block and scroll position (the same state kept across a reload from disk, KIMP-026 FR-EC-003).
- **DR-SR-01.2** Only one workspace is remembered: the last one opened (OQ-04).
- **DR-SR-01.3** It isn't remembered: document text, unsaved edits, the explorer filter, open dialogs, and undo history (OQ-03).
- **DR-SR-01.4** Handles are kept in IndexedDB, because they can't go in `localStorage`. The theme stays in `localStorage` (ADR-0005).

### HLR-SR-02: Restore it on refresh and on reopening

- **DR-SR-02.1** On start, if a workspace is remembered and the browser still grants access to it, KimeruMD opens it without asking: the folder, the explorer layout, the current file and the place in it.
  - **FR-SR-001** A browser refresh (F5, `Ctrl+R`) restores the workspace in this way.
- **DR-SR-02.2** If the browser needs the user's permission again (usually after the browser was closed), the start screen offers "Reopen *folder name*" as its first action. One click asks for permission and restores the workspace. The browser requires that click: permission can't be asked for without one.
  - **FR-SR-002** If permission is refused, the start screen stays as it is, and the remembered workspace is still offered next time.
- **DR-SR-02.3** If the remembered folder or file no longer exists or can't be read, the start screen is shown with a brief notice, and the workspace is forgotten.
- **DR-SR-02.4** If the remembered current file no longer exists in the folder, the folder opens with no file selected.
- **DR-SR-02.5** Opening another folder or file replaces the remembered workspace (OQ-05).

### HLR-SR-03: Never lose or overwrite content while restoring

- **DR-SR-03.1** A restored file is read from disk, never from a stored copy, so changes Claude Code made while KimeruMD was closed are shown.
- **DR-SR-03.2** Refreshing with unsaved edits keeps the current behaviour: the browser's "Leave site?" prompt (KIMP-031 DR-AS-02.3). Edits not saved before a refresh are lost, as they are today (OQ-03).
- **DR-SR-03.3** If storage can't be read or written, KimeruMD starts as it does today, from the start screen, and nothing fails.

## Out of scope

- A list of recent folders (OQ-04).
- Restoring more than one browser tab's workspace separately (OQ-06).
- Browsers without the File System Access API: the upload fallback has no handle to remember.

## Open questions

- **OQ-01** Record the reversal as a new ADR (ADR-0006, "Remember the workspace in IndexedDB") that narrows the "nothing kept" rule in ADR-0005 and tech-stack.md? Recommended: yes.
- **OQ-02** Is the list in DR-SR-01.1 right? Anything to add (such as the outline panel once KIMP-030 exists) or drop?
- **OQ-03** Should unsaved edits survive a refresh? Recommended: no. Autosave runs 1 second after typing stops and when the window is hidden, so little is ever unsaved, and keeping a second copy of the text risks it going stale against the file on disk.
- **OQ-04** Remember only the last workspace, or also a short list of recent folders on the start screen? Recommended: only the last one, for now.
- **OQ-05** KimeruMD has no Close folder command, so a workspace is only replaced by opening another. Add File > Close folder, which returns to the start screen and forgets the workspace? Recommended: yes, otherwise there's no way back to an empty start.
- **OQ-06** With two tabs open on different folders, the last one to change wins. Is that acceptable? Recommended: yes, this is a personal tool.
- **OQ-07** Chrome and Edge can grant persistent access ("Allow on every visit"), which would make a restore after reopening the browser need no click. Rely on it where offered, and fall back to the "Reopen" button? Recommended: yes. Confirm the browser's actual behaviour when implementing, in Edge and Chrome.

## Verification

To be filled in when the feature is built.
