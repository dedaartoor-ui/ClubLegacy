import type { ClubAction } from "@workspace/api-zod";
import { assert, admin, requiredId, textRequired, ensurePosition, ensureTerm, assignOnboarding, termName, type Connection } from "./access";

async function protectLastAdmin(c: Connection, m: Record<string, any>) {
  if (!m.is_admin) return;
  const count = (await c.query(
    `SELECT count(*)::int AS n FROM cl_memberships m JOIN cl_terms t ON t.id=m.term_id
     WHERE m.club_id=$1 AND m.status='active' AND m.is_admin AND t.active AND m.id<>$2`, [m.club_id, m.id])).rows[0].n;
  assert(count > 0, 409, "Transfer administrator authority to another active executive before leaving or removing the last administrator.");
}
async function selection(c: Connection, clubId: string, positionId?: string, termId?: string, requestedPosition?: string, requestedTerm?: string) {
  const position = positionId
    ? (await c.query("SELECT * FROM cl_positions WHERE id=$1 AND club_id=$2 AND active", [requiredId(positionId), clubId])).rows[0]
    : await ensurePosition(c, clubId, requestedPosition!);
  const term = termId
    ? (await c.query("SELECT * FROM cl_terms WHERE id=$1 AND club_id=$2 AND active", [requiredId(termId), clubId])).rows[0]
    : await ensureTerm(c, clubId, requestedTerm!);
  assert(position && term, 400, "Select an active position and term belonging to this club.");
  return { position, term };
}
export async function adminAction(c: Connection, m: Record<string, any>, action: ClubAction): Promise<string | undefined> {
  if (action.action === "leaveClub") {
    await protectLastAdmin(c, m);
    await c.query("UPDATE cl_memberships SET status='inactive',is_admin=false WHERE id=$1", [m.id]);
    return m.id;
  }
  if (!["approveMember", "rejectMember", "updateMember", "removeMember", "transferAdmin", "updateClub", "savePosition", "saveTerm"].includes(action.action)) return undefined;
  admin(m as { is_admin: boolean });
  if (action.action === "updateClub") {
    const name = textRequired(action.name, "Club name"), university = textRequired(action.university, "University");
    await c.query("UPDATE cl_clubs SET name=$1,university=$2,description=$3 WHERE id=$4",
      [name, university, action.description ?? "", m.club_id]);
    return m.club_id;
  }
  if (action.action === "savePosition") {
    const name = textRequired(action.name, "Position name");
    assert(name.length <= 100, 400, "Position names must be 100 characters or fewer.");
    if (!action.id) {
      const p = await ensurePosition(c, m.club_id, name);
      return p.id;
    }
    const p = (await c.query("SELECT * FROM cl_positions WHERE id=$1 AND club_id=$2", [requiredId(action.id), m.club_id])).rows[0];
    assert(p, 404, "Position not found.");
    if (action.active === false) {
      const active = await c.query("SELECT id FROM cl_memberships WHERE position_id=$1 AND status='active' LIMIT 1", [p.id]);
      assert(!active.rowCount, 409, "Reassign active executives before retiring this position.");
    }
    if (p.name !== name) {
      const used = await c.query("SELECT id FROM cl_memberships WHERE position_id=$1 LIMIT 1", [p.id]);
      assert(!used.rowCount, 409, "Used positions retain their historical names. Create a new position and retire the old one instead.");
    }
    await c.query("UPDATE cl_positions SET name=$1,active=$2 WHERE id=$3", [name, action.active ?? p.active, p.id]);
    return p.id;
  }
  if (action.action === "saveTerm") {
    const { name, year } = termName(textRequired(action.name, "Term"));
    if (!action.id) {
      const t = await ensureTerm(c, m.club_id, name);
      // Ending existing terms must use their explicit identifier and confirmation.
      assert(action.active !== false, 400, "Create the term first, then explicitly close it.");
      return t.id;
    }
    const t = (await c.query("SELECT * FROM cl_terms WHERE id=$1 AND club_id=$2", [requiredId(action.id), m.club_id])).rows[0];
    assert(t, 404, "Term not found.");
    assert(t.name === name && t.start_year === year, 409, "Term labels are permanent. Create a new term instead.");
    assert(t.active || action.active !== true, 409, "Ended executive terms cannot be reopened.");
    if (action.active === false && t.active) {
      const adminElsewhere = await c.query(
        `SELECT m.id FROM cl_memberships m JOIN cl_terms t ON t.id=m.term_id
         WHERE m.club_id=$1 AND m.is_admin AND m.status='active' AND t.active AND t.id<>$2 LIMIT 1`, [m.club_id, t.id]);
      assert(adminElsewhere.rowCount, 409, "Transfer the administrator to an executive in a later active term before closing this term.");
      await c.query("UPDATE cl_terms SET active=false WHERE id=$1", [t.id]);
      await c.query("UPDATE cl_memberships SET status='inactive',is_admin=false WHERE term_id=$1 AND status='active'", [t.id]);
    }
    return t.id;
  }
  const target = (await c.query("SELECT * FROM cl_memberships WHERE id=$1 AND club_id=$2 FOR UPDATE",
    [requiredId(action.id), m.club_id])).rows[0];
  assert(target, 404, "Executive membership not found.");
  if (action.action === "approveMember") {
    assert(target.status === "pending", 409, "This request has already been reviewed.");
    const { position, term } = await selection(c, m.club_id, action.positionId, action.termId, target.requested_position, target.requested_term);
    await c.query("UPDATE cl_memberships SET position_id=$1,term_id=$2,status='active' WHERE id=$3", [position.id, term.id, target.id]);
    await assignOnboarding(c, target.id);
  } else if (action.action === "rejectMember") {
    assert(target.status === "pending", 409, "This request has already been reviewed.");
    await c.query("UPDATE cl_memberships SET status='rejected' WHERE id=$1", [target.id]);
  } else if (action.action === "removeMember") {
    assert(target.status === "active", 409, "This executive is not active.");
    await protectLastAdmin(c, target);
    await c.query("UPDATE cl_memberships SET status='inactive',is_admin=false WHERE id=$1", [target.id]);
  } else if (action.action === "transferAdmin") {
    assert(target.status === "active" && target.id !== m.id, 400, "Select another active executive.");
    const term = (await c.query("SELECT active FROM cl_terms WHERE id=$1", [target.term_id])).rows[0];
    assert(term?.active, 400, "The new administrator's term must be active.");
    await c.query("UPDATE cl_memberships SET is_admin=true WHERE id=$1", [target.id]);
    await c.query("UPDATE cl_memberships SET is_admin=false WHERE id=$1", [m.id]);
  } else if (action.action === "updateMember") {
    assert(target.status === "active", 409, "Only an active executive can be reassigned.");
    assert(action.positionId && action.termId, 400, "Position and executive term are required.");
    const { position, term } = await selection(c, m.club_id, action.positionId, action.termId);
    assert(target.position_id !== position.id || target.term_id !== term.id, 400, "Choose a different position or term.");
    // Never mutate assignment identity: prior knowledge remains tied to the original membership.
    await c.query("UPDATE cl_memberships SET status='inactive',is_admin=false WHERE id=$1", [target.id]);
    const next = (await c.query(
      `INSERT INTO cl_memberships(club_id,user_id,position_id,term_id,requested_position,requested_term,status,is_admin)
       VALUES($1,$2,$3,$4,$5,$6,'active',$7) RETURNING id`,
      [m.club_id, target.user_id, position.id, term.id, position.name, term.name, target.is_admin])).rows[0];
    await assignOnboarding(c, next.id);
    return next.id;
  }
  return target.id;
}
