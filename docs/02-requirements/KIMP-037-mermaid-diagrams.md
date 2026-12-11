# KIMP-037 Render Mermaid diagrams

**Module:** Document Editing · **Depends on:** KIMP-014, KIMP-036 · **Status:** Draft. Resolve the open questions with the user before implementing.

Repository docs often contain Mermaid diagrams in ` ```mermaid ` code blocks, which GitHub renders. Crepe's CodeMirror feature has a preview hook for code blocks that can show a rendered diagram. Rendering needs the `mermaid` library, which isn't in the tech stack: record it in an ADR and add it to tech-stack.md before implementing.

## High-level requirements

| HLR | Capability |
|---|---|
| HLR-MM-01 | Show Mermaid code blocks as diagrams |
| HLR-MM-02 | Edit the diagram source |

## Detailed and functional requirements

### HLR-MM-01: Show Mermaid code blocks as diagrams

- **DR-MM-01.1** A code block with the language `mermaid` shows the rendered diagram.
  - **FR-MM-001** A diagram with a syntax error shows the error message and the source, never a blank block.
- **DR-MM-01.2** Diagrams match the app's colour scheme, light or dark as the theme picks (KIMP-038).
- **DR-MM-01.3** The Mermaid library is loaded only when a file contains a Mermaid block, so other files open as fast as before.

### HLR-MM-02: Edit the diagram source

- **DR-MM-02.1** A toggle on the block switches between the diagram and its source. Editing the source updates the diagram after a short pause.
- **DR-MM-02.2** The source is saved unchanged (KIMP-014 HLR-CB-02). Rendering never alters it.

## Out of scope

- Other diagram languages (PlantUML, Graphviz).
- Editing diagrams visually.

## Open questions

- **OQ-01** Should Mermaid blocks open showing the diagram or the source?
