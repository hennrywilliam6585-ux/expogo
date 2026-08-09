import { Router, type IRouter } from "express";
import { eq, desc, sql } from "drizzle-orm";
import { db, trackingLinksTable, visitsTable } from "@workspace/db";
import {
  CreateLinkBody,
  GetLinkParams,
  DeleteLinkParams,
  GetLinkVisitsParams,
  GetLinkStatsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// GET /links
router.get("/links", async (_req, res): Promise<void> => {
  const links = await db
    .select()
    .from(trackingLinksTable)
    .orderBy(desc(trackingLinksTable.createdAt));
  res.json(links.map(linkToJson));
});

// POST /links
router.post("/links", async (req, res): Promise<void> => {
  const parsed = CreateLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Check slug uniqueness
  const existing = await db
    .select({ id: trackingLinksTable.id })
    .from(trackingLinksTable)
    .where(eq(trackingLinksTable.slug, parsed.data.slug))
    .limit(1);

  if (existing.length > 0) {
    res.status(409).json({ error: "Slug already in use" });
    return;
  }

  const [link] = await db
    .insert(trackingLinksTable)
    .values({
      name: parsed.data.name,
      slug: parsed.data.slug,
      redirectUrl: parsed.data.redirectUrl,
    })
    .returning();

  res.status(201).json(linkToJson(link));
});

// GET /links/:id
router.get("/links/:id", async (req, res): Promise<void> => {
  const params = GetLinkParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [link] = await db
    .select()
    .from(trackingLinksTable)
    .where(eq(trackingLinksTable.id, params.data.id))
    .limit(1);

  if (!link) {
    res.status(404).json({ error: "Link not found" });
    return;
  }

  res.json(linkToJson(link));
});

// DELETE /links/:id
router.delete("/links/:id", async (req, res): Promise<void> => {
  const params = DeleteLinkParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [link] = await db
    .delete(trackingLinksTable)
    .where(eq(trackingLinksTable.id, params.data.id))
    .returning();

  if (!link) {
    res.status(404).json({ error: "Link not found" });
    return;
  }

  res.sendStatus(204);
});

// GET /links/:id/visits
router.get("/links/:id/visits", async (req, res): Promise<void> => {
  const params = GetLinkVisitsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [link] = await db
    .select({ id: trackingLinksTable.id, name: trackingLinksTable.name })
    .from(trackingLinksTable)
    .where(eq(trackingLinksTable.id, params.data.id))
    .limit(1);

  if (!link) {
    res.status(404).json({ error: "Link not found" });
    return;
  }

  const visits = await db
    .select()
    .from(visitsTable)
    .where(eq(visitsTable.linkId, params.data.id))
    .orderBy(desc(visitsTable.visitedAt))
    .limit(200);

  res.json(visits.map((v) => visitToJson(v, link.name)));
});

// GET /links/:id/stats
router.get("/links/:id/stats", async (req, res): Promise<void> => {
  const params = GetLinkStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [link] = await db
    .select({ id: trackingLinksTable.id })
    .from(trackingLinksTable)
    .where(eq(trackingLinksTable.id, params.data.id))
    .limit(1);

  if (!link) {
    res.status(404).json({ error: "Link not found" });
    return;
  }

  const [totalRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(visitsTable)
    .where(eq(visitsTable.linkId, params.data.id));

  const countryRows = await db
    .select({
      country: visitsTable.country,
      countryCode: visitsTable.countryCode,
      count: sql<number>`count(*)::int`,
    })
    .from(visitsTable)
    .where(eq(visitsTable.linkId, params.data.id))
    .groupBy(visitsTable.country, visitsTable.countryCode)
    .orderBy(desc(sql`count(*)`))
    .limit(50);

  res.json({
    linkId: params.data.id,
    totalVisits: totalRow?.count ?? 0,
    countryCounts: countryRows
      .filter((r) => r.country && r.countryCode)
      .map((r) => ({
        country: r.country!,
        countryCode: r.countryCode!,
        count: r.count,
      })),
  });
});

function linkToJson(link: typeof trackingLinksTable.$inferSelect) {
  return {
    id: link.id,
    name: link.name,
    slug: link.slug,
    redirectUrl: link.redirectUrl,
    visitCount: link.visitCount,
    createdAt: link.createdAt.toISOString(),
  };
}

function visitToJson(
  v: typeof visitsTable.$inferSelect,
  linkName: string,
) {
  return {
    id: v.id,
    linkId: v.linkId,
    linkName,
    ip: v.ip,
    country: v.country,
    countryCode: v.countryCode,
    city: v.city,
    lat: v.lat,
    lng: v.lng,
    userAgent: v.userAgent,
    visitedAt: v.visitedAt.toISOString(),
  };
}

export default router;
