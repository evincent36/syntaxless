# KIMP-012 Insert and edit hyperlinks

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Draft. Resolve the open questions with the user before implementing.

Following a link to another file in the workspace is covered by KIMP-029.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-LK-01 | Insert, edit and remove links |
| HLR-LK-02 | Keep the file's link syntax |

## Detailed and functional requirements

### HLR-LK-01: Insert, edit and remove links

- **DR-LK-01.1** `Ctrl+K`, Insert > Link and the toolbar open a link dialog with text and URL fields.
  - **FR-LK-001** With text selected, the text field is pre-filled and the link is applied to the selection.
  - **FR-LK-002** Pasting a URL over selected text makes it a link.
- **DR-LK-01.2** With the cursor in a link, a small popover shows the URL with Edit, Remove link and Open actions.
  - **FR-LK-003** "Remove link" keeps the text and removes the link.
- **DR-LK-01.3** The URL field suggests workspace files as you type a relative path. See OQ-01.

### HLR-LK-02: Keep the file's link syntax

- **DR-LK-02.1** Untouched links keep their form: inline `[text](url)`, reference `[text][ref]` with its definition, and autolinks `<https://…>` (KIMP-028).
- **DR-LK-02.2** Link titles (`[text](url "title")`) and angle-bracketed URLs are kept.
- **DR-LK-02.3** New links are written inline: `[text](url)`.

## Out of scope

- Checking whether external URLs work.

## Open questions

- **OQ-01** Is file-path autocompletion in the link dialog wanted now, or later with KIMP-029?
