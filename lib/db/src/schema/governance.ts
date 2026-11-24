import { pgTable, text, uuid, timestamp, date, jsonb, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { users, clubs, memberships, positions } from "./clubs";

export const proposals = pgTable("cl_proposals", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  authorId: text("author_id").notNull().references(() => users.id),
  positionId: uuid("position_id").notNull().references(() => positions.id),
  content: jsonb("content").notNull(),
  status: text("status").notNull().default("open"),
  notes: text("notes").notNull().default(""),
  implementationDate: date("implementation_date", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
}, t => [check("cl_proposal_status", sql`${t.status} IN ('open','supported','opposed','tied','implemented','not_implemented')`)]);
export const eligibility = pgTable("cl_eligibility", {
  id: uuid("id").defaultRandom().primaryKey(),
  proposalId: uuid("proposal_id").notNull().references(() => proposals.id),
  userId: text("user_id").notNull().references(() => users.id),
  membershipId: uuid("membership_id").notNull().references(() => memberships.id),
}, t => [uniqueIndex("cl_unique_eligible_user").on(t.proposalId, t.userId)]);
export const votes = pgTable("cl_votes", {
  id: uuid("id").defaultRandom().primaryKey(),
  proposalId: uuid("proposal_id").notNull().references(() => proposals.id),
  userId: text("user_id").notNull().references(() => users.id),
  choice: text("choice").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [
  uniqueIndex("cl_one_vote_per_user").on(t.proposalId, t.userId),
  check("cl_vote_choice", sql`${t.choice} IN ('support','oppose','abstain')`),
]);
export const decisions = pgTable("cl_decisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  proposalId: uuid("proposal_id").notNull().references(() => proposals.id),
  administratorId: text("administrator_id").notNull().references(() => users.id),
  status: text("status").notNull(),
  notes: text("notes").notNull().default(""),
  implementationDate: date("implementation_date", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
export const insertProposalSchema = createInsertSchema(proposals).omit({ id: true, createdAt: true });
export type Proposal = typeof proposals.$inferSelect;
