# KIMP-010 Support ordered, unordered, and task lists

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

Lists are common in repository docs: rules, checklists, steps and Claude Code task lists.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-LS-01 | Show and edit bulleted, numbered and task lists |
| HLR-LS-02 | Nest and restructure lists |
| HLR-LS-03 | Keep the file's list syntax |

## Detailed and functional requirements

### HLR-LS-01: Show and edit bulleted, numbered and task lists

- **DR-LS-01.1** Lists can be created from the toolbar, the Insert menu, shortcuts, or by typing `- `, `* `, `1. ` or `- [ ] ` at the start of a line. KIMP-010 delivers the shortcuts and typing; the toolbar is built and checked by KIMP-007, and the Insert menu by KIMP-006 (OQ-05).
  - **FR-LS-001** Shortcuts: `Ctrl+Shift+8` bulleted, `Ctrl+Shift+7` numbered, `Ctrl+Shift+9` task list. They replace Milkdown's `Ctrl+Alt+8` and `Ctrl+Alt+7` (OQ-03).
- **DR-LS-01.2** Task items (GFM) show a checkbox that can be ticked with a click, which writes `[x]` or `[ ]`.
- **DR-LS-01.3** Enter on an empty list item ends the list. Backspace at the start of an item turns it into a paragraph.
- **DR-LS-01.4** List items can contain multiple paragraphs, code blocks and nested lists.

### HLR-LS-02: Nest and restructure lists

- **DR-LS-02.1** `Tab` indents the item one level and `Shift+Tab` outdents it.
- **DR-LS-02.2** A list can be switched between bulleted, numbered and task types, keeping its items and nesting. A list shortcut pressed inside a list of another type switches that list; its nested lists keep their own type (OQ-04).

### HLR-LS-03: Write lists in the fixed style without changing their meaning

- **DR-LS-03.1** Lists are written with `-` bullets and `1.` style numbering (KIMP-018). Other markers in an existing file (`*`, `+`, `1)`) are kept, also when the list is edited (KIMP-028).
- **DR-LS-03.2** A numbered list's start number is kept (a list starting at `3.` still starts at 3).
- **DR-LS-03.3** Tight lists (no blank lines between items) stay tight and loose lists stay loose, because that changes how they render.

## Out of scope

- Drag-and-drop reordering of list items.

## Verification

Milkdown's commonmark and GFM presets provide the lists, the `- `, `* `, `1. ` and `[ ] ` input rules, Enter, Backspace, `Tab` and `Shift+Tab` in items, and keep a list's marker, delimiter, start number and tightness. Crepe's list item feature draws the bullets, numbers and checkboxes and ticks a task item on click. `document-editing/list-commands.ts` adds what Milkdown doesn't have:

- **List commands and keys:** one command per list type, bound to `Ctrl+Shift+8`, `7` and `9`, which wraps a paragraph in a new list or switches the list the cursor is in (OQ-04). Milkdown's `Ctrl+Alt+8` and `7` are unbound (OQ-03). A list switched between bulleted and numbered is written in the fixed style; bulleted and task lists keep their marker when switched between each other.
- **Neighbouring lists:** two lists of the same kind side by side must use different markers or they read back as one list. remark kept them apart by rewriting the neighbour's markers (`1.` as `1)`), changing lines the user didn't edit, so a new or switched list takes the other marker itself (`*` or `+`, `)`) when a neighbour uses its marker.
- **Enter in a ticked task item:** ProseMirror's split copied the item's `checked`, so the new item was ticked too. It now starts unticked.

Backspace at the start of the first item makes it a paragraph after the list; at the start of a later item, Milkdown joins it to the item above as a paragraph without a bullet (still indented), and a second Backspace joins the text. This is taken as meeting DR-LS-01.3.

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/lists.test.ts` (jsdom, keys sent through the editor's keymaps and input rules, saved text compared in full) and `tests/e2e/lists.spec.ts` (real Chromium, keyboard and mouse, saved file compared in full).

| Requirement | How |
|---|---|
| DR-LS-01.1 | `lists.test.ts` "typing "- ", "* ", "1. ", "- [ ] " starts a list…"; `lists.spec.ts` "typing - [ ] starts a task list…". The toolbar and Insert menu by KIMP-007 and KIMP-006 (OQ-05) |
| FR-LS-001 | `lists.test.ts` "Ctrl+Shift+8 / 7 / 9 makes…", "Milkdown's Ctrl+Alt+8 and Ctrl+Alt+7 are unbound"; `lists.spec.ts` "Ctrl+Shift+7, 9 and 8 make lists". Checked in Playwright's Chromium, not in Edge itself |
| DR-LS-01.2 | `lists.spec.ts` "bullets, numbers and checkboxes are shown", "clicking a checkbox ticks and unticks the item" (saved `[x]` and `[ ]`); `lists.test.ts` "ticking and unticking an item writes [x] and [ ] on its line only", "Enter after a ticked task item starts an unticked one" |
| DR-LS-01.3 | `lists.test.ts` the typing tests (Enter on an empty item), "Backspace at the start of an item…"; `lists.spec.ts` "…Enter on an empty item ends it" |
| DR-LS-01.4 | `lists.test.ts` "reads every kind of list and saves the file unchanged", "editing an item with several paragraphs and code changes only its line" |
| DR-LS-02.1 | `lists.test.ts` "Tab indents an item one level and Shift+Tab outdents it", "Shift+Tab moves a nested item out into the outer list"; `lists.spec.ts` "Tab indents an item and Shift+Tab outdents it" |
| DR-LS-02.2 | `lists.test.ts` "switching list type" (each pair of types, nested lists keep their type, own type changes nothing, neighbouring lists unchanged); `lists.spec.ts` "a list shortcut switches the list it is in". The toolbar and menu by KIMP-007 and KIMP-006 (OQ-05) |
| DR-LS-03.1, DR-LS-03.2 | `lists.test.ts` "editing an item keeps *, the 1) delimiter and the start number", and the typed-marker tests |
| DR-LS-03.3 | `lists.test.ts` "a tight list stays tight and a loose list stays loose", "a task list becomes numbered… and a loose list stays loose" |
| OQ-02 | `lists.test.ts` "a numbered list is renumbered from its start number when an item is added" |

## Open questions

- **OQ-01 Decided (2026-12-09):** fixed style (KIMP-018).
- **OQ-02 Decided (2026-12-09), following the fixed style:** numbered lists are written sequentially (1, 2, 3) from their start number.
- **OQ-03 Decided (2026-12-10):** the shortcuts are `Ctrl+Shift+8`, `7` and `9` as written, replacing Milkdown's `Ctrl+Alt+8` and `Ctrl+Alt+7` (which also clash with AltGr). Milkdown has no task-list shortcut, so KIMP-010 adds one.
- **OQ-04 Decided (2026-12-10):** a list shortcut pressed inside a list of another type switches that list, one level: its items and nested lists are kept, and nested lists keep their own type. Pressing the shortcut of the list's own type does nothing. KIMP-007 and KIMP-006 reuse the same command.
- **OQ-05 Decided (2026-12-10):** the toolbar and menu parts of DR-LS-01.1 and DR-LS-02.2 are delivered with KIMP-007 and KIMP-006, as for KIMP-008 OQ-02.
