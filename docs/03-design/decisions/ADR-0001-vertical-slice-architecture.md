# ADR-0001: Vertical Slice Architecture with DDD in a single API project

**Status:** Proposed
**Carried out:** Not yet
**Date:** 2026-12-09

## Context

KimeruMD needs a structure that keeps each use case easy to find and change, keeps business rules in one place, and doesn't add ceremony that a single team and a single deployable don't need.

## Decision

- Organise the backend by feature: `src/KimeruMD.Api/Features/<Area>/<UseCase>/`, with each slice owning its endpoint, contracts, validator and handler. Slices never reference each other.
- Keep business rules in one shared DDD domain model (`Domain/<Area>/`): aggregates, value objects and errors.
- Use Minimal API endpoints that inject their handler directly, with no mediator, repositories, service layers or AutoMapper.
- Split data access by intent: EF Core for commands, Dapper with hand-written SQL for queries.
- Organise the React app the same way: `web/src/features/<area>/`.
- Enforce slice isolation and domain purity with architecture tests.

## Consequences

- A change to one use case usually touches one folder, plus the domain model when rules change.
- Similar code may be duplicated across slices until the rule of three justifies extracting it.
- Module boundaries are enforced by tests and convention, not by project references. If the system later needs independently deployable parts, revisit with a new ADR (for example a modular monolith).
- Follow-up: create the solution, Aspire hosting, the API skeleton and the web app, using `aspire-setup.md` in the scaffold skill.
