# KIMP-033 Manage files and folders in the explorer

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Draft. Resolve the open questions with the user before implementing.

Reorganising docs means creating folders, renaming files and deleting old ones without leaving KimeruMD.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MF-01 | Create folders |
| HLR-MF-02 | Rename files and folders |
| HLR-MF-03 | Delete files and folders |

## Detailed and functional requirements

### HLR-MF-01: Create folders

- **DR-MF-01.1** "New folder" is available from the explorer's context menu and header. The name is typed inline, and is validated like file names (KIMP-001 FR-CD-003).
- **DR-MF-01.2** A new empty folder stays visible in the explorer for the rest of the session, even though it contains no Markdown files (KIMP-025).

### HLR-MF-02: Rename files and folders

- **DR-MF-02.1** `F2` or "Rename" in the context menu edits the name inline. Enter confirms and Escape cancels.
  - **FR-MF-001** Renaming a Markdown file to a name without `.md` or `.markdown` asks for confirmation, because the file will disappear from the explorer.
  - **FR-MF-002** A name that already exists is rejected, and nothing changes.
- **DR-MF-02.2** Renaming the current file autosaves it first, and it stays open under its new name.
- **DR-MF-02.3** The rename uses the browser's move support where available, and otherwise copies the file and deletes the original. Check current browser support with Context7 or the browser docs before implementing.

### HLR-MF-03: Delete files and folders

- **DR-MF-03.1** `Delete` or "Delete" in the context menu asks for confirmation, naming the item and warning that the browser deletes permanently (no Recycle Bin). Files tracked by Git can be restored with Git.
- **DR-MF-03.2** Deleting a folder lists how many files it contains in the confirmation.
- **DR-MF-03.3** Deleting the current file clears the editor and moves focus to the next item in the tree.

## Out of scope

- Moving files by drag and drop. See OQ-01.
- Updating links in other files when a file is renamed.

## Open questions

- **OQ-01** Is moving files between folders by drag and drop wanted?
