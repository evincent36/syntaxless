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

- **DR-TA-01.1** The top bar's table button and the slash menu insert a 3 × 3 table with a header row, which is then resized with the row and column handles (OQ-02). Insert > Table is delivered with the menu, KIMP-006 (OQ-03).

### HLR-TA-02: Edit a table's content and structure

- **DR-TA-02.1** Cells are edited in place and can contain inline formatting, inline code and links (no block content, as in GFM). `Enter` in a cell leaves the table, because a GFM cell holds one line (Milkdown's behaviour).
  - **FR-TA-001** `Tab` moves to the next cell and `Shift+Tab` to the previous one. `Tab` in the last cell adds a row.
  - **FR-TA-002** A pipe character typed in a cell is escaped (`\|`) on save.
- **DR-TA-02.2** Rows and columns can be added above, below, left and right, and deleted, from the table's row and column handles (Crepe's table toolbar).
- **DR-TA-02.3** Column alignment (left, centre, right, none) can be set per column from the column handle. Crepe has left, centre and right; KIMP-011 adds none (OQ-04).
  - **FR-TA-003** A new table's columns have no alignment, written `| - |`, like the tables in this repo's docs (OQ-04).
- **DR-TA-02.4** The whole table can be deleted with a Delete table button on the table's handle toolbar, which KIMP-011 adds (OQ-05).
- **DR-TA-02.5** Rows and columns can be dragged by their handles to reorder them (Crepe's behaviour, OQ-06). The header row stays the header.

### HLR-TA-03: Write tables in the fixed style

- **DR-TA-03.1** Tables are written compact (`| a | b |`, no padding), as in this repo's docs (KIMP-018). Padded tables in an existing file may be normalised when the table is edited (KIMP-028).
- **DR-TA-03.2** Cell content and column alignment are never changed by normalisation.

## Out of scope

- Merged cells, multi-line cell content, sorting and formulas (not supported by GFM).

## Open questions

- **OQ-01 Decided (2026-12-09), following the fixed style:** compact tables, so editing one cell changes one line in the diff.
- **OQ-02 Decided (2026-12-10):** no size picker. Crepe inserts 3 × 3 and the table is resized with the handles. A picker may come with KIMP-006's Insert > Table.
- **OQ-03 Decided (2026-12-10):** the Insert menu part of DR-TA-01.1 is delivered with KIMP-006, as for KIMP-010 OQ-05.
- **OQ-04 Decided (2026-12-10):** add a "none" alignment to Crepe's column handle, and write new tables without alignment (`| - |`) instead of Crepe's left alignment (`| :- |`).
- **OQ-05 Decided (2026-12-10):** add a Delete table button to the table's handle toolbar, rather than relying on the block handle.
- **OQ-06 Decided (2026-12-10):** keep Crepe's drag reordering of rows and columns, with round-trip tests that only the table's lines change.
