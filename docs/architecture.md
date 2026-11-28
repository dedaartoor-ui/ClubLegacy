# Architecture and development phases

## Architecture

ClubLegacy is a same-origin React client and Node.js API backed by persistent PostgreSQL. Clerk owns passwords, email verification, sessions, and authentication. The API bridges a provider-verified user ID and profile into the application database. A missing full name is completed in the application before club creation or joining.

The OpenAPI document is the contract for typed React Query hooks and Zod request/response validation. Domain logic is split into membership/administration, knowledge/handover, and proposal/voting services. A club-scoped command endpoint commits each action atomically.

### Relational model

- **Users**: provider identity, display name, email.
- **Clubs**: organizational workspace with searchable name and university.
- **Positions / terms**: club-owned role identifiers and ordered term labels.
- **Memberships**: user, club, position, term, approval status, administrator permission.
- **Knowledge**: immutable author/club/position/term/assignment association and validated journal or guide content.
- **Handovers**: original assignment, draft/published state and ordered checklist content.
- **Onboarding**: membership-specific assignment, published checklist snapshot, completed task identifiers.
- **Proposals**: improvement content, selected voting positions, and advisory outcome.
- **Eligibility**: immutable per-proposal snapshot of approved active users in the selected positions.
- **Votes**: one immutable vote per user and proposal, enforced by a unique constraint.
- **Decisions**: administrator implementation record with notes and calendar date.

Structured text content lives in bounded, validated JSONB documents; identities, permissions, relationships, votes, and searchable membership attributes remain relational. No file bytes are stored in the database.

## Authorization

Every private request checks the authenticated provider identity, current approved membership, active term, and requested club. Role-specific queries also constrain the position identifier. Mutation handlers derive ownership and authoring assignment from that membership; they never accept an author identity from the browser.

Knowledge and handover edits require the original active membership assignment. Reassignment archives the previous assignment rather than changing its position or term. Administrators cannot edit somebody else's content or read unrelated role content.

All club mutations lock the club row inside a transaction before rechecking authorization. This serializes approval, departures, transfers, position-based eligibility snapshots, and voting closure. It avoids last-admin races and late eligibility changes. Read workspaces use a repeatable-read snapshot.

Database uniqueness prevents duplicate active/pending membership requests and duplicate user votes. Check constraints restrict state and vote values. SQL values are parameterized, browser cross-site writes are rejected, API errors omit internal details, and private responses disable caching.

## Decisions and reasons

1. **Application memberships own permissions.** Clerk identities alone cannot express separate roles in multiple clubs.
2. **Membership assignments are historical identities.** A position change must never rewrite who authored historical knowledge.
3. **Onboarding snapshots published handovers.** Editing an outgoing checklist must not delete an incoming executive's completion history.
4. **Terms end explicitly.** Academic calendars differ; a year label is insufficient to infer the exact final day.
5. **Vote eligibility snapshots users, not head counts.** The proposer selects positions; only active members in those positions at opening enter the frozen voter roster. Later members cannot join an open vote.
6. **No sample private data or authentication bypass.** New clubs begin with truthful empty states and real user-created records.
7. **Club deletion is explicit and scoped.** An administrator confirms the exact club name; dependent club data is removed without deleting shared user accounts.

## Phased development and verification

1. **Authentication and workspaces:** Clerk, profile, club creation/search/join, approval, positions, terms. Verify pending and cross-club denial and duplicate requests.
2. **Knowledge:** distinct journals/guides, ordered steps, editable own records, role-only library and historical preservation. Verify authoring and role boundaries.
3. **Onboarding:** handover draft/publication, predecessor selection across terms, assignments and individual completion. Verify two successors and revision stability.
4. **Improvements:** proposer-selected position eligibility, one-time votes, automatic/admin closure, calculations and implementation history. Verify selected/unselected positions, ties, abstentions, opposition, duplicates and late joiners.
5. **Membership and transitions:** request withdrawal, former-member visibility, club deletion safeguards, reassignment, administrator transfer and history preservation.
6. **Finalization:** responsive UI, documentation, approved MIT license, type checks, service tests and deployment preparation.

The automated database suite runs the key phases sequentially in a transaction that is rolled back. Signed-in browser verification and published-environment verification remain separate release checks.
