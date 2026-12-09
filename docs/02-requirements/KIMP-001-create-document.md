# KIMP-001 Create new Markdown documents

**Module:** Document Management · **Depends on:** KIMP-025, KIMP-031 · **Status:** Draft. Resolve the open questions with the user before implementing.

Creating a file is mostly done inside the open workspace, such as adding a new doc under `docs/` or a new rule under `.claude/rules/`. Only one file is open at a time and files autosave, so a new document gets a name and a location before any editing starts.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-CD-01 | Create a new Markdown file in the workspace |
| HLR-CD-02 | Create a new Markdown file when no folder is open |

## Detailed and functional requirements

### HLR-CD-01: Create a new Markdown file in the workspace

- **DR-CD-01.1** The user can start a new file from the File menu, the explorer (context menu or a "New file" button) and a keyboard shortcut.
  - **FR-CD-001** The new file goes in the folder selected in the explorer, or the folder containing the selected file, or the workspace root if nothing is selected.
  - **FR-CD-002** The user types the file name inline in the explorer tree. `.md` is added if no extension is given.
- **DR-CD-01.2** Creating the file validates the name before writing.
  - **FR-CD-003** An empty name, characters invalid on Windows (`\ / : * ? " < > |`) or an existing name is rejected with an inline message, and nothing is written.
  - **FR-CD-004** Escape cancels without creating anything.
- **DR-CD-01.3** The new file opens straight away.
  - **FR-CD-005** The file is created empty (0 bytes), appears in the explorer, gets focus there and opens in the editor with the cursor in the first line. Autosaving the previous file follows KIMP-031.

### HLR-CD-02: Create a new Markdown file when no folder is open

- **DR-CD-02.1** With no workspace, "New file" asks where to save it before editing starts.
  - **FR-CD-006** The browser's save dialog opens with a suggested name of `untitled.md`. Cancelling creates nothing.
  - **FR-CD-007** After saving, the file opens in the editor and autosaves like any other file. The explorer stays empty until a folder is opened.

## Out of scope

- Templates for new files (for example a starter `CLAUDE.md` or rules file with frontmatter).
- Creating folders. See OQ-02.

## Open questions

- **OQ-01** Which shortcut should "New file" use? Browsers reserve `Ctrl+N` in a normal tab. A suggestion is `Alt+N`.
- **OQ-02** Should the explorer also be able to create folders (for example a new `docs/03-design/ux/`)?
- **OQ-03** Should file templates be added later, for example "New rule file" with a `paths:` frontmatter block?
