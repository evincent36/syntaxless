# Kimeru-MarkDown Documentation

| I want to know… | Look in |
|---|---|
| Why Kimeru-MarkDown exists, the feature list and each feature's status | [`01-product/project-scope.md`](01-product/project-scope.md) |
| What a feature must do | `02-requirements/KIMP-nnn-short-name.md`, e.g. [KIMP-001](02-requirements/KIMP-001-create-document.md) |
| What a term means | [`glossary.md`](glossary.md) |
| The tech stack and architecture | [`03-design/architecture/tech-stack.md`](03-design/architecture/tech-stack.md) |
| Why we chose X | [`03-design/decisions/`](03-design/decisions/README.md) (ADRs) |
| How to work, and when a feature is done | [`04-development/workflow.md`](04-development/workflow.md) |
| What's tested, and how to run it | [`05-testing/test-strategy.md`](05-testing/test-strategy.md) |

## Where new material goes

- **A new feature:** add a row to the project scope, then copy an existing file in `02-requirements/` to `KIMP-nnn-short-name.md` with a new two-letter code for its requirement IDs. Start it as Draft with open questions for anything undecided.
- **A design decision:** a new ADR in `03-design/decisions/` (copy the [template](03-design/decisions/template.md)).
- **Anything else:** add a folder in the matching phase (`03-design/ux/`, `04-development/guides/`, `06-deployment/`) when there's something to put in it.

## Conventions

- Phase folders are numbered `NN-name` in the order the phases run. Folders and files are lowercase kebab-case, except `README.md`, ADRs (`ADR-nnnn-short-name.md`) and feature files (`KIMP-nnn-short-name.md`).
- Requirement IDs are `HLR-XX-nn`, `DR-XX-nn.n`, `FR-XX-nnn` and `OQ-nn`, where `XX` is a short code for the feature. Keep them as plain text so they can be searched for.
- Link between documents with relative paths, so links work in the editor and on GitHub.
