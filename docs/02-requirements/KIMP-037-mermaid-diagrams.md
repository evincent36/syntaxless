# KIMP-037 Render Mermaid diagrams

**Module:** Document Editing · **Depends on:** KIMP-014, KIMP-036 · **Status:** Agreed

Repository docs often contain Mermaid diagrams in ` ```mermaid ` code blocks, which GitHub renders. Crepe's CodeMirror feature has a preview hook for code blocks that can show a rendered diagram. Rendering uses the `mermaid` library ([ADR-0008](../03-design/decisions/ADR-0008-mermaid-diagrams.md)).

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MM-01 | Show Mermaid code blocks as diagrams |
| HLR-MM-02 | Edit the diagram source |

## Detailed and functional requirements

### HLR-MM-01: Show Mermaid code blocks as diagrams

- **DR-MM-01.1** A code block with the language `mermaid` shows the rendered diagram. It opens showing only the diagram, as GitHub does (OQ-01). A Mermaid block you create shows its source while you write it, with the diagram below it after each pause. Other code blocks are unchanged.
  - **FR-MM-001** A diagram with a syntax error shows the error message and the source, never a blank block.
- **DR-MM-01.2** Diagrams match the app's colour scheme, light or dark as the theme picks (KIMP-038), and switch with it without a redraw.
- **DR-MM-01.3** The Mermaid library is loaded only when a file contains a Mermaid block, so other files open as fast as before.

### HLR-MM-02: Edit the diagram source

- **DR-MM-02.1** A toggle on the block switches between the diagram and its source. Editing the source updates the diagram after a short pause (300 ms); the previous diagram stays until then.
- **DR-MM-02.2** The source is saved unchanged (KIMP-014 HLR-CB-02). Rendering never alters it.
- **DR-MM-02.3** A Mermaid block, even one showing only its diagram, is deleted with the Delete button on its toolbar or with Delete block (KIMP-041).

## Out of scope

- Other diagram languages (PlantUML, Graphviz).
- Editing diagrams visually.

## Open questions

- **OQ-01 Decided (2026-12-11):** Mermaid blocks open showing only the diagram (Crepe's `previewOnlyByDefault`). The toggle shows the source with the diagram below it. Amended the same day: a block created in the editor starts showing its source, because otherwise the source disappeared at the first pause while typing a new diagram. Crepe has no per-block option, so Kimeru-MarkDown decides when each block is first set up: a block that appears with the cursor in it is one being written.
