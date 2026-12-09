# Tech Stack

The source of truth for what KimeruMD is built with. Change it with an ADR.

## Frontend

- TODO: e.g. React + TypeScript (Vite), pnpm

## Backend

- .NET 10 (`net10.0`), ASP.NET Core
- Vertical Slice Architecture + DDD, see [vertical-slice-architecture.md](vertical-slice-architecture.md)

## Database

- TODO: e.g. PostgreSQL

## ORM

- TODO: e.g. EF Core for writes, Dapper for read queries

## Messaging

- TODO: e.g. MassTransit over RabbitMQ, with an outbox

## Local development

- Aspire (the `aspire` CLI, `KimeruMD.AppHost` and `KimeruMD.ServiceDefaults` under `src/`) starts every service and container with `aspire run`. Rules: `.claude/rules/hosting.md`
- Hosting integrations: TODO: e.g. Aspire.Hosting.PostgreSQL (database + pgAdmin), Aspire.Hosting.JavaScript (`AddViteApp` with pnpm)
- Client integrations: TODO: e.g. Aspire.Npgsql, Aspire.Npgsql.EntityFrameworkCore.PostgreSQL
- Prerequisites: Docker Desktop (running), .NET 10 SDK, Node with pnpm, the Aspire CLI (`dotnet tool install -g Aspire.Cli`)

| Resource | What it is | Connected to |
|----------|------------|--------------|
| TODO | | |

## Deployment

- Not designed yet. See `06-deployment/` when it exists.
