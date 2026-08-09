import { pgTable, text, serial, timestamp, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { trackingLinksTable } from "./trackingLinks";

export const visitsTable = pgTable("visits", {
  id: serial("id").primaryKey(),
  linkId: integer("link_id")
    .notNull()
    .references(() => trackingLinksTable.id, { onDelete: "cascade" }),
  ip: text("ip").notNull(),
  country: text("country"),
  countryCode: text("country_code"),
  city: text("city"),
  lat: real("lat"),
  lng: real("lng"),
  userAgent: text("user_agent"),
  visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertVisitSchema = createInsertSchema(visitsTable).omit({
  id: true,
  visitedAt: true,
});

export type InsertVisit = z.infer<typeof insertVisitSchema>;
export type Visit = typeof visitsTable.$inferSelect;
