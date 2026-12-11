# KIMP-029 Follow relative links between Markdown files

**Module:** Document Editing · **Depends on:** KIMP-012, KIMP-025 · **Status:** Draft. Resolve the open questions with the user before implementing.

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
- **DR-FL-01.6** The link popover's URL field suggests workspace files as a relative path is typed (KIMP-012 OQ-01).
- **DR-FL-01.2** A relative link to a file in the workspace makes that file the current file: autosave the current file, focus the target in the explorer (expanding its folders) and load it.
  - **FR-FL-001** Paths are resolved relative to the current file. Paths starting with `/` are resolved from the workspace root.
  - **FR-FL-002** URL-encoded characters (for example `%20`) are decoded.
- **DR-FL-01.3** `@path` references in `CLAUDE.md` follow the same rules (KIMP-027).
- **DR-FL-01.4** Each followed link adds a navigation history entry, so `Alt+Left` returns to the previous file (KIMP-035).

### HLR-FL-02: Jump to headings

- **DR-FL-02.1** A link with a `#heading` fragment scrolls to that heading after opening the file. A link with only `#heading` scrolls within the current file.
- **DR-FL-02.2** Fragments are matched using GitHub's heading-anchor rules (lowercase, spaces become `-`, punctuation removed).

### HLR-FL-03: Handle external and broken links

- **DR-FL-03.1** `http(s)` and `mailto:` links open in a new browser tab.
- **DR-FL-03.2** A link to a missing file or heading shows a message ("Not found: path") and changes nothing.
- **DR-FL-03.3** A link outside the workspace shows a message that it can't be opened.

## Out of scope

- Updating links automatically when files are renamed.
- A list of backlinks to the current file.

## Open questions

- **OQ-01 Decided (2026-12-09):** yes; added as KIMP-035.
