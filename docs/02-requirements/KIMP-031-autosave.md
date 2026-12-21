# KIMP-031 Autosave

**Module:** Document Management · **Depends on:** KIMP-003, KIMP-020, KIMP-026 · **Status:** Agreed

Files save themselves, so switching files never asks "Save changes?". Every autosave goes through the same safe save as `Ctrl+S` (KIMP-003), including the external-change check (KIMP-026).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-AS-01 | Save automatically after editing pauses |
| HLR-AS-02 | Save before leaving a tab |
| HLR-AS-03 | Never write when it isn't safe or needed |

## Detailed and functional requirements

### HLR-AS-01: Save automatically after editing pauses

- **DR-AS-01.1** After an edit, Kimeru-MarkDown saves once there's been no further edit for 1 second (OQ-01).
- **DR-AS-01.2** Autosaving doesn't move the cursor, interrupt typing or change the undo history.
- **DR-AS-01.3** The status bar shows the save status (KIMP-003): "Unsaved changes" while waiting, "Saving…", then "Saved".

### HLR-AS-02: Save before leaving a tab

- **DR-AS-02.1** Each tab autosaves after a pause in its own editing (KIMP-040 DR-TS-04.1). Pending edits are saved before switching tabs or opening another file (explorer focus, Quick open, a followed link or a new file), closing a tab, or opening another folder. The switch waits for the save to finish; a failed save leaves the tab open with its edits and doesn't stop the switch.
- **DR-AS-02.2** Pending edits in every tab are saved when the window loses focus or is hidden (for example when switching to the terminal running Claude Code).
- **DR-AS-02.3** If edits are still unsaved in any tab when the browser tab is closed, the browser's "Leave site?" prompt is shown.

### HLR-AS-03: Never write when it isn't safe or needed

- **DR-AS-03.1** Nothing is written if the generated Markdown equals the copy last loaded or saved (KIMP-003 FR-SV-001).
- **DR-AS-03.2** Nothing is written if the file changed on disk. The conflict flow in KIMP-026 takes over.
- **DR-AS-03.3** If a save fails, autosave retries on the next edit or pause, and the status shows "Save failed" until it succeeds.

## Out of scope

- Turning autosave off.

## Verification

Tests are in `KimeruMD-WebApp/`: the component tests in `src/app/autosave-and-changes.test.tsx` (against an in-memory file system) and `tests/e2e/autosave-and-changes.spec.ts` (real Chromium file handles).

| Requirement | How |
|---|---|
| DR-AS-01.1 | `autosave-and-changes.test.tsx` "saves once editing has paused for a second", "each edit restarts it"; `autosave-and-changes.spec.ts` "autosaves after a pause". The pause starts when the editor reports the change, about 200 ms after the last keystroke |
| DR-AS-01.2 | `autosave-and-changes.spec.ts` "autosaves after a pause without moving the cursor or losing undo" |
| DR-AS-01.3 | `autosave-and-changes.test.tsx` checks "Unsaved changes" then "Saved"; KIMP-003 covers the other states |
| DR-AS-02.1 | KIMP-003 and KIMP-025 tests: "saves the current file before switching", "saves the current file before replacing the workspace". Followed links (KIMP-029) and new files (KIMP-001) use the same save when they're built |
| DR-AS-02.2 | `autosave-and-changes.test.tsx` "saves at once when the window loses focus", "when the window is hidden" |
| DR-AS-02.3 | `autosave-and-changes.test.tsx` "asks before the tab closes only while edits are unsaved". The browser's own prompt is checked manually: edit, then close the tab within a second |
| DR-AS-03.1 | `autosave-and-changes.test.tsx` "never writes an untouched file"; KIMP-003 FR-SV-001 tests |
| DR-AS-03.2 | KIMP-026 tests: "stops autosave and asks when both sides changed" |
| DR-AS-03.3 | `autosave-and-changes.test.tsx` "retries a failed save on the next pause" |

## Open questions

- **OQ-01 Decided (2026-12-09):** a 1-second pause.
- **OQ-02 Decided (2026-12-09):** no setting; files always autosave.
