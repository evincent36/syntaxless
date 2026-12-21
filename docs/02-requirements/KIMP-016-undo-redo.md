# KIMP-016 Provide undo and redo functionality

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-026, KIMP-031 · **Status:** Agreed

Undo and redo come from Milkdown's history plugin, which Crepe already includes. Kimeru-MarkDown adds the Undo and Redo buttons and keeps the history consistent with autosave, file switching and reloads.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-UR-01 | Undo and redo edits in the current file |
| HLR-UR-02 | Keep history consistent with autosave, file switching and reloads |

## Detailed and functional requirements

### HLR-UR-01: Undo and redo edits in the current file

- **DR-UR-01.1** `Ctrl+Z` undoes and `Ctrl+Y` or `Ctrl+Shift+Z` redoes, also inside a code block, and from the Undo and Redo buttons in the formatting toolbar (KIMP-007 DR-TB-01.2). Edit > Undo and Redo come with the menu, KIMP-006, and call the same commands.
- **DR-UR-01.2** Typing is grouped into steps by pauses: a new step starts after a short pause in typing (Milkdown's default grouping, OQ-03). Each formatting command is one step.
- **DR-UR-01.3** Undo and redo restore the cursor and selection.
- **DR-UR-01.4** The Undo and Redo buttons are disabled when there's nothing to undo or redo. They're disabled when the file is read-only or no file is open (KIMP-007 DR-TB-03.2).
- **DR-UR-01.5** The history covers the document body. Frontmatter is edited in the Properties block, outside the editor, and `Ctrl+Z` inside its field uses the browser's undo for that field (OQ-04).

### HLR-UR-02: Keep history consistent with autosave, file switching and reloads

- **DR-UR-02.1** Autosaving doesn't clear or split the history. Undoing after an autosave changes the document, and the next autosave writes the result.
- **DR-UR-02.2** Each tab keeps its history while it's open, so switching back to a tab can undo its earlier edits. A file opened in a new tab, or in the preview tab, starts with an empty history, and closing a tab drops its history (OQ-01, KIMP-040).
- **DR-UR-02.3** Reloading the file after an external change (KIMP-026) clears the history, because the earlier steps no longer apply.

## Out of scope

- A visible history panel or version timeline.
- Undo history kept for a file after its tab is closed (OQ-01, KIMP-040).

## Verification

Milkdown's history plugin, which Crepe includes, provides the history, the pause-based typing groups, the `Ctrl+Z`, `Ctrl+Y` and `Ctrl+Shift+Z` keymap, and restores the selection. Crepe's code blocks send `Ctrl+Z` to the same history. `document-editing/history-commands.ts` adds a plugin that keeps the browser's own page-wide undo out of the body: once the Properties field had nothing left to undo, the browser's undo moved on to the editor and undid body edits (seen in Chromium). The buttons are the first group of the formatting toolbar (KIMP-007), which reads whether undo and redo are available from the editor's command state (`commandStateWatcher` in `editor-commands.ts`). They were in a slot in Crepe's top bar until KIMP-007 replaced it (ADR-0004). File switches and reloads build a new editor, so the history starts empty.

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/undo-redo.test.ts` (jsdom, saved text compared in full on every fixture and line-ending variant), `src/modules/document-editing/formatting-toolbar.test.tsx` (the buttons) and `tests/e2e/undo-redo.spec.ts` (real Chromium and keyboard).

| Requirement | How |
|---|---|
| DR-UR-01.1 | `undo-redo.test.ts` "undo gives back the file unchanged and redo the edit" (every fixture and variant), "redoes with Ctrl+Shift+Z too"; `formatting-toolbar.test.tsx` "undoes and redoes from the buttons…"; `undo-redo.spec.ts` "Ctrl+Z undoes, and Ctrl+Y and Ctrl+Shift+Z redo", "Undo and Redo buttons keep the focus…", "undo works inside a code block…". Checked in Playwright's Chromium, not in Edge itself. Edit > Undo and Redo by KIMP-006 |
| DR-UR-01.2 | `undo-redo.test.ts` "undoes a formatting command in one step", "groups typing without a pause into one step…"; `undo-redo.spec.ts` "a formatting command is one step…", "typing after a pause is a new step" |
| DR-UR-01.3 | `undo-redo.test.ts` "restores the selection with the content"; `undo-redo.spec.ts` "Undo and Redo buttons keep the focus and the cursor…", "…undo gives back the selection" |
| DR-UR-01.4 | `undo-redo.test.ts` "reports when undo and redo are available"; `formatting-toolbar.test.tsx` "shows the groups in order…" (Undo and Redo first), "undoes and redoes from the buttons…", "disables every button and the dropdown when the file is read-only"; `undo-redo.spec.ts` "the buttons are disabled until there is something to undo or redo" |
| DR-UR-01.5 | `undo-redo.spec.ts` "Ctrl+Z in the frontmatter field undoes the field's own typing, not the body"; `undo-redo.test.ts` "ignores the browser's undo while the focus is outside the editor" |
| DR-UR-02.1 | `undo-redo.spec.ts` "undo after an autosave changes the document, and the next autosave writes it"; `autosave-and-changes.spec.ts` "autosaves after a pause without … losing undo" |
| DR-UR-02.2 | `undo-redo.spec.ts` "each tab keeps its history while open; a closed tab’s history is gone"; `formatting-toolbar.test.tsx` "…and a new document starts with an empty history" |
| DR-UR-02.3 | `autosave-and-changes.spec.ts` "reloads a file changed on disk…" (Undo disabled after the reload, and `Ctrl+Z` doesn't undo the change on disk) |

## Resolved questions

- **OQ-01** Keep each file's undo history in memory while the app stays open? **No.** Each file opens with an empty history. It fits one file at a time, and avoids keeping history that a reload from disk would make wrong. **Changed by KIMP-040 (2026-12-11):** each tab keeps its editor, and so its history, while it's open; closing the tab drops it. A reload from disk still clears it (DR-UR-02.3).
- **OQ-02** The app menu (KIMP-006) and toolbar (KIMP-007) don't exist yet. **KIMP-016 adds the Undo and Redo buttons beside Crepe's top bar now**, with their disabled states. The Edit menu items come with KIMP-006. KIMP-007 later moved the buttons into its own toolbar.
- **OQ-03** Group typing by word or by pause? **By pause**, Milkdown's built-in grouping, with no custom history code.
- **OQ-04** Should frontmatter edits share the document's undo history? **No.** The Properties field keeps the browser's own undo, and the document history covers only the body.
