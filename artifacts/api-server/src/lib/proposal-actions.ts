import type { ClubAction } from "@workspace/api-zod";
import { assert, admin, requiredId, textRequired, type Connection } from "./access";

export async function closeProposal(c: Connection, id: string) {
  const result = (await c.query(
    `SELECT count(*) FILTER(WHERE choice='support')::int AS support,
     count(*) FILTER(WHERE choice='oppose')::int AS oppose FROM cl_votes WHERE proposal_id=$1`, [id])).rows[0];
  const status = result.support > result.oppose ? "supported" : result.oppose > result.support ? "opposed" : "tied";
  await c.query("UPDATE cl_proposals SET status=$1,closed_at=now() WHERE id=$2 AND status='open'", [status, id]);
}
export async function proposalAction(c: Connection, m: Record<string, any>, action: ClubAction): Promise<string | undefined> {
  if (action.action === "createProposal") {
    assert(action.proposal, 400, "Proposal content is required.");
    for (const [key, value] of Object.entries(action.proposal)) textRequired(value, key);
    const voterPositionIds = action.voterPositionIds;
    assert(Array.isArray(voterPositionIds) && voterPositionIds.length > 0, 400, "Select at least one position that can vote.");
    assert(new Set(voterPositionIds).size === voterPositionIds.length, 400, "Each voting position can only be selected once.");
    const positions = (await c.query(
      "SELECT id,name FROM cl_positions WHERE club_id=$1 AND active=true AND id=ANY($2::uuid[])",
      [m.club_id, voterPositionIds],
    )).rows;
    assert(positions.length === voterPositionIds.length, 400, "Choose active positions from this club.");
    const positionNames = new Map(positions.map(position => [position.id, position.name]));
    const voterPositionNames = voterPositionIds.map(id => positionNames.get(id)!);
    const p = (await c.query(
      "INSERT INTO cl_proposals(club_id,author_id,position_id,content) VALUES($1,$2,$3,$4) RETURNING id",
      [m.club_id, m.user_id, m.position_id, JSON.stringify({ ...action.proposal, voterPositions: voterPositionNames })])).rows[0];
    const eligible = await c.query(
      `INSERT INTO cl_eligibility(proposal_id,user_id,membership_id)
       SELECT $1,m.user_id,m.id FROM cl_memberships m JOIN cl_terms t ON t.id=m.term_id
       WHERE m.club_id=$2 AND m.status='active' AND t.active
       AND m.position_id=ANY($3::uuid[])`, [p.id, m.club_id, voterPositionIds]);
    assert(eligible.rowCount, 400, "The selected positions have no active members who can vote.");
    return p.id;
  }
  if (!["vote", "closeVoting", "recordDecision"].includes(action.action)) return undefined;
  const p = (await c.query("SELECT * FROM cl_proposals WHERE id=$1 AND club_id=$2 FOR UPDATE",
    [requiredId(action.id), m.club_id])).rows[0];
  assert(p, 404, "Proposal not found.");
  if (action.action === "vote") {
    assert(p.status === "open", 409, "Voting has already closed.");
    assert(action.choice, 400, "Choose Support, Oppose, or Abstain.");
    const eligible = await c.query(
      "SELECT id FROM cl_eligibility WHERE proposal_id=$1 AND user_id=$2", [p.id, m.user_id]);
    assert(eligible.rowCount, 403, "You were not an eligible active executive when voting opened.");
    await c.query("INSERT INTO cl_votes(proposal_id,user_id,choice) VALUES($1,$2,$3)", [p.id, m.user_id, action.choice]);
    const counts = (await c.query(
      `SELECT (SELECT count(*) FROM cl_votes WHERE proposal_id=$1)::int AS votes,
       (SELECT count(*) FROM cl_eligibility WHERE proposal_id=$1)::int AS eligible`, [p.id])).rows[0];
    if (counts.votes === counts.eligible) await closeProposal(c, p.id);
  } else {
    admin(m as { is_admin: boolean });
    if (action.action === "closeVoting") {
      assert(p.status === "open", 409, "This proposal is already closed.");
      await closeProposal(c, p.id);
    } else {
      assert(p.status === "supported", 409, "Only a Majority Supported proposal can be marked implemented or not implemented.");
      assert(action.decision, 400, "Select an implementation outcome.");
      if (action.implementationDate) {
        assert(/^\d{4}-\d{2}-\d{2}$/.test(action.implementationDate), 400, "Implementation date must be YYYY-MM-DD.");
        const date = new Date(`${action.implementationDate}T12:00:00Z`);
        assert(!isNaN(date.getTime()) && date.toISOString().slice(0, 10) === action.implementationDate, 400, "Enter a valid implementation date.");
      }
      await c.query("UPDATE cl_proposals SET status=$1,notes=$2,implementation_date=$3 WHERE id=$4",
        [action.decision, action.notes ?? "", action.implementationDate || null, p.id]);
      await c.query("INSERT INTO cl_decisions(proposal_id,administrator_id,status,notes,implementation_date) VALUES($1,$2,$3,$4,$5)",
        [p.id, m.user_id, action.decision, action.notes ?? "", action.implementationDate || null]);
    }
  }
  return p.id;
}
