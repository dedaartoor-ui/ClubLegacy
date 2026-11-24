import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { pool, type PoolClient } from "@workspace/db";
import { z } from "zod/v4";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function assert(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw new HttpError(status, message);
}
export const uuid = z.uuid();
export function requiredId(id: unknown): string { return uuid.parse(id); }
export function termName(value: string): { name: string; year: number } {
  const name = value.trim().replace("-", "–");
  assert(/^\d{4}–\d{4}$/.test(name), 400, "Use a term such as 2026–2027.");
  const [start, end] = name.split("–").map(Number);
  assert(end! > start! && end! <= start! + 5 && start! >= 2000 && end! <= 2200, 400, "Enter a valid executive term.");
  return { name, year: start! };
}
export function textRequired(value: unknown, label: string): string {
  assert(typeof value === "string" && value.trim().length > 0, 400, `${label} is required.`);
  return value.trim();
}
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { userId } = getAuth(req);
    if (!userId) { res.status(401).json({ error: "Sign in to continue." }); return; }
    // Only provider-verified profile data is bridged into the app; callers cannot choose their identity.
    const existing = await pool.query("SELECT id FROM cl_users WHERE id=$1", [userId]);
    if (!existing.rowCount) {
      const user = await clerkClient.users.getUser(userId);
      const email = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId)?.emailAddress ?? "";
      const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
      await pool.query("INSERT INTO cl_users(id,name,email) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING", [userId, name, email]);
    }
    res.locals.userId = userId;
    next();
  } catch (err) { next(err); }
}

export type Connection = PoolClient;
export async function transaction<T>(fn: (c: Connection) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const value = await fn(c);
    await c.query("COMMIT");
    return value;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally { c.release(); }
}
export async function member(c: Pick<Connection, "query">, clubId: string, userId: string) {
  const result = await c.query(
    `SELECT m.*, p.name AS position, t.name AS term, t.active AS term_active, t.start_year
     FROM cl_memberships m JOIN cl_positions p ON p.id=m.position_id JOIN cl_terms t ON t.id=m.term_id
     WHERE m.club_id=$1 AND m.user_id=$2 AND m.status='active'`,
    [clubId, userId],
  );
  const m = result.rows[0];
  assert(m, 403, "An approved active membership is required.");
  assert(m.term_active, 403, "Your executive term has ended.");
  return m;
}
export function admin(m: { is_admin: boolean }) { assert(m.is_admin, 403, "Club administrator access required."); }
export async function lockClub(c: Connection, clubId: string) {
  const r = await c.query("SELECT id FROM cl_clubs WHERE id=$1 FOR UPDATE", [clubId]);
  assert(r.rowCount, 404, "Club not found.");
}
export async function assignOnboarding(c: Connection, membershipId: string) {
  // Never replace a successor's snapshot or their saved checkmarks.
  const existing = await c.query("SELECT id FROM cl_onboarding WHERE membership_id=$1", [membershipId]);
  if (existing.rowCount) return;
  const result = await c.query(
    `SELECT h.*, u.name AS author, t.name AS term
     FROM cl_memberships m JOIN cl_terms mt ON mt.id=m.term_id
     JOIN cl_handovers h ON h.club_id=m.club_id AND h.position_id=m.position_id
     JOIN cl_memberships predecessor ON predecessor.id=h.membership_id
     JOIN cl_terms t ON t.id=h.term_id JOIN cl_users u ON u.id=h.author_id
     WHERE m.id=$1 AND m.status='active' AND h.published=true
       AND h.membership_id<>m.id
       AND (t.start_year < mt.start_year
         OR (h.term_id=m.term_id AND predecessor.created_at < m.created_at))
     ORDER BY t.start_year DESC,predecessor.created_at DESC,h.published_at DESC,h.id DESC LIMIT 1`, [membershipId]);
  const h = result.rows[0];
  if (!h) return;
  const snapshot = { ...h.content, id: h.id, author: h.author, term: h.term, published: true, canEdit: false };
  await c.query(
    `INSERT INTO cl_onboarding(club_id,membership_id,handover_id,snapshot)
     VALUES($1,$2,$3,$4) ON CONFLICT(membership_id) DO NOTHING`,
    [h.club_id, membershipId, h.id, JSON.stringify(snapshot)]);
}
export async function ensurePosition(c: Connection, clubId: string, name: string) {
  const result = await c.query(
    "INSERT INTO cl_positions(club_id,name) VALUES($1,$2) ON CONFLICT(club_id,name) DO UPDATE SET name=EXCLUDED.name RETURNING *",
    [clubId, textRequired(name, "Position")]);
  assert(result.rows[0].active, 400, "This position has been retired.");
  return result.rows[0];
}
export async function ensureTerm(c: Connection, clubId: string, label: string) {
  const { name, year } = termName(label);
  const result = await c.query(
    "INSERT INTO cl_terms(club_id,name,start_year) VALUES($1,$2,$3) ON CONFLICT(club_id,name) DO UPDATE SET name=EXCLUDED.name RETURNING *",
    [clubId, name, year]);
  assert(result.rows[0].active, 400, "This executive term has ended.");
  return result.rows[0];
}
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) { res.status(err.status).json({ error: err.message }); return; }
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; ") }); return;
  }
  const code = (err as { code?: string })?.code;
  if (code === "23505") { res.status(409).json({ error: "This record already exists. Duplicate requests and votes are not allowed." }); return; }
  if (code === "23503" || code === "22P02") { res.status(400).json({ error: "Invalid or referenced record." }); return; }
  req.log.error({ err }, "Request failed");
  res.status(500).json({ error: "The request could not be completed. Please try again." });
}
