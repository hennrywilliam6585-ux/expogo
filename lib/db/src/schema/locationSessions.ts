import { pgTable, serial, text, integer, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { trackingLinksTable } from "./trackingLinks";

export const locationSessionsTable = pgTable("location_sessions", {
  id: serial("id").primaryKey(),
  linkId: integer("link_id").references(() => trackingLinksTable.id, {
    onDelete: "set null",
  }),
  token: text("token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  consentedAt: timestamp("consented_at", { withTimezone: true }),
  stoppedAt: timestamp("stopped_at", { withTimezone: true }),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const locationUpdatesTable = pgTable("location_updates", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .notNull()
    .references(() => locationSessionsTable.id, { onDelete: "cascade" }),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  accuracy: real("accuracy"),
  altitude: real("altitude"),
  speed: real("speed"),
  heading: real("heading"),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertLocationSessionSchema = createInsertSchema(locationSessionsTable).omit({
  id: true,
  createdAt: true,
});

export const insertLocationUpdateSchema = createInsertSchema(locationUpdatesTable).omit({
  id: true,
  receivedAt: true,
});

export type LocationSession = typeof locationSessionsTable.$inferSelect;
export type LocationUpdate = typeof locationUpdatesTable.$inferSelect;
export type InsertLocationSession = z.infer<typeof insertLocationSessionSchema>;
export type InsertLocationUpdate = z.infer<typeof insertLocationUpdateSchema>;