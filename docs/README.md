# KimeruMD Documentation

The docs follow the software development life cycle. The folders are numbered in the order the phases run, so read them top to bottom, or jump to the one you need.

| Phase | Folder | Answers |
|---|---|---|
| 1. Product | [`01-product/`](01-product/README.md) | Why does KimeruMD exist, and what's in scope? |
| 2. Requirements | [`02-requirements/`](02-requirements/README.md) | What must each feature do, and how far along is it? |
| 3. Design | [`03-design/`](03-design/README.md) | How is it architected, why was it built this way, and what should it look like? |
| 4. Development | [`04-development/`](04-development/README.md) | How do we build it: workflow, definition of done, plans and how-to guides? |
| 5. Testing | [`05-testing/`](05-testing/README.md) | How do we verify it? |
| 6. Deployment | `06-deployment/` (reserved, not created yet) | How does it ship? Not designed yet. |
| 7. Maintenance | [`07-maintenance/`](07-maintenance/README.md) | What's deferred, known or still to fix? |

## Looking for…

| I want to know… | Look in |
|---|---|
| The product scope | [`01-product/project-scope.md`](01-product/project-scope.md) |
| A feature's requirements | `02-requirements/<KIMP-nnn>/Requirements.md` |
| A feature's HLR status (🔄/✅) | `02-requirements/<KIMP-nnn>/Status.md`, e.g. [KIMP-001](02-requirements/KIMP-001-first-feature/Status.md) |
| What a domain term means | `02-requirements/<KIMP-nnn>/Ubiquitous_Language.md` |
| A feature's acceptance test scripts (AS-nn) | `02-requirements/<KIMP-nnn>/Prototype_Reference_Data.md` |
| The architecture, patterns and code style | [`03-design/architecture/vertical-slice-architecture.md`](03-design/architecture/vertical-slice-architecture.md) |
| The tech stack | [`03-design/architecture/tech-stack.md`](03-design/architecture/tech-stack.md) |
| Why we chose X | [`03-design/decisions/`](03-design/decisions/README.md) (ADRs) |
| What a screen should look like | [`03-design/ux/`](03-design/ux/README.md) (foundation, mock-ups, UX reviews) |
| How to get a change merged | [`04-development/workflow.md`](04-development/workflow.md) |
| When work counts as done | [`04-development/workflow.md#definition-of-done`](04-development/workflow.md#definition-of-done) |
| How a multi-step change is being carried out | [`04-development/plans/`](04-development/plans/) |
| How a pattern is implemented | [`04-development/guides/`](04-development/guides/) |
| A reusable AI prompt | [`04-development/prompts/`](04-development/prompts/) |
| What's tested, and how to run it | [`05-testing/test-strategy.md`](05-testing/test-strategy.md) |
| How to call the API by hand | [`05-testing/api-requests/`](05-testing/api-requests/README.md) |
| Known issues and deferred work | GitHub issues (longer write-ups in [`07-maintenance/backlog/`](07-maintenance/backlog/README.md)) |

## Where new material goes

- **A new feature:** create `02-requirements/KIMP-nnn-short-name/` with `Requirements.md`, `Status.md` and `Ubiquitous_Language.md`. Put source documents in its `reference/` and add it to the [requirements index](02-requirements/README.md).
- **A design decision:** a new ADR in `03-design/decisions/` (copy the [template](03-design/decisions/template.md)).
- **UX work:** cross-feature foundation in `03-design/ux/foundation/`, mock-ups in `03-design/ux/mockups/<name>/`, and feature UX reviews in `03-design/ux/reviews/` (see the [UX README](03-design/ux/README.md) for naming).
- **A plan for a multi-step change:** `04-development/plans/`, linking its ADR.
- **A how-to for developers:** `04-development/guides/`.
- **Test approach or API checks:** `05-testing/` (`api-requests/` for `.http` files).
- **Deployment and operations:** create `06-deployment/` when hosting is designed.
- **A deferred issue:** open a GitHub issue. Only if it needs a longer write-up, add a file to `07-maintenance/backlog/` and link it from the issue.

## Conventions

- Phase folders are numbered `NN-name`. New folders are lowercase kebab-case, with no spaces or underscores, except feature folders (`KIMP-nnn-short-name`).
- New file names are kebab-case. The exceptions are `README.md`, ADRs (`ADR-nnnn-short-name.md`), UX review reports (`KIMP-nnn-UX-Review-vN.md`), PascalCase `.http` files and folders in `05-testing/api-requests/`, and each feature's spec set: `Requirements.md`, `Status.md`, `Ubiquitous_Language.md` and `Prototype_Reference_Data.md`.
- Link between documents with relative paths, so links work in the editor and on GitHub.
