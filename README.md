# ClubLegacy

**Your experience ends. Your knowledge doesn't.**

ClubLegacy helps university student clubs preserve institutional knowledge, onboard new executives, and record improvements across leadership transitions. It is built for student executives and club administrators, without requiring technical experience.

## Features

- Managed email/password authentication and secure sessions through Clerk.
- Multiple private club workspaces, searchable club and university names, and administrator-reviewed join requests.
- Applicants can withdraw their own pending request and apply again.
- Club-specific executive positions and ordered executive terms.
- Separate Learning Journals and Ongoing Task Guides with editable numbered steps.
- A searchable knowledge library restricted to the executive's approved position.
- Published predecessor handovers shown directly in My Onboarding, with independent successor checklists and progress.
- Improvement proposals with proposer-selected voting positions, a frozen voter list, immutable Support/Oppose/Abstain votes, and advisory outcomes.
- Executive reassignment, membership removal, safe departures, administrator transfer, and confirmed administrator-only club deletion.
- Former clubs and former members are omitted from current lists; historical records remain available to authorized current members.
- Responsive desktop and mobile interfaces.

No AI chatbots, payments, automated emails, recruitment, accounting, or large file uploads are included.

## Technology stack

- **Web:** React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Wouter, Radix UI, and Lucide icons.
- **API:** Node.js 24, TypeScript, Express 5, Zod validation, and Pino logging.
- **Database:** PostgreSQL with Drizzle ORM; structured records and content are stored in relational tables and validated JSONB.
- **Authentication:** Clerk-managed accounts and sessions; application membership and authorization are stored separately from identity-provider accounts.
- **API contracts:** OpenAPI is the source of truth; Orval generates the React Query client and Zod schemas.
- **Workspace:** pnpm 10 monorepo with shared API, database, and type packages.
- **Tests:** Node's test runner with PostgreSQL-backed service tests and transaction rollback.

## Setup in Replit

### Requirements

- Node.js 24 and pnpm 10.
- A PostgreSQL database.
- A Clerk application configured for the development and published environments.

### Start the app

1. Install dependencies from the repository root:

   ```sh
   pnpm install
   ```

2. Configure the required values using **Replit Secrets**, not source files or chat. The API uses `DATABASE_URL`, `CLERK_SECRET_KEY`, and `CLERK_PUBLISHABLE_KEY`. The browser uses `VITE_CLERK_PUBLISHABLE_KEY`; the managed workflow supplies `PORT` and `BASE_PATH`. The web app also supports `VITE_CLERK_PROXY_URL` where the hosting environment requires it.
3. Apply the development schema:

   ```sh
   pnpm --filter @workspace/db run push
   ```

4. Generate typed API clients and validators after changing the OpenAPI specification:

   ```sh
   pnpm --filter @workspace/api-spec run codegen
   ```

5. Start the managed **API Server** and **ClubLegacy web** workflows from the Replit workspace.

The first account creates its own club and automatically becomes **that club's** administrator. There is no global admin, default password, demo sign-in, or hardcoded privileged identity.

### Configuration reference

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | API and database tooling | PostgreSQL connection string |
| `CLERK_SECRET_KEY` | API only | Clerk server-side session and profile operations |
| `CLERK_PUBLISHABLE_KEY` | API | Clerk instance resolution |
| `VITE_CLERK_PUBLISHABLE_KEY` | Web | Public Clerk browser configuration |
| `VITE_CLERK_PROXY_URL` | Web, when needed | Clerk proxy configuration |
| `PORT`, `BASE_PATH` | Managed workflows | Service binding and artifact routing |

Use separate Clerk development and production instances. The publishing platform supplies its managed Clerk proxy configuration. Never hardcode secrets, preview domains, or development user identities into the repository.

### Running outside Replit

The repo is configured as Replit artifacts. A standalone host must provide PostgreSQL, Clerk, the documented environment variables, run the API and Vite frontend, and set up a same-origin reverse proxy that forwards `/api` to the API service. Browser API requests use same-origin session cookies. See [Testing and deployment](docs/testing-and-deployment.md) before attempting a standalone or production deployment.

## Commands

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/db run push
```

Use the managed workflows to run the app in Replit. Production frontend builds need `PORT` and `BASE_PATH` supplied by the artifact configuration. The database test suite requires an applied development schema and a configured development database.

## Repository structure

```text
artifacts/clublegacy/    React application
artifacts/api-server/    Express API, domain services, database integration tests
lib/api-spec/           OpenAPI source of truth
lib/api-client-react/   Generated browser client and hooks
lib/api-zod/            Generated request/response validation
lib/db/                 Relational schema and PostgreSQL client
docs/                   Architecture, API, privacy, workflows, testing and deployment guides
```

## Documentation

- [Architecture and design decisions](docs/architecture.md)
- [API endpoints and commands](docs/api-reference.md)
- [User workflows](docs/workflows.md)
- [Security, privacy, and GitHub checklist](docs/security-and-privacy.md)
- [Testing and deployment](docs/testing-and-deployment.md)

## Important behavior

- Administrator authority does **not** bypass position-specific knowledge access.
- Reassigning a position or term creates a new membership assignment. Existing knowledge keeps the original assignment.
- Ending a term is explicit, not inferred from the current calendar date. Clubs have different academic calendars.
- Onboarding uses a published handover from a predecessor in the same position, including same-term transitions. Revisions do not unexpectedly change assigned tasks or erase progress.
- The proposer selects one or more positions for each proposal. Eligible members holding those positions are captured when it opens; later joiners and unselected roles cannot vote. An admin may close a proposal if a selected voter leaves before voting.
- Only an administrator can permanently delete a club, after confirming its exact name. This removes club-owned data, not user accounts or data in other clubs.
- Votes are immutable, including after an executive leaves. Outcomes are advisory.

## Known limitations and release verification

- Browser sign-up, email verification, and multi-account signed-in flows require a real Clerk session; service-level tests do not replace those checks.
- This workspace has not pushed the project to a public GitHub repository or published a production deployment.
- Team member names have not been supplied; the project team should add its credits here.
- There is no bulk import/export or file attachment system.
- Published handovers cannot be unpublished. Deleting knowledge referenced by a handover or onboarding assignment is blocked to preserve references.
- Used executive positions retain their historical names; retire and replace them rather than relabeling past knowledge.

## AI-assisted development and team

Developed with **Replit Agent** assistance for implementation, API contracts, interface design, documentation, and service tests. The project team remains responsible for reviewing the code and academic submission.

**Team members:** to be supplied by the project team.

## License

MIT — approved by the project owner. See [LICENSE](LICENSE).
