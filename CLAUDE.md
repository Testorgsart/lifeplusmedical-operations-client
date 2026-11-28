# lifeplusmedical-operations-client

The **Operations** interface of the Life Plus Medical Equipments operations platform. React + Vite + TypeScript + Tailwind, a static site served on its own subdomain. All data comes from the single backend API (`lifeplusmedical-platform-backend`).

## Start every session by reading
1. `PLAN.md` (this repo): screens, fields, API calls, status.
2. `../lifeplusmedical-platform-backend/docs/STATUS.md`: where the whole project stands.
3. As needed, in the backend repo: `docs/api-conventions.md` (errors, lists, dates), `docs/rbac.md` (who can see what), `docs/data-model.md`, `docs/decisions.md`, `docs/open-questions.md`.

`git pull` this repo **and** the backend repo first. Other people work on this project. All six repos must be cloned side by side in one folder.

## Keep context current (mandatory)
Every change updates the docs it affects **in the same commit**:
- `PLAN.md`: tick screens in Status, add a Changelog line (date, what, who).
- Anything other people should know (a screen done, a blocker, a new API need) → add a line to the backend's `docs/STATUS.md` Changelog and update this repo's row there. Commit that in the backend repo.
- Need an endpoint or field that doesn't exist? Don't fake it in the UI. Add it under "API needs" in `PLAN.md` and raise it with Sarthak (GitHub issue on the backend repo).
- Business rule unclear? Add it to the backend's `docs/open-questions.md`. Do not guess.
- A doc must never describe something the code no longer does.

## How to build here
- **API calls:** only via the typed client in `src/api/client.ts`:
  `const { data, error } = await api.GET('/api/leads', { params: { query: { status: 'follow_up' } } })`.
  After the backend changes, run `pnpm gen:api` to refresh `src/api/schema.d.ts` (commit it). Never hand-write response types.
- **Auth:** `useAuth()` gives `user` (name, branch, permissions, interfaces) and `logout()`. Show or hide screens and buttons with `user.permissions.includes('...')`. The server enforces access anyway; hiding is for clarity only.
- **Branch:** users tied to one branch only ever get their branch's data. Don't add branch pickers for them. All-branch users get a branch filter and must choose a branch when creating.
- **New screen:** add `src/pages/<Name>.tsx`, a `<Route>` in `src/App.tsx`, and a `NAV` entry in `src/config.ts`.
- **Mobile first:** staff use phones. Test at 375 px wide. Big tap targets, one column on mobile.
- **UI kit (optional):** shadcn/ui can be added with `pnpm dlx shadcn@latest init`. Keep it to one component library.
- **Plain English** on screen, matching the words the Life Plus team uses (lead, enquiry, rental, deposit, challan).

## Rules
- Do not invent business rules or widen scope (see `docs/PROJECT_BRIEF.md` §2 in the backend repo). New asks go to Sarthak as change requests.
- **Public repo:** no secrets, no real patient data, no personal contact details, no commercial terms.
- Hard deadline 31 Dec 2026.
- Commit messages: Conventional Commits, small and focused.

## Commands
`pnpm dev` (http://localhost:5174, proxies `/api` to the backend on :3000) · `pnpm build` · `pnpm typecheck` · `pnpm gen:api`
