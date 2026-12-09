# ADR-0002: Milkdown Crepe editor and a fixed Markdown style

**Status:** Accepted
**Carried out:** Not yet
**Date:** 2026-12-09

## Context

KimeruMD needs a WYSIWYG editor with toolbars, tables, lists, links, images and code blocks, and must save files without disturbing Git diffs more than necessary (KIMP-028). Milkdown offers two routes: its ready-made **Crepe** editor, or its core presets with a custom UI. Milkdown also regenerates Markdown from its document model on save, so a file's original style (for example `*` bullets or padded tables) isn't automatically kept.

## Decision

| Question | Decision | Why |
|---|---|---|
| Editor | Milkdown **Crepe**, configured through its feature flags and options (see KIMP-005 for the settings). Crepe's Latex and AI features are off | Crepe already provides the toolbars, block editing, tables, link tooltips, image blocks and CodeMirror code blocks. Configuring them is far less work than rebuilding them |
| Style of written Markdown | One **fixed style** for everything KimeruMD writes (see KIMP-018) | Predictable output, one tested configuration, and files settle into a consistent style |
| Existing files in another style | A **one-off reformatting diff** on a file's first save is acceptable | Keeping every file's original style would need custom block-level preservation, a large and risky piece of work |
| Limits | Style normalisation may only change syntax that doesn't affect meaning. Text, link targets, code content, frontmatter, `@path` lines, unsupported content, line endings, the final newline and the byte order mark are never changed (KIMP-028) | Reformatting is acceptable, losing or changing content isn't |

## Consequences

- The first save of an existing file can produce a noticeable style-only diff. Review and commit it on its own, so later diffs show only real edits.
- Crepe's look has to be adjusted to fit the shadcn/Tailwind UI, through its theme options rather than changes to its source.
- Every Crepe feature that's turned on must pass the round-trip and clean-save tests. A feature that writes non-standard Markdown gets configured or turned off.
- The foundation spike (KIMP-028 HLR-MD-04) adds its findings here: which elements normalise, and any content changes that had to be fixed.
