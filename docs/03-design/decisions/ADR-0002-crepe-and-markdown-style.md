# ADR-0002: Milkdown Crepe editor and a fixed Markdown style

**Status:** Accepted, amended 2026-12-09 by the foundation spike (see [Amendment](#amendment-2026-12-09-preserve-source))
**Carried out:** 2026-12-09 (Foundation: KIMP-018, 019, 021, 027, 028)
**Date:** 2026-12-09

## Context

Kimeru-MarkDown needs a WYSIWYG editor with toolbars, tables, lists, links, images and code blocks, and must save files without disturbing Git diffs more than necessary (KIMP-028). Milkdown offers two routes: its ready-made **Crepe** editor, or its core presets with a custom UI. Milkdown also regenerates Markdown from its document model on save, so a file's original style (for example `*` bullets or padded tables) isn't automatically kept.

## Decision

| Question | Decision | Why |
|---|---|---|
| Editor | Milkdown **Crepe**, configured through its feature flags and options (see KIMP-005 for the settings). Crepe's Latex and AI features are off | Crepe already provides the toolbars, block editing, tables, link tooltips, image blocks and CodeMirror code blocks. Configuring them is far less work than rebuilding them |
| Style of written Markdown | One **fixed style** for new and edited content (see KIMP-018) | Predictable output, one tested configuration |
| Existing files in another style | **Untouched blocks keep their original text** (Milkdown's `preserveSource`). Only a block the user edits is rewritten, in the fixed style. There's no first-save restyle | Found by the foundation spike: Milkdown 7.25 supports it out of the box, so the one-off reformatting diff originally accepted isn't needed |
| Limits | Rewriting an edited block may only change syntax that doesn't affect meaning. Text, link targets, code content, frontmatter, `@path` lines, unsupported content, line endings, the final newline and the byte order mark are never changed (KIMP-028) | Restyling the edited block is acceptable, losing or changing content isn't |

## Consequences

- Opening and saving a file without edits gives back identical bytes, so nothing is written (KIMP-003 FR-SV-001).
- Editing a block can restyle that block's lines (for example a padded table becomes compact). The diff stays within the edited block.
- Crepe's look has to be adjusted to fit the shadcn/Tailwind UI, through its theme options rather than changes to its source.
- Every Crepe feature that's turned on must pass the round-trip and clean-save tests. A feature that writes non-standard Markdown gets configured or turned off.

## Amendment 2026-12-09: preserve source

The original decision accepted a one-off restyle of the whole file on its first save. The foundation spike (KIMP-028 HLR-MD-04) found that Crepe 7.25's `preserveSource` option keeps the original text of every block that wasn't edited, and the user agreed to adopt it. The configuration lives in `KimeruMD-WebApp/src/modules/markdown-processing/markdown-config.ts`.

### Findings

Measured with Vitest on copies of `CLAUDE.md`, `.claude/rules/frontend.md`, `docs/01-product/project-scope.md`, `docs/03-design/architecture/tech-stack.md`, a requirements file and a fixture with every element (`markdown-processing/fixtures/`), each also with CRLF, no final newline and a BOM.

**Without edits:** every file comes back byte for byte with `preserveSource`. Without it, the normal serialiser drops CRLF, the BOM and a missing final newline, turns frontmatter into `***` plus a list, and restyles most files.

**Editing a block:** only that block's lines change, and every other block is identical in the document. Milkdown keeps the original markers it knows (`*`, `+` and `-` bullets, `1)` numbering, `_` and `__` emphasis), even in the edited block. The edited block can otherwise change in these meaning-preserving ways:

| Change in the edited block | Example |
|---|---|
| Setext heading becomes ATX, closing `#`s dropped | `Title` / `=====` → `# Title` |
| Tilde and indented code become backtick fences | `~~~` → ```` ``` ```` |
| Tables become compact, delimiter cells shortened | `\| :--- \|` → `\| :- \|` |
| Hard break with two spaces becomes a backslash | `line  ` → `line\` |
| Entities are decoded | `&copy;` → `©` |
| Bare URLs and emails get angle brackets | `https://x.com` → `<https://x.com>` |
| A reference link becomes inline, with the same URL and title. Its definition is dropped once nothing refers to it any more | `[a][r]` → `[a](url "title")` |
| A loose list gets a blank line between every item | |

**Content changes found and fixed** (DR-MD-04.2): in an edited block the serialiser escaped `@~/path` as `@\~/path` (breaking the Claude Code import), `> [!NOTE]` as `> \[!NOTE]` (breaking the GitHub alert) and `[[wiki]]` as `\[\[wiki]]`. A wrapper around Milkdown's `text` handler (`keep-literals.ts`) writes these back as typed.

**Frontmatter:** Milkdown has no frontmatter support, so `---` YAML on the first line is split off before parsing and joined back on save (`frontmatter.ts`). It's shown in a Properties block above the editor.

**Not changed by an edit nearby:** HTML blocks, HTML comments, XML-style tags, footnotes, `$math$` (Latex is off), definition lists, emoji shortcodes, and reference definitions that are still used.
