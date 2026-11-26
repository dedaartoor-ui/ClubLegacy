# ClubLegacy

**Your experience ends. Your knowledge doesn't.**

ClubLegacy helps university student clubs preserve institutional knowledge, onboard new executives, and record improvements across leadership transitions. It is built for student executives and club administrators, without requiring technical experience.

## Features

- Managed email/password authentication and secure sessions through Clerk.
- Multiple private club workspaces, searchable club names/universities, and administrator-reviewed join requests.
- Club-specific executive positions and ordered executive terms.
- Separate Learning Journals and Ongoing Task Guides with editable numbered steps.
- A searchable knowledge library restricted to the executive's approved position.
- Published predecessor handovers and independent successor onboarding progress.
- Club-wide improvement proposals, immutable Support/Oppose/Abstain votes, and advisory outcomes.
- Executive reassignment, membership removal, safe departures, and administrator transfer.
- Historical records preserved independently from current executive access.
- Responsive desktop and mobile interfaces.

No AI chatbots, payments, automated emails, recruitment, accounting, or large file uploads are included.

## Technology

React, TypeScript, HTML/CSS, Vite, TanStack Query, Wouter, Node.js, Express 5, PostgreSQL, Drizzle ORM, Zod, Clerk, and pnpm. API request/response contracts are generated with Orval from OpenAPI.

## Setup

1. Use Node.js 24 and pnpm 10.
2. Run `pnpm install`.
3. Configure PostgreSQL and managed Clerk authentication through the Replit workspace. Never commit keys or connection strings.
4. Apply the development schema: `pnpm --filter @workspace/db run push`.
5. Regenerate typed API code: `pnpm --filter @workspace/api-spec run codegen`.
6. Start the **API Server** and **ClubLegacy web** workflows in Replit.

The first account creates its own club and automatically becomes **that club's** administrator. There is no global admin, default password, demo sign-in, or hardcoded privileged identity.

### Required configuration

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | API/database tooling | PostgreSQL connection |
| `CLERK_SECRET_KEY` | API only | Session verification and provider profile lookup |
| `CLERK_PUBLISHABLE_KEY` | API | Clerk instance resolution |
| `VITE_CLERK_PUBLISHABLE_KEY` | Web | Public Clerk browser configuration |
| `PORT`, `BASE_PATH` | Managed workflows | Service binding and preview routing |

Clerk production proxy variables are provided by the publishing platform. Do not hardcode development domains or copy development user identities into production.

Outside Replit, provide the equivalent environment variables to each process, run the API service and Vite frontend, and use a same-origin reverse proxy routing `/api` to the API service. Browser API requests rely on same-origin session cookies.

## Commands

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/db run push
```

Use the managed workflows to run the app. Production frontend builds need `PORT` and `BASE_PATH` supplied by the artifact configuration.

## Repository structure

```text
artifacts/clublegacy/    React application
artifacts/api-server/    Express API, domain services, database integration tests
lib/api-spec/           OpenAPI source of truth
lib/api-client-react/   Generated browser client and hooks
lib/api-zod/            Generated request/response validation
lib/db/                 Relational schema and PostgreSQL client
docs/                   Architecture, workflows, testing and deployment notes
```

See [Architecture](docs/architecture.md), [User workflows](docs/workflows.md), and [Testing and deployment](docs/testing-and-deployment.md).

## Important behavior

- Administrator authority does **not** bypass position-specific knowledge access.
- Reassigning a position or term creates a new membership assignment. Existing knowledge keeps the original assignment.
- Ending a term is explicit, not inferred from the current calendar date. Clubs have different academic calendars.
- Onboarding takes a snapshot of the latest published handover from a preceding term when an executive is approved. Revisions do not unexpectedly change assigned tasks or erase progress.
- The proposer selects one or more positions for each proposal. Eligible members holding those positions are captured when it opens; later joiners cannot vote. An admin may close a proposal if a selected voter leaves before voting.
- Votes are immutable, including after an executive leaves. Outcomes are advisory.

## Known limitations and release verification

- Browser sign-up, email verification, and multi-account signed-in flows require a real Clerk session; service-level tests do not replace those checks.
- Public GitHub connection/push and production publication are not performed automatically.
- Team member names have not been supplied; the project team should add its credits here.
- There is no bulk import/export or file attachment system.
- Published handovers cannot be unpublished. Deleting knowledge referenced by a handover or onboarding assignment is blocked to preserve references.
- Used executive positions retain their historical names; retire and replace them rather than relabeling past knowledge.

## AI-assisted development and team

Developed using **Replit Agent**, as specified for ENTI 333. AI assistance was used for implementation, API contracts, interface design, and automated service tests. The project team remains responsible for reviewing the code and academic submission.

**Team members:** to be supplied by the project team.

## License

MIT — approved by the project owner. See [LICENSE](LICENSE).
