# Vertical Slice Architecture

KimeruMD uses **Vertical Slice Architecture (VSA)** with **Domain-Driven Design** on both the backend and the frontend. This page holds the shared principles. The detailed rules live in path-scoped Claude rules, which load automatically when matching files are read or edited:

- **Backend (ASP.NET Core):** [`.claude/rules/backend.md`](../../../.claude/rules/backend.md). Layout, slice templates, data access, cross-cutting concerns, testing, and the checklist for adding a feature.
- **Domain model:** [`.claude/rules/domain.md`](../../../.claude/rules/domain.md). Aggregates, value objects, errors and EF Core mapping.
- **Frontend (React):** [`.claude/rules/frontend.md`](../../../.claude/rules/frontend.md). Feature folders, data fetching, forms, routing and testing.
- **Hosting (Aspire):** [`.claude/rules/hosting.md`](../../../.claude/rules/hosting.md).

The decision is recorded in [ADR-0001](../decisions/ADR-0001-vertical-slice-architecture.md).

---

## 1. Principles

1. **Organise by use case, not by technical layer.** A feature such as "place an order" lives in one folder containing everything it needs. There are no project-wide `Controllers/`, `Services/`, `Repositories/` or `DTOs/` folders.
2. **High cohesion inside a slice, low coupling between slices.** Changing one use case should touch one slice folder (plus, occasionally, the shared domain model). A slice never depends on another slice.
3. **Each slice owns its full path.** On the backend that is HTTP binding → validation → authorisation → business logic → persistence → response. On the frontend it is API hook → schema → components → route.
4. **Prefer duplication over the wrong abstraction.** Two slices with similar code is fine. Extract shared code only when the same logic is needed in three or more slices *and* it means the same thing in each (rule of three).
5. **Slices coordinate the work; the domain model owns the rules (DDD).** Business rules live on aggregates and value objects in `Domain/`. They're the one thing slices share by design. Slices load aggregates, call their methods and save, and never duplicate a business rule. See [domain-model.md](domain-model.md).
6. **CQRS by data access:** commands use EF Core and the domain entities; queries use Dapper with hand-written SQL that projects straight into response DTOs.

---

## 2. Feature areas

Feature areas group related slices. Each feature area matches a domain area in [domain-model.md](domain-model.md). There's one shared domain model divided by area (`Domain/<Area>/`), not a separate model per area. Add new areas when a concept doesn't clearly fit an existing one.

| Area | Responsibility | Example slices |
|------|----------------|----------------|
| TODO | TODO: add one row per feature area | |

---

## 3. Backend ↔ frontend alignment

- Backend area `src/KimeruMD.Api/Features/<Area>` ↔ frontend `web/src/features/<area>` ↔ route group `/api/<area>`.
- REST conventions: `POST /api/orders` (create), `GET /api/orders/{id}`, `GET /api/customers/{id}/orders` (projection), `PUT`/`PATCH` for updates, and action-style sub-resources for state transitions (`POST /api/orders/{id}/cancellation`).
- JSON uses camelCase (ASP.NET Core default). IDs are GUIDs serialised as strings. Dates are ISO 8601.
- The frontend calls relative `/api/...` URLs. In development the Vite dev server proxies them to the API address that Aspire injects.
- Validation failures return a 400 ProblemDetails with an `errors` dictionary keyed by field name. The frontend maps these onto form fields.

---

## 4. Running locally

Run `aspire run` from the repo root, or start `src/KimeruMD.AppHost`. Docker Desktop must be running. The Aspire dashboard (its URL is printed at startup) shows each resource's status, logs, traces and metrics. In Development, the API applies EF Core migrations when it starts. The resources are listed in [tech-stack.md](tech-stack.md).

---

## 5. Adding a feature end to end

1. Write or update the feature's requirements in `docs/02-requirements/<KIMP-nnn>/`, including new terms in its `Ubiquitous_Language.md`.
2. Pick the area (section 2) and name the use case.
3. Build the backend slice: follow the checklist in `.claude/rules/backend.md`.
4. Build the frontend feature: follow the checklist in `.claude/rules/frontend.md`.
5. Build, run all backend and frontend tests (including architecture tests), and check that no slice imports another slice.
