# KIMP-041 Delete blocks

**Module:** Document Editing · **Depends on:** KIMP-006, KIMP-011, KIMP-013, KIMP-014, KIMP-017, KIMP-037 · **Status:** Agreed

Some blocks are hard to remove. A Mermaid block opens showing only its diagram (KIMP-037 OQ-01), so it has no text to select and backspace through. Horizontal rules, raw HTML blocks and comments can't be typed into either. Tables (KIMP-011 DR-TA-02.4) and images (KIMP-013 DR-IM-02.2) have their own delete buttons. This feature adds one Delete block command that works on any block, with a menu item, a shortcut and buttons where the blocks are.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-DB-01 | Delete the block the selection is in, keeping the rest of the file unchanged |
| HLR-DB-02 | Reach Delete block from the menu, the keyboard and the blocks themselves |

## Detailed and functional requirements

### HLR-DB-01: Delete the block the selection is in

- **DR-DB-01.1** Delete block removes one block, chosen in this order:
  1. the nearest table, code block (Mermaid included) or image block around the selection;
  2. a selected block node (an image, horizontal rule, raw HTML block, or the block chosen by its handle);
  3. the cursor's paragraph or heading. When that paragraph is a list item's only content, the whole list item is removed.
  - **FR-DB-001** A list or blockquote left empty is removed too. Deleting a document's only block leaves one empty paragraph.
  - **FR-DB-002** The cursor goes to the start of the next block, or to the end of the previous block if there is no next one.
  - **FR-DB-003** A delete is one undo step. Undoing it puts the block back exactly, so saving afterwards writes the original file byte for byte (preserved source).
  - **FR-DB-004** A save after a delete removes only the deleted block's lines and one blank line that separated it. Every other line is unchanged, including padded tables and other blocks the user didn't edit (clean save, KIMP-028).

### HLR-DB-02: Reach Delete block from the menu, the keyboard and the blocks

- **DR-DB-02.1** Edit > Delete block has the shortcut `Ctrl+Shift+K` (VS Code's "Delete line"), which is defined once in the shortcut map (KIMP-017). Inside a code block's source, CodeMirror's own `Ctrl+Shift+K` deletes the line instead, as in VS Code; the menu item and the toolbar's Delete button still delete the block. The item is disabled when no file is open, when the file is read-only, or when the selection isn't in a block.
- **DR-DB-02.2** The block handle (Crepe's `+` and drag handle, left of a block) has a Delete block button, first, furthest from the text. It is hidden in a read-only file, as `+` is. To fit three buttons, the handle's buttons are 28px instead of Crepe's 32px, it sits 8px from its block instead of 16px, and the editor's side padding is 96px instead of 72px.
- **DR-DB-02.3** Every code block's toolbar has a Delete button beside Copy and the preview toggle, so a Mermaid block showing only its diagram can be deleted.
- **DR-DB-02.4** The table handles' Delete table button and the image toolbar's Remove image button stay as they are.

## Out of scope

- Deleting the image file from disk when an image is removed. The file stays in the workspace, and undo brings the image back. Cleaning up orphaned images is a future consideration.
- Deleting frontmatter. The properties block is edited as text (KIMP-027).

## Verification

Milkdown's block plugin selects the block under the handle when the handle is pressed, and ProseMirror's `deleteRange` removes parents a deletion empties. Kimeru-MarkDown adds the following:

- **`document-editing/block-commands.ts`:** `deletableBlock` (which block, DR-DB-01.1), `deleteBlockCommand` (the menu reuses it through `editor-commands.ts`), its keymap from the shortcut map, and the two buttons. The buttons are added to Crepe's DOM, like the table and image buttons. A `MutationObserver` keeps each button in place, because Crepe draws these toolbars with Vue, which changes them without an editor transaction: the handle's first showing, and the preview toggle appearing once a diagram is drawn.
- **`document-editing/dom-buttons.ts`:** the Lucide icon markup and the observer helper, shared with the table and image buttons.
- **`index.css`:** the smaller handle buttons, the wider side padding, and hiding the handle's Delete block button when read-only.

How it behaves:

- A delete through the block handle needs Milkdown's block plugin to have selected a block. If it hasn't, the button does nothing, so a block the pointer isn't on is never deleted.
- Chromium can select a table cell's paragraph as a node (seen before `Ctrl+Shift+K` reached the editor). The surrounding table, code block or image block is therefore checked first, so the whole table goes, not the cell's text.

Tests are in `KimeruMD-WebApp/`:

- `src/modules/markdown-processing/delete-blocks.test.ts`: jsdom, with the commands and keys called through the editor and the saved text compared in full.
- `tests/e2e/delete-blocks.spec.ts`: real Chromium, with the buttons, the shortcut and the menu, and the saved file compared in full.

| Requirement | How |
|---|---|
| DR-DB-01.1 | `delete-blocks.test.ts` "deletes each kind of block…" (heading, paragraph, padded and compact tables, image, Mermaid by cursor and by selection, code block, rule, HTML comment, blockquote, last paragraph), "a node selected inside a table… takes the table", "a list item goes with its paragraph…", "an image or code block inside a list item goes…" |
| FR-DB-001 | `delete-blocks.test.ts` "a list item goes with its paragraph; a one-item list goes whole", the blockquote case, "deleting the only block leaves an empty document" |
| FR-DB-002 | `delete-blocks.test.ts` "the cursor goes to the next block, or the previous one at the end" |
| FR-DB-003 | `delete-blocks.test.ts` "one undo puts the block back, and the file saves byte for byte" (the fixture and `project-scope.md`); `delete-blocks.spec.ts` "a code block is deleted by its Delete button, and undo brings it back" |
| FR-DB-004 | Every test above compares the whole saved file; `delete-blocks.test.ts` "deletes a table in a real repository file, changing only its lines"; the padded table is untouched when other blocks are deleted |
| DR-DB-02.1 | `delete-blocks.test.ts` "Mod-Shift-k runs Delete block", "the menu command runs it, and is disabled in a read-only file"; `app-menu.test.tsx` "lists each menu's items with their shortcuts" (Edit > Delete block, `Ctrl+Shift+K`); `delete-blocks.spec.ts` "Ctrl+Shift+K deletes the table the cursor is in", "Edit > Delete block deletes a selected image". Edge: see OQ-04 |
| DR-DB-02.2 | `delete-blocks.spec.ts` "the block handle deletes the block under the pointer" (a paragraph, then a rule). Look checked by eye in a Chromium screenshot (2026-12-12): trash, `+` and drag icons in Crepe's outline colour, inside the editor's padding. Hidden when read-only by CSS (not tested) |
| DR-DB-02.3 | `delete-blocks.spec.ts` "a Mermaid block showing only its diagram is deleted by its Delete button" (Delete last, after the preview toggle), "a code block is deleted by its Delete button…". Look checked by eye in a Chromium screenshot (2026-12-12): Copy, Edit, Delete in Crepe's pill toolbar |
| DR-DB-02.4 | `tables.test.ts`, `tables.spec.ts`, `images.test.ts` and `images.spec.ts` still pass unchanged |

## Open questions

- **OQ-01 Decided (2026-12-12):** one generic Delete block command, rather than a delete for each kind of block. It is triggered from the Edit menu, a shortcut, the block handle and every code block's toolbar.
- **OQ-02 Decided (2026-12-12):** every code block gets the toolbar's Delete button, not only Mermaid blocks.
- **OQ-03 Decided (2026-12-12):** removing an image leaves its file in the workspace.
- **OQ-04:** check that `Ctrl+Shift+K` isn't taken by Edge. If it is, choose another key with the user. The key reaches the page in Playwright's Chromium; checking it in Edge is manual.
