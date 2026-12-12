# ADR-0008: Render Mermaid diagrams with the mermaid library

**Status:** Accepted
**Carried out:** 2026-12-11 (KIMP-037)
**Date:** 2026-12-11

## Context

Repository docs often hold Mermaid diagrams in ` ```mermaid ` code blocks, which GitHub renders. KIMP-037 shows them as diagrams in the editor. Crepe's code blocks already have a preview hook (`renderPreview`), a toggle between the diagram and the source, and an option to open showing only the preview, but drawing the diagram needs the Mermaid library, which isn't in the tech stack.

## Decision

| | |
|---|---|
| From | Mermaid blocks shown as plain code |
| To | The `mermaid` npm package (v12) draws the diagram in the block's preview, through Crepe's `renderPreview`. It's loaded with a dynamic `import()` the first time a Mermaid block needs drawing, so files without one never load it |
| Why | It's the library GitHub uses, so diagrams look as they do on GitHub, and Crepe's hook means no custom editor code |

Mermaid runs with its default `strict` security level (no click handlers or HTML labels from the source), and Crepe sanitises the SVG again before showing it.

## Consequences

- The production build gets a large separate chunk (Mermaid and the diagram types it loads), downloaded only when a file has a Mermaid block.
- The diagram is drawn twice, in the light and the dark theme, so switching theme needs no redraw (KIMP-037 DR-MM-01.2).
- jsdom can't lay out SVG, so drawing is tested in Playwright; unit tests replace the library.
- Rendering only reads the block's text: the Markdown is saved unchanged (KIMP-037 DR-MM-02.2).
