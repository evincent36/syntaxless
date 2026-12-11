# KIMP-016 Provide undo and redo functionality

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-026, KIMP-031 · **Status:** Agreed

Undo and redo come from Milkdown's history plugin, which Crepe already includes. KimeruMD adds the Undo and Redo buttons and keeps the history consistent with autosave, file switching and reloads.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-UR-01 | Undo and redo edits in the current file |
| HLR-UR-02 | Keep history consistent with autosave, file switching and reloads |

## Detailed and functional requirements

### HLR-UR-01: Undo and redo edits in the current file

- **DR-UR-01.1** `Ctrl+Z` undoes and `Ctrl+Y` or `Ctrl+Shift+Z` redoes, also inside a code block, and from the Undo and Redo buttons beside the top bar (KIMP-007 DR-TB-01.2). Edit > Undo and Redo come with the menu, KIMP-006, and call the same commands.
- **DR-UR-01.2** Typing is grouped into steps by pauses: a new step starts after a short pause in typing (Milkdown's default grouping, OQ-03). Each formatting command is one step.
- **DR-UR-01.3** Undo and redo restore the cursor and selection.
- **DR-UR-01.4** The Undo and Redo buttons are disabled when there's nothing to undo or redo. They're hidden with the top bar when the file is read-only.
- **DR-UR-01.5** The history covers the document body. Frontmatter is edited in the Properties block, outside the editor, and `Ctrl+Z` inside its field uses the browser's undo for that field (OQ-04).

### HLR-UR-02: Keep history consistent with autosave, file switching and reloads

- **DR-UR-02.1** Autosaving doesn't clear or split the history. Undoing after an autosave changes the document, and the next autosave writes the result.
- **DR-UR-02.2** Switching to another file starts that file with an empty history, and switching back doesn't bring the earlier history back (OQ-01).
- **DR-UR-02.3** Reloading the file after an external change (KIMP-026) clears the history, because the earlier steps no longer apply.

## Out of scope

- A visible history panel or version timeline.
- Undo history kept per file while the app is open (OQ-01).

## Resolved questions

- **OQ-01** Keep each file's undo history in memory while the app stays open? **No.** Each file opens with an empty history. It fits one file at a time, and avoids keeping history that a reload from disk would make wrong.
- **OQ-02** The app menu (KIMP-006) and toolbar (KIMP-007) don't exist yet. **KIMP-016 adds the Undo and Redo buttons beside Crepe's top bar now**, with their disabled states. The Edit menu items come with KIMP-006.
- **OQ-03** Group typing by word or by pause? **By pause**, Milkdown's built-in grouping, with no custom history code.
- **OQ-04** Should frontmatter edits share the document's undo history? **No.** The Properties field keeps the browser's own undo, and the document history covers only the body.
