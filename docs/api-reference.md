# API reference

The API is served under `/api`. Requests and responses use JSON unless noted. Private routes require a valid Clerk session cookie; callers do not submit a user ID to establish identity. The OpenAPI contract at `lib/api-spec/openapi.yaml` is authoritative. The generated API client and Zod schemas are outputs—edit the contract, then run code generation rather than editing generated files.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/healthz` | Service health check. |
| `GET` | `/api/me` | Return the signed-in user's application profile. |
| `PATCH` | `/api/me` | Save the signed-in user's full name. |
| `GET` | `/api/clubs` | List the signed-in user's current active, pending, or rejected club memberships. Former memberships are omitted. |
| `GET` | `/api/clubs/search?q=...` | Search club names and university names. This authenticated route does not return private descriptions or workspace content. |
| `POST` | `/api/clubs` | Create a club and its initial administrator membership. |
| `POST` | `/api/clubs/{clubId}/join` | Submit a membership request. |
| `GET` | `/api/clubs/{clubId}/workspace` | Load the authorized member's workspace. Knowledge is limited to the member's position. |
| `POST` | `/api/clubs/{clubId}/actions` | Run a validated, transactional command for a club. |

Every private request derives the user's identity from Clerk and checks application membership and authorization on the server. A successful command returns a result containing `success` and, when applicable, the affected record ID. Error responses use an HTTP error status and a user-facing message.

## Club action commands

The command endpoint accepts an `action` and the fields required for that action. The exact schemas and limits are defined in the OpenAPI document.

| Area | Actions | Notes |
| --- | --- | --- |
| Knowledge | `saveKnowledge`, `deleteKnowledge` | Members can create and manage only their own records for their current assignment. |
| Handover | `saveHandover`, `completeTask` | Published checklists are snapshotted for each incoming membership; task completion is saved per member. |
| Proposals | `createProposal`, `vote`, `closeVoting`, `recordDecision` | A proposal supplies `voterPositionIds`; the server snapshots active members in those positions. Each eligible person gets one immutable vote. |
| Membership | `approveMember`, `rejectMember`, `cancelJoinRequest`, `removeMember`, `leaveClub`, `updateMember`, `transferAdmin` | Applicants can withdraw only their own pending request. Administrators cannot approve or alter a request on behalf of another applicant. |
| Club administration | `updateClub`, `deleteClub`, `savePosition`, `saveTerm` | `deleteClub` is administrator-only and requires the exact club name as confirmation. |

For example, a position-scoped proposal action has this shape:

```json
{
  "action": "createProposal",
  "proposal": {
    "title": "Improve event handover",
    "currentPractice": "Event notes are stored in separate documents.",
    "reason": "The incoming team has difficulty finding them.",
    "replacement": "Keep an event checklist in the club workspace.",
    "benefits": "The next team can follow the same documented process."
  },
  "voterPositionIds": ["<position-uuid>"]
}
```

The IDs must refer to one or more active positions in that club, and at least one approved active member must hold a selected position. Pending applicants and members approved after the proposal opens are not added to its voter snapshot. The server stores the selected position names with the proposal for display.

## Contract and generated code

- Source contract: `lib/api-spec/openapi.yaml`
- Generated React Query client: `lib/api-client-react`
- Generated Zod validation: `lib/api-zod`
- Regenerate after changing the contract:

  ```sh
  pnpm --filter @workspace/api-spec run codegen
  ```

