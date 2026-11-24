import { admin, assert, requiredId, type Connection } from "./access";

/** Call inside the club-locked action transaction, just like approvals. */
export async function withdrawJoinRequest(c: Connection, clubId: string, userId: string, membershipId: unknown) {
  const request = (await c.query(
    "SELECT id,status FROM cl_memberships WHERE id=$1 AND club_id=$2 AND user_id=$3 FOR UPDATE",
    [requiredId(membershipId), clubId, userId],
  )).rows[0];
  assert(request, 404, "Your join request was not found.");
  assert(request.status === "pending", 409, "Only pending requests can be withdrawn. This request has already been reviewed.");
  await c.query("DELETE FROM cl_memberships WHERE id=$1", [request.id]);
  return request.id as string;
}

/** Permanently delete one club and its dependants; never shared user accounts. */
export async function deleteClub(c: Connection, m: Record<string, any>, confirmationName: unknown) {
  admin(m as { is_admin: boolean });
  const club = (await c.query("SELECT name FROM cl_clubs WHERE id=$1", [m.club_id])).rows[0];
  assert(club, 404, "Club not found.");
  assert(typeof confirmationName === "string" && confirmationName === club.name, 400, "Type the club's exact name to confirm permanent deletion.");
  // Explicit dependency order also protects installations without cascade rules.
  await c.query("DELETE FROM cl_votes WHERE proposal_id IN (SELECT id FROM cl_proposals WHERE club_id=$1)", [m.club_id]);
  await c.query("DELETE FROM cl_decisions WHERE proposal_id IN (SELECT id FROM cl_proposals WHERE club_id=$1)", [m.club_id]);
  await c.query("DELETE FROM cl_eligibility WHERE proposal_id IN (SELECT id FROM cl_proposals WHERE club_id=$1)", [m.club_id]);
  await c.query("DELETE FROM cl_proposals WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_onboarding WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_handovers WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_knowledge WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_memberships WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_terms WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_positions WHERE club_id=$1", [m.club_id]);
  await c.query("DELETE FROM cl_clubs WHERE id=$1", [m.club_id]);
  return m.club_id as string;
}
