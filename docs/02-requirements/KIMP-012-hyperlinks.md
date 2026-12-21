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

- **DR-LK-01.1** `Ctrl+K`, the toolbar's Link button (KIMP-007) and the selection toolbar's link button open Crepe's link popover, which has a URL field (OQ-02). Insert > Link is delivered with the menu, KIMP-006 (OQ-05).
  - **FR-LK-001** With text selected, the link is applied to the selection. With nothing selected, the URL is inserted as the link's text. With the cursor in a link, `Ctrl+K` edits that link's URL.
  - **FR-LK-002** Pasting a URL over selected text makes the selection a link to it.
- **DR-LK-01.2** A small popover shows the link's URL with Copy, Edit and Remove link actions. It appears when the mouse is over a link (Crepe's behaviour) and when the text cursor is in a link (OQ-03). The Open action comes with KIMP-029 (OQ-04).
  - **FR-LK-003** "Remove link" keeps the text and removes the link.
  - **FR-LK-004** Clicking a relative URL in the popover follows it in Kimeru-MarkDown (KIMP-029 DR-FL-01.5), never opening a broken browser tab. `http(s)` and `mailto:` URLs open in a new tab (Crepe's behaviour).
- **DR-LK-01.3** The URL field suggests workspace files, delivered with KIMP-029 (OQ-01, DR-FL-01.6).

### HLR-LK-02: Keep the file's link syntax

- **DR-LK-02.1** Links in blocks that weren't edited keep their form: inline `[text](url)`, reference `[text][ref]` with its definition, and autolinks `<https://…>` (KIMP-028). In an edited block, a reference link becomes inline with the same URL and title, and its definition is dropped once nothing refers to it; a bare URL gets angle brackets (the fixed style, ADR-0002 and KIMP-018).
- **DR-LK-02.2** Link titles (`[text](url "title")`) and angle-bracketed URLs are kept, also in an edited block.
- **DR-LK-02.3** New links are written inline: `[text](url)`.

## Out of scope

- Checking whether external URLs work.
- A Text field in the link popover (OQ-02).

## Verification

Crepe's link tooltip provides the popover: the toolbar's and selection toolbar's link buttons open its URL field (through `Ctrl+K`'s command), and hovering a link shows its URL with Copy, Edit and Remove. A new link's URL is checked by Milkdown's `sanitizeLinkHref`, so an empty or unsafe URL (such as `javascript:`) changes nothing. Kimeru-MarkDown adds the following in `document-editing/link-commands.ts`:

- `openLinkEditorCommand` on `Ctrl+K`: edits the link at the cursor, or opens the URL field for the selection. The menu (KIMP-006) reuses it.
- A DOM paste handler that links the selection when the pasted text is one `http(s)://` or `mailto:` URL, ahead of Milkdown's clipboard plugin.
- The popover also shows while the text cursor is in or next to a link. Crepe has no option for this, so the preview tooltip's view is wrapped: while the cursor is in a link, Crepe's hover handler shows that link instead of hiding the popover.
- A click on a relative URL in the popover is stopped (FR-LK-004); with a workspace it follows the link instead, and the popover has an Open button (KIMP-029).

How Crepe behaves:

- With nothing selected, the URL becomes the link's text, so it's saved as an autolink `<https://…>`.
- Crepe's popover URL opens `http(s)` and `mailto:` links in a new tab.

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/links.test.ts` (jsdom, keys through the editor's keymaps, Crepe's URL field filled and confirmed, saved text compared in full) and `tests/e2e/links.spec.ts` (real Chromium, keyboard, toolbar, paste and popover buttons, saved file compared in full).

| Requirement | How |
|---|---|
| DR-LK-01.1, FR-LK-001 | `links.test.ts` "Ctrl+K opens the URL field" (selection, nothing selected, in a link, empty or unsafe URL, Escape); `links.spec.ts` "Ctrl+K links the selected text…", "the toolbar link button opens the same URL field". The selection toolbar's button runs the same command (KIMP-007 DR-TB-02.1). Insert > Link by KIMP-006 (OQ-05) |
| FR-LK-002 | `links.test.ts` "pasting a URL over selected text makes it a link" (http, mailto over a link, and text, cursor and cross-block selections left to the normal paste); `links.spec.ts` "pasting a URL over selected text…" |
| DR-LK-01.2 | `links.spec.ts` "the popover shows while the text cursor is in a link…" (reached by keyboard, kept while the mouse is elsewhere, hidden when the cursor leaves), "the popover shows on mouse hover…", "Edit in the popover changes the URL…"; `links.test.ts` "the link at the cursor" |
| FR-LK-003 | `links.test.ts` "Remove link keeps the text"; `links.spec.ts` "Remove link in the popover keeps the text" |
| FR-LK-004 | `links.spec.ts` "a relative URL in the popover is followed in Kimeru-MarkDown, not in a browser tab" |
| DR-LK-01.3 | KIMP-029 DR-FL-01.6's tests |
| DR-LK-02.1, DR-LK-02.2, DR-LK-02.3 | `links.test.ts` "link syntax on save" (every form untouched, other blocks edited, every block edited, a shared definition kept, a new link written inline); the fixture round-trip tests (KIMP-028 FR-MD-003) edit every block of files with links |
| Look of the popover on the cursor | Crepe's own popover, unchanged; checked in the Chromium tests above |

## Open questions

- **OQ-01 Decided (2026-12-11):** file-path suggestions in the URL field come with KIMP-029, which already resolves paths within the workspace.
- **OQ-02 Decided (2026-12-11):** use Crepe's link popover, which has a URL field only, instead of a custom dialog with Text and URL fields. To link existing words, select them first.
- **OQ-03 Decided (2026-12-11):** keep Crepe's popover on mouse hover, and also show it when the text cursor is in a link, so links can be reached from the keyboard.
- **OQ-04 Decided (2026-12-11):** the popover's Open action is delivered with KIMP-029. Until then a relative URL in the popover isn't clickable (FR-LK-004).
- **OQ-05 Decided (2026-12-11):** the Insert menu part of DR-LK-01.1 is delivered with KIMP-006, as for KIMP-010 OQ-05 and KIMP-011 OQ-03.
