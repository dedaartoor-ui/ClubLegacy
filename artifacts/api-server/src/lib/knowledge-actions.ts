import type { ClubAction } from "@workspace/api-zod";
import { assert, HttpError, requiredId, textRequired, type Connection } from "./access";

type ActiveMember = { id: string; club_id: string; user_id: string; position_id: string; term_id: string };
export async function knowledgeAction(c: Connection, m: ActiveMember, action: ClubAction): Promise<string | undefined> {
  if (action.action === "saveKnowledge") {
    const k = action.knowledge;
    assert(k, 400, "Knowledge content is required.");
    textRequired(k.title, "Title"); textRequired(k.category, "Category");
    if (k.type === "journal") {
      assert(["Mistake", "Challenge", "Discovery", "Success", "General Advice"].includes(k.category), 400, "Select a valid journal category.");
      textRequired(k.happened, "What happened"); textRequired(k.learned, "What you learned"); textRequired(k.advice, "Advice for future executives");
    } else {
      textRequired(k.purpose, "Purpose");
      assert(k.steps && k.steps.length > 0, 400, "Add at least one numbered step.");
      for (const step of k.steps) textRequired(step, "Step");
      for (const link of k.links ?? []) {
        let url: URL;
        try { url = new URL(link); } catch { throw new HttpError(400, "Resource links must be valid HTTP or HTTPS URLs."); }
        assert(url.protocol === "https:" || url.protocol === "http:", 400, "Only HTTP and HTTPS resource links are allowed.");
      }
    }
    if (action.id) {
      const old = (await c.query(
        "SELECT * FROM cl_knowledge WHERE id=$1 AND club_id=$2 AND membership_id=$3 AND author_id=$4 FOR UPDATE",
        [requiredId(action.id), m.club_id, m.id, m.user_id])).rows[0];
      assert(old, 403, "Only your current term's own entries can be edited.");
      assert(old.content.type === k.type, 400, "A journal cannot be converted into a guide.");
      await c.query("UPDATE cl_knowledge SET content=$1,updated_at=now() WHERE id=$2", [JSON.stringify(k), old.id]);
      return old.id;
    }
    return (await c.query(
      `INSERT INTO cl_knowledge(club_id,author_id,membership_id,position_id,term_id,content)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      [m.club_id, m.user_id, m.id, m.position_id, m.term_id, JSON.stringify(k)])).rows[0].id;
  }
  if (action.action === "deleteKnowledge") {
    const id = requiredId(action.id);
    const entry = (await c.query(
      "SELECT id FROM cl_knowledge WHERE id=$1 AND club_id=$2 AND membership_id=$3 AND author_id=$4",
      [id, m.club_id, m.id, m.user_id])).rows[0];
    assert(entry, 403, "Only your current term's own entries can be deleted.");
    const linked = await c.query(
      `SELECT id FROM cl_handovers WHERE club_id=$1 AND EXISTS
       (SELECT 1 FROM jsonb_array_elements(content->'tasks') task WHERE task->>'knowledgeId'=$2)
       UNION ALL SELECT id FROM cl_onboarding WHERE club_id=$1 AND EXISTS
       (SELECT 1 FROM jsonb_array_elements(snapshot->'tasks') task WHERE task->>'knowledgeId'=$2) LIMIT 1`, [m.club_id, id]);
    assert(!linked.rowCount, 409, "This entry is linked in a handover. Remove draft links first; published onboarding references must remain accessible.");
    await c.query("DELETE FROM cl_knowledge WHERE id=$1", [id]);
    return id;
  }
  if (action.action === "saveHandover") {
    const h = action.handover;
    assert(h, 400, "Handover content is required.");
    textRequired(h.title, "Title");
    assert(!h.published || h.tasks.length > 0, 400, "Add at least one task before publishing.");
    assert(new Set(h.tasks.map(t => t.id)).size === h.tasks.length, 400, "Checklist task identifiers must be unique.");
    for (const task of h.tasks) {
      textRequired(task.title, "Task title");
      textRequired(task.description, "Task description");
      if (task.knowledgeId) {
        const linked = await c.query("SELECT id FROM cl_knowledge WHERE id=$1 AND club_id=$2 AND position_id=$3",
          [requiredId(task.knowledgeId), m.club_id, m.position_id]);
        assert(linked.rowCount, 400, "Linked knowledge must belong to the same club and executive position.");
      }
    }
    let id: string;
    if (action.id) {
      const old = (await c.query(
        "SELECT * FROM cl_handovers WHERE id=$1 AND club_id=$2 AND membership_id=$3 AND author_id=$4",
        [requiredId(action.id), m.club_id, m.id, m.user_id])).rows[0];
      assert(old, 403, "Only your active term's own handover can be revised.");
      assert(!old.published || h.published, 400, "A published handover cannot be unpublished.");
      id = old.id;
      await c.query(
        `UPDATE cl_handovers SET content=$1,published=$2,
         published_at=CASE WHEN $2 THEN COALESCE(published_at,now()) ELSE NULL END,updated_at=now() WHERE id=$3`,
        [JSON.stringify(h), h.published, id]);
    } else {
      id = (await c.query(
        `INSERT INTO cl_handovers(club_id,author_id,membership_id,position_id,term_id,content,published,published_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $7 THEN now() ELSE NULL END) RETURNING id`,
        [m.club_id, m.user_id, m.id, m.position_id, m.term_id, JSON.stringify(h), h.published])).rows[0].id;
    }
    // Existing assignments deliberately retain their published task snapshot.
    return id;
  }
  if (action.action === "completeTask") {
    const assignment = (await c.query(
      "SELECT * FROM cl_onboarding WHERE id=$1 AND club_id=$2 AND membership_id=$3 FOR UPDATE",
      [requiredId(action.id), m.club_id, m.id])).rows[0];
    assert(assignment, 404, "Your onboarding assignment was not found.");
    assert(typeof action.completed === "boolean", 400, "Completion state is required.");
    assert(assignment.snapshot.tasks.some((t: { id: string }) => t.id === action.taskId), 400, "Checklist task not found.");
    const ids = new Set<string>(assignment.completed_task_ids);
    if (action.completed) ids.add(action.taskId!); else ids.delete(action.taskId!);
    await c.query("UPDATE cl_onboarding SET completed_task_ids=$1 WHERE id=$2", [[...ids], assignment.id]);
    return assignment.id;
  }
  return undefined;
}
