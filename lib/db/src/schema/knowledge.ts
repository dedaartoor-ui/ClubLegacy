import { pgTable, text, uuid, timestamp, boolean, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { users, clubs, memberships, positions, terms } from "./clubs";

export const knowledge = pgTable("cl_knowledge", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  authorId: text("author_id").notNull().references(() => users.id),
  membershipId: uuid("membership_id").notNull().references(() => memberships.id),
  positionId: uuid("position_id").notNull().references(() => positions.id),
  termId: uuid("term_id").notNull().references(() => terms.id),
  content: jsonb("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
export const handovers = pgTable("cl_handovers", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  authorId: text("author_id").notNull().references(() => users.id),
  membershipId: uuid("membership_id").notNull().references(() => memberships.id),
  positionId: uuid("position_id").notNull().references(() => positions.id),
  termId: uuid("term_id").notNull().references(() => terms.id),
  content: jsonb("content").notNull(),
  published: boolean("published").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
export const onboarding = pgTable("cl_onboarding", {
  id: uuid("id").defaultRandom().primaryKey(),
  clubId: uuid("club_id").notNull().references(() => clubs.id),
  membershipId: uuid("membership_id").notNull().references(() => memberships.id),
  handoverId: uuid("handover_id").notNull().references(() => handovers.id),
  snapshot: jsonb("snapshot").notNull(),
  completedTaskIds: text("completed_task_ids").array().notNull().default([]),
}, t => [uniqueIndex("cl_onboarding_assignment").on(t.membershipId)]);
export const insertKnowledgeSchema = createInsertSchema(knowledge).omit({ id: true, createdAt: true, updatedAt: true });
export const insertHandoverSchema = createInsertSchema(handovers).omit({ id: true, createdAt: true, updatedAt: true });
export type Knowledge = typeof knowledge.$inferSelect;
export type Handover = typeof handovers.$inferSelect;
