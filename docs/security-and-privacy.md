# Security, privacy, and repository hygiene

This guide describes the current application boundaries and the checks required before making a repository public. It is not a security certification, legal privacy policy, or substitute for a production review.

## Data and visibility

ClubLegacy uses Clerk for account authentication. It does not store a user's password. The application stores the provider user ID, display name, and email address in its PostgreSQL database, along with club memberships and product content.

- Signed-in club search returns club name and university only.
- A pending applicant can see their own request status, but cannot access the private workspace or its description.
- Approved members can access their club workspace. Journals, guides, and handovers are restricted to the member's approved position.
- Club administrators can manage club records and memberships, but administrator status does not grant access to unrelated positions' knowledge.
- Historical entries and votes may remain after a person leaves or is removed. Former members are omitted from current-member lists.
- An administrator can permanently delete a club and its club-owned records after typing its exact name. This does not delete the account or data belonging to other clubs.
- Published handovers and proposal voter rosters are snapshots. Subsequent edits, approvals, or role changes do not silently rewrite previously assigned tasks or eligibility.

Do not add real student names, email addresses, club records, access tokens, browser cookies, or production database exports to example fixtures, screenshots, logs, or documentation.

## Secrets and configuration

Configure secret values using Replit Secrets or the chosen host's secret manager. The application reads environment variables including `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, and `VITE_CLERK_PUBLISHABLE_KEY`. Names of variables are not credentials; their values must never be committed.

The root `.gitignore` excludes environment files, common private key formats, local database files and dumps, generated output, local workspace data, and attached uploads. An ignore rule does **not** untrack a file already committed. Review both current files and all commits before publishing.

## Public GitHub preflight

Before a first public push:

1. Review `git status --short` and every staged diff. Confirm that only intended source, documentation, and reviewed assets are included.
2. Search the full set of branches and commits for credentials, private keys, database connection strings, real email addresses, user exports, and private fixtures.
3. Confirm `.env*`, local databases, uploads, logs, and test output are ignored and are not already tracked.
4. Run an established secret scanner against the full history and review all findings without copying values into chat or issue reports.
5. Verify that screenshots and sample content contain no real people or private club data.

Never assume that deleting a secret in a later commit removes it from Git history. If a real credential was committed, revoke or rotate it immediately, then prepare a clean public history before publishing. Rewriting shared Git history changes commit IDs and can disrupt collaborators, so coordinate that step before doing it.

The application enforces authorization in the API, uses parameterized database queries, validates action payloads, restricts browser cross-site writes, and disables caching on private API responses. These controls do not replace dependency updates, independent security review, production Clerk/database configuration, backups, or incident response planning.

