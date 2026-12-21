# KIMP-022 Maintain compatibility with CommonMark and supported Markdown extensions

**Module:** Markdown Processing · **Depends on:** KIMP-019 · **Status:** Agreed

Kimeru-MarkDown's files are read by GitHub, VS Code and Claude Code, so it follows CommonMark plus GitHub Flavored Markdown (GFM), which all three understand.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-CM-01 | Support CommonMark |
| HLR-CM-02 | Support the GFM extensions |
| HLR-CM-03 | Define what isn't supported |

## Detailed and functional requirements

### HLR-CM-01: Support CommonMark

- **DR-CM-01.1** All CommonMark block and inline elements are parsed and generated correctly: headings (ATX and setext), paragraphs, line breaks, emphasis, code spans, fenced and indented code, blockquotes, lists, rules, links (inline, reference and autolinks), images, HTML blocks and inline HTML, entities and backslash escapes.
  - **FR-CM-001** Tests cover a curated sample: at least one case per element and notable edge cases, plus the real-file fixtures (KIMP-019). The full spec suite isn't run.

### HLR-CM-02: Support the GFM extensions

- **DR-CM-02.1** Tables, task list items, strikethrough and extended autolinks (bare URLs) are supported.

### HLR-CM-03: Define what isn't supported

- **DR-CM-03.1** Anything else is unsupported content and is preserved as described in KIMP-023: footnotes, math (`$…$`; Crepe's Latex feature is turned off, see KIMP-005), definition lists, GitHub alerts (until KIMP-015 OQ-01 is decided), emoji shortcodes, and wiki links.

## Out of scope

- Non-standard extensions such as Obsidian or Typora syntax.

## Verification

Tests are in `KimeruMD-WebApp/src/modules/markdown-processing/`.

| Requirement | How |
|---|---|
| DR-CM-01.1, FR-CM-001 | `commonmark.test.ts` "CommonMark blocks" and "CommonMark inlines": each element on its own, checking the node or mark it becomes and that the file saves unchanged (ATX and setext headings, fences, indented code, rules, lists, inline, reference and autolinks, images, HTML, entities, escapes, hard and soft breaks). `round-trip.test.ts` runs the real-file fixtures and `elements.md`, which has every element together |
| DR-CM-02.1 | `commonmark.test.ts` "GFM extensions": tables with alignment, task items, strikethrough, bare URLs and `www.` links |
| DR-CM-03.1 | `commonmark.test.ts` "unsupported syntax stays as written" (math, definition lists, alerts, emoji shortcodes, wiki links, footnotes, an Obsidian highlight); `round-trip.test.ts` "keeps unsupported inline content in an edited paragraph", "keeps a GitHub alert marker in an edited alert". How it's shown is KIMP-023 HLR-UC-02 |

## Open questions

- **OQ-01 Decided (2026-12-09):** footnotes stay unsupported content, preserved byte for byte and shown raw. May be revisited once the round-trip is proven.
- **OQ-02 Decided (2026-12-09):** a curated sample, not the full spec suite.
