# KIMP-011 Create and edit Markdown tables

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

GFM tables are used heavily in repository docs (feature lists, ADR indexes, test strategies), so editing them visually is one of the biggest gains over editing raw Markdown.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-TA-01 | Insert a table |
| HLR-TA-02 | Edit a table's content and structure |
| HLR-TA-03 | Save tables without reformatting untouched ones |

## Detailed and functional requirements

### HLR-TA-01: Insert a table

- **DR-TA-01.1** Insert > Table inserts a table with a header row, choosing the number of rows and columns (default 3 × 3).

### HLR-TA-02: Edit a table's content and structure

- **DR-TA-02.1** Cells are edited in place and can contain inline formatting, inline code and links (no block content, as in GFM).
  - **FR-TA-001** `Tab` moves to the next cell and `Shift+Tab` to the previous one. `Tab` in the last cell adds a row.
  - **FR-TA-002** A pipe character typed in a cell is escaped (`\|`) on save.
- **DR-TA-02.2** Rows and columns can be added above, below, left and right, and deleted, from a context menu or a table toolbar.
- **DR-TA-02.3** Column alignment (left, centre, right, none) can be set per column.
- **DR-TA-02.4** The whole table can be deleted.

### HLR-TA-03: Save tables without reformatting untouched ones

- **DR-TA-03.1** A table the user didn't edit is saved exactly as it was, including its column padding and delimiter row (KIMP-028).
- **DR-TA-03.2** An edited table is written in a consistent style. See OQ-01.

## Out of scope

- Merged cells, multi-line cell content, sorting and formulas (not supported by GFM).

## Open questions

- **OQ-01** When a table is edited, should it be written compact (`| a | b |`, as in this repo's docs) or with padded, aligned columns? Aligned columns make every edit touch every row in the diff.
