---
paths:
  - "src/KimeruMD.AppHost/**"
  - "src/KimeruMD.ServiceDefaults/**"
---

# KimeruMD hosting (Aspire)

Aspire orchestrates local development: one `aspire run` from the repo root starts every service and container. The resources and how they connect are listed in [docs/03-design/architecture/tech-stack.md](../../docs/03-design/architecture/tech-stack.md).

## Rules

- **Declare every service and container in `src/KimeruMD.AppHost/AppHost.cs`.** No docker-compose files, and no manual "start the database first" steps.
- **Resource names are lower-case and stable** (for example `postgres`, `kimeru-md` for the database, `api`, `web`). A database resource's name is also the connection string name its consumers use. Renaming a resource means updating every consumer.
- **Connect resources with `WithReference(...)` and order startup with `WaitFor(...)`.** Never hard-code connection strings, hosts or ports in `appsettings*.json`, `vite.config.ts` or code. Aspire injects them: .NET services get `ConnectionStrings__<name>`, and JavaScript apps get `<RESOURCE>_HTTP` / `<RESOURCE>_HTTPS` (for example `API_HTTPS`).
- **Every .NET service references `KimeruMD.ServiceDefaults`** and calls `builder.AddServiceDefaults()` and `app.MapDefaultEndpoints()`. This provides OpenTelemetry, health checks (`/health`, `/alive`), service discovery and HTTP resilience.
- **Use Aspire client integrations** (for example `Aspire.Npgsql`, `Aspire.Npgsql.EntityFrameworkCore.PostgreSQL`) in services, not hand-rolled registrations, so health checks and telemetry are wired automatically.
- **Persistent local data:** containers that hold data use `WithDataVolume()`. To reset local data, delete the volume rather than adding reset logic to the AppHost.
- **ServiceDefaults is shared plumbing only.** No application or domain code goes in it.
- **Aspire is for local orchestration only.** Integration tests use Testcontainers with `WebApplicationFactory`, not the AppHost.

## Commands

```bash
aspire run                         # start everything (Docker must be running)
aspire run --detach                # start in the background
aspire describe                    # resource status, URLs and health
aspire logs <resource>             # resource logs
aspire stop                        # stop a detached AppHost
```

## Checklist: adding a resource

1. Add the hosting package to the AppHost (for example `Aspire.Hosting.Redis`). Check the tech stack first and ask before adding anything not listed.
2. Declare the resource in `AppHost.cs` with a lower-case name, `WithDataVolume()` if it stores data, and a health check where available.
3. `WithReference(...)` and `WaitFor(...)` it from each consumer.
4. Add the matching client integration package to the consumer and register it using the resource name.
5. Update the tech stack doc.
6. Run `aspire run`, then `aspire describe`, and check that every resource is healthy.
