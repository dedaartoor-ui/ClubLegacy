import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import {
  CreateClubBody, CreateClubResponse, ListMyClubsResponse, GetMeResponse,
  RequestMembershipBody, RequestMembershipParams, SearchClubsQueryParams,
  SearchClubsResponse, GetWorkspaceParams,
  UpdateProfileBody,
} from "@workspace/api-zod";
import { authenticate, assert, transaction, ensurePosition, ensureTerm, termName } from "../lib/access";
import { clubMembership, loadWorkspace } from "../lib/workspace";

const router: IRouter = Router();
router.use(authenticate);
router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
router.get("/me", async (_req, res): Promise<void> => {
  const user = (await pool.query("SELECT id,name,email FROM cl_users WHERE id=$1", [res.locals.userId])).rows[0];
  res.json(GetMeResponse.parse(user));
});
router.patch("/me", async (req, res): Promise<void> => {
  const { name } = UpdateProfileBody.parse(req.body);
  assert(name.trim(), 400, "Your full name is required.");
  const user = (await pool.query("UPDATE cl_users SET name=$1 WHERE id=$2 RETURNING id,name,email",
    [name.trim(), res.locals.userId])).rows[0];
  res.json(GetMeResponse.parse(user));
});
router.get("/clubs", async (_req, res): Promise<void> => {
  const result = await pool.query(
    `SELECT c.*,m.id AS membership_id,m.status,m.is_admin,
     COALESCE(p.name,m.requested_position) AS position,COALESCE(t.name,m.requested_term) AS term
     FROM cl_memberships m JOIN cl_clubs c ON c.id=m.club_id
     LEFT JOIN cl_positions p ON p.id=m.position_id LEFT JOIN cl_terms t ON t.id=m.term_id
     WHERE m.user_id=$1 AND m.status<>'inactive' ORDER BY m.created_at DESC`, [res.locals.userId]);
  res.json(ListMyClubsResponse.parse(result.rows.map(r => ({
    id: r.id, name: r.name, university: r.university,
    // Applicants and former members must not learn private club descriptions.
    description: r.status === "active" ? r.description : "",
    membershipId: r.membership_id, status: r.status, position: r.position, term: r.term, isAdmin: r.is_admin,
  }))));
});
router.get("/clubs/search", async (req, res): Promise<void> => {
  const { q = "" } = SearchClubsQueryParams.parse(req.query);
  const result = await pool.query(
    "SELECT id,name,university FROM cl_clubs WHERE name ILIKE $1 OR university ILIKE $1 ORDER BY name LIMIT 50", [`%${q}%`]);
  res.json(SearchClubsResponse.parse(result.rows));
});
router.post("/clubs", async (req, res): Promise<void> => {
  const input = CreateClubBody.parse(req.body);
  const profile = (await pool.query("SELECT name FROM cl_users WHERE id=$1", [res.locals.userId])).rows[0];
  assert(profile?.name.trim(), 400, "Please save your full name on My Clubs before continuing.");
  const result = await transaction(async c => {
    const club = (await c.query(
      "INSERT INTO cl_clubs(name,university,description) VALUES($1,$2,$3) RETURNING *",
      [input.name.trim(), input.university.trim(), input.description?.trim() ?? ""])).rows[0];
    assert(club.name && club.university && input.position.trim(), 400, "Name, university, and position are required.");
    const position = await ensurePosition(c, club.id, input.position.trim());
    for (const name of ["President", "VP Finance", "VP Marketing", "VP Events", "VP Operations"]) {
      await ensurePosition(c, club.id, name);
    }
    const term = await ensureTerm(c, club.id, input.term);
    const m = (await c.query(
      `INSERT INTO cl_memberships(club_id,user_id,position_id,term_id,requested_position,requested_term,status,is_admin)
       VALUES($1,$2,$3,$4,$5,$6,'active',true) RETURNING *`,
      [club.id, res.locals.userId, position.id, term.id, position.name, term.name])).rows[0];
    return clubMembership(club, { ...m, position: position.name, term: term.name });
  });
  res.status(201).json(CreateClubResponse.parse(result));
});
router.post("/clubs/:clubId/join", async (req, res): Promise<void> => {
  const { clubId } = RequestMembershipParams.parse(req.params);
  const input = RequestMembershipBody.parse(req.body);
  const profile = (await pool.query("SELECT name FROM cl_users WHERE id=$1", [res.locals.userId])).rows[0];
  assert(profile?.name.trim(), 400, "Please save your full name on My Clubs before continuing.");
  const term = termName(input.term);
  assert(input.position.trim(), 400, "Requested executive position is required.");
  assert((await pool.query("SELECT id FROM cl_clubs WHERE id=$1", [clubId])).rowCount, 404, "Club not found.");
  const result = await pool.query(
    `INSERT INTO cl_memberships(club_id,user_id,requested_position,requested_term,message)
     VALUES($1,$2,$3,$4,$5) RETURNING id`,
    [clubId, res.locals.userId, input.position.trim(), term.name, input.message?.trim() ?? ""]);
  res.status(201).json({ success: true, id: result.rows[0].id });
});
router.get("/clubs/:clubId/workspace", async (req, res): Promise<void> => {
  const { clubId } = GetWorkspaceParams.parse(req.params);
  res.json(await loadWorkspace(clubId, res.locals.userId));
});
export default router;
