# KIMP-029 Follow relative links between Markdown files

**Module:** Document Editing · **Depends on:** KIMP-012, KIMP-025 · **Status:** Agreed

Repository docs link to each other constantly (for example `[ADR-0001](../decisions/ADR-0001-client-side-web-app.md)`). Following those links should work like it does on GitHub.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-FL-01 | Open linked workspace files |
| HLR-FL-02 | Jump to headings |
| HLR-FL-03 | Handle external and broken links |

## Detailed and functional requirements

### HLR-FL-01: Open linked workspace files

- **DR-FL-01.1** `Ctrl+click` on a link, or "Open" in the link popover (KIMP-012), follows it. A plain click only places the cursor, so links can still be edited.
- **DR-FL-01.5** KIMP-029 adds the "Open" action to Crepe's link popover (KIMP-012 OQ-04), and makes its relative URLs clickable.
- **DR-FL-01.6** The link popover's URL field suggests the workspace's Markdown files, as paths relative to the current file, as a path is typed (KIMP-012 OQ-01).
- **DR-FL-01.2** A relative link to a Markdown file in the workspace makes that file the current file: autosave the current file, focus the target in the explorer (expanding its folders) and load it in the preview tab, or activate its tab if it has one (KIMP-040 OQ-04).
  - **FR-FL-001** Paths are resolved relative to the current file. Paths starting with `/` are resolved from the workspace root.
  - **FR-FL-002** URL-encoded characters (for example `%20`) are decoded.
  - **FR-FL-003** A link to a folder opens the folder's `README.md` if it has one; otherwise the folder is expanded and selected in the explorer (OQ-02).
  - **FR-FL-004** A link to a workspace file that isn't Markdown shows "Can't open name: only Markdown files open in KimeruMD" and changes nothing (OQ-02).
- **DR-FL-01.3** `@path` references in `CLAUDE.md` follow the same rules (KIMP-027).
- **DR-FL-01.4** Each followed link adds a navigation history entry, so `Alt+Left` returns to the previous file (KIMP-035).

### HLR-FL-02: Jump to headings

- **DR-FL-02.1** A link with a `#heading` fragment scrolls to that heading after opening the file. A link with only `#heading` scrolls within the current file.
- **DR-FL-02.2** Fragments are matched using GitHub's heading-anchor rules (lowercase, spaces become `-`, punctuation removed).

### HLR-FL-03: Handle external and broken links

- **DR-FL-03.1** `http(s)` and `mailto:` links open in a new browser tab.
- **DR-FL-03.2** A link to a missing file or heading shows a message ("Not found: path"). A missing file changes nothing; a missing heading in another file opens that file at the top, as GitHub does (OQ-03).
- **DR-FL-03.3** A link outside the workspace shows a message that it can't be opened.

## Out of scope

- Updating links automatically when files are renamed.
- A list of backlinks to the current file.

## Open questions

- **OQ-01 Decided (2026-12-09):** yes; added as KIMP-035.
- **OQ-02 Decided (2026-12-11):** the explorer lists only Markdown files, so a link to another kind of file shows a message instead of opening it, and a link to a folder opens its `README.md`, as GitHub shows it, or selects the folder in the explorer if it has none.
- **OQ-03 Decided (2026-12-11):** whether a heading exists is known only once the file is loaded, so a link to a missing heading in another file opens the file at the top with the "Not found" message. A missing heading in the current file changes nothing.
