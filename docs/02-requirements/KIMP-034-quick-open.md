# KIMP-034 Quick open

**Module:** Document Management · **Depends on:** KIMP-025 · **Status:** Draft. Resolve the open questions with the user before implementing.

A keyboard-driven file search, like VS Code's `Ctrl+P`, for jumping to a file by name in a large repository.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-QO-01 | Find and open a workspace file by name |

## Detailed and functional requirements

### HLR-QO-01: Find and open a workspace file by name

- **DR-QO-01.1** `Ctrl+P` (and File > Quick open) opens a search dialog over all Markdown files in the workspace, using the same file list as the explorer (KIMP-025).
  - **FR-QO-001** Matching is fuzzy on the file name and path (for example `techst` finds `docs/03-design/architecture/tech-stack.md`). Matched characters are highlighted, and each result shows its folder path.
  - **FR-QO-002** Files opened this session are listed first when the search box is empty.
- **DR-QO-01.2** Arrow keys move through the results, Enter opens the file and Escape closes the dialog.
  - **FR-QO-003** Opening a file autosaves the current file (KIMP-031), makes the chosen file current and focuses it in the explorer.
- **DR-QO-01.3** Results appear within 100 ms in a workspace of 2,000 Markdown files.

## Out of scope

- Searching file contents (see KIMP-032 OQ-01).
- Command palette actions (`>` commands). See OQ-01.

## Open questions

- **OQ-01** Should the dialog also run commands (typing `>` lists menu commands, as in VS Code)?
