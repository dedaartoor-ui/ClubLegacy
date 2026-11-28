# Testing and deployment

## Automated checks

Run:

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
```

The database integration suite calls the real domain services using PostgreSQL, isolated fixtures, savepoints for expected failures, and a final rollback. It does not create accounts in Clerk, provide a shared password, or bypass HTTP authentication.

Coverage includes pending/cross-club denial, duplicate requests and request withdrawal, separate journals/guides, ordered guide updates and deletion, administrator role limits, publication, automatic and same-term predecessor assignment, independent onboarding progress, revision-stable checklist snapshots, leaving and historical preservation, position-selected eligibility, unselected-position and late-member vote denial, duplicate votes, abstentions, automatic/admin closure, majority/tied/opposed outcomes, implementation history, reassignment, former-member visibility, club deletion authorization/name confirmation/dependent-record cleanup, and last-administrator protection.

Generated test bundles are ignored by Git and publishing. The suite needs the development database schema already applied.

## Browser release checklist

Using separate real accounts, verify:

1. Sign up, email verification, login, full-name completion, logout and login again.
2. Create a club; request membership from another account.
3. Confirm pending users cannot open private workspace URLs.
4. Approve one request and reject another.
5. Capture journals and guides, reload, and confirm persistence.
6. Use a different position and confirm direct links cannot expose unrelated knowledge.
7. Publish a handover in an earlier term and approve two successors in a later term.
8. Complete tasks independently and verify progress after another login.
9. Open a proposal with selected voting positions; confirm selected members can vote and other positions cannot. Verify the frozen voter list and final counts.
10. Record a supported proposal's implementation outcome.
11. Withdraw a pending join request and confirm that it can be resubmitted.
12. Reassign/remove members and test administrator transfer and departure.
13. Verify former memberships are hidden while historical knowledge remains accessible to current members.
14. On a disposable test club only, test exact-name deletion confirmation, non-admin denial, deletion of club-owned records, and preservation of user accounts and other clubs.
15. Review desktop and narrow/mobile navigation, validation, loading/error states and destructive confirmations.

These signed-in browser checks are not implied by passing service tests.

## Publishing

Publishing is an explicit owner action. Keep the root frontend service and `/api` backend routing, Clerk proxy middleware, and private API authorization intact. Use the workspace Publish flow to configure and publish both services.

For Replit-managed PostgreSQL, make schema changes in development. Publishing applies the development-to-production schema diff through the platform; there is no application startup migration, custom production DDL script, or credential transfer.

Clerk development and production accounts are separate. Create real production accounts and create a production club to establish the first administrator. Do not copy development user IDs.

After publication, repeat the browser release checklist against the published URL and production data. Do not claim production verification from development checks.

## GitHub preparation

The repository contains source, schemas, API contracts, documentation, and the approved MIT license. Add team member credits before submission.

Connect the intended GitHub account/repository through the workspace's version control flow and inspect staged changes before the initial public push. Run the checklist in [Security, privacy, and repository hygiene](security-and-privacy.md) against both the working tree and all history. Do not include `.env` files, secrets, private fixtures, generated test bundles, uploads, or database exports. GitHub connection and publication are owner-controlled actions, not automatic effects of building the app.
