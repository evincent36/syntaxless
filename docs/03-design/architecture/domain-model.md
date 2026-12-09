# Domain Model

KimeruMD uses **Domain-Driven Design**. This document records the domain areas, the aggregates and the business rules. Domain terms are defined per feature in `docs/02-requirements/<KIMP-nnn>/Ubiquitous_Language.md`. Code, database names, API routes and UI labels should all use those terms.

How to implement the model in C# (aggregates, value objects, errors, EF Core mapping) is in [`.claude/rules/domain.md`](../../../.claude/rules/domain.md).

> **Placeholders:** items marked `TODO:` still need to be confirmed with the domain experts. Don't invent business rules to fill a `TODO:`. Ask, or leave the placeholder and flag it.

---

## 1. Model structure

KimeruMD has **one shared domain model**, divided by domain area under `src/KimeruMD.Api/Domain/<Area>/`. Each area matches a feature area in [vertical-slice-architecture.md](vertical-slice-architecture.md) and owns its aggregates. Slices in any area may use aggregates from any domain area, but they change an aggregate only through its own methods.

---

## 2. Domain areas and relationships

TODO: a short diagram of how the areas relate.

| Area | Owns | Depends on (by ID only) |
|------|------|-------------------------|
| TODO | | |

---

## 3. Aggregates

An aggregate is a cluster of objects that must stay consistent together and is saved in a single transaction. Other aggregates refer to it by ID only.

| Aggregate root | Contains | References (by ID) | Key invariants |
|----------------|----------|--------------------|----------------|
| TODO | | | |

---

## 4. Business rules

Each rule should be enforced in exactly one place, normally a method on the owning aggregate. Group rules by area.

### TODO: area

- TODO: rule.

---

## 5. Open questions

- TODO
