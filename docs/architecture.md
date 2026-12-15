# SpendWise v2 frontend architecture

The app follows the Phase 24 split. Every folder has one job, so no screen turns
into another `app.py`.

| Folder | Responsibility | Example |
| --- | --- | --- |
| `src/app/` | Routes only — Server Components that load data and compose UI | `src/app/dashboard/page.tsx` |
| `src/components/` | Reusable presentational UI, with no business rules | `src/components/spendwise/ui.tsx`, `src/components/ui/*` |
| `src/features/` | Feature-owned composition and configuration | `src/features/quick-add/quick-add-menu.tsx`, `src/features/navigation/nav.ts` |
| `src/lib/` | Pure domain helpers plus the server-only data layer in `src/lib/data/` | `src/lib/finance.ts`, `src/lib/data/dashboard.ts` |
| `src/services/` | Cross-cutting client services | `src/services/notifications.ts` |
| `src/types/` | Shared TypeScript domain types and guards | `src/types/index.ts` |
| `src/hooks/` | Shared React hooks | `src/hooks/use-modal-dialog.ts` |

## The data rule

`src/lib/data/*` stays the canonical place for reads. Those modules are
`server-only`, use the Supabase server client, and scope every query with the
authenticated `user.id`. Writes go through Server Actions colocated with the
route that owns them (`src/app/<route>/actions.ts`), which validate input and
then revalidate/redirect. UI never talks to Supabase directly.

## UX primitives

`src/components/spendwise/` holds the app-specific wrappers:

- `feedback.tsx` — route skeleton and shared error state
- `confirm-dialog.tsx` — confirmation dialog plus `ConfirmSubmitForm` for
  destructive Server Action submits
- `notice-toast.tsx` — turns redirect notices into toasts
- `shell.tsx` — layout, navigation, quick-add trigger

Route-level `loading.tsx`, `error.tsx`, `global-error.tsx`, and `not-found.tsx`
compose these so every screen has a loading, failure, and empty path.
