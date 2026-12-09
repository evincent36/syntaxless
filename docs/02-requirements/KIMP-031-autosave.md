# KIMP-031 Autosave

**Module:** Document Management · **Depends on:** KIMP-003, KIMP-020, KIMP-026 · **Status:** Draft. Resolve the open questions with the user before implementing.

Files save themselves, so switching files never asks "Save changes?". Every autosave goes through the same safe save as `Ctrl+S` (KIMP-003), including the external-change check (KIMP-026).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-AS-01 | Save automatically after editing pauses |
| HLR-AS-02 | Save before leaving the current file |
| HLR-AS-03 | Never write when it isn't safe or needed |

## Detailed and functional requirements

### HLR-AS-01: Save automatically after editing pauses

- **DR-AS-01.1** After an edit, KimeruMD saves once there's been no further edit for 1 second. See OQ-01.
- **DR-AS-01.2** Autosaving doesn't move the cursor, interrupt typing or change the undo history.
- **DR-AS-01.3** The status bar shows the save status (KIMP-003): "Unsaved changes" while waiting, "Saving…", then "Saved".

### HLR-AS-02: Save before leaving the current file

- **DR-AS-02.1** Pending edits are saved before switching files (explorer focus or a followed link), opening another folder, or creating a new file. The switch waits for the save to finish.
- **DR-AS-02.2** Pending edits are saved when the window loses focus or is hidden (for example when switching to the terminal running Claude Code).
- **DR-AS-02.3** If edits are still unsaved when the tab is closed, the browser's "Leave site?" prompt is shown.

### HLR-AS-03: Never write when it isn't safe or needed

- **DR-AS-03.1** Nothing is written if the generated Markdown equals the copy last loaded or saved (KIMP-003 FR-SV-001).
- **DR-AS-03.2** Nothing is written if the file changed on disk. The conflict flow in KIMP-026 takes over.
- **DR-AS-03.3** If a save fails, autosave retries on the next edit or pause, and the status shows "Save failed" until it succeeds.

## Out of scope

- Turning autosave off.

## Open questions

- **OQ-01** Is a 1-second pause right? A shorter delay gets edits to disk sooner for Claude Code to read, but means more writes.
- **OQ-02** Should there be a setting to turn autosave off? The decision so far is that files always autosave.
