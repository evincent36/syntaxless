# KIMP-023 Preserve unsupported Markdown content whenever possible to prevent unintended data loss

**Module:** Markdown Processing · **Depends on:** KIMP-019, KIMP-022 · **Status:** Draft. Resolve the open questions with the user before implementing.

Anything KimeruMD can't show as formatted content must still survive editing, and the user must be able to see that it's there.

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

- Rendering HTML blocks visually. See OQ-01.

## Open questions

- **OQ-01** Should simple HTML (for example `<details>`, `<br>`, `<img width=…>`) be rendered, or always shown raw? Rendering it is risky for round-trips.
