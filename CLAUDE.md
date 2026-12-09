# KimeruMD

TODO: one-line description of the product. Built with .NET 10 (`net10.0`), Vertical Slice Architecture and DDD: one API project (`src/KimeruMD.Api`) organised by feature, a React app in `web/`, and Aspire hosting in `src/KimeruMD.AppHost`.

Run everything with `aspire run` (or start `src/KimeruMD.AppHost`). Docker must be running.

## Docs (read when relevant)

- `docs/03-design/architecture/vertical-slice-architecture.md`: principles and feature areas. Read before adding a feature.
- `docs/03-design/architecture/domain-model.md`: aggregates and business rules. Domain terms are in each feature's `Ubiquitous_Language.md`. Read before naming or modelling anything.
- `docs/03-design/architecture/tech-stack.md`: approved libraries (source of truth). Read before adding a dependency.
- `docs/03-design/decisions/`: ADRs. Read before changing the stack or the architecture.
- `docs/01-product/project-scope.md`: product context.
- `.claude/rules/` holds the backend, frontend, domain and hosting rules. They load automatically by path. Read the relevant one before creating the first files in an empty folder.

## Rules

- Organise code by feature slice. A slice never references another slice.
- Business rules live in `Domain/`. Handlers only load, call domain methods and save.
- Use EF Core for writes and Dapper for reads.
- Use Minimal API endpoints that inject their handlers. No MediatR, repositories, service layers or AutoMapper.
- Don't add a library that isn't in tech-stack.md without asking.
- `TODO:` items in the domain docs are unconfirmed. Ask instead of guessing.
- Use Context7 for library docs before writing code against a library. Don't rely on memory for APIs.
- Follow the rules-file checklists when adding a feature. Tests and architecture tests must pass.
- If a request conflicts with the docs, say so. Update the docs when a decision changes, and record significant decisions as ADRs.
- Check open GitHub issues before touching an area with known follow-ups.

## Workflow and definition of done

@docs/04-development/workflow.md
