# KIMP-016 Provide undo and redo functionality

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-026, KIMP-031 · **Status:** Draft. Resolve the open questions with the user before implementing.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-UR-01 | Undo and redo edits in the current file |
| HLR-UR-02 | Keep history consistent with autosave, file switching and reloads |

## Detailed and functional requirements

### HLR-UR-01: Undo and redo edits in the current file

- **DR-UR-01.1** `Ctrl+Z` undoes and `Ctrl+Y` or `Ctrl+Shift+Z` redoes, also from the Edit menu and the toolbar.
- **DR-UR-01.2** Typing is grouped into sensible steps (a word or a pause), and each formatting command is one step.
- **DR-UR-01.3** Undo and redo restore the cursor and selection.
- **DR-UR-01.4** Undo and Redo are disabled in the menu and toolbar when there's nothing to undo or redo.

### HLR-UR-02: Keep history consistent with autosave, file switching and reloads

- **DR-UR-02.1** Autosaving doesn't clear or split the history. Undoing after an autosave changes the document, and the next autosave writes the result.
- **DR-UR-02.2** Switching to another file starts that file with an empty history. See OQ-01.
- **DR-UR-02.3** Reloading the file after an external change (KIMP-026) clears the history, because the earlier steps no longer apply.

## Out of scope

- A visible history panel or version timeline.

## Open questions

- **OQ-01** Should each file's undo history be kept in memory while the app stays open, so switching back to a file lets you undo earlier edits? It costs memory and adds complexity, and one file at a time suggests "no".
