# ClubLegacy

University club institutional knowledge, executive onboarding and handover, and advisory improvement voting.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server using its managed port
- Use managed `artifacts/clublegacy: web` and `artifacts/api-server: API Server` workflows to run.
- `pnpm --filter @workspace/api-server test` — rollback-isolated PostgreSQL domain integration tests.
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

See README.md and docs/architecture.md for the source map and relational model.

## Architecture decisions

- Membership assignments are archived, not relabeled, when a member changes position or term.
- Published handovers are snapshotted per incoming membership so revisions never erase completion.
- Executive term closure is explicit because the PRD has academic year labels, not exact calendar end dates.
- Eligibility is snapshotted by user when voting opens; former members cannot vote even if in the snapshot.

## Product

Follow the supplied ClubLegacy version 3.0 PRD. Do not add AI, payments, emails, accounting, recruitment or uploads.

## User preferences

The user requested review of all requirements followed by a complete build. The owner approved the MIT open-source license.

## Gotchas

- Administrators do not bypass position-specific knowledge restrictions.
- Do not seed sample private club data or introduce an authentication bypass.
- Run OpenAPI codegen after contract edits; regenerate libraries before leaf typechecking.
- Browser authentication is cookie-based. Do not add bearer token handling.
- Signed-in browser flows need real Clerk sessions; database tests do not verify that UI.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
