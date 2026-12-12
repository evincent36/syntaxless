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
  1. a selected block node (an image, horizontal rule or raw HTML block);
  2. the nearest table, code block (Mermaid included) or image block around the cursor;
  3. the cursor's paragraph or heading. When that paragraph is a list item's only content, the whole list item is removed.
  - **FR-DB-001** A list or blockquote left empty is removed too. Deleting a document's only block leaves one empty paragraph.
  - **FR-DB-002** The cursor goes to the start of the next block, or to the end of the previous block if there is no next one.
  - **FR-DB-003** A delete is one undo step. Undoing it puts the block back exactly, so saving afterwards writes the original file byte for byte (preserved source).
  - **FR-DB-004** A save after a delete removes only the deleted block's lines and one blank line that separated it. Every other line is unchanged, including padded tables and other blocks the user didn't edit (clean save, KIMP-028).

### HLR-DB-02: Reach Delete block from the menu, the keyboard and the blocks

- **DR-DB-02.1** Edit > Delete block has the shortcut `Ctrl+Shift+K` (VS Code's "Delete line"), which is defined once in the shortcut map (KIMP-017). The item is disabled when no file is open, when the file is read-only, or when the selection isn't in a block.
- **DR-DB-02.2** The block handle (Crepe's `+` and drag handle, left of a block) has a Delete block button. It is hidden in a read-only file, as `+` is.
- **DR-DB-02.3** Every code block's toolbar has a Delete button beside Copy and the preview toggle, so a Mermaid block showing only its diagram can be deleted.
- **DR-DB-02.4** The table handles' Delete table button and the image toolbar's Remove image button stay as they are.

## Out of scope

- Deleting the image file from disk when an image is removed. The file stays in the workspace, and undo brings the image back. Cleaning up orphaned images is a future consideration.
- Deleting frontmatter. The properties block is edited as text (KIMP-027).

## Verification

To be filled in when the feature is built. Planned tests:

- `src/modules/markdown-processing/delete-blocks.test.ts` (jsdom, saved text compared in full). The fixture document has a heading, a paragraph, a padded table and a compact table, an image, a Mermaid block, a `ts` code block, a horizontal rule, an HTML comment, a list and a blockquote. The tests delete each kind of block, delete inside lists and blockquotes, delete the first, last and only block, undo a delete, and check where the cursor ends up and when the command is disabled.
- `tests/e2e/delete-blocks.spec.ts` (Chromium):
  - the Delete button on a Mermaid block and on a code block;
  - the Delete block button on the block handle;
  - `Ctrl+Shift+K` on a table;
  - Edit > Delete block on an image.
  Every test compares the saved file in full.
- `src/app/app-menu.test.tsx`: the menu item, its shortcut label, and when it is enabled.

## Open questions

- **OQ-01 Decided (2026-12-12):** one generic Delete block command, rather than a delete for each kind of block. It is triggered from the Edit menu, a shortcut, the block handle and every code block's toolbar.
- **OQ-02 Decided (2026-12-12):** every code block gets the toolbar's Delete button, not only Mermaid blocks.
- **OQ-03 Decided (2026-12-12):** removing an image leaves its file in the workspace.
- **OQ-04:** check that `Ctrl+Shift+K` isn't taken by Edge. If it is, choose another key with the user.
