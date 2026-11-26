import { test } from "node:test";
import strict from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { member, ensurePosition, ensureTerm, type Connection } from "../src/lib/access";
import { prepareWorkspace, workspaceData } from "../src/lib/workspace";
import { knowledgeAction } from "../src/lib/knowledge-actions";
import { adminAction } from "../src/lib/admin-actions";
import { proposalAction } from "../src/lib/proposal-actions";
import { deleteClub, withdrawJoinRequest } from "../src/lib/club-lifecycle";

// Integration tests use real PostgreSQL and production service functions.
// Every fixture and mutation is rolled back; no sign-in bypass is installed.
test("ClubLegacy requirements: permissions, history, handover, onboarding, voting, administration", async t => {
  const c = await pool.connect();
  await c.query("BEGIN");
  try {
    const club = (await c.query("INSERT INTO cl_clubs(name,university) VALUES('Test club','Test University') RETURNING *")).rows[0];
    const otherClub = (await c.query("INSERT INTO cl_clubs(name,university) VALUES('Other club','Other University') RETURNING *")).rows[0];
    const finance = await ensurePosition(c, club.id, "VP Finance");
    const president = await ensurePosition(c, club.id, "President");
    const marketing = await ensurePosition(c, club.id, "VP Marketing");
    const oldTerm = await ensureTerm(c, club.id, "2025-2026");
    const newTerm = await ensureTerm(c, club.id, "2026-2027");
    async function user(name: string, position: string, term: string, status = "active", isAdmin = false) {
      const uid = `test_${randomUUID()}`;
      await c.query("INSERT INTO cl_users(id,name,email) VALUES($1,$2,$3)", [uid, name, `${uid}@example.invalid`]);
      const m = (await c.query(
        `INSERT INTO cl_memberships(club_id,user_id,position_id,term_id,requested_position,requested_term,status,is_admin)
         VALUES($1,$2,$3,$4,'VP Finance','2026–2027',$5,$6) RETURNING *`,
        [club.id, uid, position, term, status, isAdmin])).rows[0];
      return m;
    }
    const administrator = await user("Administrator", president.id, newTerm.id, "active", true);
    const outgoing = await user("Outgoing Finance", finance.id, oldTerm.id);
    const incoming = await user("Incoming Finance", finance.id, newTerm.id, "pending");
    const cofinance = await user("Co-Finance", finance.id, newTerm.id, "pending");
    const marketer = await user("Marketing", marketing.id, newTerm.id);
    const rejected = await user("Rejected", finance.id, newTerm.id, "pending");
    const journal = {
      type: "journal" as const, title: "Collect receipts promptly", category: "Mistake",
      happened: "Late submissions", learned: "Set expectations", advice: "Collect within 48 hours",
    };
    let journalId = "", guideId = "", handoverId = "";
    await t.test("Pending users and cross-club users cannot access private workspaces", async () => {
      await denied(c, () => workspaceData(c, club.id, incoming.user_id), 403);
      await denied(c, () => workspaceData(c, otherClub.id, administrator.user_id), 403);
      await denied(c, () => c.query(
        "INSERT INTO cl_memberships(club_id,user_id,requested_position,requested_term) VALUES($1,$2,'Finance','2026–2027')",
        [club.id, incoming.user_id]), "23505");
    });
    await t.test("Journals and guides persist, update, and keep ordered steps", async () => {
      journalId = (await knowledgeAction(c, outgoing, { action: "saveKnowledge", knowledge: journal }))!;
      guideId = (await knowledgeAction(c, outgoing, { action: "saveKnowledge", knowledge: {
        type: "guide", title: "Funding application", category: "Funding", purpose: "Apply successfully",
        steps: ["Confirm eligibility", "Submit the application"], links: ["https://example.org/funding"],
      } }))!;
      await knowledgeAction(c, outgoing, { action: "saveKnowledge", id: guideId, knowledge: {
        type: "guide", title: "Funding application", category: "Funding", purpose: "Apply successfully",
        steps: ["Confirm eligibility", "Gather documents", "Submit the application"],
      } });
      const saved = (await c.query("SELECT content FROM cl_knowledge WHERE id=$1", [guideId])).rows[0].content;
      strict.equal(saved.steps[1], "Gather documents");
      const temporary = (await knowledgeAction(c, outgoing, { action: "saveKnowledge", knowledge: { ...journal, title: "Temporary" } }))!;
      await knowledgeAction(c, outgoing, { action: "deleteKnowledge", id: temporary });
      strict.equal((await c.query("SELECT id FROM cl_knowledge WHERE id=$1", [temporary])).rowCount, 0);
    });
    await t.test("Administrators cannot browse or edit unrelated role knowledge", async () => {
      const w = await workspaceData(c, club.id, administrator.user_id);
      strict.equal(w.knowledge.length, 0);
      await denied(c, () => knowledgeAction(c, administrator, { action: "saveKnowledge", id: journalId, knowledge: journal }), 403);
      const mw = await workspaceData(c, club.id, marketer.user_id);
      strict.equal(mw.knowledge.length, 0);
    });
    await t.test("Outgoing executive creates a draft and publishes a role-linked handover", async () => {
      handoverId = (await knowledgeAction(c, outgoing, { action: "saveHandover", handover: {
        title: "Finance handover", published: false,
        tasks: [{ id: "learn", title: "Read the learning", description: "Understand receipts", knowledgeId: journalId }],
      } }))!;
      await knowledgeAction(c, outgoing, { action: "saveHandover", id: handoverId, handover: {
        title: "Finance handover", published: true,
        tasks: [
          { id: "learn", title: "Read the learning", description: "Understand receipts", knowledgeId: journalId },
          { id: "guide", title: "Read the guide", description: "Understand funding", knowledgeId: guideId },
        ],
      } });
    });
    await t.test("Approval selects the preceding handover and rejection grants no access", async () => {
      await adminAction(c, administrator, { action: "approveMember", id: incoming.id });
      await adminAction(c, administrator, { action: "approveMember", id: cofinance.id });
      await adminAction(c, administrator, { action: "rejectMember", id: rejected.id });
      const w = await workspaceData(c, club.id, incoming.user_id);
      strict.equal(w.onboarding?.handover.id, handoverId);
      strict.equal(w.knowledge.length, 2);
      strict.equal(w.knowledge.every(k => k.historical && !k.canEdit), true);
      await denied(c, () => member(c, club.id, rejected.user_id), 403);
    });
    await t.test("Progress is per executive and preserved when a handover is revised", async () => {
      const w = await workspaceData(c, club.id, incoming.user_id);
      await knowledgeAction(c, incoming, { action: "completeTask", id: w.onboarding!.assignmentId, taskId: "learn", completed: true });
      strict.equal((await workspaceData(c, club.id, incoming.user_id)).onboarding?.progress, 50);
      strict.equal((await workspaceData(c, club.id, cofinance.user_id)).onboarding?.progress, 0);
      await denied(c, () => knowledgeAction(c, cofinance, {
        action: "completeTask", id: w.onboarding!.assignmentId, taskId: "guide", completed: true,
      }), 404);
      await knowledgeAction(c, outgoing, { action: "saveHandover", id: handoverId, handover: {
        title: "Finance handover revised", published: true,
        tasks: [{ id: "new-task", title: "New task", description: "Future successors only" }],
      } });
      const after = await workspaceData(c, club.id, incoming.user_id);
      strict.equal(after.onboarding!.handover.tasks.length, 2);
      strict.equal(after.onboarding!.progress, 50);
    });
    await t.test("Leaving revokes access but preserves knowledge, handovers and completed progress", async () => {
      await adminAction(c, outgoing, { action: "leaveClub" });
      await denied(c, () => member(c, club.id, outgoing.user_id), 403);
      const w = await workspaceData(c, club.id, incoming.user_id);
      strict.equal(w.knowledge.length, 2);
      strict.equal(w.knowledge.every(k => !k.canEdit), true);
      strict.equal(w.onboarding?.progress, 50);
      await denied(c, () => knowledgeAction(c, incoming, { action: "deleteKnowledge", id: journalId }), 403);
    });
    let proposalId = "";
    let generalVoter: Awaited<ReturnType<typeof user>>;
    let generalVoterId = "";
    let generalPositionId = "";
    await t.test("Proposals snapshot eligible users and prevent duplicate and late-joiner votes", async () => {
      const generalPosition = await ensurePosition(c, club.id, "General Member");
      generalPositionId = generalPosition.id;
      generalVoter = await user("General Member", generalPosition.id, newTerm.id);
      generalVoterId = generalVoter.user_id;
      proposalId = (await proposalAction(c, incoming, { action: "createProposal", proposal: {
        title: "Improve receipts", currentPractice: "Spreadsheets", reason: "Missing receipts",
        replacement: "A submission form", benefits: "Consistent records",
      }, voterPositionIds: [finance.id, president.id, marketing.id, generalPosition.id] }))!;
      strict.equal((await c.query("SELECT id FROM cl_eligibility WHERE proposal_id=$1 AND user_id=$2", [proposalId, generalVoterId])).rowCount, 1);
      strict.deepEqual((await c.query("SELECT content->'voterPositions' AS positions FROM cl_proposals WHERE id=$1", [proposalId])).rows[0].positions, ["VP Finance", "President", "VP Marketing", "General Member"]);
      await proposalAction(c, incoming, { action: "vote", id: proposalId, choice: "support" });
      await denied(c, () => proposalAction(c, incoming, { action: "vote", id: proposalId, choice: "oppose" }), "23505");
      const late = await user("Late Executive", finance.id, newTerm.id);
      await denied(c, () => proposalAction(c, late, { action: "vote", id: proposalId, choice: "support" }), 403);
      const outsider = { ...late, club_id: otherClub.id };
      await denied(c, () => proposalAction(c, outsider, { action: "vote", id: proposalId, choice: "support" }), 404);
    });
    await t.test("Abstentions count as participation and all votes close the proposal automatically", async () => {
      await proposalAction(c, administrator, { action: "vote", id: proposalId, choice: "support" });
      await proposalAction(c, cofinance, { action: "vote", id: proposalId, choice: "abstain" });
      await proposalAction(c, marketer, { action: "vote", id: proposalId, choice: "oppose" });
      await proposalAction(c, generalVoter, { action: "vote", id: proposalId, choice: "support" });
      strict.equal((await c.query("SELECT status FROM cl_proposals WHERE id=$1", [proposalId])).rows[0].status, "supported");
      await denied(c, () => proposalAction(c, administrator, { action: "vote", id: proposalId, choice: "support" }), 409);
      await proposalAction(c, administrator, { action: "recordDecision", id: proposalId, decision: "implemented", notes: "Adopted by the club", implementationDate: "2026-11-23" });
      strict.equal((await c.query("SELECT count(*)::int AS n FROM cl_decisions WHERE proposal_id=$1", [proposalId])).rows[0].n, 1);
    });
    await t.test("Admin closure supports ties and results do not alter procedures", async () => {
      const id = (await proposalAction(c, administrator, { action: "createProposal", proposal: {
        title: "A tie", currentPractice: "Current", reason: "Reason", replacement: "New", benefits: "Benefits",
      }, voterPositionIds: [finance.id, president.id, marketing.id, generalPositionId] }))!;
      await proposalAction(c, incoming, { action: "vote", id, choice: "abstain" });
      await proposalAction(c, administrator, { action: "closeVoting", id });
      strict.equal((await c.query("SELECT status FROM cl_proposals WHERE id=$1", [id])).rows[0].status, "tied");
      await denied(c, () => proposalAction(c, administrator, { action: "recordDecision", id, decision: "implemented" }), 409);
      const opposed = (await proposalAction(c, administrator, { action: "createProposal", proposal: {
        title: "An opposed proposal", currentPractice: "Current", reason: "Reason", replacement: "New", benefits: "Benefits",
      }, voterPositionIds: [finance.id, president.id, marketing.id, generalPositionId] }))!;
      await proposalAction(c, incoming, { action: "vote", id: opposed, choice: "oppose" });
      await proposalAction(c, administrator, { action: "closeVoting", id: opposed });
      strict.equal((await c.query("SELECT status FROM cl_proposals WHERE id=$1", [opposed])).rows[0].status, "opposed");
    });
    await t.test("Creators choose the eligible positions and other positions cannot vote", async () => {
      const selected = (await proposalAction(c, administrator, { action: "createProposal", proposal: {
        title: "President decision", currentPractice: "Current", reason: "Reason", replacement: "New", benefits: "Benefits",
      }, voterPositionIds: [president.id] }))!;
      const voters = (await c.query("SELECT user_id FROM cl_eligibility WHERE proposal_id=$1", [selected])).rows.map(row => row.user_id);
      strict.deepEqual(voters, [administrator.user_id]);
      const storedPositions = (await c.query("SELECT content->'voterPositions' AS positions FROM cl_proposals WHERE id=$1", [selected])).rows[0].positions;
      strict.deepEqual(storedPositions, ["President"]);
      await denied(c, () => proposalAction(c, incoming, { action: "vote", id: selected, choice: "support" }), 403);
      await proposalAction(c, administrator, { action: "vote", id: selected, choice: "oppose" });
      strict.equal((await c.query("SELECT status FROM cl_proposals WHERE id=$1", [selected])).rows[0].status, "opposed");
    });
    await t.test("Reassignments archive old authoring rights and freeze original position and term", async () => {
      const fresh = (await knowledgeAction(c, incoming, { action: "saveKnowledge", knowledge: journal }))!;
      await adminAction(c, administrator, { action: "updateMember", id: incoming.id, positionId: marketing.id, termId: newTerm.id });
      const updated = await member(c, club.id, incoming.user_id);
      strict.notEqual(updated.id, incoming.id);
      strict.equal((await workspaceData(c, club.id, incoming.user_id)).knowledge.length, 0);
      await denied(c, () => knowledgeAction(c, updated, { action: "saveKnowledge", id: fresh, knowledge: journal }), 403);
      const original = (await c.query("SELECT position_id,term_id FROM cl_knowledge WHERE id=$1", [fresh])).rows[0];
      strict.equal(original.position_id, finance.id);
      strict.equal(original.term_id, newTerm.id);
    });
    await t.test("The last administrator cannot leave; transfer makes a safe departure possible", async () => {
      await denied(c, () => adminAction(c, administrator, { action: "leaveClub" }), 409);
      await adminAction(c, administrator, { action: "transferAdmin", id: cofinance.id });
      const now = await member(c, club.id, administrator.user_id);
      strict.equal(now.is_admin, false);
      await adminAction(c, now, { action: "leaveClub" });
      strict.equal((await member(c, club.id, cofinance.user_id)).is_admin, true);
      strict.equal((await c.query("SELECT count(*)::int AS n FROM cl_votes WHERE proposal_id=$1", [proposalId])).rows[0].n, 5);
    });
    await t.test("A president joining after publication receives a same-term predecessor's checklist", async () => {
      const predecessor = await user("Previous President", president.id, newTerm.id);
      await c.query("UPDATE cl_memberships SET created_at=now()-interval '3 days' WHERE id=$1", [predecessor.id]);
      const handover = {
        title: "President transition", published: true,
        tasks: [{ id: "meet", title: "Meet the committee", description: "Arrange introductions" }],
      };
      const id = await knowledgeAction(c, predecessor, { action: "saveHandover", handover });
      const successor = await user("Next President", president.id, newTerm.id, "pending");
      const otherSuccessor = await user("Co-President", president.id, newTerm.id, "pending");
      const currentAdmin = await member(c, club.id, cofinance.user_id);
      await adminAction(c, currentAdmin, { action: "approveMember", id: successor.id, positionId: president.id, termId: newTerm.id });
      await adminAction(c, currentAdmin, { action: "approveMember", id: otherSuccessor.id, positionId: president.id, termId: newTerm.id });
      const active = await member(c, club.id, successor.user_id);
      const w = await workspaceData(c, club.id, successor.user_id);
      strict.equal(w.onboarding?.handover.id, id);
      strict.equal(w.onboarding?.handover.tasks[0]?.id, "meet");
      await knowledgeAction(c, active, { action: "completeTask", id: w.onboarding!.assignmentId, taskId: "meet", completed: true });
      await prepareWorkspace(c, club.id, successor.user_id);
      strict.equal((await workspaceData(c, club.id, successor.user_id)).onboarding?.progress, 100);
      strict.equal((await workspaceData(c, club.id, otherSuccessor.user_id)).onboarding?.progress, 0);
      await knowledgeAction(c, active, { action: "completeTask", id: w.onboarding!.assignmentId, taskId: "meet", completed: false });
      strict.equal((await workspaceData(c, club.id, successor.user_id)).onboarding?.progress, 0);
      await prepareWorkspace(c, club.id, predecessor.user_id);
      strict.equal((await workspaceData(c, club.id, predecessor.user_id)).onboarding, undefined);
    });
    await t.test("Opening the workspace repairs missing onboarding after publication without leaking drafts or future handovers", async () => {
      const secretary = await ensurePosition(c, club.id, "Secretary");
      const predecessor = await user("Previous Secretary", secretary.id, newTerm.id);
      await c.query("UPDATE cl_memberships SET created_at=now()-interval '3 days' WHERE id=$1", [predecessor.id]);
      const successor = await user("Next Secretary", secretary.id, newTerm.id);
      await c.query("UPDATE cl_memberships SET created_at=now()-interval '1 day' WHERE id=$1", [successor.id]);
      const handover = {
        title: "Secretary transition", published: false,
        tasks: [{ id: "minutes", title: "Read meeting minutes", description: "Review the prior meeting" }],
      };
      const id = await knowledgeAction(c, predecessor, { action: "saveHandover", handover });
      const futureTerm = await ensureTerm(c, club.id, "2027-2028");
      const future = await user("Future Secretary", secretary.id, futureTerm.id);
      await knowledgeAction(c, future, { action: "saveHandover", handover: { ...handover, published: true } });
      const laterPeer = await user("Later Secretary", secretary.id, newTerm.id);
      await knowledgeAction(c, laterPeer, { action: "saveHandover", handover: { ...handover, published: true } });
      await prepareWorkspace(c, club.id, successor.user_id);
      strict.equal((await workspaceData(c, club.id, successor.user_id)).onboarding, undefined);
      await knowledgeAction(c, predecessor, { action: "saveHandover", id, handover: { ...handover, published: true } });
      await prepareWorkspace(c, club.id, successor.user_id);
      const repaired = await workspaceData(c, club.id, successor.user_id);
      strict.equal(repaired.onboarding?.handover.id, id);
      await knowledgeAction(c, successor, {
        action: "completeTask", id: repaired.onboarding!.assignmentId, taskId: "minutes", completed: true,
      });
      await knowledgeAction(c, predecessor, { action: "saveHandover", id, handover: {
        title: "Revised for future successors", published: true,
        tasks: [{ id: "later", title: "Later task", description: "Not part of the current snapshot" }],
      } });
      await prepareWorkspace(c, club.id, successor.user_id);
      const preserved = await workspaceData(c, club.id, successor.user_id);
      strict.equal(preserved.onboarding?.handover.tasks[0]?.id, "minutes");
      strict.equal(preserved.onboarding?.progress, 100);
    });
    await t.test("Applicants can withdraw only their own pending request and apply again", async () => {
      const applicant = await user("Withdraw Applicant", finance.id, newTerm.id, "pending");
      await denied(c, () => withdrawJoinRequest(c, club.id, marketer.user_id, applicant.id), 404);
      await denied(c, () => withdrawJoinRequest(c, otherClub.id, applicant.user_id, applicant.id), 404);
      await denied(c, () => withdrawJoinRequest(c, club.id, marketer.user_id, marketer.id), 409);
      await denied(c, () => withdrawJoinRequest(c, club.id, rejected.user_id, rejected.id), 409);
      strict.equal(await withdrawJoinRequest(c, club.id, applicant.user_id, applicant.id), applicant.id);
      strict.equal((await c.query("SELECT id FROM cl_memberships WHERE id=$1", [applicant.id])).rowCount, 0);
      const reapplied = (await c.query(
        `INSERT INTO cl_memberships(club_id,user_id,requested_position,requested_term)
         VALUES($1,$2,'VP Finance','2026–2027') RETURNING id`,
        [club.id, applicant.user_id],
      )).rows[0];
      strict.notEqual(reapplied.id, applicant.id);
      await withdrawJoinRequest(c, club.id, applicant.user_id, reapplied.id);
    });
    await t.test("Former members are hidden from the current team without erasing historical knowledge", async () => {
      const w = await workspaceData(c, club.id, cofinance.user_id);
      strict.equal(w.members.some(m => m.status === "inactive"), false);
      strict.equal((await c.query("SELECT id FROM cl_memberships WHERE id=$1 AND status='inactive'", [outgoing.id])).rowCount, 1);
      strict.equal(w.knowledge.some(k => k.id === journalId && k.historical), true);
    });
    await t.test("Only an admin with exact name confirmation can delete one club and all of its related data", async () => {
      const currentAdmin = await member(c, club.id, cofinance.user_id);
      const nonAdmin = await member(c, club.id, marketer.user_id);
      await denied(c, () => deleteClub(c, nonAdmin, club.name), 403);
      await denied(c, () => deleteClub(c, currentAdmin, ""), 400);
      await denied(c, () => deleteClub(c, currentAdmin, "Wrong club"), 400);
      strict.equal((await c.query("SELECT id FROM cl_clubs WHERE id=$1", [club.id])).rowCount, 1);
      const proposalIds = (await c.query("SELECT id FROM cl_proposals WHERE club_id=$1", [club.id])).rows.map(p => p.id);
      strict.equal(await deleteClub(c, currentAdmin, club.name), club.id);
      for (const table of ["cl_memberships", "cl_positions", "cl_terms", "cl_knowledge", "cl_handovers", "cl_onboarding", "cl_proposals"]) {
        strict.equal((await c.query(`SELECT id FROM ${table} WHERE club_id=$1`, [club.id])).rowCount, 0, table);
      }
      for (const table of ["cl_votes", "cl_eligibility", "cl_decisions"]) {
        strict.equal((await c.query(`SELECT id FROM ${table} WHERE proposal_id=ANY($1::uuid[])`, [proposalIds])).rowCount, 0, table);
      }
      strict.equal((await c.query("SELECT id FROM cl_clubs WHERE id=$1", [club.id])).rowCount, 0);
      strict.equal((await c.query("SELECT id FROM cl_clubs WHERE id=$1", [otherClub.id])).rowCount, 1);
      strict.equal((await c.query("SELECT id FROM cl_users WHERE id=$1", [cofinance.user_id])).rowCount, 1);
    });
  } finally {
    await c.query("ROLLBACK");
    c.release();
    await pool.end();
  }
});
async function denied(c: Connection, fn: () => Promise<unknown>, expected: string | number) {
  await c.query("SAVEPOINT expected_failure");
  try {
    await strict.rejects(fn, (err: any) => (err.status ?? err.code) === expected);
  } finally {
    await c.query("ROLLBACK TO SAVEPOINT expected_failure");
    await c.query("RELEASE SAVEPOINT expected_failure");
  }
}
