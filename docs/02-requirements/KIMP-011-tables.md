# KIMP-011 Create and edit Markdown tables

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

GFM tables are used heavily in repository docs (feature lists, ADR indexes, test strategies), so editing them visually is one of the biggest gains over editing raw Markdown.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TA-01 | Insert a table |
| HLR-TA-02 | Edit a table's content and structure |
| HLR-TA-03 | Save tables without reformatting untouched ones |

## Detailed and functional requirements

### HLR-TA-01: Insert a table

- **DR-TA-01.1** The toolbar's Table button (KIMP-007) and the slash menu insert a 3 × 3 table with a header row, which is then resized with the row and column handles (OQ-02). Insert > Table is delivered with the menu, KIMP-006 (OQ-03).

### HLR-TA-02: Edit a table's content and structure

- **DR-TA-02.1** Cells are edited in place and can contain inline formatting, inline code and links (no block content, as in GFM). `Enter` in a cell leaves the table, because a GFM cell holds one line (Milkdown's behaviour).
  - **FR-TA-001** `Tab` moves to the next cell and `Shift+Tab` to the previous one. `Tab` in the last cell adds a row.
  - **FR-TA-002** A pipe character typed in a cell is escaped (`\|`) on save.
- **DR-TA-02.2** Rows and columns can be added above, below, left and right, and deleted, from the table's row and column handles (Crepe's table toolbar).
- **DR-TA-02.3** Column alignment (left, centre, right, none) can be set per column from the column handle. Crepe has left, centre and right; KIMP-011 adds none (OQ-04).
  - **FR-TA-003** A new table's columns have no alignment, written `| - |`, like the tables in this repo's docs (OQ-04).
- **DR-TA-02.4** The whole table can be deleted with a Delete table button on the table's handle toolbar, which KIMP-011 adds (OQ-05). Edit > Delete block and its shortcut delete it too (KIMP-041).
- **DR-TA-02.5** Rows and columns can be dragged by their handles to reorder them (Crepe's behaviour, OQ-06). The table always keeps a header row: a row dropped on the header row becomes the header, and the old header row becomes a body row.

### HLR-TA-03: Write tables in the fixed style

- **DR-TA-03.1** Tables are written compact (`| a | b |`, no padding), as in this repo's docs (KIMP-018). Padded tables in an existing file may be normalised when the table is edited (KIMP-028).
- **DR-TA-03.2** Cell content and column alignment are never changed by normalisation.

## Out of scope

- Merged cells, multi-line cell content, sorting and formulas (not supported by GFM).

## Verification

Milkdown's GFM preset provides the table commands (insert, add and delete rows and columns, alignment, moving rows and columns), `Tab` and `Shift+Tab` between cells, `Enter` leaving the table and the `|3x2| ` input rule. Remark escapes a typed `|`. Crepe's table block draws the row and column handles that call these commands, and its slash menu inserts a 3 × 3 table, as Kimeru-MarkDown's toolbar does. Kimeru-MarkDown adds the following:

- **`document-editing/table-commands.ts`:** `Tab` in the last cell adds a row, which takes its columns' alignment, and moves into it (Milkdown's `Tab` does nothing there). It also defines `deleteTableCommand`, and adds the No alignment and Delete table buttons to Crepe's handle toolbars. Crepe has no way to add buttons there, so a small ProseMirror plugin appends them to the toolbars' DOM. No alignment is on the column handle; Delete table is on both handles, because the header row's handle has no toolbar.
- **`markdown-processing/markdown-config.ts`:** new header and body cells have no alignment (`null` instead of Milkdown's `left`), so new tables, rows and columns are written `| - |` (FR-TA-003). Cells read from a file keep their column's alignment.

How Crepe behaves:

- The toolbar inserts the table after the current block and leaves the cursor where it was.
- After an alignment button is used, the column handle's toolbar opens again only once a cell has been clicked.
- A table put back as it was loaded (for example aligned centre, then No alignment) is saved with its original lines (preserveSource).

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/tables.test.ts` (jsdom, commands called as Crepe's handles call them, keys through the editor's keymaps, saved text compared in full) and `tests/e2e/tables.spec.ts` (real Chromium, toolbar, keyboard, handle buttons and dragging, saved file compared in full).

| Requirement | How |
|---|---|
| DR-TA-01.1, FR-TA-003 | `tables.spec.ts` "the toolbar inserts a 3 × 3 table with no column alignment"; `tables.test.ts` "inserts a 3 × 3 table…", "typing \|3x2\| makes a table…". The slash menu inserts the same 3 × 3 table as the toolbar. Insert > Table by KIMP-006 (OQ-03) |
| DR-TA-02.1 | `tables.test.ts` "cells keep inline formatting, code and links", "Enter in a cell leaves the table"; `tables.spec.ts` "typing in a cell, a pipe, and Tab in the last cell" |
| FR-TA-001 | `tables.test.ts` "move to the next and previous cell…", "Tab in the last cell adds a row…", "Tab outside a table is left to the other keymaps"; `tables.spec.ts` "typing in a cell, a pipe, and Tab in the last cell" |
| FR-TA-002 | `tables.test.ts` "a pipe typed in a cell is escaped on save"; `tables.spec.ts` (same test as FR-TA-001) |
| DR-TA-02.2 | `tables.test.ts` "rows and columns" (each add, new cells without alignment, a new column in an aligned table, delete a row and a column); `tables.spec.ts` "the handles add and delete rows and columns" |
| DR-TA-02.3 | `tables.test.ts` "column alignment" (left, centre, right, none); `tables.spec.ts` "the column handle sets alignment, including none" |
| DR-TA-02.4 | `tables.test.ts` "Delete table" (removes only the table, does nothing outside one); `tables.spec.ts` "Delete table removes the whole table", "Delete table is on the column handle too" |
| DR-TA-02.5 | `tables.test.ts` "dragging rows and columns" (row, column with its alignment, row dropped on the header row); `tables.spec.ts` "a row is dragged by its handle to another place" |
| DR-TA-03.1, DR-TA-03.2 | `tables.test.ts` "editing a padded table writes it compact…", "editing a cell of a compact table…"; every test above compares the whole file, so the other table and the paragraphs are unchanged |
| Look of the added buttons | Checked by eye in a Chromium screenshot of the column and row toolbars: Lucide outline icons in Crepe's outline colour, with "No alignment" and "Delete table" tooltips |

## Open questions

- **OQ-01 Decided (2026-12-09), following the fixed style:** compact tables, so editing one cell changes one line in the diff. In a table written with a `|---|` delimiter row, as in this repo's docs, the delimiter row is also rewritten (`| - |`) when the table is first edited, so that edit changes two lines.
- **OQ-02 Decided (2026-12-10):** no size picker. Crepe inserts 3 × 3 and the table is resized with the handles. A picker may come with KIMP-006's Insert > Table.
- **OQ-03 Decided (2026-12-10):** the Insert menu part of DR-TA-01.1 is delivered with KIMP-006, as for KIMP-010 OQ-05.
- **OQ-04 Decided (2026-12-10):** add a "none" alignment to Crepe's column handle, and write new tables without alignment (`| - |`) instead of Crepe's left alignment (`| :- |`).
- **OQ-05 Decided (2026-12-10):** add a Delete table button to the table's handle toolbar, rather than relying on the block handle.
- **OQ-06 Decided (2026-12-10):** keep Crepe's drag reordering of rows and columns, with round-trip tests that only the table's lines change.
