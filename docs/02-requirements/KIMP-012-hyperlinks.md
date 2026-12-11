# KIMP-012 Insert and edit hyperlinks

**Module:** Document Editing · **Depends on:** KIMP-005, KIMP-028 · **Status:** Agreed

Following a link to another file in the workspace is covered by KIMP-029.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-LK-01 | Insert, edit and remove links |
| HLR-LK-02 | Keep the file's link syntax |

## Detailed and functional requirements

### HLR-LK-01: Insert, edit and remove links

- **DR-LK-01.1** `Ctrl+K`, the top bar's link button and the selection toolbar's link button open Crepe's link popover, which has a URL field (OQ-02). Insert > Link is delivered with the menu, KIMP-006 (OQ-05).
  - **FR-LK-001** With text selected, the link is applied to the selection. With nothing selected, the URL is inserted as the link's text. With the cursor in a link, `Ctrl+K` edits that link's URL.
  - **FR-LK-002** Pasting a URL over selected text makes the selection a link to it.
- **DR-LK-01.2** A small popover shows the link's URL with Copy, Edit and Remove link actions. It appears when the mouse is over a link (Crepe's behaviour) and when the text cursor is in a link (OQ-03). The Open action comes with KIMP-029 (OQ-04).
  - **FR-LK-003** "Remove link" keeps the text and removes the link.
  - **FR-LK-004** Clicking a relative URL in the popover does nothing, instead of opening a broken browser tab. `http(s)` and `mailto:` URLs open in a new tab (Crepe's behaviour).
- **DR-LK-01.3** Suggesting workspace files in the URL field is delivered with KIMP-029 (OQ-01).

### HLR-LK-02: Keep the file's link syntax

- **DR-LK-02.1** Links in blocks that weren't edited keep their form: inline `[text](url)`, reference `[text][ref]` with its definition, and autolinks `<https://…>` (KIMP-028). In an edited block, a reference link becomes inline with the same URL and title, and its definition is dropped once nothing refers to it; a bare URL gets angle brackets (the fixed style, ADR-0002 and KIMP-018).
- **DR-LK-02.2** Link titles (`[text](url "title")`) and angle-bracketed URLs are kept, also in an edited block.
- **DR-LK-02.3** New links are written inline: `[text](url)`.

## Out of scope

- Checking whether external URLs work.
- A Text field in the link popover (OQ-02).

## Open questions

- **OQ-01 Decided (2026-12-11):** file-path suggestions in the URL field come with KIMP-029, which already resolves paths within the workspace.
- **OQ-02 Decided (2026-12-11):** use Crepe's link popover, which has a URL field only, instead of a custom dialog with Text and URL fields. To link existing words, select them first.
- **OQ-03 Decided (2026-12-11):** keep Crepe's popover on mouse hover, and also show it when the text cursor is in a link, so links can be reached from the keyboard.
- **OQ-04 Decided (2026-12-11):** the popover's Open action is delivered with KIMP-029. Until then a relative URL in the popover isn't clickable (FR-LK-004).
- **OQ-05 Decided (2026-12-11):** the Insert menu part of DR-LK-01.1 is delivered with KIMP-006, as for KIMP-010 OQ-05 and KIMP-011 OQ-03.
