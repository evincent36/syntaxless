# KIMP-025 Explorer panel

**Module:** Document Management · **Depends on:** KIMP-002 · **Status:** Draft. Resolve the open questions with the user before implementing.

The explorer is the left panel showing the workspace as a tree. It should look like the file panel in the Claude Code desktop app: see [tree_view.png](tree_view.png). Only one file is open at a time, and the editor always shows the file that has focus in the explorer.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-XP-01 | Show the workspace as a tree |
| HLR-XP-02 | Open the focused file in the editor |
| HLR-XP-03 | Filter the tree |
| HLR-XP-04 | Keep the tree up to date |

## Detailed and functional requirements

### HLR-XP-01: Show the workspace as a tree

- **DR-XP-01.1** The panel header shows the current file's name (as in the screenshot), or the workspace name when no file is open.
- **DR-XP-01.2** Folders are listed first, then files, each sorted alphabetically (case-insensitive). Folders have a chevron and expand or collapse on click.
  - **FR-XP-001** Dot-folders and dot-files (for example `.claude/`, `.github/`, `.gitignore`) are shown.
  - **FR-XP-002** `.git/` and `node_modules/` are hidden. See OQ-02.
  - **FR-XP-003** Folders are read when first expanded, not all at once, so large repositories open quickly.
- **DR-XP-01.3** Files have an icon by type (Markdown, image, other), and non-Markdown files are visually muted. See OQ-01.
- **DR-XP-01.4** The panel is on the left by default, can be resized by dragging its edge, and can be collapsed (View menu and shortcut).

### HLR-XP-02: Open the focused file in the editor

- **DR-XP-02.1** The file that has focus in the tree is the current file. Clicking a Markdown file, or moving to it with the arrow keys, autosaves the previous file (KIMP-031) and loads the new one (KIMP-002).
  - **FR-XP-004** Moving quickly through the tree with the arrow keys loads only the file the user settles on (after about 150 ms), not every file passed over.
- **DR-XP-02.2** The current file is highlighted, and its parent folders are expanded so it's visible.
- **DR-XP-02.3** The tree is fully usable from the keyboard: Up and Down move, Right expands or enters a folder, Left collapses or goes to the parent, Home and End jump, and typing a letter jumps to the next matching name.

### HLR-XP-03: Filter the tree

- **DR-XP-03.1** A filter box at the top of the panel ("Filter files") narrows the tree to files whose name or path contains the text, case-insensitive, and keeps their parent folders visible.
  - **FR-XP-005** Filtering searches the whole workspace, including folders that haven't been expanded yet.
  - **FR-XP-006** Escape clears the filter, and Down moves from the filter box into the results.

### HLR-XP-04: Keep the tree up to date

- **DR-XP-04.1** Files and folders created, deleted or renamed by other tools appear in the tree within a few seconds, as part of the change checks in KIMP-026.
- **DR-XP-04.2** Expanded folders and the current file stay as they were when the tree refreshes.

## Out of scope

- Git status badges (such as the `M` in the screenshot): a browser app can't read Git status.
- Renaming, moving, deleting or copying files and folders. See OQ-03.
- Searching file contents.

## Open questions

- **OQ-01** Should non-Markdown files be shown at all? If shown, should clicking one do nothing, or open it read-only as plain text?
- **OQ-02** Should `.gitignore` be honoured (hiding build output such as `dist/`), or is a fixed hide list (`.git`, `node_modules`) enough?
- **OQ-03** Are rename and delete wanted in the explorer? They're common needs when reorganising docs, but they aren't in the scope yet.
