import { GetWorkspaceResponse } from "@workspace/api-zod";
import { assignOnboarding, member, transaction, type Connection } from "./access";

export function publicMember(m: Record<string, any>) {
  return {
    id: m.id, userId: m.user_id, name: m.name, email: m.email,
    positionId: m.position_id ?? "", position: m.position ?? m.requested_position,
    termId: m.term_id ?? "", term: m.term ?? m.requested_term,
    status: m.status, isAdmin: m.is_admin, message: m.message,
    createdAt: new Date(m.created_at).toISOString(),
  };
}
export function clubMembership(c: Record<string, any>, m: Record<string, any>) {
  return {
    id: c.id, name: c.name, university: c.university, description: c.description,
    membershipId: m.id, status: m.status,
    position: m.position ?? m.requested_position, term: m.term ?? m.requested_term,
    isAdmin: m.is_admin,
  };
}
export async function prepareWorkspace(c: Connection, clubId: string, userId: string) {
  const me = await member(c, clubId, userId);
  await assignOnboarding(c, me.id);
}

export async function loadWorkspace(clubId: string, userId: string) {
  // Repair missing assignments for already-approved successors, including
  // handovers published after approval. Keep writes outside the read-only
  // transaction that builds a consistent workspace snapshot.
  await transaction(c => prepareWorkspace(c, clubId, userId));
  return transaction(async c => {
    await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    return workspaceData(c, clubId, userId);
  });
}
export async function workspaceData(c: Connection, clubId: string, userId: string) {
    const me = await member(c, clubId, userId);
    const club = (await c.query("SELECT * FROM cl_clubs WHERE id=$1", [clubId])).rows[0];
    const profile = (await c.query("SELECT name,email FROM cl_users WHERE id=$1", [userId])).rows[0];
    const positions = (await c.query("SELECT id,name,active FROM cl_positions WHERE club_id=$1 ORDER BY name", [clubId])).rows;
    const terms = (await c.query("SELECT id,name,active FROM cl_terms WHERE club_id=$1 ORDER BY start_year DESC", [clubId])).rows;
    const entries = (await c.query(
      `SELECT k.*,u.name AS author,p.name AS position,t.name AS term,am.status AS author_status,t.active AS author_term_active,
       (am.status='active' AND t.active AND k.membership_id=$3) AS editable
       FROM cl_knowledge k JOIN cl_users u ON u.id=k.author_id
       JOIN cl_positions p ON p.id=k.position_id JOIN cl_terms t ON t.id=k.term_id
       JOIN cl_memberships am ON am.id=k.membership_id
       WHERE k.club_id=$1 AND k.position_id=$2 ORDER BY k.created_at DESC`,
      [clubId, me.position_id, me.id],
    )).rows;
    const knowledge = entries.map(k => ({
      ...k.content, id: k.id, authorId: k.author_id, author: k.author, position: k.position, term: k.term,
      createdAt: new Date(k.created_at).toISOString(), updatedAt: new Date(k.updated_at).toISOString(),
      canEdit: !!k.editable && k.author_id === userId,
      historical: k.term_id !== me.term_id || !k.author_term_active || k.author_status !== "active",
    }));
    const hs = (await c.query(
      `SELECT h.*,u.name AS author,t.name AS term,t.active AS term_active,am.status AS author_status
       FROM cl_handovers h JOIN cl_users u ON u.id=h.author_id JOIN cl_terms t ON t.id=h.term_id
       JOIN cl_memberships am ON am.id=h.membership_id
       WHERE h.club_id=$1 AND h.position_id=$2 AND (h.published OR h.membership_id=$3)
       ORDER BY t.start_year DESC,h.updated_at DESC`, [clubId, me.position_id, me.id])).rows;
    const handovers = hs.map(h => ({
      ...h.content, id: h.id, author: h.author, term: h.term, published: h.published,
      canEdit: h.membership_id === me.id && h.author_id === userId && h.term_active && h.author_status === "active",
    }));
    const assignment = (await c.query("SELECT * FROM cl_onboarding WHERE membership_id=$1", [me.id])).rows[0];
    const onboarding = assignment ? {
      assignmentId: assignment.id, handover: assignment.snapshot,
      completedTaskIds: assignment.completed_task_ids,
      progress: assignment.snapshot.tasks.length
        ? Math.round(100 * assignment.completed_task_ids.length / assignment.snapshot.tasks.length) : 0,
    } : undefined;
    const ps = (await c.query(
      `SELECT p.*,p.implementation_date::text AS implementation_date,u.name AS author,pos.name AS position,
       (SELECT count(*)::int FROM cl_votes v WHERE v.proposal_id=p.id AND choice='support') AS support,
       (SELECT count(*)::int FROM cl_votes v WHERE v.proposal_id=p.id AND choice='oppose') AS oppose,
       (SELECT count(*)::int FROM cl_votes v WHERE v.proposal_id=p.id AND choice='abstain') AS abstain,
       (SELECT count(*)::int FROM cl_eligibility e WHERE e.proposal_id=p.id) AS eligible_count,
       (SELECT choice FROM cl_votes v WHERE v.proposal_id=p.id AND v.user_id=$2) AS my_vote,
       EXISTS(SELECT 1 FROM cl_eligibility e WHERE e.proposal_id=p.id AND e.user_id=$2) AS eligible
       FROM cl_proposals p JOIN cl_users u ON u.id=p.author_id JOIN cl_positions pos ON pos.id=p.position_id
       WHERE p.club_id=$1 ORDER BY p.created_at DESC`, [clubId, userId])).rows;
    const proposals = ps.map(p => ({
      ...p.content, id: p.id, author: p.author, position: p.position,
      createdAt: new Date(p.created_at).toISOString(), status: p.status,
      support: p.support, oppose: p.oppose, abstain: p.abstain, eligibleCount: p.eligible_count,
      canVote: p.status === "open" && p.eligible && !p.my_vote,
      ...(p.my_vote ? { myVote: p.my_vote } : {}),
      notes: p.notes, ...(p.implementation_date ? { implementationDate: p.implementation_date } : {}),
    }));
    const members = me.is_admin ? (await c.query(
      `SELECT m.*,u.name,u.email,p.name AS position,t.name AS term
       FROM cl_memberships m JOIN cl_users u ON u.id=m.user_id
       LEFT JOIN cl_positions p ON p.id=m.position_id LEFT JOIN cl_terms t ON t.id=m.term_id
       WHERE m.club_id=$1 AND m.status<>'inactive' ORDER BY m.created_at DESC`, [clubId])).rows.map(publicMember) : [];
    return GetWorkspaceResponse.parse({
      club: clubMembership(club, me), me: publicMember({ ...me, ...profile }), positions, terms,
      knowledge, handovers, onboarding, proposals, members,
      dashboard: {
        knowledgeCount: knowledge.length,
        historicalCount: knowledge.filter(k => k.historical).length,
        journalCount: knowledge.filter(k => k.type === "journal").length,
        guideCount: knowledge.filter(k => k.type === "guide").length,
        openProposals: proposals.filter(p => p.status === "open").length,
        onboardingProgress: onboarding?.progress ?? 0,
        pendingRequests: members.filter(m => m.status === "pending").length,
      },
    });
}
