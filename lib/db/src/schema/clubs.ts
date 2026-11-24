import { pgTable, text, uuid, timestamp, boolean, integer, uniqueIndex, index, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";

export const users = pgTable("cl_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
});
export const clubs = pgTable("cl_clubs", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  university: text("university").notNull(),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
export const positions = pgTable("cl_positions", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  name: text("name").notNull(),
  active: boolean("active").default(true).notNull(),
}, t => [uniqueIndex("cl_position_name").on(t.clubId, t.name)]);
export const terms = pgTable("cl_terms", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  name: text("name").notNull(),
  startYear: integer("start_year").notNull(),
  active: boolean("active").default(true).notNull(),
}, t => [uniqueIndex("cl_term_name").on(t.clubId, t.name)]);
export const memberships = pgTable("cl_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  userId: text("user_id").notNull().references(() => users.id),
  positionId: uuid("position_id").references(() => positions.id),
  termId: uuid("term_id").references(() => terms.id),
  requestedPosition: text("requested_position").notNull(),
  requestedTerm: text("requested_term").notNull(),
  status: text("status").notNull().default("pending"),
  isAdmin: boolean("is_admin").notNull().default(false),
  message: text("message").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [
  uniqueIndex("cl_one_current_membership").on(t.clubId, t.userId).where(sql`${t.status} IN ('active','pending')`),
  index("cl_membership_access").on(t.clubId, t.userId, t.status),
  check("cl_membership_status", sql`${t.status} IN ('active','pending','rejected','inactive')`),
]);
export const insertClubSchema = createInsertSchema(clubs).omit({ id: true, createdAt: true });
export const insertMembershipSchema = createInsertSchema(memberships).omit({ id: true, createdAt: true });
export type Club = typeof clubs.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
