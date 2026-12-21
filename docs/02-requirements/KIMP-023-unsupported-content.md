# KIMP-023 Preserve unsupported Markdown content whenever possible to prevent unintended data loss

**Module:** Markdown Processing · **Depends on:** KIMP-019, KIMP-022 · **Status:** Agreed

Anything Kimeru-MarkDown can't show as formatted content must still survive editing, and the user must be able to see that it's there.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-UC-01 | Never drop or alter unsupported content |
| HLR-UC-02 | Show unsupported content and allow editing it as text |

## Detailed and functional requirements

### HLR-UC-01: Never drop or alter unsupported content

- **DR-UC-01.1** Unsupported content (KIMP-022 HLR-CM-03, HTML blocks, HTML comments, and anything the parser can't map) is saved byte for byte, including its surrounding blank lines.
  - **FR-UC-001** Fixtures include each kind of unsupported content. Tests check that a file saved without edits is identical, and that editing a nearby block leaves the unsupported content identical.
- **DR-UC-01.2** Unsupported inline content (for example inline HTML, `$math$`, `[^1]`) is kept inside its paragraph, and editing the paragraph's other text doesn't change it.

### HLR-UC-02: Show unsupported content and allow editing it as text

- **DR-UC-02.1** Unsupported blocks are shown as a monospace "raw Markdown" block with a subtle label (for example "HTML" or "Footnote"), so it's clear they're not formatted.
- **DR-UC-02.2** The raw text of an unsupported block can be edited in place. What the user types is saved as is.
- **DR-UC-02.3** HTML comments (`<!-- … -->`) are shown as a muted, collapsible line rather than hidden.

## Out of scope

- Rendering HTML visually. HTML, including simple tags such as `<details>` and `<br>`, is always shown raw.

## Design

The display is in `document-editing/unsupported-content.ts`; the document and the Markdown are untouched, so preservation stays with `preserveSource` (ADR-0002).

- **HTML block** (a paragraph holding only HTML): a monospace block labelled "HTML", its text in a textarea that edits the node's raw value.
- **HTML comment:** a muted monospace line with no label. A comment of more than one line starts collapsed to its first line, with a toggle to expand it for editing.
- **Inline HTML:** muted monospace raw text inside the paragraph; not editable on its own (delete it, or edit around it).
- **Footnotes:** shown as their syntax, `[^1]` in the text and a block labelled "Footnote" starting `[^1]:`. Milkdown parses them, so the note's text edits like a paragraph.
- **Math (`$$`) and definition lists:** Milkdown keeps them as paragraph text, already editable; they get a "Math" or "Definition list" label and keep their lines.

## Verification

Tests are in `KimeruMD-WebApp/`: `src/modules/markdown-processing/` (round-trip), `src/modules/document-editing/unsupported-content.test.tsx` (the editor component, in jsdom) and `tests/e2e/unsupported-content.spec.ts` (real Chromium, saved file checked).

| Requirement | How |
|---|---|
| DR-UC-01.1, FR-UC-001 | `elements.md` has HTML blocks, comments, XML-style tags, `<details>`, footnotes, `$$` math, a definition list, emoji shortcodes and wiki links. `round-trip.test.ts` "opening and saving without edits" (identical bytes in every variant), "editing one block" (every other block's lines unchanged), "keeps HTML blocks, comments and XML-style tags next to an edited block", "saves an edited HTML block as typed, changing only its lines"; `commonmark.test.ts` "unsupported syntax stays as written" |
| DR-UC-01.2 | `round-trip.test.ts` "keeps unsupported inline content in an edited paragraph"; `unsupported-content.test.tsx` "keeps inline HTML as raw text inside its paragraph" |
| DR-UC-02.1 | `unsupported-content.test.tsx` "labels HTML, footnote, math and definition list blocks", "shows an HTML block as its text in a monospace block", "shows footnotes as their syntax"; `unsupported-content.spec.ts` "shows unsupported content raw and labelled". The look was checked in light and dark Chromium screenshots |
| DR-UC-02.2 | `unsupported-content.test.tsx` "saves what is typed into an HTML block as is, and nothing else changes", "shows the old text again on undo", "is read-only when the file is"; `unsupported-content.spec.ts` "typing into raw HTML saves it as typed, changing only its line" |
| DR-UC-02.3 | `unsupported-content.test.tsx` "shows a one-line comment as a muted, editable line", "collapses a longer comment to its first line, and expands it"; `unsupported-content.spec.ts` "a long comment expands to edit and collapses again" |

## Open questions

- **OQ-01 Decided (2026-12-09):** HTML is always shown raw, never rendered.
