---
paths:
  - "web/**"
---

# KimeruMD frontend rules (React, Vertical Slice Architecture)

The frontend half of KimeruMD's Vertical Slice Architecture. The shared principles and API conventions are in `docs/03-design/architecture/vertical-slice-architecture.md`. The examples use an illustrative Orders domain.

## Commands

```bash
pnpm --dir web dev       # prefer `aspire run`, which also sets the API address
pnpm --dir web build
pnpm --dir web lint
pnpm --dir web test
```

## 1. Layout

The React app is sliced by feature. A frontend feature corresponds to a backend feature area.

```
web/
  src/
    app/
      router.tsx                 // Combines each feature's routes
      providers.tsx              // QueryClientProvider, theme, etc.
      layout/                    // App shell, navigation
    components/
      ui/                        // shadcn/ui generated components; change only via the shadcn CLI
    lib/
      api-client.ts              // Shared axios instance
      utils.ts                   // cn() and other small generic helpers
    features/
      orders/
        api/
          order-keys.ts          // Query key factory
          use-order.ts           // useQuery hooks
          use-place-order.ts     // useMutation hooks
        schemas/
          place-order.ts         // Zod schema + inferred type
        components/              // Feature-specific components
        pages/                   // Route-level components
        routes.tsx               // Feature routes, mounted by app/router.tsx
        index.ts                 // Public surface: routes and anything other features may use
```

## 2. Rules

- Code inside a feature imports only from its own folder, `components/ui`, `lib`, and `app` providers.
- Avoid cross-feature imports. If one is unavoidable, import only from the other feature's `index.ts`, never a deep path. Code needed by three or more features moves to `components/` or `lib/`.
- **Data fetching:** all HTTP calls go through `lib/api-client.ts` and are wrapped in TanStack Query hooks in the feature's `api/` folder. Components never call axios directly.
- **Query keys:** each feature has a key factory. Mutations invalidate the narrowest keys that are affected.

  ```ts
  export const orderKeys = {
    all: ['orders'] as const,
    lists: () => [...orderKeys.all, 'list'] as const,
    detail: (id: string) => [...orderKeys.all, 'detail', id] as const,
  };
  ```

- **Forms:** React Hook Form + `zodResolver` + shadcn `Form` components. The Zod schema mirrors the backend request contract and its validator rules, and form types come from `z.infer`.
- **Server validation errors:** map ProblemDetails `errors` (400 validation problem) back onto form fields with `setError`.
- **Routing:** each feature exports its routes from `routes.tsx`, and `app/router.tsx` combines them. Lazy-load route pages per feature.
- **Styling:** Tailwind v4 utility classes and shadcn components. No per-feature CSS files unless unavoidable.
- **File naming:** `kebab-case` files, `PascalCase` components, hooks named `use-*.ts` / `useXxx`.
- **API address:** `vite.config.ts` proxies `/api` to the address Aspire injects (`API_HTTPS` / `API_HTTP`). Never hard-code a port. `api-client.ts` sets `withCredentials: true` if auth uses cookies.

## 3. Example: query hook

```ts
// features/orders/api/use-order.ts
export function useOrder(orderId: string) {
  return useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: async () => (await apiClient.get<Order>(`/api/orders/${orderId}`)).data,
  });
}
```

## 4. Testing

Test feature components, forms and hooks with Vitest + Testing Library, using MSW to mock the API. Keep tests next to the code they cover.

## 5. Checklist: adding a frontend feature

1. Add or extend the query key factory and the `useQuery`/`useMutation` hook in `features/<area>/api/`.
2. Add the Zod schema in `schemas/`, mirroring the backend request contract.
3. Build components and pages using shadcn/ui and React Hook Form.
4. Register the route in `features/<area>/routes.tsx`.
5. Add Vitest tests for the form and its behaviour.
6. Check that the feature imports nothing from another feature except through its `index.ts`.
